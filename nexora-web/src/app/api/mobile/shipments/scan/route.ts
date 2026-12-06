import { NextResponse } from "next/server";
import { z } from "zod";
import { ShipmentStatus } from "@/generated/prisma/enums";
import { getMobileCourierSession } from "@/lib/mobile-auth";
import {
  MOBILE_SCAN_ACTIONS,
  getAvailableMobileScanActions,
  validateMobileScanAction,
  type MobileScanAction,
} from "@/lib/mobile-scan";
import { prisma } from "@/lib/prisma";
import { getAdminStageProgress } from "@/lib/shipment-stages";

const MAX_PROOF_PHOTO_BYTES = 2 * 1024 * 1024; // 2 MB

const mobileScanSchema = z.object({
  awb: z.string().trim().min(3, "Nomor resi (AWB) wajib diisi."),
  action: z.enum(MOBILE_SCAN_ACTIONS, {
    error: "Aksi pemindaian kurir tidak valid.",
  }),
  location: z.string().trim().optional(),
  notes: z.string().trim().optional(),
  proofPhoto: z.string().trim().optional(),
});

function validateAndNormalizeProofPhoto(
  rawPhoto?: string
): { ok: true; dataUri: string } | { ok: false; error: string } {
  if (!rawPhoto) {
    return {
      ok: false,
      error: "Foto bukti pengiriman wajib diambil sebelum menyelesaikan paket.",
    };
  }

  const match = rawPhoto.match(
    /^data:image\/(jpeg|jpg|png);base64,([A-Za-z0-9+/=\s]+)$/i
  );
  if (!match) {
    return {
      ok: false,
      error:
        "Format foto bukti pengiriman tidak valid. Gunakan gambar JPEG atau PNG.",
    };
  }

  const imageType = match[1].toLowerCase() === "jpg" ? "jpeg" : match[1].toLowerCase();
  const cleanBase64 = match[2].replace(/\s+/g, "");
  if (!cleanBase64) {
    return {
      ok: false,
      error: "Data foto bukti pengiriman kosong.",
    };
  }

  const decodedBytes = Buffer.from(cleanBase64, "base64").byteLength;
  if (decodedBytes === 0) {
    return {
      ok: false,
      error: "Data foto bukti pengiriman tidak dapat dibaca.",
    };
  }

  if (decodedBytes > MAX_PROOF_PHOTO_BYTES) {
    return {
      ok: false,
      error:
        "Ukuran foto bukti pengiriman melebihi batas maksimal 2 MB. Silakan foto ulang.",
    };
  }

  return {
    ok: true,
    dataUri: `data:image/${imageType};base64,${cleanBase64}`,
  };
}

class ScanClaimConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ScanClaimConflictError";
  }
}

function buildActionUpdate(params: {
  action: MobileScanAction;
  currentStep: number;
  totalSteps: number;
  originCity: string;
  destCity: string;
  courierName: string;
  existingReceiverNotes: string | null;
  inputLocation?: string;
  inputNotes?: string;
}): {
  nextStatus: ShipmentStatus;
  nextStep: number;
  location: string;
  description: string;
  deliveredAt?: Date;
  receiverNotes?: string;
} {
  const {
    action,
    currentStep,
    totalSteps,
    originCity,
    destCity,
    courierName,
    existingReceiverNotes,
    inputLocation,
    inputNotes,
  } = params;

  switch (action) {
    case "PICKUP": {
      const location = inputLocation || originCity;
      return {
        nextStatus: ShipmentStatus.PICKED_UP,
        nextStep: Math.max(currentStep, 1),
        location,
        description:
          inputNotes ||
          `Paket telah dijemput oleh kurir ${courierName} di ${location}.`,
      };
    }

    case "OUT_FOR_DELIVERY": {
      const location = inputLocation || destCity;
      return {
        nextStatus: ShipmentStatus.OUT_FOR_DELIVERY,
        nextStep: Math.max(currentStep, totalSteps),
        location,
        description:
          inputNotes ||
          `Paket sedang dibawa kurir ${courierName} menuju alamat penerima di ${location}.`,
      };
    }

    case "DELIVERED": {
      const location = inputLocation || destCity;
      const receiverNotes =
        inputNotes ||
        existingReceiverNotes ||
        `Diterima di tujuan (konfirmasi kurir ${courierName})`;
      return {
        nextStatus: ShipmentStatus.DELIVERED,
        nextStep: Math.max(currentStep, totalSteps),
        location,
        description: inputNotes
          ? `Paket telah diterima (${inputNotes}).`
          : `Paket telah diterima di alamat tujuan (dikonfirmasi oleh kurir ${courierName}).`,
        deliveredAt: new Date(),
        receiverNotes,
      };
    }

    case "ISSUE": {
      const location = inputLocation || destCity || originCity;
      return {
        nextStatus: ShipmentStatus.ISSUE,
        nextStep: currentStep,
        location,
        description:
          inputNotes ||
          `Kendala pengantaran di lapangan dilaporkan oleh kurir ${courierName}.`,
      };
    }
  }
}

