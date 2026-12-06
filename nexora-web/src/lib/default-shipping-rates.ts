import type { PrismaClient, TransportMode } from "../generated/prisma/client";

type Island =
  | "JAWA"
  | "SUMATRA"
  | "BALI_NUSRA"
  | "KALIMANTAN"
  | "SULAWESI"
  | "MALUKU_PAPUA";

interface CityDef {
  name: string;
  island: Island;
  isJabodetabek?: boolean;
}

export interface DefaultShippingRate {
  originCity: string;
  destCity: string;
  transportMode: TransportMode;
  basePrice: number;
  pricePerKg: number;
  estDays: number;
}

export interface EnsureRatesOptions {
  priceMultiplier?: number;
  overwriteExisting?: boolean;
}

export interface EnsureRatesResult {
  insertedCount: number;
  updatedCount: number;
  existingCount: number;
  totalCatalogCount: number;
}

export type RatePrismaClient = Pick<PrismaClient, "pricingRule">;

const INDONESIAN_CITIES: CityDef[] = [
  // Sumatra
  { name: "Banda Aceh", island: "SUMATRA" },
  { name: "Medan", island: "SUMATRA" },
  { name: "Pekanbaru", island: "SUMATRA" },
  { name: "Padang", island: "SUMATRA" },
  { name: "Jambi", island: "SUMATRA" },
  { name: "Palembang", island: "SUMATRA" },
  { name: "Bandar Lampung", island: "SUMATRA" },
  { name: "Batam", island: "SUMATRA" },
  // Jawa & Jabodetabek
  { name: "Jakarta", island: "JAWA", isJabodetabek: true },
  { name: "Bogor", island: "JAWA", isJabodetabek: true },
  { name: "Depok", island: "JAWA", isJabodetabek: true },
  { name: "Tangerang", island: "JAWA", isJabodetabek: true },
  { name: "Bekasi", island: "JAWA", isJabodetabek: true },
  { name: "Bandung", island: "JAWA" },
  { name: "Semarang", island: "JAWA" },
  { name: "Yogyakarta", island: "JAWA" },
  { name: "Solo", island: "JAWA" },
  { name: "Surabaya", island: "JAWA" },
  { name: "Malang", island: "JAWA" },
  // Bali & Nusa Tenggara
  { name: "Denpasar", island: "BALI_NUSRA" },
  { name: "Mataram", island: "BALI_NUSRA" },
  { name: "Kupang", island: "BALI_NUSRA" },
  // Kalimantan
  { name: "Pontianak", island: "KALIMANTAN" },
  { name: "Banjarmasin", island: "KALIMANTAN" },
  { name: "Balikpapan", island: "KALIMANTAN" },
  { name: "Samarinda", island: "KALIMANTAN" },
  // Sulawesi
  { name: "Makassar", island: "SULAWESI" },
  { name: "Manado", island: "SULAWESI" },
  { name: "Palu", island: "SULAWESI" },
  { name: "Kendari", island: "SULAWESI" },
  // Maluku & Papua
  { name: "Ambon", island: "MALUKU_PAPUA" },
  { name: "Jayapura", island: "MALUKU_PAPUA" },
];

const ISLAND_TIER: Record<Island, number> = {
  JAWA: 1,
  BALI_NUSRA: 2,
  SUMATRA: 2,
  KALIMANTAN: 3,
  SULAWESI: 4,
  MALUKU_PAPUA: 5,
};

interface ComputedRule {
  transportMode: TransportMode;
  basePrice: number;
  pricePerKg: number;
  estDays: number;
}

