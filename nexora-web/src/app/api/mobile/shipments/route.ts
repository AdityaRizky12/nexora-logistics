import { NextResponse, connection, type NextRequest } from "next/server";
import { ShipmentStatus, type TransportMode } from "@/generated/prisma/enums";
import { getMobileCourierSession } from "@/lib/mobile-auth";
import { prisma } from "@/lib/prisma";
import { getAdminStageProgress } from "@/lib/shipment-stages";

type CourierShipmentsTab = "available" | "active" | "history";

function parseTab(rawTab: string | null | undefined): CourierShipmentsTab {
  const normalized = rawTab?.trim().toLowerCase();
  if (normalized === "available") return "available";
  if (normalized === "history") return "history";
  return "active";
}

function isReadyForPoolClaim(shipment: {
  courierId: string | null;
  status: ShipmentStatus;
  transportMode: TransportMode;
  originCity: string;
  destCity: string;
  currentStep: number;
}): boolean {
  if (shipment.courierId !== null) return false;
  if (shipment.status === ShipmentStatus.DELIVERED) return false;
  return getAdminStageProgress(shipment).isAdminStagesComplete;
}

const SHIPMENT_SELECT = {
  id: true,
  trackingNumber: true,
  originCity: true,
  destCity: true,
  senderName: true,
  senderPhone: true,
  senderAddress: true,
  receiverName: true,
  receiverPhone: true,
  receiverAddress: true,
  packageDesc: true,
  weightKg: true,
  shippingCost: true,
  transportMode: true,
  status: true,
  currentStep: true,
  courierId: true,
  estimatedAt: true,
  deliveredAt: true,
  podImageUrl: true,
  proofPhotoUrl: true,
  receiverNotes: true,
  createdAt: true,
  updatedAt: true,
} as const;

export async function GET(request: NextRequest) {
  await connection();
  try {
    const authResult = await getMobileCourierSession(request);
    if (!authResult.ok) {
      return NextResponse.json(
        { error: authResult.error },
        { status: authResult.status }
      );
    }

    const { courier } = authResult;
    const tab = parseTab(request.nextUrl.searchParams.get("tab"));

    const [unassignedRows, myRows] = await Promise.all([
      prisma.shipment.findMany({
        where: {
          tenantId: courier.tenantId,
          courierId: null,
          status: { not: ShipmentStatus.DELIVERED },
        },
        orderBy: { updatedAt: "desc" },
        select: SHIPMENT_SELECT,
      }),
      prisma.shipment.findMany({
        where: {
          tenantId: courier.tenantId,
          courierId: courier.id,
        },
        orderBy: { updatedAt: "desc" },
        select: SHIPMENT_SELECT,
      }),
    ]);

    const availableRows = unassignedRows.filter(isReadyForPoolClaim);
    const activeRows = myRows.filter(
      (row) => row.status !== ShipmentStatus.DELIVERED
    );
    const historyRows = myRows.filter(
      (row) => row.status === ShipmentStatus.DELIVERED
    );

    const selectedRows =
      tab === "available"
        ? availableRows
        : tab === "history"
          ? historyRows
          : activeRows;

    const shipments = selectedRows.map((row) => ({
      ...row,
      weightKg: Number(row.weightKg),
      shippingCost: Number(row.shippingCost),
    }));

    return NextResponse.json(
      {
        tab,
        availableCount: availableRows.length,
        activeCount: activeRows.length,
        completedCount: historyRows.length,
        shipments,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Mobile shipments API error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memuat daftar tugas kurir." },
      { status: 500 }
    );
  }
}