export async function POST(request: Request) {
  try {
    const authResult = await getMobileCourierSession(request);
    if (!authResult.ok) {
      return NextResponse.json(
        { error: authResult.error },
        { status: authResult.status }
      );
    }

    const { courier } = authResult;

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Request body harus berupa JSON yang valid." },
        { status: 400 }
      );
    }

    const parsed = mobileScanSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            "Data pembaruan scan QR tidak valid.",
        },
        { status: 400 }
      );
    }

    const normalizedAwb = decodeURIComponent(parsed.data.awb).trim();
    const existingShipment = await prisma.shipment.findFirst({
      where: {
        trackingNumber: {
          equals: normalizedAwb,
          mode: "insensitive",
        },
      },
      select: {
        id: true,
        trackingNumber: true,
        tenantId: true,
        courierId: true,
        originCity: true,
        destCity: true,
        transportMode: true,
        status: true,
        currentStep: true,
        receiverNotes: true,
        trackingLogs: {
          orderBy: { createdAt: "desc" },
          select: {
            status: true,
            location: true,
            description: true,
          },
        },
      },
    });

    if (!existingShipment) {
      return NextResponse.json(
        { error: "Nomor resi tidak ditemukan di sistem." },
        { status: 404 }
      );
    }

    if (existingShipment.tenantId !== courier.tenantId) {
      return NextResponse.json(
        { error: "Paket ini bukan milik perusahaan ekspedisi Anda." },
        { status: 403 }
      );
    }

    if (
      existingShipment.courierId !== null &&
      existingShipment.courierId !== courier.id
    ) {
      return NextResponse.json(
        { error: "Paket ini sudah diklaim oleh kurir lain." },
        { status: 403 }
      );
    }

    const stageProgress = getAdminStageProgress(existingShipment);
    if (
      !stageProgress.isAdminStagesComplete &&
      existingShipment.status !== ShipmentStatus.OUT_FOR_DELIVERY &&
      existingShipment.status !== ShipmentStatus.DELIVERED
    ) {
      const nextStageInfo = stageProgress.nextAdminStageLabel
        ? ` — berikutnya: ${stageProgress.nextAdminStageLabel}`
        : "";
      return NextResponse.json(
        {
          error: `Paket belum siap diambil kurir. Selesaikan dulu seluruh tahapan operasional di Admin (Progres ${stageProgress.completedSteps}/${stageProgress.totalSteps}${nextStageInfo}).`,
        },
        { status: 400 }
      );
    }

    const transitionCheck = validateMobileScanAction(
      existingShipment.status,
      existingShipment.currentStep,
      parsed.data.action
    );
    if (!transitionCheck.ok) {
      return NextResponse.json(
        { error: transitionCheck.error },
        { status: 409 }
      );
    }

    let normalizedProofPhotoUrl: string | undefined;
    if (parsed.data.action === "DELIVERED") {
      const photoCheck = validateAndNormalizeProofPhoto(parsed.data.proofPhoto);
      if (!photoCheck.ok) {
        return NextResponse.json(
          { error: photoCheck.error },
          { status: 400 }
        );
      }
      normalizedProofPhotoUrl = photoCheck.dataUri;
    }

    const totalSteps = stageProgress.totalSteps;
    const updatePayload = buildActionUpdate({
      action: parsed.data.action,
      currentStep: existingShipment.currentStep,
      totalSteps,
      originCity: existingShipment.originCity,
      destCity: existingShipment.destCity,
      courierName: courier.name,
      existingReceiverNotes: existingShipment.receiverNotes,
      inputLocation: parsed.data.location,
      inputNotes: parsed.data.notes,
    });

    const isClaimAction =
      parsed.data.action === "PICKUP" ||
      parsed.data.action === "OUT_FOR_DELIVERY" ||
      parsed.data.action === "DELIVERED";

    const result = await prisma.$transaction(async (tx) => {
      // Atomic claim guard: only succeeds if shipment is still unassigned or already owned by this courier
      const updatedCount = await tx.shipment.updateMany({
        where: {
          id: existingShipment.id,
          tenantId: courier.tenantId,
          status: { not: ShipmentStatus.DELIVERED },
          OR: [{ courierId: null }, { courierId: courier.id }],
        },
        data: {
          status: updatePayload.nextStatus,
          ...(isClaimAction
            ? {
                courierId: existingShipment.courierId ?? courier.id,
                currentStep: updatePayload.nextStep,
              }
            : {}),
          ...(updatePayload.deliveredAt
            ? { deliveredAt: updatePayload.deliveredAt }
            : {}),
          ...(updatePayload.receiverNotes !== undefined
            ? { receiverNotes: updatePayload.receiverNotes }
            : {}),
          ...(normalizedProofPhotoUrl !== undefined
            ? { proofPhotoUrl: normalizedProofPhotoUrl }
            : {}),
        },
      });

      if (updatedCount.count === 0) {
        throw new ScanClaimConflictError(
          "Paket ini sudah diklaim oleh kurir lain atau telah selesai."
        );
      }

      const shipment = await tx.shipment.findUniqueOrThrow({
        where: { id: existingShipment.id },
        select: {
          id: true,
          trackingNumber: true,
          status: true,
          currentStep: true,
          courierId: true,
          deliveredAt: true,
          proofPhotoUrl: true,
          receiverNotes: true,
          updatedAt: true,
        },
      });

      const trackingLog = await tx.trackingLog.create({
        data: {
          shipmentId: existingShipment.id,
          status: updatePayload.nextStatus,
          location: updatePayload.location,
          description: updatePayload.description,
        },
        select: {
          id: true,
          status: true,
          location: true,
          description: true,
          createdAt: true,
        },
      });

      return { shipment, trackingLog };
    });

    const availableActions = getAvailableMobileScanActions(
      result.shipment.status,
      result.shipment.currentStep,
      true
    );

    const wasNewlyClaimed =
      isClaimAction && existingShipment.courierId === null;

    return NextResponse.json(
      {
        message: wasNewlyClaimed
          ? `Paket ${result.shipment.trackingNumber} berhasil diklaim dan status diperbarui.`
          : `Status paket ${result.shipment.trackingNumber} berhasil diperbarui.`,
        shipment: result.shipment,
        trackingLog: result.trackingLog,
        availableActions,
      },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof ScanClaimConflictError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    console.error("Mobile scan update API error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat menyimpan pembaruan scan QR." },
      { status: 500 }
    );
  }
}
