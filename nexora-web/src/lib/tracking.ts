import type { ShipmentStatus, TransportMode } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";

export interface PublicTrackingLog {
  id: string;
  status: ShipmentStatus;
  location: string;
  description: string;
  lat: number | null;
  lng: number | null;
  createdAt: string;
}

export interface PublicShipmentTracking {
  id: string;
  trackingNumber: string;
  originCity: string;
  destCity: string;
  packageDesc: string;
  weightKg: number;
  shippingCost: number;
  transportMode: TransportMode;
  status: ShipmentStatus;
  estimatedAt: string | null;
  podImageUrl: string | null;
  proofPhotoUrl: string | null;
  receiverNotes: string | null;
  deliveredAt: string | null;
  createdAt: string;
  updatedAt: string;
  tenant: {
    id: string;
    name: string;
    slug: string;
    codePrefix: string;
  };
  courier: {
    id: string;
    name: string;
    vehicleInfo: string | null;
  } | null;
  trackingLogs: PublicTrackingLog[];
}

export async function getShipmentByAwb(
  awb: string
): Promise<PublicShipmentTracking | null> {
  const normalizedAwb = decodeURIComponent(awb).trim();
  if (!normalizedAwb) {
    return null;
  }

  const shipment = await prisma.shipment.findFirst({
    where: {
      trackingNumber: {
        equals: normalizedAwb,
        mode: "insensitive",
      },
    },
    select: {
      id: true,
      trackingNumber: true,
      originCity: true,
      destCity: true,
      packageDesc: true,
      weightKg: true,
      shippingCost: true,
      transportMode: true,
      status: true,
      estimatedAt: true,
      podImageUrl: true,
      proofPhotoUrl: true,
      receiverNotes: true,
      deliveredAt: true,
      createdAt: true,
      updatedAt: true,
      tenant: {
        select: {
          id: true,
          name: true,
          slug: true,
          codePrefix: true,
        },
      },
      courier: {
        select: {
          id: true,
          name: true,
          vehicleInfo: true,
        },
      },
      trackingLogs: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          status: true,
          location: true,
          description: true,
          lat: true,
          lng: true,
          createdAt: true,
        },
      },
    },
  });

  if (!shipment) {
    return null;
  }

  return {
    ...shipment,
    weightKg: Number(shipment.weightKg),
    shippingCost: Number(shipment.shippingCost),
    estimatedAt: shipment.estimatedAt ? shipment.estimatedAt.toISOString() : null,
    deliveredAt: shipment.deliveredAt ? shipment.deliveredAt.toISOString() : null,
    createdAt: shipment.createdAt.toISOString(),
    updatedAt: shipment.updatedAt.toISOString(),
    trackingLogs: shipment.trackingLogs.map((log) => ({
      ...log,
      createdAt: log.createdAt.toISOString(),
    })),
  };
}
