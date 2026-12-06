import type { ShipmentStatus, TransportMode } from "@/generated/prisma/enums";

export const SHIPMENT_STATUS_META: Record<
  ShipmentStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  PENDING: {
    label: "Menunggu",
    badgeClass: "border-amber-200/80 bg-amber-50/70 text-amber-800",
    dotClass: "bg-amber-500",
  },
  VERIFIED: {
    label: "Terverifikasi",
    badgeClass: "border-blue-200/80 bg-blue-50/70 text-blue-700",
    dotClass: "bg-[#2563EB]",
  },
  PICKED_UP: {
    label: "Dijemput",
    badgeClass: "border-indigo-200/80 bg-indigo-50/70 text-indigo-700",
    dotClass: "bg-indigo-500",
  },
  IN_TRANSIT: {
    label: "Dalam Perjalanan",
    badgeClass: "border-teal-200/80 bg-teal-50/70 text-[#0F766E]",
    dotClass: "bg-[#0D9488]",
  },
  OUT_FOR_DELIVERY: {
    label: "Diantar Kurir",
    badgeClass: "border-sky-200/80 bg-sky-50/70 text-sky-700",
    dotClass: "bg-sky-500",
  },
  DELIVERED: {
    label: "Terkirim",
    badgeClass: "border-emerald-200/80 bg-emerald-50/70 text-emerald-700",
    dotClass: "bg-emerald-500",
  },
  ISSUE: {
    label: "Kendala",
    badgeClass: "border-red-200/80 bg-red-50/70 text-red-700",
    dotClass: "bg-red-500",
  },
};

export const TRANSPORT_MODE_META: Record<
  TransportMode,
  { label: string; description: string; badgeClass: string }
> = {
  LAND: {
    label: "Darat",
    description: "Armada darat dalam pulau",
    badgeClass: "border-slate-200 bg-slate-50 text-slate-700",
  },
  SEA: {
    label: "Laut / Kontainer",
    description: "Kargo laut ekonomis",
    badgeClass: "border-teal-200 bg-teal-50 text-[#0F766E]",
  },
  AIR: {
    label: "Udara",
    description: "Kargo udara ekspres",
    badgeClass: "border-blue-200 bg-blue-50 text-[#1D4ED8]",
  },
};

export const TRANSPORT_MODE_ORDER: Record<TransportMode, number> = {
  LAND: 0,
  SEA: 1,
  AIR: 2,
};

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDateTimeID(iso: string | Date | null): string {
  if (!iso) return "Menunggu penjadwalan";
  return (
    new Intl.DateTimeFormat("id-ID", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Jakarta",
    }).format(new Date(iso)) + " WIB"
  );
}

export function formatDateOnlyID(iso: string | Date | null): string {
  if (!iso) return "Menunggu penjadwalan";
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(new Date(iso));
}
