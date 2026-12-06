"use client";

import { useRouter } from "next/navigation";
import { ArrowRight, Search } from "lucide-react";
import { useState, type FormEvent } from "react";

interface TrackingSearchFormProps {
  initialValue?: string;
  variant?: "hero" | "compact";
  placeholder?: string;
}

export function TrackingSearchForm({
  initialValue = "",
  variant = "hero",
  placeholder = "Masukkan nomor resi (mis. NXR-20261130-001)",
}: TrackingSearchFormProps) {
  const router = useRouter();
  const [awb, setAwb] = useState(initialValue);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleaned = awb.trim().toUpperCase();
    if (!cleaned) {
      return;
    }
    router.push(`/track/${encodeURIComponent(cleaned)}`);
  }

  if (variant === "compact") {
    return (
      <form
        onSubmit={handleSubmit}
        className="flex w-full max-w-md items-center gap-2"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            name="awb"
            aria-label="Nomor Resi"
            value={awb}
            onChange={(e) => setAwb(e.target.value)}
            placeholder={placeholder}
            className="h-9 w-full rounded-md border border-slate-200 bg-white pl-8 pr-3 font-mono text-xs text-slate-900 placeholder:font-sans placeholder:text-slate-400 transition focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
          />
        </div>
        <button
          type="submit"
          className="inline-flex h-9 shrink-0 items-center justify-center rounded-md bg-slate-900 px-3.5 text-xs font-medium text-white transition hover:bg-slate-800"
        >
          Lacak
        </button>
      </form>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col sm:flex-row w-full max-w-xl gap-2.5"
    >
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          name="awb"
          aria-label="Nomor Resi Pengiriman"
          value={awb}
          onChange={(e) => setAwb(e.target.value)}
          placeholder={placeholder}
          className="h-11 w-full rounded-md border border-white/20 bg-white pl-10 pr-4 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
        />
      </div>
      <button
        type="submit"
        className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-md bg-blue-600 px-5 text-sm font-medium text-white transition hover:bg-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-400/50"
      >
        <span>Lacak Paket</span>
        <ArrowRight className="h-4 w-4" />
      </button>
    </form>
  );
}