function computeRulesForRoute(origin: CityDef, dest: CityDef): ComputedRule[] {
  // Intra-island routes: LAND only
  if (origin.island === dest.island) {
    const pair = [origin.name, dest.name].sort().join("|");
    if (pair === "Bandung|Jakarta") {
      return [
        {
          transportMode: "LAND",
          basePrice: 15000,
          pricePerKg: 8000,
          estDays: 1,
        },
      ];
    }
    if (pair === "Jakarta|Surabaya") {
      return [
        {
          transportMode: "LAND",
          basePrice: 25000,
          pricePerKg: 14000,
          estDays: 2,
        },
      ];
    }

    if (origin.island === "JAWA") {
      if (origin.isJabodetabek && dest.isJabodetabek) {
        return [
          {
            transportMode: "LAND",
            basePrice: 10000,
            pricePerKg: 5000,
            estDays: 1,
          },
        ];
      }
      if (origin.isJabodetabek || dest.isJabodetabek) {
        const other = origin.isJabodetabek ? dest.name : origin.name;
        if (other === "Bandung") {
          return [
            {
              transportMode: "LAND",
              basePrice: 15000,
              pricePerKg: 8000,
              estDays: 1,
            },
          ];
        }
        if (other === "Semarang" || other === "Yogyakarta" || other === "Solo") {
          return [
            {
              transportMode: "LAND",
              basePrice: 20000,
              pricePerKg: 11000,
              estDays: 2,
            },
          ];
        }
        return [
          {
            transportMode: "LAND",
            basePrice: 25000,
            pricePerKg: 14000,
            estDays: 2,
          },
        ];
      }
      return [
        {
          transportMode: "LAND",
          basePrice: 18000,
          pricePerKg: 9500,
          estDays: 2,
        },
      ];
    }

    switch (origin.island) {
      case "SUMATRA":
        return [
          {
            transportMode: "LAND",
            basePrice: 22000,
            pricePerKg: 12000,
            estDays: 2,
          },
        ];
      case "BALI_NUSRA":
        return [
          {
            transportMode: "LAND",
            basePrice: 24000,
            pricePerKg: 13000,
            estDays: 2,
          },
        ];
      case "KALIMANTAN":
        return [
          {
            transportMode: "LAND",
            basePrice: 25000,
            pricePerKg: 14000,
            estDays: 3,
          },
        ];
      case "SULAWESI":
        return [
          {
            transportMode: "LAND",
            basePrice: 26000,
            pricePerKg: 15000,
            estDays: 3,
          },
        ];
      case "MALUKU_PAPUA":
        return [
          {
            transportMode: "LAND",
            basePrice: 38000,
            pricePerKg: 24000,
            estDays: 4,
          },
        ];
    }
  }

  // Inter-island routes: SEA (4-6 days, economical) + AIR (1-2 days, faster/premium)
  const islands = new Set([origin.island, dest.island]);
  const distanceSpan = Math.abs(
    ISLAND_TIER[origin.island] - ISLAND_TIER[dest.island]
  );

  if (islands.has("MALUKU_PAPUA")) {
    const hasJayapura = origin.name === "Jayapura" || dest.name === "Jayapura";
    return [
      {
        transportMode: "SEA",
        basePrice: hasJayapura ? 52000 : 45000,
        pricePerKg: hasJayapura ? 22000 : 19000,
        estDays: 6,
      },
      {
        transportMode: "AIR",
        basePrice: hasJayapura ? 110000 : 95000,
        pricePerKg: hasJayapura ? 58000 : 48000,
        estDays: 2,
      },
    ];
  }

  if (islands.has("SULAWESI") || islands.has("KALIMANTAN")) {
    const isFar =
      distanceSpan >= 2 || (islands.has("SUMATRA") && islands.has("SULAWESI"));
    return [
      {
        transportMode: "SEA",
        basePrice: isFar ? 38000 : 34000,
        pricePerKg: isFar ? 16000 : 14000,
        estDays: isFar ? 5 : 4,
      },
      {
        transportMode: "AIR",
        basePrice: isFar ? 82000 : 72000,
        pricePerKg: isFar ? 40000 : 34000,
        estDays: isFar ? 2 : 1,
      },
    ];
  }

  // Jawa <-> Sumatra, Jawa <-> Bali/Nusra, Sumatra <-> Bali/Nusra
  const isCrossSumatraBali =
    islands.has("SUMATRA") && islands.has("BALI_NUSRA");
  return [
    {
      transportMode: "SEA",
      basePrice: isCrossSumatraBali ? 34000 : 28000,
      pricePerKg: isCrossSumatraBali ? 14000 : 11000,
      estDays: isCrossSumatraBali ? 5 : 4,
    },
    {
      transportMode: "AIR",
      basePrice: isCrossSumatraBali ? 72000 : 58000,
      pricePerKg: isCrossSumatraBali ? 34000 : 26000,
      estDays: isCrossSumatraBali ? 2 : 1,
    },
  ];
}

function buildDefaultShippingRates(): DefaultShippingRate[] {
  const rates: DefaultShippingRate[] = [];
  for (const origin of INDONESIAN_CITIES) {
    for (const dest of INDONESIAN_CITIES) {
      if (origin.name === dest.name) continue;
      const rules = computeRulesForRoute(origin, dest);
      for (const rule of rules) {
        rates.push({
          originCity: origin.name,
          destCity: dest.name,
          transportMode: rule.transportMode,
          basePrice: rule.basePrice,
          pricePerKg: rule.pricePerKg,
          estDays: rule.estDays,
        });
      }
    }
  }
  return rates;
}

export const DEFAULT_SHIPPING_RATES: ReadonlyArray<DefaultShippingRate> =
  buildDefaultShippingRates();

