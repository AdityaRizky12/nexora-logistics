import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { AccountStatus, Role } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { getSuperAdminSession } from "@/lib/super-admin-auth";

const updateCourierStatusSchema = z.object({
  status: z.enum([AccountStatus.ACTIVE, AccountStatus.REJECTED]),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await getSuperAdminSession();
    if (!authResult.ok) {
      if (authResult.reason === "UNAUTHENTICATED") {
        return NextResponse.json(
          { error: "Silakan masuk terlebih dahulu." },
          { status: 401 }
        );
      }
      return NextResponse.json(
        { error: "Akses ditolak. Khusus Super Admin." },
        { status: 403 }
      );
    }

    const { id } = await context.params;

    const body = await request.json().catch(() => null);
    const parsed = updateCourierStatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Status verifikasi kurir tidak valid." },
        { status: 400 }
      );
    }

    const existingCourier = await prisma.user.findFirst({
      where: {
        id,
        role: Role.COURIER,
      },
      select: {
        id: true,
        name: true,
        tenantId: true,
      },
    });

    if (!existingCourier) {
      return NextResponse.json(
        { error: "Akun kurir tidak ditemukan." },
        { status: 404 }
      );
    }

    const nextStatus = parsed.data.status;
    const updatedCourier = await prisma.user.update({
      where: { id: existingCourier.id },
      data: {
        status: nextStatus,
        isAvailable: nextStatus === AccountStatus.ACTIVE,
      },
      select: {
        id: true,
        name: true,
        email: true,
        status: true,
        isAvailable: true,
        tenantId: true,
      },
    });

    return NextResponse.json(
      {
        message:
          nextStatus === AccountStatus.ACTIVE
            ? `Kurir ${updatedCourier.name} disetujui dan siap ditugaskan.`
            : `Kurir ${updatedCourier.name} dinonaktifkan.`,
        courier: updatedCourier,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Verify courier API error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memproses verifikasi kurir." },
      { status: 500 }
    );
  }
}
