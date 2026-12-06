"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Loader2,
  RotateCcw,
  Search,
  User,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import type { AccountStatus, ShipmentStatus } from "@/generated/prisma/enums";
import {
  SHIPMENT_STATUS_META,
  formatDateOnlyID,
} from "@/lib/shipment-status";

export interface CourierRecentShipment {
  id: string;
  trackingNumber: string;
  originCity: string;
  destCity: string;
  status: ShipmentStatus;
  createdAt: string;
}

export interface SuperAdminCourierItem {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  vehicleInfo: string | null;
  licenseNumber: string | null;
  isAvailable: boolean;
  status: AccountStatus;
  createdAt: string;
  tenantId: string | null;
  tenantName: string | null;
  tenantPrefix: string | null;
  activeShipmentCount: number;
  deliveredShipmentCount: number;
  recentShipments: CourierRecentShipment[];
}

export interface CourierTenantFilterOption {
  id: string;
  name: string;
  codePrefix: string;
}

const COURIER_STATUS_META: Record<
  AccountStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  PENDING_APPROVAL: {
    label: "Menunggu Verifikasi",
    badgeClass: "border-amber-200/80 bg-amber-50/70 text-amber-800",
    dotClass: "bg-amber-500",
  },
  ACTIVE: {
    label: "Aktif",
    badgeClass: "border-emerald-200/80 bg-emerald-50/70 text-emerald-700",
    dotClass: "bg-emerald-500",
  },
  REJECTED: {
    label: "Nonaktif",
    badgeClass: "border-red-200/80 bg-red-50/70 text-red-700",
    dotClass: "bg-red-500",
  },
};

const STATUS_TABS: { key: "ALL" | AccountStatus; label: string }[] = [
  { key: "ALL", label: "Semua" },
  { key: "PENDING_APPROVAL", label: "Menunggu Verifikasi" },
  { key: "ACTIVE", label: "Aktif" },
  { key: "REJECTED", label: "Nonaktif" },
];

function parseVehicleInfo(vehicleInfo: string | null): {
  vehicleType: string | null;
  plateNumber: string | null;
} {
  if (!vehicleInfo || !vehicleInfo.trim()) {
    return { vehicleType: null, plateNumber: null };
  }
  const parts = vehicleInfo.split(/\s*[-–|]\s*/);
  if (parts.length >= 2) {
    return {
      vehicleType: parts[0]?.trim() || null,
      plateNumber: parts.slice(1).join(" - ").trim() || null,
    };
  }
  return { vehicleType: vehicleInfo.trim(), plateNumber: null };
}

