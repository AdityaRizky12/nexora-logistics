"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Camera,
  ExternalLink,
  Filter,
  RotateCcw,
  X,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import type {
  CompletedShipmentReportRow,
  CompletedShipmentsReportSummary,
} from "@/lib/completed-reports";
import { formatDateTimeID, formatRupiah } from "@/lib/shipment-status";
import type { TransportMode } from "@/generated/prisma/enums";

const MODE_META: Record<
  TransportMode,
  { label: string; dotClass: string }
> = {
  LAND: {
    label: "Darat",
    dotClass: "bg-slate-500",
  },
  SEA: {
    label: "Laut",
    dotClass: "bg-teal-600",
  },
  AIR: {
    label: "Udara",
    dotClass: "bg-[#F25C05]",
  },
};

function formatWeightKg(weight: number): string {
  return `${weight.toLocaleString("id-ID", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })} kg`;
}

function getPodPhotoPath(trackingNumber: string): string {
  return `/api/shipments/${encodeURIComponent(trackingNumber)}/pod-photo`;
}

export interface ReportCourierOption {
  id: string;
  name: string;
}

interface CompletedShipmentsReportProps {
  rows: CompletedShipmentReportRow[];
  summary: CompletedShipmentsReportSummary;
  couriers: ReportCourierOption[];
  initialStartDate: string;
  initialEndDate: string;
  initialCourierId: string;
}

