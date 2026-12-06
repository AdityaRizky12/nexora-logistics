import { ShipmentStatus } from "@/generated/prisma/enums";

export const MOBILE_SCAN_ACTIONS = [
  "PICKUP",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "ISSUE",
] as const;

export type MobileScanAction = (typeof MOBILE_SCAN_ACTIONS)[number];

export interface MobileScanActionOption {
  action: MobileScanAction;
  label: string;
  description: string;
}

const ACTION_DEFINITIONS: Record<MobileScanAction, MobileScanActionOption> = {
  PICKUP: {
    action: "PICKUP",
    label: "Jemput Paket",
    description: "Catat paket telah dijemput dari pengirim menuju hub asal.",
  },
  OUT_FOR_DELIVERY: {
    action: "OUT_FOR_DELIVERY",
    label: "Antar ke Penerima",
    description: "Catat paket sedang dibawa kurir menuju alamat penerima.",
  },
  DELIVERED: {
    action: "DELIVERED",
    label: "Selesaikan Pengiriman",
    description: "Konfirmasi paket telah diterima oleh penerima.",
  },
  ISSUE: {
    action: "ISSUE",
    label: "Laporkan Kendala",
    description: "Catat hambatan pengantaran di lapangan.",
  },
};

export function getAvailableMobileScanActions(
  status: ShipmentStatus,
  currentStep: number,
  readyForCourier = true
): MobileScanActionOption[] {
  if (!readyForCourier || status === ShipmentStatus.DELIVERED) {
    return [];
  }

  const actions: MobileScanAction[] = [];

  if (status !== ShipmentStatus.OUT_FOR_DELIVERY) {
    actions.push("OUT_FOR_DELIVERY");
  }

  if (
    status === ShipmentStatus.PICKED_UP ||
    status === ShipmentStatus.IN_TRANSIT ||
    status === ShipmentStatus.OUT_FOR_DELIVERY ||
    (status === ShipmentStatus.ISSUE && currentStep > 0)
  ) {
    actions.push("DELIVERED");
  }

  actions.push("ISSUE");

  return actions.map((key) => ACTION_DEFINITIONS[key]);
}

export function validateMobileScanAction(
  status: ShipmentStatus,
  currentStep: number,
  action: MobileScanAction
): { ok: true } | { ok: false; error: string } {
  if (status === ShipmentStatus.DELIVERED) {
    return {
      ok: false,
      error: "Paket ini sudah selesai terkirim dan tidak dapat diubah lagi.",
    };
  }

  if (
    action === "PICKUP" &&
    status !== ShipmentStatus.PENDING &&
    status !== ShipmentStatus.VERIFIED &&
    !(status === ShipmentStatus.ISSUE && currentStep === 0)
  ) {
    return {
      ok: false,
      error: "Paket ini sudah melewati tahap penjemputan.",
    };
  }

  if (
    action === "OUT_FOR_DELIVERY" &&
    status === ShipmentStatus.OUT_FOR_DELIVERY
  ) {
    return {
      ok: false,
      error: "Paket sudah berstatus sedang diantar ke alamat penerima.",
    };
  }

  if (
    action === "DELIVERED" &&
    (status === ShipmentStatus.PENDING ||
      status === ShipmentStatus.VERIFIED ||
      (status === ShipmentStatus.ISSUE && currentStep === 0))
  ) {
    return {
      ok: false,
      error:
        "Paket harus berstatus sedang diantar terlebih dahulu sebelum diselesaikan.",
    };
  }

  return { ok: true };
}
