import { NextResponse } from "next/server";
import { z } from "zod";
import {
  AccountStatus,
  Role,
  ShipmentStatus,
  TransportMode,
} from "@/generated/prisma/enums";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { TRANSPORT_MODE_META } from "@/lib/shipment-status";

const createShipmentSchema = z.object({
  tenantId: z.string().uuid("Pilih perusahaan logistik yang valid."),
  senderName: z.string().trim().min(2, "Nama pengirim minimal 2 karakter."),
  senderPhone: z.string().trim().min(8, "Nomor HP pengirim minimal 8 digit."),
  originCity: z.string().trim().min(2, "Kota asal wajib dipilih."),
  senderAddress: z
    .string()
    .trim()
    .min(5, "Alamat lengkap penjemputan wajib diisi."),
  receiverName: z.string().trim().min(2, "Nama penerima minimal 2 karakter."),
  receiverPhone: z
    .string()
    .trim()
    .min(8, "Nomor HP penerima minimal 8 digit."),
  destCity: z.string().trim().min(2, "Kota tujuan wajib dipilih."),
  receiverAddress: z
    .string()
    .trim()
    .min(5, "Alamat lengkap tujuan wajib diisi."),
  packageDesc: z
    .string()
    .trim()
    .min(3, "Deskripsi isi paket minimal 3 karakter."),
  weightKg: z.coerce
    .number()
    .positive("Berat paket harus lebih dari 0 kg.")
    .max(10000, "Berat maksimal per resi adalah 10.000 kg."),
  transportMode: z.nativeEnum(TransportMode).default(TransportMode.LAND),
});

function getJakartaDatePrefix(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
    .format(new Date())
    .replace(/-/g, "");
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "P2002"
  );
}

export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json(
        { error: "Silakan masuk terlebih dahulu." },
        { status: 401 }
      );
    }

    if (
      session.user.role !== Role.CUSTOMER ||
      session.user.status !== AccountStatus.ACTIVE
    ) {
      return NextResponse.json(
        { error: "Hanya akun Customer aktif yang dapat membuat pengiriman." },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = createShipmentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Data pengiriman tidak valid.",
        },
        { status: 400 }
      );
    }

    const data = parsed.data;

    if (data.originCity.toLowerCase() === data.destCity.toLowerCase()) {
      return NextResponse.json(
        { error: "Kota asal dan kota tujuan tidak boleh sama." },
        { status: 400 }
      );
    }

    const tenant = await prisma.tenant.findUnique({
      where: { id: data.tenantId },
      select: { id: true, name: true, codePrefix: true, isActive: true },
    });

    if (!tenant || !tenant.isActive) {
      return NextResponse.json(
        { error: "Perusahaan logistik tidak ditemukan atau nonaktif." },
        { status: 400 }
      );
    }

    const pricingRule = await prisma.pricingRule.findUnique({
      where: {
        tenantId_originCity_destCity_transportMode: {
          tenantId: tenant.id,
          originCity: data.originCity,
          destCity: data.destCity,
          transportMode: data.transportMode,
        },
      },
      select: {
        basePrice: true,
        pricePerKg: true,
        estDays: true,
      },
    });

    if (!pricingRule) {
      const modeLabel = TRANSPORT_MODE_META[data.transportMode].label;
      return NextResponse.json(
        {
          error: `Aturan tarif untuk rute ${data.originCity} → ${data.destCity} dengan moda ${modeLabel} pada ${tenant.name} belum tersedia.`,
        },
        { status: 400 }
      );
    }

    const weightRounded = Math.round(data.weightKg * 100) / 100;
    const computedCost = Math.round(
      Number(pricingRule.basePrice) +
        weightRounded * Number(pricingRule.pricePerKg)
    );
    const estimatedAt = new Date(
      Date.now() + pricingRule.estDays * 24 * 60 * 60 * 1000
    );

    const datePart = getJakartaDatePrefix();
    const prefix = `${tenant.codePrefix}-${datePart}-`;

    for (let attempt = 0; attempt < 4; attempt++) {
      const latestShipment = await prisma.shipment.findFirst({
        where: {
          trackingNumber: {
            startsWith: prefix,
          },
        },
        orderBy: {
          trackingNumber: "desc",
        },
        select: {
          trackingNumber: true,
        },
      });

      let nextSequence = 1;
      if (latestShipment) {
        const suffix = latestShipment.trackingNumber.slice(prefix.length);
        const parsedSeq = Number.parseInt(suffix, 10);
        if (Number.isFinite(parsedSeq) && parsedSeq >= 1) {
          nextSequence = parsedSeq + 1 + attempt;
        }
      } else if (attempt > 0) {
        nextSequence = 1 + attempt;
      }

      const trackingNumber = `${prefix}${String(nextSequence).padStart(
        3,
        "0"
      )}`;

      try {
        const created = await prisma.$transaction(async (tx) => {
          const shipment = await tx.shipment.create({
            data: {
              trackingNumber,
              tenantId: tenant.id,
              customerId: session.user.id,
              senderName: data.senderName,
              senderPhone: data.senderPhone,
              originCity: data.originCity,
              senderAddress: data.senderAddress,
              receiverName: data.receiverName,
              receiverPhone: data.receiverPhone,
              destCity: data.destCity,
              receiverAddress: data.receiverAddress,
              packageDesc: data.packageDesc,
              weightKg: weightRounded.toFixed(2),
              shippingCost: computedCost.toFixed(2),
              transportMode: data.transportMode,
              status: ShipmentStatus.PENDING,
              estimatedAt,
            },
            select: {
              id: true,
              trackingNumber: true,
              status: true,
              transportMode: true,
              shippingCost: true,
              estimatedAt: true,
            },
          });

          await tx.trackingLog.create({
            data: {
              shipmentId: shipment.id,
              status: ShipmentStatus.PENDING,
              location: data.originCity,
              description: "Pesanan pengiriman dibuat oleh pengirim",
            },
          });

          return shipment;
        });

        return NextResponse.json(
          {
            message: "Pengiriman berhasil dibuat.",
            shipment: {
              id: created.id,
              trackingNumber: created.trackingNumber,
              status: created.status,
              transportMode: created.transportMode,
              shippingCost: Number(created.shippingCost),
              estimatedAt: created.estimatedAt?.toISOString() ?? null,
            },
          },
          { status: 201 }
        );
      } catch (error) {
        if (isUniqueConstraintError(error) && attempt < 3) {
          continue;
        }
        throw error;
      }
    }

    return NextResponse.json(
      { error: "Gagal menghasilkan nomor resi unik. Silakan coba lagi." },
      { status: 500 }
    );
  } catch (error) {
    console.error("Create shipment API error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat membuat pengiriman." },
      { status: 500 }
    );
  }
}