export function CompletedShipmentsReport({
  rows,
  summary,
  couriers,
  initialStartDate,
  initialEndDate,
  initialCourierId,
}: CompletedShipmentsReportProps) {
  const router = useRouter();
  const [startDate, setStartDate] = useState(initialStartDate);
  const [endDate, setEndDate] = useState(initialEndDate);
  const [courierId, setCourierId] = useState(initialCourierId);
  const [previewRow, setPreviewRow] =
    useState<CompletedShipmentReportRow | null>(null);
  const [photoLoadError, setPhotoLoadError] = useState(false);

  useEffect(() => {
    if (!previewRow) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setPreviewRow(null);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [previewRow]);

  function buildQueryString(next: {
    startDate: string;
    endDate: string;
    courierId: string;
  }): string {
    const params = new URLSearchParams();
    if (next.startDate) params.set("startDate", next.startDate);
    if (next.endDate) params.set("endDate", next.endDate);
    if (next.courierId) params.set("courierId", next.courierId);
    const qs = params.toString();
    return qs ? `?${qs}` : "";
  }

  function handleApplyFilter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    router.push(
      `/admin/reports${buildQueryString({ startDate, endDate, courierId })}`
    );
  }

  function handleReset() {
    setStartDate("");
    setEndDate("");
    setCourierId("");
    router.push("/admin/reports");
  }

  function openPhotoPreview(row: CompletedShipmentReportRow) {
    setPhotoLoadError(false);
    setPreviewRow(row);
  }

  const hasActiveFilter = Boolean(
    initialStartDate || initialEndDate || initialCourierId
  );

  return (
    <>
      <section className="rounded-lg border border-slate-200/80 bg-white overflow-hidden">
        {/* Section Title */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 px-4 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Laporan Pengiriman Selesai
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Rekapitulasi paket berstatus Terkirim lengkap dengan filter
              periode dan kurir.
            </p>
          </div>

          {hasActiveFilter && (
            <span className="inline-flex items-center rounded-md bg-[#FFF4ED] px-2 py-0.5 text-[11px] font-medium text-[#EA580C]">
              Filter aktif
            </span>
          )}
        </div>

        {/* Filter Bar + Compact Single-Line Summary */}
        <form
          onSubmit={handleApplyFilter}
          className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-200/80 bg-slate-50/50 px-4 py-3"
        >
          <div className="flex flex-wrap items-end gap-2.5">
            <div>
              <label
                htmlFor="report-start-date"
                className="block text-[11px] font-medium text-slate-500 mb-1"
              >
                Dari Tanggal
              </label>
              <input
                id="report-start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="h-8 rounded-md border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#F25C05] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="report-end-date"
                className="block text-[11px] font-medium text-slate-500 mb-1"
              >
                Sampai Tanggal
              </label>
              <input
                id="report-end-date"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="h-8 rounded-md border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#F25C05] focus:outline-none"
              />
            </div>

            <div className="min-w-[170px]">
              <label
                htmlFor="report-courier"
                className="block text-[11px] font-medium text-slate-500 mb-1"
              >
                Kurir
              </label>
              <select
                id="report-courier"
                value={courierId}
                onChange={(e) => setCourierId(e.target.value)}
                className="h-8 w-full rounded-md border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-[#F25C05] focus:outline-none"
              >
                <option value="">Semua Kurir</option>
                {couriers.map((courier) => (
                  <option key={courier.id} value={courier.id}>
                    {courier.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="submit"
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 transition"
              >
                <Filter className="h-3 w-3 text-slate-500" />
                <span>Terapkan</span>
              </button>

              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs font-medium text-slate-500 hover:text-slate-800 transition"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          <p className="text-xs text-slate-500 tabular-nums lg:pb-1">
            Menampilkan{" "}
            <span className="font-semibold text-slate-900">
              {summary.totalCount.toLocaleString("id-ID")} paket
            </span>{" "}
            · Total{" "}
            <span className="font-semibold text-slate-900">
              {formatWeightKg(summary.totalWeightKg)}
            </span>{" "}
            ·{" "}
            <span className="font-semibold text-slate-900">
              {formatRupiah(summary.totalRevenue)}
            </span>
          </p>
        </form>

        {/* Detailed Completed Shipments Table */}
        {rows.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-900">
              Tidak ada paket selesai pada filter ini
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Ubah rentang tanggal atau pilih Semua Kurir untuk melihat data
              lainnya.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50/40 text-[11px] font-medium text-slate-500">
                  <th className="px-4 py-2.5">Nomor Resi</th>
                  <th className="px-4 py-2.5">Tanggal &amp; Jam Selesai</th>
                  <th className="px-4 py-2.5">Pengirim &amp; Penerima</th>
                  <th className="px-4 py-2.5">Moda &amp; Berat</th>
                  <th className="px-4 py-2.5 text-right">Ongkir</th>
                  <th className="px-4 py-2.5">Kurir &amp; Armada</th>
                  <th className="px-4 py-2.5 text-center">Bukti POD</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70">
                {rows.map((row) => {
                  const modeMeta = MODE_META[row.transportMode];
                  return (
                    <tr
                      key={row.id}
                      className="hover:bg-slate-50/60 transition"
                    >
                      <td className="px-4 py-3 whitespace-nowrap align-top">
                        <Link
                          href={`/admin/shipments/${row.id}`}
                          className="font-mono text-xs font-medium text-slate-900 hover:text-[#F25C05] transition"
                        >
                          {row.trackingNumber}
                        </Link>
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap align-top text-xs text-slate-600 tabular-nums">
                        {formatDateTimeID(row.completedAt)}
                      </td>

                      <td className="px-4 py-3 align-top min-w-[200px]">
                        <p className="text-xs font-medium text-slate-900">
                          {row.senderName}{" "}
                          <span className="text-slate-400 font-normal">→</span>{" "}
                          {row.receiverName}
                        </p>
                        <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-slate-500">
                          <span>{row.originCity}</span>
                          <ArrowRight className="h-2.5 w-2.5 text-slate-400" />
                          <span>{row.destCity}</span>
                        </p>
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap align-top">
                        <div className="flex items-center gap-1.5 text-xs">
                          <span className="inline-flex items-center gap-1.5 text-slate-600">
                            <span
                              aria-hidden="true"
                              className={`h-1.5 w-1.5 rounded-full ${modeMeta.dotClass}`}
                            />
                            <span>{modeMeta.label}</span>
                          </span>
                          <span className="text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-mono text-slate-800 tabular-nums">
                            {formatWeightKg(row.weightKg)}
                          </span>
                        </div>
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap align-top text-right text-xs font-semibold text-slate-900 tabular-nums">
                        {formatRupiah(row.shippingCost)}
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap align-top">
                        <p className="text-xs font-medium text-slate-900">
                          {row.courierName}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">
                          {row.courierVehicleInfo ?? "-"}
                        </p>
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap align-top text-center">
                        {row.hasProofPhoto ? (
                          <button
                            type="button"
                            onClick={() => openPhotoPreview(row)}
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#EA580C] hover:text-[#D94E04] hover:underline transition cursor-pointer"
                          >
                            <Camera className="h-3.5 w-3.5 shrink-0" />
                            <span>Lihat Foto</span>
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">-</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Lightbox Modal Preview Foto POD */}
      {previewRow && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pod-modal-title"
          onClick={() => setPreviewRow(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-[1px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-200/80 px-4 py-3.5">
              <div>
                <h3
                  id="pod-modal-title"
                  className="text-sm font-semibold text-slate-900"
                >
                  Bukti Pengiriman (POD) ·{" "}
                  <span className="font-mono text-[#EA580C]">
                    {previewRow.trackingNumber}
                  </span>
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {previewRow.senderName} → {previewRow.receiverName} (
                  {previewRow.destCity})
                </p>
              </div>

              <button
                type="button"
                onClick={() => setPreviewRow(null)}
                aria-label="Tutup preview foto"
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="bg-slate-50 p-4 flex items-center justify-center min-h-[260px]">
              {photoLoadError ? (
                <div className="text-center py-8">
                  <p className="text-xs font-medium text-slate-700">
                    Gagal memuat preview gambar di modal.
                  </p>
                  <a
                    href={getPodPhotoPath(previewRow.trackingNumber)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[#EA580C] hover:underline"
                  >
                    <span>Coba buka langsung di tab baru</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              ) : (
                <Image
                  src={getPodPhotoPath(previewRow.trackingNumber)}
                  alt={`Bukti pengiriman resi ${previewRow.trackingNumber}`}
                  width={900}
                  height={675}
                  unoptimized
                  onError={() => setPhotoLoadError(true)}
                  className="max-h-[65vh] w-auto max-w-full rounded-lg border border-slate-200/80 object-contain bg-white"
                />
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 bg-white px-4 py-3 text-xs">
              <div className="text-slate-500">
                Kurir:{" "}
                <span className="font-medium text-slate-800">
                  {previewRow.courierName}
                </span>{" "}
                · {formatDateTimeID(previewRow.completedAt)}
              </div>

              <a
                href={getPodPhotoPath(previewRow.trackingNumber)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-[#EA580C] hover:text-[#D94E04] hover:underline"
              >
                <span>Buka di Tab Baru</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
