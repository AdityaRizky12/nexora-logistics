import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Check,
  Clock,
  MapPin,
  Package,
  Truck,
  UserCheck,
} from "lucide-react";
import { ProofPhotoCard } from "@/components/shared/proof-photo-card";
import type { ShipmentStatus } from "@/generated/prisma/enums";
import { TRANSPORT_MODE_META } from "@/lib/shipment-status";
import type { PublicShipmentTracking } from "@/lib/tracking";

const STATUS_META: Record<
  ShipmentStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  PENDING: {
    label: "PENDING",
    badgeClass: "border-amber-200 bg-amber-50 text-amber-800",
    dotClass: "bg-amber-500",
  },
  VERIFIED: {
    label: "VERIFIED",
    badgeClass: "border-blue-200 bg-blue-50 text-blue-700",
    dotClass: "bg-[#2563EB]",
  },
  PICKED_UP: {
    label: "PICKED_UP",
    badgeClass: "border-indigo-200 bg-indigo-50 text-indigo-700",
    dotClass: "bg-indigo-500",
  },
  IN_TRANSIT: {
    label: "IN_TRANSIT",
    badgeClass: "border-teal-200 bg-teal-50 text-[#0F766E]",
    dotClass: "bg-[#0D9488]",
  },
  OUT_FOR_DELIVERY: {
    label: "OUT_FOR_DELIVERY",
    badgeClass: "border-sky-200 bg-sky-50 text-sky-700",
    dotClass: "bg-sky-500",
  },
  DELIVERED: {
    label: "DELIVERED",
    badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-700",
    dotClass: "bg-emerald-500",
  },
  ISSUE: {
    label: "ISSUE",
    badgeClass: "border-red-200 bg-red-50 text-red-700",
    dotClass: "bg-red-500",
  },
};

const STEPPER_STAGES = [
  { key: "created", label: "Dibuat" },
  { key: "picked_up", label: "Dijemput" },
  { key: "in_transit", label: "Dalam Perjalanan" },
  { key: "delivered", label: "Terkirim" },
] as const;

function statusToStepIndex(status: ShipmentStatus): number {
  switch (status) {
    case "PENDING":
    case "VERIFIED":
      return 0;
    case "PICKED_UP":
      return 1;
    case "IN_TRANSIT":
    case "OUT_FOR_DELIVERY":
      return 2;
    case "DELIVERED":
      return 3;
    case "ISSUE":
      return -1;
  }
}

function getActiveStepIndex(shipment: PublicShipmentTracking): number {
  if (shipment.status !== "ISSUE") {
    return statusToStepIndex(shipment.status);
  }
  const latestNonIssue = shipment.trackingLogs.find(
    (log) => log.status !== "ISSUE"
  );
  return latestNonIssue ? statusToStepIndex(latestNonIssue.status) : 0;
}

function formatDateTime(iso: string | null): string {
  if (!iso) return "Menunggu penjadwalan";
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(new Date(iso)) + " WIB";
}

function formatDateOnly(iso: string | null): string {
  if (!iso) return "Menunggu penjadwalan";
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(new Date(iso));
}

