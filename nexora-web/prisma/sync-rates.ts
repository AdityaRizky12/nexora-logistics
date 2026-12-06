import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { ensureDefaultRatesForTenant } from "../src/lib/default-shipping-rates";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});

const prisma = new PrismaClient({ adapter });

async function main() {
  const beforeUsers = await prisma.user.count();
  const beforeShipments = await prisma.shipment.count();
  const andi = await prisma.user.findUnique({
    where: { email: "andi@gmail.com" },
    select: {
      id: true,
      email: true,
      role: true,
      status: true,
      tenantId: true,
    },
  });

  const tenants = await prisma.tenant.findMany({
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      name: true,
      slug: true,
      codePrefix: true,
      isActive: true,
    },
  });

  console.log("TENANTS_FOUND:", tenants.length);
  for (const tenant of tenants) {
    const isNsc =
      tenant.codePrefix.toUpperCase() === "NSC" ||
      tenant.slug === "nusantara-cargo";
    const result = await ensureDefaultRatesForTenant(prisma, tenant.id, {
      priceMultiplier: isNsc ? 0.9 : 1,
    });
    const totalNow = await prisma.pricingRule.count({
      where: { tenantId: tenant.id },
    });
    console.log(
      JSON.stringify({
        tenant: tenant.name,
        code: tenant.codePrefix,
        active: tenant.isActive,
        multiplier: isNsc ? 0.9 : 1,
        inserted: result.insertedCount,
        existingBefore: result.existingCount,
        totalNow,
      })
    );
  }

  const jktSolo = await prisma.pricingRule.findMany({
    where: { originCity: "Jakarta", destCity: "Solo" },
    include: { tenant: { select: { codePrefix: true, name: true } } },
    orderBy: { tenant: { codePrefix: "asc" } },
  });
  console.log(
    "JAKARTA_TO_SOLO:",
    JSON.stringify(
      jktSolo.map((r) => ({
        code: r.tenant.codePrefix,
        mode: r.transportMode,
        basePrice: Number(r.basePrice),
        pricePerKg: Number(r.pricePerKg),
        estDays: r.estDays,
      }))
    )
  );

  const jktMks = await prisma.pricingRule.findMany({
    where: { originCity: "Jakarta", destCity: "Makassar" },
    include: { tenant: { select: { codePrefix: true } } },
    orderBy: [{ tenant: { codePrefix: "asc" } }, { transportMode: "asc" }],
  });
  console.log(
    "JAKARTA_TO_MAKASSAR:",
    JSON.stringify(
      jktMks.map((r) => ({
        code: r.tenant.codePrefix,
        mode: r.transportMode,
        basePrice: Number(r.basePrice),
        pricePerKg: Number(r.pricePerKg),
        estDays: r.estDays,
      }))
    )
  );

  const afterUsers = await prisma.user.count();
  const afterShipments = await prisma.shipment.count();
  console.log(
    "PRESERVED_CHECK:",
    JSON.stringify({
      beforeUsers,
      afterUsers,
      beforeShipments,
      afterShipments,
      andi,
    })
  );
}

main()
  .catch((error) => {
    console.error("Failed to sync tenant shipping rates:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