export function CouriersPanel({
  couriers,
  tenants,
  initialStatus = "ALL",
  initialTenantId = "",
  initialQuery = "",
}: {
  couriers: SuperAdminCourierItem[];
  tenants: CourierTenantFilterOption[];
  initialStatus?: "ALL" | AccountStatus;
  initialTenantId?: string;
  initialQuery?: string;
}) {
  const router = useRouter();
  const [statusFilter, setStatusFilter] = useState<"ALL" | AccountStatus>(
    initialStatus
  );
  const [tenantFilter, setTenantFilter] = useState(initialTenantId);
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [selectedCourierId, setSelectedCourierId] = useState<string | null>(
    null
  );

  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const selectedCourier = useMemo(
    () => couriers.find((c) => c.id === selectedCourierId) ?? null,
    [couriers, selectedCourierId]
  );

  const counts = useMemo(() => {
    let pending = 0;
    let active = 0;
    let rejected = 0;
    for (const c of couriers) {
      if (c.status === "PENDING_APPROVAL") pending += 1;
      else if (c.status === "ACTIVE") active += 1;
      else if (c.status === "REJECTED") rejected += 1;
    }
    return {
      ALL: couriers.length,
      PENDING_APPROVAL: pending,
      ACTIVE: active,
      REJECTED: rejected,
    };
  }, [couriers]);

  const filteredCouriers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return couriers.filter((courier) => {
      if (statusFilter !== "ALL" && courier.status !== statusFilter) {
        return false;
      }
      if (tenantFilter && courier.tenantId !== tenantFilter) {
        return false;
      }
      if (q) {
        const haystacks = [
          courier.name,
          courier.email,
          courier.phone ?? "",
          courier.vehicleInfo ?? "",
          courier.licenseNumber ?? "",
        ];
        if (!haystacks.some((h) => h.toLowerCase().includes(q))) {
          return false;
        }
      }
      return true;
    });
  }, [couriers, statusFilter, tenantFilter, searchQuery]);

  async function handleUpdateCourierStatus(
    courier: SuperAdminCourierItem,
    nextStatus: "ACTIVE" | "REJECTED"
  ) {
    setFeedback(null);
    setUpdatingId(courier.id);

    try {
      const response = await fetch(
        `/api/super-admin/couriers/${encodeURIComponent(courier.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: nextStatus }),
        }
      );

      const data = (await response.json()) as {
        error?: string;
        message?: string;
      };

      if (!response.ok) {
        setFeedback({
          type: "error",
          text: data.error ?? "Gagal memproses status kurir.",
        });
        return;
      }

      setFeedback({
        type: "success",
        text: data.message ?? "Status kurir berhasil diperbarui.",
      });
      router.refresh();
    } catch {
      setFeedback({
        type: "error",
        text: "Terjadi gangguan koneksi. Silakan coba lagi.",
      });
    } finally {
      setUpdatingId(null);
    }
  }

  const hasFilters =
    statusFilter !== "ALL" || tenantFilter !== "" || searchQuery.trim() !== "";

  const selectedVehicle = selectedCourier
    ? parseVehicleInfo(selectedCourier.vehicleInfo)
    : { vehicleType: null, plateNumber: null };

  const isSelectedDocsComplete = selectedCourier
    ? Boolean(
        selectedCourier.phone?.trim() &&
          selectedCourier.vehicleInfo?.trim() &&
          selectedCourier.licenseNumber?.trim()
      )
    : false;

  return (
    <>
      <section className="rounded-lg border border-slate-200/80 bg-white overflow-hidden">
        {/* Status Tabs Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-3 border-b border-slate-200/80">
          <div className="flex items-center gap-1 overflow-x-auto">
            {STATUS_TABS.map((tab) => {
              const active = statusFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusFilter(tab.key)}
                  className={`inline-flex items-center gap-1.5 border-b-2 px-3 pb-2.5 pt-1 text-xs font-medium whitespace-nowrap transition ${
                    active
                      ? "border-slate-900 text-slate-900"
                      : "border-transparent text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                      active
                        ? "bg-slate-900 text-white"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {counts[tab.key]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-4 py-3 border-b border-slate-200/80 bg-white">
          <div className="flex flex-1 flex-col sm:flex-row sm:items-center gap-2">
            <div className="relative flex-1 max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                aria-label="Cari kurir atau plat kendaraan"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama, no. HP, atau plat nomor..."
                className="h-8.5 w-full rounded-md border border-slate-200 bg-white pl-8.5 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-300"
              />
            </div>

            <select
              aria-label="Filter perusahaan ekspedisi"
              value={tenantFilter}
              onChange={(e) => setTenantFilter(e.target.value)}
              className="h-8.5 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-300"
            >
              <option value="">Semua Ekspedisi</option>
              {tenants.map((tenant) => (
                <option key={tenant.id} value={tenant.id}>
                  {tenant.name} ({tenant.codePrefix})
                </option>
              ))}
            </select>

            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setStatusFilter("ALL");
                  setTenantFilter("");
                  setSearchQuery("");
                }}
                className="inline-flex h-8.5 items-center gap-1 rounded-md px-2 text-xs font-medium text-slate-500 hover:text-slate-900 transition"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Reset</span>
              </button>
            )}
          </div>

          <span className="text-xs text-slate-400 tabular-nums shrink-0">
            {filteredCouriers.length} kurir
          </span>
        </div>

        {feedback && (
          <div
            role={feedback.type === "error" ? "alert" : undefined}
            className={`mx-4 mt-3 flex items-start gap-2 rounded-md border px-3 py-2 text-xs ${
              feedback.type === "error"
                ? "border-red-200 bg-red-50 text-red-700"
                : "border-emerald-200 bg-emerald-50/70 text-emerald-800"
            }`}
          >
            {feedback.type === "error" ? (
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {filteredCouriers.length === 0 ? (
          <div className="px-6 py-10 text-center text-xs text-slate-500">
            Tidak ada data kurir yang sesuai filter saat ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50/60 text-[11px] font-medium text-slate-500">
                  <th className="px-4 py-2.5">Kurir &amp; Kontak</th>
                  <th className="px-4 py-2.5">Ekspedisi</th>
                  <th className="px-4 py-2.5">Kendaraan &amp; SIM</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80">
                {filteredCouriers.map((courier) => {
                  const statusMeta = COURIER_STATUS_META[courier.status];
                  const isUpdating = updatingId === courier.id;

                  return (
                    <tr
                      key={courier.id}
                      className="hover:bg-slate-50/70 transition"
                    >
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSelectedCourierId(courier.id)}
                          className="text-left text-xs font-medium text-slate-900 hover:text-[#2563EB] hover:underline transition"
                        >
                          {courier.name}
                        </button>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          <span className="font-mono">
                            {courier.phone ?? "No. HP belum diisi"}
                          </span>{" "}
                          · {courier.email}
                        </p>
                      </td>

                      <td className="px-4 py-2.5 whitespace-nowrap">
                        {courier.tenantName ? (
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs text-slate-800">
                              {courier.tenantName}
                            </span>
                            {courier.tenantPrefix && (
                              <span className="font-mono text-[11px] text-slate-400">
                                {courier.tenantPrefix}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>

                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <p className="text-xs text-slate-800">
                          {courier.vehicleInfo ?? "—"}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                          {courier.licenseNumber ?? "—"}
                        </p>
                      </td>

                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium ${statusMeta.badgeClass}`}
                        >
                          <span
                            aria-hidden="true"
                            className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`}
                          />
                          {statusMeta.label}
                        </span>
                      </td>

                      <td className="px-4 py-2.5 whitespace-nowrap text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedCourierId(courier.id)}
                            className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200/80 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition"
                          >
                            <User className="h-3 w-3 text-slate-500" />
                            <span>Profil</span>
                          </button>

                          {courier.status !== "ACTIVE" && (
                            <button
                              type="button"
                              disabled={isUpdating}
                              onClick={() =>
                                handleUpdateCourierStatus(courier, "ACTIVE")
                              }
                              className="inline-flex h-7 items-center gap-1 rounded-md bg-[#0F172A] px-2.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60 transition"
                            >
                              {isUpdating && (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              )}
                              <span>Setujui</span>
                            </button>
                          )}

                          {courier.status !== "REJECTED" && (
                            <button
                              type="button"
                              disabled={isUpdating}
                              onClick={() =>
                                handleUpdateCourierStatus(courier, "REJECTED")
                              }
                              className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200/80 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-red-700 disabled:opacity-60 transition"
                            >
                              {isUpdating && courier.status === "ACTIVE" && (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              )}
                              <span>
                                {courier.status === "PENDING_APPROVAL"
                                  ? "Tolak"
                                  : "Nonaktifkan"}
                              </span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Slide-over Drawer Profil Kurir */}
      {selectedCourier && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="courier-drawer-title"
          className="fixed inset-0 z-50 flex justify-end"
        >
          {/* Backdrop */}
          <div
            aria-hidden="true"
            onClick={() => setSelectedCourierId(null)}
            className="fixed inset-0 bg-slate-950/35"
          />

          <aside className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white">
            {/* Header Profil */}
            <div className="flex items-start justify-between gap-3 border-b border-slate-200/80 px-5 py-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2
                    id="courier-drawer-title"
                    className="text-base font-semibold text-slate-900"
                  >
                    {selectedCourier.name}
                  </h2>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                      COURIER_STATUS_META[selectedCourier.status].badgeClass
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`h-1.5 w-1.5 rounded-full ${
                        COURIER_STATUS_META[selectedCourier.status].dotClass
                      }`}
                    />
                    {COURIER_STATUS_META[selectedCourier.status].label}
                  </span>
                </div>

                <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                  <span>
                    {selectedCourier.tenantName
                      ? `${selectedCourier.tenantName}${
                          selectedCourier.tenantPrefix
                            ? ` · ${selectedCourier.tenantPrefix}`
                            : ""
                        }`
                      : "Belum terhubung ekspedisi"}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Daftar {formatDateOnlyID(selectedCourier.createdAt)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedCourierId(null)}
                aria-label="Tutup profil kurir"
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body Scrollable */}
            <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
              {/* Kontak & Identitas */}
              <div className="rounded-lg border border-slate-200/80 bg-[#F8FAFC] p-4 space-y-3">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Kontak &amp; Identitas
                </h3>
                <dl className="space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-slate-500">Email</dt>
                    <dd className="font-medium text-slate-900 text-right">
                      {selectedCourier.email}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-slate-500">Telepon / WhatsApp</dt>
                    <dd className="font-mono text-slate-900 text-right">
                      {selectedCourier.phone ?? (
                        <span className="font-sans text-amber-700">
                          Belum dilengkapi
                        </span>
                      )}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-slate-500">Kesiapan Bertugas</dt>
                    <dd className="text-right font-medium text-slate-900">
                      {selectedCourier.status === "ACTIVE"
                        ? selectedCourier.isAvailable
                          ? "Siap menerima tugas"
                          : "Sedang tidak tersedia"
                        : selectedCourier.status === "PENDING_APPROVAL"
                        ? "Menunggu persetujuan"
                        : "Akun dinonaktifkan"}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Kelengkapan Kendaraan & Dokumen */}
              <div className="rounded-lg border border-slate-200/80 bg-white p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Kendaraan &amp; Dokumen
                  </h3>
                  {isSelectedDocsComplete ? (
                    <span className="inline-flex items-center gap-1 rounded border border-emerald-200/80 bg-emerald-50/70 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                      <CheckCircle2 className="h-3 w-3" />
                      Lengkap
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded border border-amber-200/80 bg-amber-50/70 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                      <AlertTriangle className="h-3 w-3" />
                      Belum Lengkap
                    </span>
                  )}
                </div>

                <dl className="space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-slate-500">Jenis Kendaraan</dt>
                    <dd className="font-medium text-slate-900 text-right">
                      {selectedVehicle.vehicleType ?? (
                        <span className="text-amber-700 font-normal">
                          Belum dilengkapi
                        </span>
                      )}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-slate-500">Nomor Plat</dt>
                    <dd className="font-mono font-medium text-slate-900 text-right">
                      {selectedVehicle.plateNumber ?? (
                        <span className="font-sans text-slate-400 font-normal">
                          {selectedVehicle.vehicleType
                            ? "Tidak terpisah"
                            : "Belum dilengkapi"}
                        </span>
                      )}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-slate-500">Nomor SIM</dt>
                    <dd className="font-mono font-medium text-slate-900 text-right">
                      {selectedCourier.licenseNumber ?? (
                        <span className="font-sans text-amber-700 font-normal">
                          Belum dilengkapi
                        </span>
                      )}
                    </dd>
                  </div>
                </dl>

                {!isSelectedDocsComplete && (
                  <p className="rounded-md border border-amber-200/80 bg-amber-50/60 px-3 py-2 text-[11px] text-amber-900 leading-relaxed">
                    Pastikan nomor telepon, info kendaraan/plat, dan nomor SIM
                    kurir sudah valid sebelum menyetujui akun.
                  </p>
                )}
              </div>

              {/* Ringkasan Aktivitas Pengantaran */}
              <div className="rounded-lg border border-slate-200/80 bg-white p-4 space-y-3.5">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Aktivitas Pengantaran
                </h3>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-md border border-slate-200/80 bg-[#F8FAFC] px-3 py-2.5">
                    <span className="text-[11px] text-slate-500">
                      Sedang Diantar
                    </span>
                    <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                      {selectedCourier.activeShipmentCount}
                    </p>
                  </div>

                  <div className="rounded-md border border-slate-200/80 bg-[#F8FAFC] px-3 py-2.5">
                    <span className="text-[11px] text-slate-500">
                      Total Terkirim
                    </span>
                    <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                      {selectedCourier.deliveredShipmentCount}
                    </p>
                  </div>
                </div>

                <div className="pt-1">
                  <p className="text-[11px] font-medium text-slate-500 mb-2">
                    5 Resi Terakhir Ditangani
                  </p>

                  {selectedCourier.recentShipments.length === 0 ? (
                    <p className="rounded-md border border-dashed border-slate-200 bg-[#F8FAFC] px-3 py-3 text-xs text-slate-500 text-center">
                      Belum ada resi yang ditugaskan kepada kurir ini.
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-200/80 rounded-md border border-slate-200/80">
                      {selectedCourier.recentShipments.map((shipment) => {
                        const sMeta = SHIPMENT_STATUS_META[shipment.status];
                        return (
                          <li
                            key={shipment.id}
                            className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                          >
                            <div className="min-w-0">
                              <Link
                                href={`/track/${encodeURIComponent(
                                  shipment.trackingNumber
                                )}`}
                                className="inline-flex items-center gap-1 font-mono font-medium text-slate-900 hover:text-[#2563EB]"
                              >
                                <span>{shipment.trackingNumber}</span>
                                <ExternalLink className="h-3 w-3 text-slate-400" />
                              </Link>
                              <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-slate-500 truncate w-full">
                                <span>{shipment.originCity}</span>
                                <ArrowRight className="h-2.5 w-2.5 shrink-0 text-slate-400" />
                                <span>{shipment.destCity}</span>
                              </p>
                            </div>

                            <span
                              className={`shrink-0 inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium ${sMeta.badgeClass}`}
                            >
                              <span
                                aria-hidden="true"
                                className={`h-1.5 w-1.5 rounded-full ${sMeta.dotClass}`}
                              />
                              {sMeta.label}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>
            </div>

            {/* Footer Aksi Langsung */}
            <div className="border-t border-slate-200/80 bg-[#F8FAFC] px-5 py-3.5 flex items-center justify-end gap-2">
              {selectedCourier.status === "PENDING_APPROVAL" && (
                <>
                  <button
                    type="button"
                    disabled={updatingId === selectedCourier.id}
                    onClick={() =>
                      handleUpdateCourierStatus(selectedCourier, "REJECTED")
                    }
                    className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-red-700 disabled:opacity-60 transition"
                  >
                    <span>Tolak</span>
                  </button>
                  <button
                    type="button"
                    disabled={updatingId === selectedCourier.id}
                    onClick={() =>
                      handleUpdateCourierStatus(selectedCourier, "ACTIVE")
                    }
                    className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#0F172A] px-4 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60 transition"
                  >
                    {updatingId === selectedCourier.id && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    <span>Setujui Kurir</span>
                  </button>
                </>
              )}

              {selectedCourier.status === "ACTIVE" && (
                <button
                  type="button"
                  disabled={updatingId === selectedCourier.id}
                  onClick={() =>
                    handleUpdateCourierStatus(selectedCourier, "REJECTED")
                  }
                  className="inline-flex h-9 items-center gap-1.5 rounded-md border border-red-200 bg-white px-4 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-60 transition"
                >
                  {updatingId === selectedCourier.id && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  <span>Nonaktifkan</span>
                </button>
              )}

              {selectedCourier.status === "REJECTED" && (
                <button
                  type="button"
                  disabled={updatingId === selectedCourier.id}
                  onClick={() =>
                    handleUpdateCourierStatus(selectedCourier, "ACTIVE")
                  }
                  className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#0F172A] px-4 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60 transition"
                >
                  {updatingId === selectedCourier.id && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  <span>Aktifkan Kembali</span>
                </button>
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
