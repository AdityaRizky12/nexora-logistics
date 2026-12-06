"use client";

import { RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, useTransition } from "react";

interface LiveSyncIndicatorProps {
  intervalMs?: number;
  className?: string;
}

function formatSyncTime(date: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  })
    .format(date)
    .replace(/\./g, ":");
}

export function LiveSyncIndicator({
  intervalMs = 15000,
  className = "",
}: LiveSyncIndicatorProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [lastSyncedTime, setLastSyncedTime] = useState<string | null>(null);
  const [isTabVisible, setIsTabVisible] = useState(true);

  const triggerRefresh = useCallback(() => {
    setLastSyncedTime(formatSyncTime(new Date()));
    startTransition(() => {
      router.refresh();
    });
  }, [router]);

  useEffect(() => {
    let intervalId: number | null = null;

    const initTimerId = window.setTimeout(() => {
      setIsTabVisible(document.visibilityState === "visible");
      setLastSyncedTime(formatSyncTime(new Date()));
    }, 0);

    const stopInterval = () => {
      if (intervalId !== null) {
        window.clearInterval(intervalId);
        intervalId = null;
      }
    };

    const startInterval = () => {
      if (intervalId !== null) return;
      if (document.visibilityState !== "visible") return;

      intervalId = window.setInterval(() => {
        if (document.visibilityState === "visible") {
          triggerRefresh();
        }
      }, intervalMs);
    };

    const handleVisibilityChange = () => {
      const visible = document.visibilityState === "visible";
      setIsTabVisible(visible);

      if (visible) {
        triggerRefresh();
        startInterval();
      } else {
        stopInterval();
      }
    };

    if (document.visibilityState === "visible") {
      startInterval();
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.clearTimeout(initTimerId);
      stopInterval();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [intervalMs, triggerRefresh]);

  return (
    <div
      className={`inline-flex items-center gap-2 rounded-md border border-slate-200/80 bg-white px-2.5 py-1 text-[11px] text-slate-600 ${className}`}
    >
      <span className="inline-flex items-center gap-1.5">
        <span
          aria-hidden="true"
          className={`h-1.5 w-1.5 rounded-full transition-colors ${
            !isTabVisible
              ? "bg-slate-300"
              : isPending
                ? "bg-emerald-400 animate-pulse"
                : "bg-emerald-500"
          }`}
        />
        <span className="font-medium text-slate-700">Sinkron otomatis</span>
      </span>

      <span className="text-slate-300" aria-hidden="true">
        ·
      </span>

      <span className="font-mono text-[11px] text-slate-500 tabular-nums">
        {lastSyncedTime ?? "Aktif"}
      </span>

      <button
        type="button"
        onClick={triggerRefresh}
        disabled={isPending}
        title="Muat ulang data sekarang"
        aria-label="Muat ulang data sekarang"
        className="inline-flex h-5 w-5 items-center justify-center rounded text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-60 transition"
      >
        <RefreshCw
          className={`h-3 w-3 ${isPending ? "animate-spin text-slate-700" : ""}`}
        />
      </button>
    </div>
  );
}
