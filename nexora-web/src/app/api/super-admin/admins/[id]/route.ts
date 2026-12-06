import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { AccountStatus, Role } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { getSuperAdminSession } from "@/lib/super-admin-auth";

const updateAdminStatusSchema = z.object({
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
    const parsed = updateAdminStatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Status akun admin tidak valid." },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({
      where: { id },
      select: { id: true, name: true, email: true, role: true },
    });

    if (!existing || existing.role !== Role.ADMIN) {
      return NextResponse.json(
        { error: "Akun admin ekspedisi tidak ditemukan." },
        { status: 404 }
      );
    }

    const admin = await prisma.user.update({
      where: { id },
      data: { status: parsed.data.status },
      select: {
        id: true,
        name: true,
        email: true,
        status: true,
      },
    });

    return NextResponse.json(
      {
        message:
          admin.status === AccountStatus.ACTIVE
            ? `Akun admin ${admin.name} berhasil diaktifkan.`
            : `Akun admin ${admin.name} dinonaktifkan.`,
        admin,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Update admin status API error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memperbarui status akun admin." },
      { status: 500 }
    );
  }
}
