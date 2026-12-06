import { Platform } from "react-native";
import type { AccountStatus, ShipmentStatus, TransportMode } from "@/lib/types";

export const COLORS = {
  background: "#FFFFFF",
  surface: "#F5F6F8",
  card: "#FFFFFF",
  hairline: "#ECEEF2",
  border: "#ECEEF2",
  primary: "#F25C05",
  primaryPressed: "#DC5104",
  primaryTint: "#FFF4ED",
  primaryBorder: "#FED7AA",
  charcoal: "#18181B",
  charcoalMuted: "#27272A",
  textPrimary: "#18181B",
  textSecondary: "#52525B",
  textMuted: "#A1A1AA",
  tabInactive: "#9CA3AF",
  emerald: "#16A34A",
  emeraldSoft: "#F0FDF4",
  emeraldBorder: "#BBF7D0",
  emeraldText: "#15803D",
  amber: "#D97706",
  amberSoft: "#FFFBEB",
  amberBorder: "#FDE68A",
  amberText: "#B45309",
  rose: "#DC2626",
  roseSoft: "#FEF2F2",
  roseBorder: "#FECACA",
  roseText: "#DC2626",
  blue: "#2563EB",
  blueSoft: "#EFF6FF",
  blueBorder: "#BFDBFE",
  blueText: "#1D4ED8",
  white: "#FFFFFF",
} as const;

export const CARD_SHADOW = Platform.select({
  ios: {
    shadowColor: "#18181B",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
  },
  android: {
    elevation: 1,
  },
  default: {},
});

export const SHIPMENT_STATUS_UI: Record<
  ShipmentStatus,
  { label: string; bg: string; border: string; text: string; dot: string }
> = {
  PENDING: {
    label: "Menunggu",
    bg: COLORS.surface,
    border: COLORS.hairline,
    text: COLORS.textSecondary,
    dot: COLORS.textMuted,
  },
  VERIFIED: {
    label: "Terverifikasi",
    bg: COLORS.primaryTint,
    border: COLORS.primaryBorder,
    text: COLORS.primary,
    dot: COLORS.primary,
  },
  PICKED_UP: {
    label: "Dijemput",
    bg: COLORS.amberSoft,
    border: COLORS.amberBorder,
    text: COLORS.amberText,
    dot: COLORS.amber,
  },
  IN_TRANSIT: {
    label: "Dalam Perjalanan",
    bg: COLORS.amberSoft,
    border: COLORS.amberBorder,
    text: COLORS.amberText,
    dot: COLORS.amber,
  },
  OUT_FOR_DELIVERY: {
    label: "Dalam Pengantaran",
    bg: COLORS.amberSoft,
    border: COLORS.amberBorder,
    text: COLORS.amberText,
    dot: COLORS.amber,
  },
  DELIVERED: {
    label: "Terkirim",
    bg: COLORS.emeraldSoft,
    border: COLORS.emeraldBorder,
    text: COLORS.emeraldText,
    dot: COLORS.emerald,
  },
  ISSUE: {
    label: "Kendala",
    bg: COLORS.roseSoft,
    border: COLORS.roseBorder,
    text: COLORS.roseText,
    dot: COLORS.rose,
  },
};

export const TRANSPORT_MODE_LABEL: Record<TransportMode, string> = {
  LAND: "Darat",
  SEA: "Laut / Kontainer",
  AIR: "Udara",
};

export const ACCOUNT_STATUS_LABEL: Record<AccountStatus, string> = {
  ACTIVE: "Aktif",
  PENDING_APPROVAL: "Menunggu Persetujuan",
  REJECTED: "Nonaktif",
};
