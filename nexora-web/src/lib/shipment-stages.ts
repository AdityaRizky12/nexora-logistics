import { ShipmentStatus, type TransportMode } from "@/generated/prisma/enums";

export type UpdatableStatus = "PICKED_UP" | "IN_TRANSIT" | "ISSUE";

export interface StagePreset {
  step: number;
  label: string;
  status: UpdatableStatus;
  location: string;
  description: string;
}

export interface IssuePreset {
  key: string;
  label: string;
  location: string;
  description: string;
}

export interface AdminStageProgress {
  completedSteps: number;
  totalSteps: number;
  isAdminStagesComplete: boolean;
  nextAdminStageLabel: string | null;
  readyForCourier: boolean;
  blockedReason: string | null;
}

export function getTotalStepsForMode(mode: TransportMode): number {
  switch (mode) {
    case "SEA":
    case "AIR":
      return 5;
    case "LAND":
    default:
      return 4;
  }
}

export function getAdminStageProgress(shipment: {
  transportMode: TransportMode;
  originCity: string;
  destCity: string;
  status: ShipmentStatus;
  currentStep: number;
  trackingLogs?: ReadonlyArray<{
    status: ShipmentStatus;
    location?: string | null;
    description?: string | null;
  }>;
}): AdminStageProgress {
  const presets = buildMultimodalPresets(
    shipment.transportMode,
    shipment.originCity,
    shipment.destCity
  );
  const totalSteps = presets.length;
  const rawStep = Number.isFinite(shipment.currentStep)
    ? Math.trunc(shipment.currentStep)
    : 0;
  const completedSteps = Math.max(0, Math.min(totalSteps, rawStep));
  const isAdminStagesComplete = completedSteps >= totalSteps;

  const nextPreset = isAdminStagesComplete
    ? null
    : presets.find((preset) => preset.step === completedSteps + 1) ?? null;
  const nextAdminStageLabel = nextPreset?.label ?? null;

  const readyForCourier =
    isAdminStagesComplete ||
    shipment.status === ShipmentStatus.OUT_FOR_DELIVERY ||
    shipment.status === ShipmentStatus.DELIVERED;

  const blockedReason = readyForCourier
    ? null
    : nextAdminStageLabel
      ? `Paket masih dalam proses operasional Admin (Progres ${completedSteps}/${totalSteps}). Menunggu tahap: ${nextAdminStageLabel}.`
      : `Paket masih dalam proses operasional Admin (Progres ${completedSteps}/${totalSteps}).`;

  return {
    completedSteps,
    totalSteps,
    isAdminStagesComplete,
    nextAdminStageLabel,
    readyForCourier,
    blockedReason,
  };
}

export function buildMultimodalPresets(
  mode: TransportMode,
  originCity: string,
  destCity: string
): StagePreset[] {
  switch (mode) {
    case "SEA":
      return [
        {
          step: 1,
          label: `Dijemput kurir menuju Hub Asal ${originCity}`,
          status: "PICKED_UP",
          location: `Hub Asal ${originCity}`,
          description: `Paket telah dijemput kurir menuju Hub Asal ${originCity}.`,
        },
        {
          step: 2,
          label: `Paket dimuat ke Kontainer di Hub ${originCity}`,
          status: "IN_TRANSIT",
          location: `Hub Kontainer ${originCity}`,
          description: `Paket telah dimuat ke dalam kontainer di Hub ${originCity}.`,
        },
        {
          step: 3,
          label: `Kontainer berangkat dari Pelabuhan ${originCity} via Armada Kapal`,
          status: "IN_TRANSIT",
          location: `Pelabuhan ${originCity}`,
          description: `Kontainer berangkat dari Pelabuhan ${originCity} via armada kapal laut menuju ${destCity}.`,
        },
        {
          step: 4,
          label: `Kapal tiba di Pelabuhan ${destCity} & bongkar kontainer`,
          status: "IN_TRANSIT",
          location: `Pelabuhan ${destCity}`,
          description: `Kapal telah tiba di Pelabuhan ${destCity} dan kontainer sedang dalam proses bongkar muat.`,
        },
        {
          step: 5,
          label: `Paket masuk Hub Tujuan ${destCity} untuk sortir`,
          status: "IN_TRANSIT",
          location: `Hub Tujuan ${destCity}`,
          description: `Paket telah masuk ke Hub Tujuan ${destCity} untuk proses sortir.`,
        },
      ];

    case "AIR":
      return [
        {
          step: 1,
          label: `Dijemput kurir menuju Hub Asal ${originCity}`,
          status: "PICKED_UP",
          location: `Hub Asal ${originCity}`,
          description: `Paket telah dijemput kurir menuju Hub Asal ${originCity}.`,
        },
        {
          step: 2,
          label: `Paket dimuat ke Kontainer Kargo (ULD) menuju Bandara ${originCity}`,
          status: "IN_TRANSIT",
          location: `Hub Kargo Udara ${originCity}`,
          description: `Paket telah dimuat ke Kontainer Kargo (ULD) menuju Bandara ${originCity}.`,
        },
        {
          step: 3,
          label: `Berangkat dari Bandara ${originCity} via Kargo Udara`,
          status: "IN_TRANSIT",
          location: `Bandara ${originCity}`,
          description: `Paket berangkat dari Bandara ${originCity} via kargo udara menuju Bandara ${destCity}.`,
        },
        {
          step: 4,
          label: `Tiba di Bandara ${destCity} & bongkar kontainer kargo`,
          status: "IN_TRANSIT",
          location: `Bandara ${destCity}`,
          description: `Kargo udara tiba di Bandara ${destCity} dan kontainer kargo (ULD) sedang dibongkar.`,
        },
        {
          step: 5,
          label: `Paket masuk Hub Tujuan ${destCity} untuk sortir`,
          status: "IN_TRANSIT",
          location: `Hub Tujuan ${destCity}`,
          description: `Paket telah masuk ke Hub Tujuan ${destCity} untuk proses sortir.`,
        },
      ];

    case "LAND":
    default:
      return [
        {
          step: 1,
          label: `Dijemput kurir di ${originCity}`,
          status: "PICKED_UP",
          location: originCity,
          description: `Paket telah dijemput oleh kurir di ${originCity}.`,
        },
        {
          step: 2,
          label: `Tiba di Hub Asal ${originCity}`,
          status: "IN_TRANSIT",
          location: `Hub Asal ${originCity}`,
          description: `Paket telah tiba dan diproses di Hub Asal ${originCity}.`,
        },
        {
          step: 3,
          label: `Dalam perjalanan darat menuju ${destCity}`,
          status: "IN_TRANSIT",
          location: `Jalur Darat ${originCity} → ${destCity}`,
          description: `Paket sedang dalam perjalanan darat menuju ${destCity}.`,
        },
        {
          step: 4,
          label: `Tiba di Hub Tujuan ${destCity} untuk sortir`,
          status: "IN_TRANSIT",
          location: `Hub Tujuan ${destCity}`,
          description: `Paket telah tiba di Hub Tujuan ${destCity} untuk proses sortir.`,
        },
      ];
  }
}

