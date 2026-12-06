import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ensureDefaultRatesForTenant } from "@/lib/default-shipping-rates";
import { prisma } from "@/lib/prisma";
import { getSuperAdminSession } from "@/lib/super-admin-auth";

const updateTenantSchema = z
  .object({
    isActive: z.boolean().optional(),
    name: z
      .string()
      .trim()
      .min(3, "Nama perusahaan minimal 3 karakter.")
      .max(100, "Nama perusahaan maksimal 100 karakter.")
      .optional(),
    priceMultiplier: z.coerce
      .number()
      .min(0.5, "Pengali tarif minimal 0.5 (-50%).")
      .max(2.0, "Pengali tarif maksimal 2.0 (+100%).")
      .optional(),
  })
  .refine(
    (data) =>
      data.isActive !== undefined ||
      data.name !== undefined ||
      data.priceMultiplier !== undefined,
    "Minimal satu data perusahaan harus diperbarui."
  );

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
    const parsed = updateTenantSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            "Data pembaruan perusahaan tidak valid.",
        },
        { status: 400 }
      );
    }

    const existing = await prisma.tenant.findUnique({
      where: { id },
      select: { id: true, name: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Perusahaan ekspedisi tidak ditemukan." },
        { status: 404 }
      );
    }

    const updateData: { isActive?: boolean; name?: string } = {};
    if (parsed.data.isActive !== undefined) {
      updateData.isActive = parsed.data.isActive;
    }
    if (parsed.data.name !== undefined) {
      updateData.name = parsed.data.name;
    }

    const { tenant, rateResult } = await prisma.$transaction(
      async (tx) => {
        const updatedTenant =
          Object.keys(updateData).length > 0
            ? await tx.tenant.update({
                where: { id },
                data: updateData,
                select: {
                  id: true,
                  name: true,
                  slug: true,
                  codePrefix: true,
                  isActive: true,
                },
              })
            : await tx.tenant.findUniqueOrThrow({
                where: { id },
                select: {
                  id: true,
                  name: true,
                  slug: true,
                  codePrefix: true,
                  isActive: true,
                },
              });

        const updatedRates =
          parsed.data.priceMultiplier !== undefined
            ? await ensureDefaultRatesForTenant(tx, id, {
                priceMultiplier: parsed.data.priceMultiplier,
                overwriteExisting: true,
              })
            : null;

        return { tenant: updatedTenant, rateResult: updatedRates };
      },
      { timeout: 15000 }
    );

    let message = `Perubahan pada ${tenant.name} berhasil disimpan.`;
    if (rateResult) {
      const pct = Math.round((parsed.data.priceMultiplier! - 1) * 100);
      const pctLabel = pct > 0 ? `+${pct}%` : `${pct}%`;
      message = `Data dan skema tarif (${pctLabel}) untuk ${tenant.name} berhasil diperbarui (${rateResult.updatedCount + rateResult.insertedCount} rute).`;
    } else if (
      parsed.data.isActive !== undefined &&
      parsed.data.name === undefined
    ) {
      message = tenant.isActive
        ? `${tenant.name} berhasil diaktifkan.`
        : `${tenant.name} dinonaktifkan.`;
    }

    return NextResponse.json(
      {
        message,
        tenant,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Update tenant API error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memperbarui perusahaan ekspedisi." },
      { status: 500 }
    );
  }
}
