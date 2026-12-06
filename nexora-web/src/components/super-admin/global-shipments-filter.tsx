"use client";

import { useRouter } from "next/navigation";
import { RotateCcw, Search } from "lucide-react";
import { useState, type FormEvent } from "react";
import { ShipmentStatus } from "@/generated/prisma/enums";

interface TenantOption {
  id: string;
  name: string;
  codePrefix: string;
}

const STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: "", label: "Semua Status" },
  { value: ShipmentStatus.PENDING, label: "Menunggu" },
  { value: ShipmentStatus.VERIFIED, label: "Terverifikasi" },
  { value: ShipmentStatus.PICKED_UP, label: "Dijemput" },
  { value: ShipmentStatus.IN_TRANSIT, label: "Dalam Perjalanan" },
  { value: ShipmentStatus.OUT_FOR_DELIVERY, label: "Diantar Kurir" },
  { value: ShipmentStatus.DELIVERED, label: "Terkirim" },
  { value: ShipmentStatus.ISSUE, label: "Kendala" },
];

export function GlobalShipmentsFilter({
  tenants,
  initialQuery,
  initialTenantId,
  initialStatus,
  totalResults,
}: {
  tenants: TenantOption[];
  initialQuery: string;
  initialTenantId: string;
  initialStatus: string;
  totalResults: number;
}) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [tenantId, setTenantId] = useState(initialTenantId);
  const [status, setStatus] = useState(initialStatus);

  function applyFilter(
    nextQuery: string,
    nextTenantId: string,
    nextStatus: string
  ) {
    const params = new URLSearchParams();
    const trimmed = nextQuery.trim();
    if (trimmed) params.set("q", trimmed);
    if (nextTenantId) params.set("tenantId", nextTenantId);
    if (nextStatus) params.set("status", nextStatus);
    const qs = params.toString();
    router.push(
      qs ? `/super-admin/shipments?${qs}` : "/super-admin/shipments"
    );
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    applyFilter(query, tenantId, status);
  }

  function handleReset() {
    setQuery("");
    setTenantId("");
    setStatus("");
    router.push("/super-admin/shipments");
  }

  const hasFilters = Boolean(initialQuery || initialTenantId || initialStatus);

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 px-4 py-3 border-b border-slate-200/80 bg-white"
    >
      <div className="flex flex-1 flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            name="q"
            aria-label="Cari nomor resi"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nomor resi..."
            className="h-8.5 w-full rounded-md border border-slate-200 bg-white pl-8.5 pr-3 font-mono text-xs text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-300"
          />
        </div>

        <select
          name="tenantId"
          aria-label="Filter perusahaan ekspedisi"
          value={tenantId}
          onChange={(e) => {
            const next = e.target.value;
            setTenantId(next);
            applyFilter(query, next, status);
          }}
          className="h-8.5 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-300"
        >
          <option value="">Semua Ekspedisi</option>
          {tenants.map((tenant) => (
            <option key={tenant.id} value={tenant.id}>
              {tenant.name} ({tenant.codePrefix})
            </option>
          ))}
        </select>

        <select
          name="status"
          aria-label="Filter status pengiriman"
          value={status}
          onChange={(e) => {
            const next = e.target.value;
            setStatus(next);
            applyFilter(query, tenantId, next);
          }}
          className="h-8.5 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-300"
        >
          {STATUS_OPTIONS.map((opt) => (
            <option key={opt.value || "all"} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <button
          type="submit"
          className="inline-flex h-8.5 items-center justify-center rounded-md border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition"
        >
          Cari
        </button>

        {hasFilters && (
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex h-8.5 items-center gap-1 rounded-md px-2 text-xs font-medium text-slate-500 hover:text-slate-900 transition"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Reset</span>
          </button>
        )}
      </div>

      <span className="text-xs text-slate-400 tabular-nums shrink-0">
        {totalResults} pengiriman
      </span>
    </form>
  );
}
