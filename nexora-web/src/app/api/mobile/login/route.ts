import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";
import { AccountStatus, Role } from "@/generated/prisma/enums";
import { signMobileToken } from "@/lib/mobile-jwt";
import { prisma } from "@/lib/prisma";

const mobileLoginSchema = z.object({
  email: z.string().trim().email("Format email tidak valid."),
  password: z.string().min(1, "Password wajib diisi."),
});

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = mobileLoginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Email dan password wajib diisi.",
        },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        name: true,
        email: true,
        passwordHash: true,
        phone: true,
        role: true,
        status: true,
        tenantId: true,
        vehicleInfo: true,
        licenseNumber: true,
        isAvailable: true,
        tenant: {
          select: {
            id: true,
            name: true,
            slug: true,
            codePrefix: true,
            isActive: true,
          },
        },
      },
    });

    if (!user) {
      return NextResponse.json(
        { error: "Email atau password salah." },
        { status: 401 }
      );
    }

    const isPasswordValid = await bcrypt.compare(
      parsed.data.password,
      user.passwordHash
    );
    if (!isPasswordValid) {
      return NextResponse.json(
        { error: "Email atau password salah." },
        { status: 401 }
      );
    }

    if (user.role !== Role.COURIER) {
      return NextResponse.json(
        { error: "Akses ditolak. Aplikasi mobile hanya untuk akun Kurir." },
        { status: 403 }
      );
    }

    if (user.status === AccountStatus.PENDING_APPROVAL) {
      return NextResponse.json(
        { error: "Akun kurir Anda sedang menunggu konfirmasi dari Super Admin." },
        { status: 403 }
      );
    }

    if (user.status === AccountStatus.REJECTED) {
      return NextResponse.json(
        { error: "Pendaftaran akun Anda ditolak." },
        { status: 403 }
      );
    }

    if (!user.tenantId || !user.tenant || !user.tenant.isActive) {
      return NextResponse.json(
        {
          error:
            "Perusahaan ekspedisi Anda sedang nonaktif atau belum terhubung.",
        },
        { status: 403 }
      );
    }

    const token = await signMobileToken({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      tenantId: user.tenantId,
      status: user.status,
    });

    return NextResponse.json(
      {
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          role: user.role,
          status: user.status,
          tenantId: user.tenantId,
          tenant: {
            id: user.tenant.id,
            name: user.tenant.name,
            slug: user.tenant.slug,
            codePrefix: user.tenant.codePrefix,
          },
          vehicleInfo: user.vehicleInfo,
          licenseNumber: user.licenseNumber,
          isAvailable: user.isAvailable,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Mobile login error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memproses login kurir." },
      { status: 500 }
    );
  }
}
