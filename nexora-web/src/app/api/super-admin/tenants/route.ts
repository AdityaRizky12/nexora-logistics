import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";
import { AccountStatus, Role } from "@/generated/prisma/enums";
import { ensureDefaultRatesForTenant } from "@/lib/default-shipping-rates";
import { prisma } from "@/lib/prisma";
import { getSuperAdminSession } from "@/lib/super-admin-auth";

const initialAdminSchema = z.object({
  name: z.string().trim().min(2, "Nama admin minimal 2 karakter.").max(100),
  email: z.string().trim().email("Format email admin tidak valid."),
  password: z
    .string()
    .min(6, "Password admin minimal 6 karakter.")
    .max(100),
});

const createTenantSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, "Nama perusahaan minimal 3 karakter.")
    .max(100, "Nama perusahaan maksimal 100 karakter."),
  codePrefix: z
    .string()
    .trim()
    .toUpperCase()
    .regex(
      /^[A-Z0-9]{2,6}$/,
      "Kode prefix harus 2–6 karakter huruf kapital/angka (contoh: NXR, KLT)."
    ),
  priceMultiplier: z.coerce
    .number()
    .min(0.5, "Pengali tarif minimal 0.5 (-50%).")
    .max(2.0, "Pengali tarif maksimal 2.0 (+100%).")
    .optional(),
  admin: initialAdminSchema.optional().nullable(),
});

function toSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function POST(request: Request) {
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

    const body = await request.json().catch(() => null);
    const parsed = createTenantSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Data perusahaan tidak valid.",
        },
        { status: 400 }
      );
    }

    const { name, codePrefix, admin, priceMultiplier: rawMultiplier } =
      parsed.data;
    const priceMultiplier = rawMultiplier ?? 1.0;
    const baseSlug = toSlug(name) || codePrefix.toLowerCase();

    const existingPrefix = await prisma.tenant.findFirst({
      where: {
        codePrefix: {
          equals: codePrefix,
          mode: "insensitive",
        },
      },
      select: { id: true },
    });

    if (existingPrefix) {
      return NextResponse.json(
        {
          error: `Kode prefix "${codePrefix}" sudah digunakan oleh perusahaan lain.`,
        },
        { status: 409 }
      );
    }

    const existingSlug = await prisma.tenant.findUnique({
      where: { slug: baseSlug },
      select: { id: true },
    });

    const slug = existingSlug
      ? `${baseSlug}-${codePrefix.toLowerCase()}`
      : baseSlug;

    const slugCollision = existingSlug
      ? await prisma.tenant.findUnique({
          where: { slug },
          select: { id: true },
        })
      : null;

    if (slugCollision) {
      return NextResponse.json(
        { error: "Nama perusahaan sudah terdaftar di platform." },
        { status: 409 }
      );
    }

    const normalizedAdminEmail = admin ? admin.email.toLowerCase() : null;
    if (normalizedAdminEmail) {
      const existingEmail = await prisma.user.findUnique({
        where: { email: normalizedAdminEmail },
        select: { id: true },
      });
      if (existingEmail) {
        return NextResponse.json(
          { error: `Email "${normalizedAdminEmail}" sudah terdaftar.` },
          { status: 409 }
        );
      }
    }

    const passwordHash = admin
      ? await bcrypt.hash(admin.password, 10)
      : null;

    const created = await prisma.$transaction(
      async (tx) => {
        const tenant = await tx.tenant.create({
          data: {
            name,
            slug,
            codePrefix,
            isActive: true,
          },
          select: {
            id: true,
            name: true,
            slug: true,
            codePrefix: true,
            isActive: true,
            createdAt: true,
          },
        });

        await ensureDefaultRatesForTenant(tx, tenant.id, {
          priceMultiplier,
        });

        const createdAdmin =
          admin && normalizedAdminEmail && passwordHash
            ? await tx.user.create({
                data: {
                  name: admin.name,
                  email: normalizedAdminEmail,
                  passwordHash,
                  role: Role.ADMIN,
                  status: AccountStatus.ACTIVE,
                  tenantId: tenant.id,
                },
                select: {
                  id: true,
                  name: true,
                  email: true,
                  role: true,
                  status: true,
                },
              })
            : null;

        return { tenant, admin: createdAdmin };
      },
      { timeout: 15000 }
    );

    return NextResponse.json(
      {
        message: created.admin
          ? `Perusahaan ${created.tenant.name} (${created.tenant.codePrefix}) dan akun admin ${created.admin.email} berhasil dibuat.`
          : `Perusahaan ekspedisi ${created.tenant.name} (${created.tenant.codePrefix}) berhasil ditambahkan.`,
        tenant: created.tenant,
        admin: created.admin,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create tenant API error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat menambahkan perusahaan ekspedisi." },
      { status: 500 }
    );
  }
}
