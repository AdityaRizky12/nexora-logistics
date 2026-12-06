import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";
import { AccountStatus, Role } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";

const baseFields = {
  name: z.string().trim().min(2, "Nama minimal 2 karakter."),
  email: z.string().trim().email("Format email tidak valid."),
  password: z.string().min(6, "Password minimal 6 karakter."),
  phone: z
    .string()
    .trim()
    .min(8, "Nomor HP minimal 8 digit.")
    .optional()
    .or(z.literal("")),
};

const registerSchema = z.discriminatedUnion("role", [
  z.object({
    role: z.literal("CUSTOMER"),
    ...baseFields,
  }),
  z.object({
    role: z.literal("COURIER"),
    ...baseFields,
    phone: z.string().trim().min(8, "Nomor HP kurir minimal 8 digit."),
    tenantId: z.string().uuid("Pilih perusahaan logistik yang valid."),
    vehicleInfo: z
      .string()
      .trim()
      .min(3, "Info kendaraan wajib diisi (contoh: Motor - B 4123 XYZ)."),
    licenseNumber: z
      .string()
      .trim()
      .min(5, "Nomor SIM wajib diisi (contoh: SIM-C-998123)."),
  }),
]);

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Request body harus berupa JSON yang valid." },
        { status: 400 }
      );
    }

    const normalizedBody = {
      ...body,
      role: (body as Record<string, unknown>).role ?? "CUSTOMER",
    };

    const parsed = registerSchema.safeParse(normalizedBody);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return NextResponse.json(
        {
          error: firstIssue?.message ?? "Data pendaftaran tidak valid.",
          issues: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const email = data.email.toLowerCase();

    const existingUser = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: "Email sudah terdaftar. Silakan gunakan email lain atau login." },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(data.password, 10);

    if (data.role === "CUSTOMER") {
      const defaultTenant = await prisma.tenant.findUnique({
        where: { slug: "nexora-express" },
        select: { id: true, isActive: true },
      });

      if (!defaultTenant || !defaultTenant.isActive) {
        return NextResponse.json(
          {
            error:
              "Tenant default (nexora-express) tidak tersedia. Hubungi administrator.",
          },
          { status: 500 }
        );
      }

      const user = await prisma.user.create({
        data: {
          name: data.name,
          email,
          passwordHash,
          phone: data.phone || null,
          role: Role.CUSTOMER,
          status: AccountStatus.ACTIVE,
          tenantId: defaultTenant.id,
        },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          role: true,
          status: true,
          tenantId: true,
          createdAt: true,
        },
      });

      return NextResponse.json(
        {
          message: "Pendaftaran akun customer berhasil. Silakan masuk.",
          user,
        },
        { status: 201 }
      );
    }

    const selectedTenant = await prisma.tenant.findUnique({
      where: { id: data.tenantId },
      select: { id: true, isActive: true },
    });

    if (!selectedTenant || !selectedTenant.isActive) {
      return NextResponse.json(
        { error: "Perusahaan logistik yang dipilih tidak valid atau nonaktif." },
        { status: 400 }
      );
    }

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
        createdAt: true,
      },
    });

    return NextResponse.json(
      {
        message:
          "Pendaftaran mitra kurir berhasil. Akun Anda sedang menunggu konfirmasi dari Super Admin.",
        user: courier,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Registration error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memproses pendaftaran." },
      { status: 500 }
    );
  }
}
