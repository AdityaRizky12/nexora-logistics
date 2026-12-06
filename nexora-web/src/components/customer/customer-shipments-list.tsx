"use client";

import Link from "next/link";
import { ArrowRight, Camera, Plus, QrCode, Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import type { ShipmentStatus } from "@/generated/prisma/enums";
import { SHIPMENT_STATUS_META, formatRupiah } from "@/lib/shipment-status";

export interface CustomerShipmentListItem {
  id: string;
  trackingNumber: string;
  originCity: string;
  destCity: string;
  receiverName: string;
  receiverPhone: string;
  weightKg: number;
  shippingCost: number;
  status: ShipmentStatus;
  hasProofPhoto: boolean;
  tenantName: string;
}

type StatusFilter = "ALL" | "IN_PROGRESS" | "DELIVERED";

function formatWeightKg(weight: number): string {
  return `${weight.toLocaleString("id-ID", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })} kg`;
}

export function CustomerShipmentsList({
  shipments,
}: {
  shipments: CustomerShipmentListItem[];
}) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const counts = useMemo(() => {
    let delivered = 0;
    let inProgress = 0;
    for (const s of shipments) {
      if (s.status === "DELIVERED") {
        delivered += 1;
      } else {
        inProgress += 1;
      }
    }
    return {
      all: shipments.length,
      inProgress,
      delivered,
    };
  }, [shipments]);

  const filteredShipments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return shipments.filter((item) => {
      if (statusFilter === "DELIVERED" && item.status !== "DELIVERED") {
        return false;
      }
      if (statusFilter === "IN_PROGRESS" && item.status === "DELIVERED") {
        return false;
      }
      if (q) {
        const matchesTracking = item.trackingNumber.toLowerCase().includes(q);
        const matchesReceiver = item.receiverName.toLowerCase().includes(q);
        if (!matchesTracking && !matchesReceiver) {
          return false;
        }
      }
      return true;
    });
  }, [shipments, statusFilter, searchQuery]);

  const filterTabs: { key: StatusFilter; label: string; count: number }[] = [
    { key: "ALL", label: "Semua", count: counts.all },
    { key: "IN_PROGRESS", label: "Dalam Proses", count: counts.inProgress },
    { key: "DELIVERED", label: "Selesai", count: counts.delivered },
  ];

  const hasActiveFilter = statusFilter !== "ALL" || searchQuery.trim() !== "";

  return (
    <section className="rounded-lg border border-slate-200/90 bg-white overflow-hidden">
      {/* Header + Filter Bar */}
      <div className="border-b border-slate-200/80 px-5 py-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#18181B]">
            Daftar Pengiriman Saya
          </h2>
          <span className="text-xs text-slate-500 tabular-nums">
            {hasActiveFilter
              ? `${filteredShipments.length.toLocaleString("id-ID")} dari ${shipments.length.toLocaleString("id-ID")} resi`
              : `${shipments.length.toLocaleString("id-ID")} resi`}
          </span>
        </div>

        {shipments.length > 0 && (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            {/* Quick Status Tabs */}
            <div
              role="tablist"
              aria-label="Filter status pengiriman"
              className="inline-flex w-fit items-center rounded-md bg-slate-100/90 p-0.5 border border-slate-200/70"
            >
              {filterTabs.map((tab) => {
                const active = statusFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setStatusFilter(tab.key)}
                    className={`inline-flex items-center gap-1.5 rounded-[5px] px-3 py-1.5 text-xs transition ${
                      active
                        ? "bg-white text-[#18181B] font-semibold shadow-xs"
                        : "text-slate-600 hover:text-[#18181B]"
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`text-[11px] tabular-nums ${
                        active ? "text-[#F25C05] font-semibold" : "text-slate-400"
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Compact Search */}
            <div className="relative w-full sm:w-72">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nomor resi atau penerima..."
                aria-label="Cari nomor resi atau nama penerima"
                className="h-8 w-full rounded-md border border-slate-200 bg-white pl-8 pr-8 text-xs text-[#18181B] placeholder:text-slate-400 focus:border-[#F25C05] focus:outline-none focus:ring-2 focus:ring-[#F25C05]/15 transition"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Hapus pencarian"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Empty States or Data Table */}
      {shipments.length === 0 ? (
        <div className="px-6 py-12 text-center">
          <p className="text-sm font-medium text-[#18181B]">
            Belum ada pengiriman tercatat
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Mulai buat pengiriman pertama Anda untuk mendapatkan nomor resi dan
            label QR.
          </p>
          <Link
            href="/customer/shipments/new"
            className="mt-5 inline-flex h-9 items-center gap-1.5 rounded-md bg-[#F25C05] px-4 text-xs font-semibold text-white hover:bg-[#D94E04] transition"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Buat Pengiriman Baru</span>
          </Link>
        </div>
      ) : filteredShipments.length === 0 ? (
        <div className="px-6 py-12 text-center">
          <p className="text-sm font-medium text-[#18181B]">
            Tidak ada pengiriman yang cocok
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Ubah filter status atau kata kunci pencarian untuk melihat pengiriman
            lainnya.
          </p>
          <button
            type="button"
            onClick={() => {
              setStatusFilter("ALL");
              setSearchQuery("");
            }}
            className="mt-4 inline-flex h-8 items-center rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-[#18181B] hover:bg-slate-50 transition"
          >
            Reset Filter
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200/80 bg-slate-50/60 text-[11px] font-medium text-slate-500">
                <th className="px-5 py-2.5">Nomor Resi</th>
                <th className="px-5 py-2.5">Rute</th>
                <th className="px-5 py-2.5">Penerima</th>
                <th className="px-5 py-2.5">Berat &amp; Ongkir</th>
                <th className="px-5 py-2.5">Status</th>
                <th className="px-5 py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70">
              {filteredShipments.map((shipment) => {
                const statusMeta = SHIPMENT_STATUS_META[shipment.status];
                return (
                  <tr
                    key={shipment.id}
                    className="hover:bg-slate-50/70 transition"
                  >
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <Link
                        href={`/track/${encodeURIComponent(
                          shipment.trackingNumber
                        )}`}
                        className="font-mono text-xs font-semibold text-[#18181B] hover:text-[#F25C05] transition"
                      >
                        {shipment.trackingNumber}
                      </Link>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {shipment.tenantName}
                      </p>
                    </td>

                    <td className="px-5 py-3.5 whitespace-nowrap text-xs font-medium text-[#18181B]">
                      <span className="inline-flex items-center gap-1.5">
                        <span>{shipment.originCity}</span>
                        <ArrowRight className="h-3 w-3 text-slate-400" />
                        <span>{shipment.destCity}</span>
                      </span>
                    </td>

                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <p className="text-xs font-medium text-[#18181B]">
                        {shipment.receiverName}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                        {shipment.receiverPhone}
                      </p>
                    </td>

                    <td className="px-5 py-3.5 whitespace-nowrap text-xs tabular-nums">
                      <p className="font-semibold text-[#18181B]">
                        {formatRupiah(shipment.shippingCost)}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {formatWeightKg(shipment.weightKg)}
                      </p>
                    </td>

                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium ${statusMeta.badgeClass}`}
                      >
                        <span
                          aria-hidden="true"
                          className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`}
                        />
                        {statusMeta.label}
                      </span>
                    </td>

                    <td className="px-5 py-3.5 whitespace-nowrap text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {shipment.status === "DELIVERED" &&
                          shipment.hasProofPhoto && (
                            <Link
                              href={`/track/${encodeURIComponent(
                                shipment.trackingNumber
                              )}#pod`}
                              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-[#EA580C] hover:border-[#F25C05]/40 hover:bg-[#FFF4ED]/60 transition"
                            >
                              <Camera className="h-3.5 w-3.5" />
                              <span>Bukti POD</span>
                            </Link>
                          )}
                        <Link
                          href={`/customer/shipments/${shipment.id}/label`}
                          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-[#18181B] hover:border-slate-300 hover:bg-slate-50 transition"
                        >
                          <QrCode className="h-3.5 w-3.5 text-slate-500" />
                          <span>Label QR</span>
                        </Link>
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
  );
}
