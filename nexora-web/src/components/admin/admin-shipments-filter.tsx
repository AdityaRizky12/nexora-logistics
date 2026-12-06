"use client";

import { useRouter } from "next/navigation";
import { RotateCcw, Search } from "lucide-react";
import { useState, type FormEvent } from "react";
import { ShipmentStatus } from "@/generated/prisma/enums";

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

export function AdminShipmentsFilter({
  initialQuery,
  initialStatus,
  totalResults,
}: {
  initialQuery: string;
  initialStatus: string;
  totalResults: number;
}) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [status, setStatus] = useState(initialStatus);

  function applyFilter(nextQuery: string, nextStatus: string) {
    const params = new URLSearchParams();
    const trimmed = nextQuery.trim();
    if (trimmed) {
      params.set("q", trimmed);
    }
    if (nextStatus) {
      params.set("status", nextStatus);
    }
    const qs = params.toString();
    router.push(qs ? `/admin?${qs}` : "/admin");
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    applyFilter(query, status);
  }

  function handleStatusChange(nextStatus: string) {
    setStatus(nextStatus);
    applyFilter(query, nextStatus);
  }

  function handleReset() {
    setQuery("");
    setStatus("");
    router.push("/admin");
  }

  const hasFilters = Boolean(initialQuery || initialStatus);

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-4 py-3 border-b border-slate-200/80 bg-white"
    >
      <div className="flex flex-1 flex-col sm:flex-row sm:items-center gap-2">
        <div className="relative flex-1 max-w-sm">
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
          name="status"
          aria-label="Filter status pengiriman"
          value={status}
          onChange={(e) => handleStatusChange(e.target.value)}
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
