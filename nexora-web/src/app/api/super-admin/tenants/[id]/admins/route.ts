import bcrypt from "bcryptjs";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { AccountStatus, Role } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { getSuperAdminSession } from "@/lib/super-admin-auth";

const createTenantAdminSchema = z.object({
  name: z.string().trim().min(2, "Nama admin minimal 2 karakter.").max(100),
  email: z.string().trim().email("Format email tidak valid."),
  password: z.string().min(6, "Password minimal 6 karakter.").max(100),
  phone: z
    .string()
    .trim()
    .min(8, "Nomor HP minimal 8 digit.")
    .optional()
    .or(z.literal("")),
});

export async function POST(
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

    const { id: tenantId } = await context.params;

    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { id: true, name: true, codePrefix: true },
    });

    if (!tenant) {
      return NextResponse.json(
        { error: "Perusahaan ekspedisi tidak ditemukan." },
        { status: 404 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = createTenantAdminSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Data akun admin tidak valid.",
        },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const existingUser = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: `Email "${email}" sudah terdaftar pada sistem.` },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 10);

    const admin = await prisma.user.create({
      data: {
        name: parsed.data.name,
        email,
        passwordHash,
        phone: parsed.data.phone || null,
        role: Role.ADMIN,
        status: AccountStatus.ACTIVE,
        tenantId: tenant.id,
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        status: true,
        tenantId: true,
      },
    });

    return NextResponse.json(
      {
        message: `Akun admin ${admin.email} berhasil ditambahkan untuk ${tenant.name}.`,
        admin,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create tenant admin API error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat membuat akun admin tenant." },
      { status: 500 }
    );
  }
}
