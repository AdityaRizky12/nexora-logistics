import { ShipmentStatus, TransportMode } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";

export const REPORT_MODE_LABEL: Record<TransportMode, string> = {
  LAND: "Darat",
  SEA: "Laut",
  AIR: "Udara",
};

export interface CompletedShipmentReportRow {
  id: string;
  trackingNumber: string;
  completedAt: string;
  senderName: string;
  receiverName: string;
  originCity: string;
  destCity: string;
  transportMode: TransportMode;
  weightKg: number;
  shippingCost: number;
  courierId: string | null;
  courierName: string;
  courierVehicleInfo: string | null;
  hasProofPhoto: boolean;
  proofPhotoDataUri?: string | null;
  tenantName: string;
  tenantPrefix: string;
}

export interface CompletedShipmentsReportSummary {
  totalCount: number;
  totalRevenue: number;
  totalWeightKg: number;
}

export interface CompletedShipmentsFilterInput {
  tenantId?: string;
  startDate?: string;
  endDate?: string;
  courierId?: string;
  includeProofPhotoData?: boolean;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function normalizeDateParam(raw?: string | null): string {
  const trimmed = raw?.trim() ?? "";
  return DATE_RE.test(trimmed) ? trimmed : "";
}

function buildJakartaDateBounds(
  startDate?: string,
  endDate?: string
): { gte?: Date; lte?: Date } | null {
  const start = normalizeDateParam(startDate);
  const end = normalizeDateParam(endDate);

  if (!start && !end) {
    return null;
  }

  const bounds: { gte?: Date; lte?: Date } = {};
  if (start) {
    bounds.gte = new Date(`${start}T00:00:00+07:00`);
  }
  if (end) {
    bounds.lte = new Date(`${end}T23:59:59.999+07:00`);
  }
  return bounds;
}

export async function getCompletedShipmentsReport(
  filters: CompletedShipmentsFilterInput
): Promise<{
  rows: CompletedShipmentReportRow[];
  summary: CompletedShipmentsReportSummary;
}> {
  const dateBounds = buildJakartaDateBounds(filters.startDate, filters.endDate);
  const courierId = filters.courierId?.trim() || undefined;
  const tenantId = filters.tenantId?.trim() || undefined;

  const rawRows = await prisma.shipment.findMany({
    where: {
      status: ShipmentStatus.DELIVERED,
      ...(tenantId ? { tenantId } : {}),
      ...(courierId ? { courierId } : {}),
      ...(dateBounds
        ? {
            OR: [
              { deliveredAt: dateBounds },
              { deliveredAt: null, updatedAt: dateBounds },
            ],
          }
        : {}),
    },
    orderBy: [{ deliveredAt: "desc" }, { updatedAt: "desc" }],
    select: {
      id: true,
      trackingNumber: true,
      senderName: true,
      receiverName: true,
      originCity: true,
      destCity: true,
      transportMode: true,
      weightKg: true,
      shippingCost: true,
      deliveredAt: true,
      updatedAt: true,
      podImageUrl: true,
      proofPhotoUrl: true,
      courierId: true,
      courier: {
        select: {
          name: true,
          vehicleInfo: true,
        },
      },
      tenant: {
        select: {
          name: true,
          codePrefix: true,
        },
      },
    },
  });

  let totalRevenue = 0;
  let totalWeightKg = 0;

  const rows: CompletedShipmentReportRow[] = rawRows.map((item) => {
    const weightKg = Number(item.weightKg);
    const shippingCost = Number(item.shippingCost);
    totalWeightKg += weightKg;
    totalRevenue += shippingCost;

    const completedDate = item.deliveredAt ?? item.updatedAt;

    const rawPhoto = item.proofPhotoUrl ?? item.podImageUrl ?? null;

    return {
      id: item.id,
      trackingNumber: item.trackingNumber,
      completedAt: completedDate.toISOString(),
      senderName: item.senderName,
      receiverName: item.receiverName,
      originCity: item.originCity,
      destCity: item.destCity,
      transportMode: item.transportMode,
      weightKg,
      shippingCost,
      courierId: item.courierId,
      courierName: item.courier?.name ?? "Belum tercatat",
      courierVehicleInfo: item.courier?.vehicleInfo ?? null,
      hasProofPhoto: Boolean(rawPhoto),
      ...(filters.includeProofPhotoData ? { proofPhotoDataUri: rawPhoto } : {}),
      tenantName: item.tenant.name,
      tenantPrefix: item.tenant.codePrefix,
    };
  });

  return {
    rows,
    summary: {
      totalCount: rows.length,
      totalRevenue,
      totalWeightKg,
    },
  };
}