export function buildIssuePresets(
  mode: TransportMode,
  originCity: string,
  destCity: string
): IssuePreset[] {
  switch (mode) {
    case "SEA":
      return [
        {
          key: "sea-weather-delay",
          label: "Kapal tertunda (cuaca)",
          location: `Pelabuhan ${originCity}`,
          description:
            "Keberangkatan kapal kargo tertunda akibat cuaca buruk. Kontainer aman dan dijadwalkan ulang pada jadwal kapal berikutnya.",
        },
        {
          key: "sea-port-queue",
          label: "Antrean bongkar muat",
          location: `Pelabuhan ${destCity}`,
          description:
            "Terjadi antrean sandar dan bongkar muat kontainer di pelabuhan tujuan.",
        },
        {
          key: "sea-container-inspection",
          label: "Pemeriksaan kontainer",
          location: `Pelabuhan ${originCity}`,
          description:
            "Kontainer sedang menjalani pemeriksaan administrasi dan manifest kargo sebelum keberangkatan.",
        },
        {
          key: "sea-repacking",
          label: "Repacking kemasan",
          location: `Hub Asal ${originCity}`,
          description:
            "Kemasan luar paket mengalami penyok saat proses sortir sehingga dilakukan pengemasan ulang demi keamanan barang.",
        },
      ];

    case "AIR":
      return [
        {
          key: "air-flight-delay",
          label: "Penerbangan kargo delay",
          location: `Bandara ${originCity}`,
          description:
            "Penerbangan kargo mengalami penundaan jadwal dari maskapai dan masuk daftar muat kloter berikutnya.",
        },
        {
          key: "air-security-check",
          label: "Pemeriksaan keamanan kargo",
          location: `Terminal Kargo Bandara ${originCity}`,
          description:
            "Paket sedang menjalani pemeriksaan X-Ray dan dokumen kargo tambahan di terminal bandara.",
        },
        {
          key: "air-reschedule-batch",
          label: "Pindah kloter penerbangan",
          location: `Bandara ${originCity}`,
          description:
            "Kapasitas kargo penuh sehingga paket dialihkan ke jadwal penerbangan kargo berikutnya.",
        },
        {
          key: "air-repacking",
          label: "Repacking kemasan",
          location: `Hub Asal ${originCity}`,
          description:
            "Kemasan luar paket diperkuat ulang sebelum masuk ke kontainer kargo udara.",
        },
      ];

    case "LAND":
    default:
      return [
        {
          key: "land-route-delay",
          label: "Hambatan rute / armada",
          location: `Jalur Transit ${originCity} - ${destCity}`,
          description:
            "Perjalanan armada darat mengalami penundaan akibat kondisi lalu lintas atau cuaca di jalur transit.",
        },
        {
          key: "land-hub-queue",
          label: "Antrean sortir di Hub",
          location: `Hub Transit ${originCity}`,
          description:
            "Terjadi kepadatan sortir di hub sehingga pengiriman dijadwalkan pada kloter keberangkatan berikutnya.",
        },
        {
          key: "land-repacking",
          label: "Repacking kemasan",
          location: `Hub Asal ${originCity}`,
          description:
            "Kemasan luar paket mengalami penyok saat penanganan gudang dan sedang dikemas ulang.",
        },
        {
          key: "land-address-confirmation",
          label: "Konfirmasi alamat / dokumen",
          location: `Hub Tujuan ${destCity}`,
          description:
            "Tim operasional sedang mengonfirmasi kelengkapan detail alamat penerima sebelum diserahkan ke kurir lokal.",
        },
      ];
  }
}
