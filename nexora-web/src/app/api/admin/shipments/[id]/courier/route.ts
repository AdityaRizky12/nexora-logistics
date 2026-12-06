import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { AccountStatus, Role } from "@/generated/prisma/enums";
import { getAdminSession } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

const assignCourierSchema = z.object({
  courierId: z.string().uuid("Pilih kurir yang valid."),
});

export async function PATCH(
  request: NextRequest,
  context: RouteContext<"/api/admin/shipments/[id]/courier">
) {
  try {
    const authResult = await getAdminSession();
    if (!authResult.ok) {
      if (authResult.reason === "UNAUTHENTICATED") {
        return NextResponse.json(
          { error: "Silakan masuk terlebih dahulu." },
          { status: 401 }
        );
      }
      return NextResponse.json(
        {
          error:
            "Akses ditolak. Hanya Admin Ekspedisi aktif yang dapat menugaskan kurir.",
        },
        { status: 403 }
      );
    }

    const { admin } = authResult;
    const { id } = await context.params;

    const body = await request.json().catch(() => null);
    const parsed = assignCourierSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Data kurir tidak valid.",
        },
        { status: 400 }
      );
    }

    const shipment = await prisma.shipment.findFirst({
      where: {
        id,
        tenantId: admin.tenantId,
      },
      select: {
        id: true,
        trackingNumber: true,
        status: true,
        tenantId: true,
      },
    });

    if (!shipment) {
      return NextResponse.json(
        { error: "Pengiriman tidak ditemukan pada ekspedisi Anda." },
        { status: 404 }
      );
    }

    const courier = await prisma.user.findFirst({
      where: {
        id: parsed.data.courierId,
        tenantId: admin.tenantId,
        role: Role.COURIER,
        status: AccountStatus.ACTIVE,
      },
      select: {
        id: true,
        name: true,
        phone: true,
        vehicleInfo: true,
      },
    });

    if (!courier) {
      return NextResponse.json(
        {
          error:
            "Kurir tidak valid, berstatus belum aktif, atau berasal dari ekspedisi lain.",
        },
        { status: 400 }
      );
    }

    // Assigning a courier only sets courierId and preserves current pickup/shipment status.
    const updated = await prisma.shipment.update({
      where: { id: shipment.id },
      data: { courierId: courier.id },
      select: {
        id: true,
        trackingNumber: true,
        status: true,
        courierId: true,
        courier: {
          select: {
            id: true,
            name: true,
            phone: true,
            vehicleInfo: true,
          },
        },
      },
    });

    return NextResponse.json(
      {
        message: `Kurir ${courier.name} berhasil ditugaskan.`,
        shipment: updated,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Assign courier API error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat menyimpan penugasan kurir." },
      { status: 500 }
    );
  }
}
