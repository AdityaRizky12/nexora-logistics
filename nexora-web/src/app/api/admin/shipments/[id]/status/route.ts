import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { AccountStatus, Role, ShipmentStatus } from "@/generated/prisma/enums";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getTotalStepsForMode } from "@/lib/shipment-stages";

const updateStatusSchema = z.object({
  status: z.enum([
    ShipmentStatus.PICKED_UP,
    ShipmentStatus.IN_TRANSIT,
    ShipmentStatus.ISSUE,
  ]),
  step: z.preprocess(
    (val) => (val === null || val === undefined || val === "" ? undefined : val),
    z.coerce.number().int().positive().optional()
  ),
  location: z
    .string()
    .trim()
    .min(2, "Lokasi aktivitas wajib diisi (minimal 2 karakter)."),
  description: z
    .string()
    .trim()
    .min(3, "Keterangan aktivitas wajib diisi (minimal 3 karakter)."),
});

export async function PATCH(
  request: NextRequest,
  context: RouteContext<"/api/admin/shipments/[id]/status">
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Silakan masuk terlebih dahulu." },
        { status: 401 }
      );
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        role: true,
        status: true,
        tenantId: true,
      },
    });

    if (
      !dbUser ||
      dbUser.status !== AccountStatus.ACTIVE ||
      (dbUser.role !== Role.ADMIN && dbUser.role !== Role.SUPER_ADMIN)
    ) {
      return NextResponse.json(
        {
          error:
            "Akses ditolak. Hanya Admin atau Super Admin aktif yang dapat memperbarui status.",
        },
        { status: 403 }
      );
    }

    if (!dbUser.tenantId) {
      return NextResponse.json(
        { error: "Akun Anda tidak terikat pada tenant ekspedisi mana pun." },
        { status: 403 }
      );
    }

    const { id } = await context.params;

    const body = await request.json().catch(() => null);
    const parsed = updateStatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Data pembaruan status tidak valid.",
        },
        { status: 400 }
      );
    }

    const existingShipment = await prisma.shipment.findFirst({
      where: {
        id,
        tenantId: dbUser.tenantId,
      },
      select: {
        id: true,
        trackingNumber: true,
        status: true,
        transportMode: true,
        currentStep: true,
        tenantId: true,
      },
    });

    if (!existingShipment) {
      return NextResponse.json(
        { error: "Pengiriman tidak ditemukan pada ekspedisi Anda." },
        { status: 404 }
      );
    }

    if (existingShipment.status === ShipmentStatus.DELIVERED) {
      return NextResponse.json(
        {
          error:
            "Pengiriman telah berstatus DELIVERED dan diselesaikan oleh kurir.",
        },
        { status: 400 }
      );
    }

    const { status, step, location, description } = parsed.data;
    const totalSteps = getTotalStepsForMode(existingShipment.transportMode);

    if (status !== ShipmentStatus.ISSUE) {
      const expectedStep = existingShipment.currentStep + 1;

      if (existingShipment.currentStep >= totalSteps) {
        return NextResponse.json(
          {
            error:
              "Seluruh tahapan operasional Hub telah selesai. Hanya laporan kendala (ISSUE) yang dapat dikirim.",
          },
          { status: 400 }
        );
      }

      if (typeof step !== "number") {
        return NextResponse.json(
          {
            error: `Nomor tahapan (step) wajib disertakan. Tahap berikutnya yang harus dijalankan adalah tahap ${expectedStep}.`,
          },
          { status: 400 }
        );
      }

      if (step <= existingShipment.currentStep) {
        return NextResponse.json(
          {
            error: `Tahap ${step} sudah diselesaikan sebelumnya dan tidak dapat diulang.`,
          },
          { status: 400 }
        );
      }

      if (step !== expectedStep) {
        return NextResponse.json(
          {
            error: `Tahap tidak boleh melompat. Selesaikan tahap ${expectedStep} terlebih dahulu.`,
          },
          { status: 400 }
        );
      }
    }

    const result = await prisma.$transaction(async (tx) => {
      const shipment = await tx.shipment.update({
        where: { id: existingShipment.id },
        data:
          status === ShipmentStatus.ISSUE
            ? { status }
            : { status, currentStep: step },
        select: {
          id: true,
          trackingNumber: true,
          status: true,
          currentStep: true,
          updatedAt: true,
        },
      });

      const trackingLog = await tx.trackingLog.create({
        data: {
          shipmentId: existingShipment.id,
          status,
          location,
          description,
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

    return NextResponse.json(
      {
        message:
          status === ShipmentStatus.ISSUE
            ? `Kendala pengiriman resi ${result.shipment.trackingNumber} berhasil dicatat.`
            : `Tahap ${result.shipment.currentStep} resi ${result.shipment.trackingNumber} berhasil disimpan (${status}).`,
        shipment: result.shipment,
        trackingLog: result.trackingLog,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Update shipment status API error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memperbarui status pengiriman." },
      { status: 500 }
    );
  }
}
