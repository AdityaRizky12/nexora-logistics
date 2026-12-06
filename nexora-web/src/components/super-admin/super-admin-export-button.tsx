"use client";

import { Calendar, ChevronDown, Download, FileSpreadsheet } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

interface SuperAdminExportButtonProps {
  tenantId?: string;
}

type PresetKey = "ALL" | "TODAY" | "LAST_7_DAYS" | "THIS_MONTH";

function formatWibDateInput(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function getPresetRange(preset: PresetKey): { startDate: string; endDate: string } {
  if (preset === "ALL") {
    return { startDate: "", endDate: "" };
  }

  const todayWib = formatWibDateInput(new Date());
  if (preset === "TODAY") {
    return { startDate: todayWib, endDate: todayWib };
  }

  if (preset === "THIS_MONTH") {
    const [year, month] = todayWib.split("-");
    return { startDate: `${year}-${month}-01`, endDate: todayWib };
  }

  // LAST_7_DAYS (inclusive: today and previous 6 days in WIB)
  const anchor = new Date(`${todayWib}T12:00:00+07:00`);
  anchor.setUTCDate(anchor.getUTCDate() - 6);
  return {
    startDate: formatWibDateInput(anchor),
    endDate: todayWib,
  };
}

function formatShortDateID(value: string): string {
  if (!value) return "";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(new Date(`${value}T12:00:00+07:00`));
}

const PRESET_OPTIONS: { key: PresetKey; label: string }[] = [
  { key: "ALL", label: "Semua Periode" },
  { key: "TODAY", label: "Hari Ini" },
  { key: "LAST_7_DAYS", label: "7 Hari Terakhir" },
  { key: "THIS_MONTH", label: "Bulan Ini" },
];

export function SuperAdminExportButton({
  tenantId,
}: SuperAdminExportButtonProps) {
  const [open, setOpen] = useState(false);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    function handleMouseDown(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const activePreset = useMemo<PresetKey | null>(() => {
    if (!startDate && !endDate) return "ALL";
    for (const option of PRESET_OPTIONS) {
      if (option.key === "ALL") continue;
      const range = getPresetRange(option.key);
      if (range.startDate === startDate && range.endDate === endDate) {
        return option.key;
      }
    }
    return null;
  }, [startDate, endDate]);

  const periodSummary = useMemo(() => {
    if (startDate && endDate) {
      const [from, to] =
        startDate <= endDate ? [startDate, endDate] : [endDate, startDate];
      return `${formatShortDateID(from)} – ${formatShortDateID(to)}`;
    }
    if (startDate) return `Mulai ${formatShortDateID(startDate)}`;
    if (endDate) return `Sampai ${formatShortDateID(endDate)}`;
    return "Semua Periode";
  }, [startDate, endDate]);

  const exportHref = useMemo(() => {
    const params = new URLSearchParams();
    if (tenantId) params.set("tenantId", tenantId);

    if (startDate && endDate && startDate > endDate) {
      params.set("startDate", endDate);
      params.set("endDate", startDate);
    } else {
      if (startDate) params.set("startDate", startDate);
      if (endDate) params.set("endDate", endDate);
    }

    const qs = params.toString();
    return `/api/reports/super-admin/export${qs ? `?${qs}` : ""}`;
  }, [tenantId, startDate, endDate]);

  function handleSelectPreset(preset: PresetKey) {
    const range = getPresetRange(preset);
    setStartDate(range.startDate);
    setEndDate(range.endDate);
  }

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#0F172A] px-3 text-xs font-medium text-white hover:bg-slate-800 transition cursor-pointer"
      >
        <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-400" />
        <span>Export Laporan Global (.xlsx)</span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-slate-400 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Pilih periode export laporan global"
          className="absolute right-0 top-full z-50 mt-2 w-80 rounded-lg border border-slate-200 bg-white p-4 shadow-lg"
        >
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
              <Calendar className="h-3.5 w-3.5 text-[#F25C05]" />
              <span>Periode Export Excel</span>
            </div>
            <span className="text-[11px] font-medium text-slate-500">
              3 Sheet Eksekutif
            </span>
          </div>

          {/* Preset Cepat */}
          <div className="mt-3">
            <span className="block text-[11px] font-medium text-slate-500 mb-1.5">
              Pilihan Cepat
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {PRESET_OPTIONS.map((option) => {
                const isSelected = activePreset === option.key;
                return (
                  <button
                    key={option.key}
                    type="button"
                    onClick={() => handleSelectPreset(option.key)}
                    className={`rounded-md border px-2.5 py-1.5 text-left text-xs transition cursor-pointer ${
                      isSelected
                        ? "border-[#F25C05] bg-[#FFF4ED] font-semibold text-[#EA580C]"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Input Tanggal Kustom */}
          <div className="mt-3.5 grid grid-cols-2 gap-2.5">
            <div>
              <label
                htmlFor="super-admin-export-start"
                className="block text-[11px] font-medium text-slate-500 mb-1"
              >
                Dari
              </label>
              <input
                id="super-admin-export-start"
                type="date"
                value={startDate}
                max={endDate || undefined}
                onChange={(e) => setStartDate(e.target.value)}
                className="h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-900 focus:border-[#F25C05] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="super-admin-export-end"
                className="block text-[11px] font-medium text-slate-500 mb-1"
              >
                Sampai
              </label>
              <input
                id="super-admin-export-end"
                type="date"
                value={endDate}
                min={startDate || undefined}
                onChange={(e) => setEndDate(e.target.value)}
                className="h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-900 focus:border-[#F25C05] focus:outline-none"
              />
            </div>
          </div>

          <p className="mt-3 text-[11px] text-slate-500">
            Periode aktif:{" "}
            <span className="font-semibold text-slate-800">{periodSummary}</span>
          </p>

          <a
            href={exportHref}
            download
            onClick={() => setOpen(false)}
            className="mt-3 inline-flex h-9 w-full items-center justify-center gap-2 rounded-md bg-[#F25C05] px-3 text-xs font-semibold text-white shadow-xs hover:bg-[#D94E04] transition"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Unduh Excel (.xlsx)</span>
          </a>
        </div>
      )}
    </div>
  );
}
