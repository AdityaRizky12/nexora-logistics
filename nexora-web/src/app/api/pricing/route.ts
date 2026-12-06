import { NextResponse, connection, type NextRequest } from "next/server";
import { TransportMode } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";

const VALID_MODES = new Set<string>(Object.values(TransportMode));

export async function GET(request: NextRequest) {
  await connection();
  const { searchParams } = request.nextUrl;
  const origin = searchParams.get("origin")?.trim();
  const dest = searchParams.get("dest")?.trim();
  const weightParam = searchParams.get("weight");
  const modeParam = (
    searchParams.get("transportMode") ??
    searchParams.get("mode") ??
    ""
  )
    .trim()
    .toUpperCase();
  const modeFilter = VALID_MODES.has(modeParam)
    ? (modeParam as TransportMode)
    : undefined;

  try {
    const rawRules = await prisma.pricingRule.findMany({
      where: {
        tenant: { isActive: true },
        ...(origin
          ? { originCity: { equals: origin, mode: "insensitive" } }
          : {}),
        ...(dest ? { destCity: { equals: dest, mode: "insensitive" } } : {}),
        ...(modeFilter ? { transportMode: modeFilter } : {}),
      },
      select: {
        id: true,
        originCity: true,
        destCity: true,
        transportMode: true,
        basePrice: true,
        pricePerKg: true,
        estDays: true,
        tenant: {
          select: {
            id: true,
            name: true,
            codePrefix: true,
          },
        },
      },
      orderBy: [
        { originCity: "asc" },
        { destCity: "asc" },
        { transportMode: "asc" },
      ],
    });

    const parsedWeight = weightParam ? Number(weightParam) : null;
    const validWeight =
      parsedWeight !== null && Number.isFinite(parsedWeight) && parsedWeight > 0
        ? parsedWeight
        : null;

    const rules = rawRules.map((rule) => {
      const basePrice = Number(rule.basePrice);
      const pricePerKg = Number(rule.pricePerKg);
      return {
        id: rule.id,
        originCity: rule.originCity,
        destCity: rule.destCity,
        transportMode: rule.transportMode,
        basePrice,
        pricePerKg,
        estDays: rule.estDays,
        tenant: rule.tenant,
        ...(validWeight !== null
          ? {
              estimatedCost: Math.round(basePrice + validWeight * pricePerKg),
            }
          : {}),
      };
    });

    return NextResponse.json(
      { rules },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Pricing API error:", error);
    return NextResponse.json(
      { error: "Gagal memuat aturan tarif pengiriman." },
      { status: 500 }
    );
  }
}