export function roundRateToCleanMultiple(amount: number, step = 500): number {
  if (!Number.isFinite(amount) || amount <= 0) {
    return step;
  }
  return Math.max(step, Math.round(amount / step) * step);
}

function applyPriceMultiplier(amount: number, priceMultiplier: number): number {
  if (priceMultiplier === 1) {
    return amount;
  }
  return roundRateToCleanMultiple(amount * priceMultiplier, 500);
}

/**
 * Populates missing standard shipping routes/modes (`LAND`, `SEA`, `AIR`) for a tenant.
 * When `overwriteExisting` is true, existing catalog rules are recalculated against
 * `DEFAULT_SHIPPING_RATES * priceMultiplier` (rounded cleanly to Rp 500) without removing
 * custom routes or affecting existing shipments.
 */
export async function ensureDefaultRatesForTenant(
  txOrPrisma: RatePrismaClient,
  tenantId: string,
  options?: EnsureRatesOptions
): Promise<EnsureRatesResult> {
  const rawMultiplier = options?.priceMultiplier ?? 1;
  const priceMultiplier =
    Number.isFinite(rawMultiplier) && rawMultiplier > 0 ? rawMultiplier : 1;
  const overwriteExisting = Boolean(options?.overwriteExisting);

  const existing = await txOrPrisma.pricingRule.findMany({
    where: { tenantId },
    select: {
      originCity: true,
      destCity: true,
      transportMode: true,
    },
  });

  const existingKeys = new Set(
    existing.map(
      (rule) => `${rule.originCity}|${rule.destCity}|${rule.transportMode}`
    )
  );

  let updatedCount = 0;

  if (overwriteExisting && existing.length > 0) {
    // Group existing catalog routes by (transportMode, basePrice, pricePerKg, estDays)
    // so all 1,786 rules update in ~21 batched SQL UPDATE statements inside transactions.
    const tierGroups = new Map<
      string,
      {
        transportMode: TransportMode;
        basePrice: string;
        pricePerKg: string;
        estDays: number;
        pairs: { originCity: string; destCity: string }[];
      }
    >();

    for (const rate of DEFAULT_SHIPPING_RATES) {
      const key = `${rate.originCity}|${rate.destCity}|${rate.transportMode}`;
      if (!existingKeys.has(key)) continue;

      const basePrice = applyPriceMultiplier(
        rate.basePrice,
        priceMultiplier
      ).toFixed(2);
      const pricePerKg = applyPriceMultiplier(
        rate.pricePerKg,
        priceMultiplier
      ).toFixed(2);

      const groupKey = `${rate.transportMode}|${basePrice}|${pricePerKg}|${rate.estDays}`;
      let group = tierGroups.get(groupKey);
      if (!group) {
        group = {
          transportMode: rate.transportMode,
          basePrice,
          pricePerKg,
          estDays: rate.estDays,
          pairs: [],
        };
        tierGroups.set(groupKey, group);
      }
      group.pairs.push({
        originCity: rate.originCity,
        destCity: rate.destCity,
      });
    }

    for (const group of tierGroups.values()) {
      const res = await txOrPrisma.pricingRule.updateMany({
        where: {
          tenantId,
          transportMode: group.transportMode,
          OR: group.pairs.map((pair) => ({
            originCity: pair.originCity,
            destCity: pair.destCity,
          })),
        },
        data: {
          basePrice: group.basePrice,
          pricePerKg: group.pricePerKg,
          estDays: group.estDays,
        },
      });
      updatedCount += res.count;
    }
  }

  const missingRows = DEFAULT_SHIPPING_RATES.filter(
    (rate) =>
      !existingKeys.has(
        `${rate.originCity}|${rate.destCity}|${rate.transportMode}`
      )
  ).map((rate) => ({
    tenantId,
    originCity: rate.originCity,
    destCity: rate.destCity,
    transportMode: rate.transportMode,
    basePrice: applyPriceMultiplier(rate.basePrice, priceMultiplier).toFixed(2),
    pricePerKg: applyPriceMultiplier(rate.pricePerKg, priceMultiplier).toFixed(
      2
    ),
    estDays: rate.estDays,
  }));

  if (missingRows.length === 0) {
    return {
      insertedCount: 0,
      updatedCount,
      existingCount: existing.length,
      totalCatalogCount: DEFAULT_SHIPPING_RATES.length,
    };
  }

  const createResult = await txOrPrisma.pricingRule.createMany({
    data: missingRows,
    skipDuplicates: true,
  });

  return {
    insertedCount: createResult.count,
    updatedCount,
    existingCount: existing.length,
    totalCatalogCount: DEFAULT_SHIPPING_RATES.length,
  };
}
