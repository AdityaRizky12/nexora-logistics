import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";
import { AccountStatus, Role } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";

const mobileRegisterSchema = z.object({
  name: z.string().trim().min(2, "Nama lengkap minimal 2 karakter."),
  email: z.string().trim().email("Format email tidak valid."),
  password: z.string().min(6, "Password minimal 6 karakter."),
  phone: z.string().trim().min(8, "Nomor HP kurir minimal 8 digit."),
  tenantId: z.string().uuid("Pilih perusahaan ekspedisi yang valid."),
  vehicleInfo: z
    .string()
    .trim()
    .min(3, "Info kendaraan & plat nomor wajib diisi (contoh: Motor - B 4123 XYZ)."),
  licenseNumber: z
    .string()
    .trim()
    .min(5, "Nomor SIM wajib diisi (contoh: SIM-C-998123)."),
});

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Request body harus berupa JSON yang valid." },
        { status: 400 }
      );
    }

    const parsed = mobileRegisterSchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return NextResponse.json(
        {
          error: firstIssue?.message ?? "Data pendaftaran kurir tidak valid.",
          issues: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const email = data.email.toLowerCase();

    const [existingUser, selectedTenant] = await Promise.all([
      prisma.user.findUnique({
        where: { email },
        select: { id: true },
      }),
      prisma.tenant.findUnique({
        where: { id: data.tenantId },
        select: {
          id: true,
          name: true,
          codePrefix: true,
          isActive: true,
        },
      }),
    ]);

    if (existingUser) {
      return NextResponse.json(
        {
          error:
            "Email sudah terdaftar. Silakan gunakan email lain atau masuk.",
        },
        { status: 409 }
      );
    }

    if (!selectedTenant) {
      return NextResponse.json(
        { error: "Perusahaan ekspedisi tidak ditemukan." },
        { status: 404 }
      );
    }

    if (!selectedTenant.isActive) {
      return NextResponse.json(
        { error: "Perusahaan ekspedisi yang dipilih sedang nonaktif." },
        { status: 400 }
      );
    }

    const passwordHash = await bcrypt.hash(data.password, 10);

    const courier = await prisma.user.create({
      data: {
        name: data.name,
        email,
        passwordHash,
        phone: data.phone,
        role: Role.COURIER,
        status: AccountStatus.PENDING_APPROVAL,
        tenantId: selectedTenant.id,
        vehicleInfo: data.vehicleInfo,
        licenseNumber: data.licenseNumber,
        isAvailable: false,
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        status: true,
        tenantId: true,
        vehicleInfo: true,
        licenseNumber: true,
        isAvailable: true,
        createdAt: true,
      },
    });

    return NextResponse.json(
      {
        message:
          "Pendaftaran kurir berhasil. Akun Anda sedang menunggu verifikasi Super Admin.",
        user: {
          ...courier,
          tenant: {
            id: selectedTenant.id,
            name: selectedTenant.name,
            codePrefix: selectedTenant.codePrefix,
          },
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Mobile courier register API error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memproses pendaftaran kurir." },
      { status: 500 }
    );
  }
}