export function TrackingView({
  shipment,
}: {
  shipment: PublicShipmentTracking;
}) {
  const statusMeta = STATUS_META[shipment.status];
  const modeMeta = TRANSPORT_MODE_META[shipment.transportMode];
  const activeStep = getActiveStepIndex(shipment);
  const latestGeoLog = shipment.trackingLogs.find(
    (log) => log.lat !== null && log.lng !== null
  );
  const proofPhoto = shipment.proofPhotoUrl ?? shipment.podImageUrl;

  return (
    <div className="space-y-6">
      {/* 1. Kartu Ringkasan Resi */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-5 border-b border-slate-200">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Nomor Resi Pengiriman
            </p>
            <h1 className="mt-1 font-mono text-xl sm:text-2xl font-semibold tracking-tight text-[#0F172A]">
              {shipment.trackingNumber}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center rounded-md border px-2.5 py-1 text-xs font-medium ${modeMeta.badgeClass}`}
            >
              Moda: {modeMeta.label}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-xs font-medium ${statusMeta.badgeClass}`}
            >
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`}
              />
              {statusMeta.label}
            </span>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 text-sm">
          <div>
            <span className="flex items-center gap-1.5 text-xs text-slate-500">
              <Building2 className="h-3.5 w-3.5" />
              Perusahaan Pengirim
            </span>
            <p className="mt-1 font-medium text-[#0F172A]">
              {shipment.tenant.name}
            </p>
          </div>

          <div>
            <span className="flex items-center gap-1.5 text-xs text-slate-500">
              <MapPin className="h-3.5 w-3.5" />
              Rute Pengiriman
            </span>
            <p className="mt-1 font-medium text-[#0F172A] inline-flex items-center gap-1.5">
              <span>{shipment.originCity}</span>
              <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
              <span>{shipment.destCity}</span>
            </p>
          </div>

          <div>
            <span className="flex items-center gap-1.5 text-xs text-slate-500">
              <Clock className="h-3.5 w-3.5" />
              Estimasi Tiba
            </span>
            <p className="mt-1 font-medium text-[#0F172A]">
              {shipment.deliveredAt
                ? `Terkirim (${formatDateOnly(shipment.deliveredAt)})`
                : formatDateOnly(shipment.estimatedAt)}
            </p>
          </div>

          <div>
            <span className="flex items-center gap-1.5 text-xs text-slate-500">
              <Package className="h-3.5 w-3.5" />
              Muatan &amp; Berat
            </span>
            <p className="mt-1 font-medium text-[#0F172A] tabular-nums">
              {shipment.weightKg} kg •{" "}
              <span className="text-slate-600 font-normal">
                {shipment.packageDesc}
              </span>
            </p>
          </div>
        </div>
      </section>

      {/* Issue Alert Banner (when ISSUE) */}
      {shipment.status === "ISSUE" && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-800"
        >
          <AlertTriangle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-red-600" />
          <div>
            <p className="font-semibold">Kendala Pengiriman Tercatat</p>
            <p className="mt-0.5 text-xs text-red-700">
              Periksa riwayat aktivitas terbaru di bawah atau hubungi pihak{" "}
              {shipment.tenant.name} untuk tindak lanjut.
            </p>
          </div>
        </div>
      )}

      {/* 2. Progress Stepper Horizontal */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-5">
          Status Progres Pengiriman
        </h2>

        <div className="grid grid-cols-4 gap-2 sm:gap-4">
          {STEPPER_STAGES.map((stage, index) => {
            const isCompleted = index < activeStep;
            const isCurrent = index === activeStep;
            const isActive = isCompleted || isCurrent;

            return (
              <div key={stage.key} className="relative flex flex-col">
                <div className="flex items-center">
                  <div
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-medium transition ${
                      isCompleted
                        ? "border-[#0D9488] bg-[#0D9488] text-white"
                        : isCurrent
                        ? "border-[#2563EB] bg-[#2563EB] text-white ring-4 ring-[#2563EB]/15"
                        : "border-slate-300 bg-white text-slate-400"
                    }`}
                  >
                    {isCompleted ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <span>{index + 1}</span>
                    )}
                  </div>

                  {index < STEPPER_STAGES.length - 1 && (
                    <div
                      aria-hidden="true"
                      className={`ml-2 h-[2px] flex-1 rounded-full ${
                        index < activeStep ? "bg-[#0D9488]" : "bg-slate-200"
                      }`}
                    />
                  )}
                </div>

                <span
                  className={`mt-2.5 text-xs sm:text-sm font-medium ${
                    isActive ? "text-[#0F172A]" : "text-slate-400"
                  }`}
                >
                  {stage.label}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. Visualisasi Rute & Info Kurir */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-lg border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Visualisasi Rute &amp; Koordinat Terakhir
            </h2>
            {latestGeoLog && (
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#0D9488]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#0D9488]" />
                GPS Terdeteksi
              </span>
            )}
          </div>

          <div className="rounded-md border border-slate-200 bg-[#F8FAFC] p-4 sm:p-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
              {/* Origin */}
              <div>
                <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  Titik Asal
                </span>
                <p className="mt-1 text-sm font-semibold text-[#0F172A]">
                  {shipment.originCity}
                </p>
              </div>

              {/* Latest Courier Coordinates */}
              <div className="sm:border-x sm:border-slate-200 sm:px-4">
                <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  Posisi Terakhir Kurir
                </span>
                {latestGeoLog &&
                latestGeoLog.lat !== null &&
                latestGeoLog.lng !== null ? (
                  <div className="mt-1 space-y-1">
                    <p className="text-xs font-medium text-[#0F172A]">
                      {latestGeoLog.location}
                    </p>
                    <p className="font-mono text-xs text-[#2563EB] tabular-nums">
                      {latestGeoLog.lat.toFixed(4)},{" "}
                      {latestGeoLog.lng.toFixed(4)}
                    </p>
                  </div>
                ) : (
                  <p className="mt-1 text-xs text-slate-500">
                    Menunggu pembaruan koordinat GPS
                  </p>
                )}
              </div>

              {/* Destination */}
              <div className="sm:text-right">
                <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  Titik Tujuan
                </span>
                <p className="mt-1 text-sm font-semibold text-[#0F172A]">
                  {shipment.destCity}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Courier Identity Card */}
        <div className="rounded-lg border border-slate-200 bg-white p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-4">
              Kurir Bertugas
            </h2>

            {shipment.courier ? (
              <div className="flex items-start gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-[#0F172A]">
                  <Truck className="h-4.5 w-4.5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#0F172A]">
                    {shipment.courier.name}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {shipment.courier.vehicleInfo ?? "Armada Resmi Terverifikasi"}
                  </p>
                  <span className="mt-2 inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                    <UserCheck className="h-3 w-3 text-[#0D9488]" />
                    Mitra Terverifikasi
                  </span>
                </div>
              </div>
            ) : (
              <div className="rounded-md border border-dashed border-slate-200 bg-[#F8FAFC] p-4 text-xs text-slate-500">
                Kurir belum ditugaskan untuk pengiriman ini.
              </div>
            )}
          </div>

          <div className="mt-5 pt-4 border-t border-slate-200 text-xs text-slate-500">
            Diperbarui: {formatDateTime(shipment.updatedAt)}
          </div>
        </div>
      </section>

      {/* 4. Proof of Delivery Card (only when DELIVERED & proofPhoto exists) */}
      {shipment.status === "DELIVERED" && proofPhoto && (
        <ProofPhotoCard
          photoUrl={proofPhoto}
          trackingNumber={shipment.trackingNumber}
          deliveredAt={shipment.deliveredAt}
          receiverNotes={shipment.receiverNotes}
        />
      )}

      {/* 5. Timeline Riwayat Perjalanan */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Riwayat Perjalanan ({shipment.trackingLogs.length})
          </h2>
          <Link
            href="/"
            className="text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8] hover:underline"
          >
            Lacak resi lain
          </Link>
        </div>

        {shipment.trackingLogs.length === 0 ? (
          <p className="text-sm text-slate-500">
            Belum ada catatan aktivitas untuk resi ini.
          </p>
        ) : (
          <ol className="relative border-l border-slate-200 ml-2.5 space-y-6">
            {shipment.trackingLogs.map((log, index) => {
              const isLatest = index === 0;
              const logMeta = STATUS_META[log.status];

              return (
                <li key={log.id} className="pl-6 relative">
                  <span
                    aria-hidden="true"
                    className={`absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white ${
                      isLatest ? logMeta.dotClass : "bg-slate-300"
                    }`}
                  />

                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-[#0F172A]">
                        {log.location}
                      </span>
                      <span
                        className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium ${logMeta.badgeClass}`}
                      >
                        {logMeta.label}
                      </span>
                    </div>
                    <time className="font-mono text-xs text-slate-500 tabular-nums">
                      {formatDateTime(log.createdAt)}
                    </time>
                  </div>

                  <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                    {log.description}
                  </p>

                  {log.lat !== null && log.lng !== null && (
                    <p className="mt-1 font-mono text-[11px] text-slate-400 tabular-nums">
                      Koordinat: {log.lat.toFixed(4)}, {log.lng.toFixed(4)}
                    </p>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </div>
  );
}
