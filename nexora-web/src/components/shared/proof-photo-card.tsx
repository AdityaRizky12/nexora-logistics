"use client";

import { Camera, Expand, X } from "lucide-react";
import { useEffect, useState } from "react";
import { formatDateTimeID } from "@/lib/shipment-status";

interface ProofPhotoCardProps {
  photoUrl: string;
  trackingNumber: string;
  deliveredAt: string | Date | null;
  receiverNotes?: string | null;
  id?: string;
}

export function ProofPhotoCard({
  photoUrl,
  trackingNumber,
  deliveredAt,
  receiverNotes,
  id = "pod",
}: ProofPhotoCardProps) {
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    if (!lightboxOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setLightboxOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [lightboxOpen]);

  return (
    <>
      <section
        id={id}
        className="rounded-lg border border-emerald-200/90 bg-white p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-700">
            <Camera className="h-4 w-4" />
            <span>Foto Bukti Pengiriman (POD)</span>
          </div>
          <span className="text-[11px] text-slate-400">
            Klik foto untuk memperbesar
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            aria-label={`Perbesar foto bukti pengiriman ${trackingNumber}`}
            className="group relative overflow-hidden rounded-md border border-slate-200 bg-slate-50 text-left focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photoUrl}
              alt={`Bukti serah terima resi ${trackingNumber}`}
              className="h-52 w-full object-cover transition duration-200 group-hover:scale-[1.02]"
            />
            <span className="absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-md border border-slate-200/80 bg-white/95 px-2 py-1 text-[11px] font-medium text-slate-700 shadow-sm">
              <Expand className="h-3 w-3 text-slate-500" />
              <span>Perbesar</span>
            </span>
          </button>

          <div className="md:col-span-2 space-y-3 text-sm">
            <div>
              <span className="text-xs text-slate-500">Waktu Diterima</span>
              <p className="mt-0.5 font-medium text-[#0F172A]">
                {formatDateTimeID(deliveredAt)}
              </p>
            </div>

            <div>
              <span className="text-xs text-slate-500">
                Catatan / Penerima
              </span>
              <p className="mt-0.5 text-slate-700">
                {receiverNotes || "Paket diterima dalam kondisi baik."}
              </p>
            </div>
          </div>
        </div>
      </section>

      {lightboxOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Preview foto bukti pengiriman ${trackingNumber}`}
          onClick={() => setLightboxOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4"
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="relative w-full max-w-3xl overflow-hidden rounded-lg border border-slate-700 bg-slate-900 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
              <div>
                <p className="font-mono text-xs font-semibold text-white">
                  {trackingNumber}
                </p>
                <p className="text-[11px] text-slate-400">
                  Diterima: {formatDateTimeID(deliveredAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxOpen(false)}
                aria-label="Tutup preview foto"
                className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center justify-center bg-slate-950 p-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photoUrl}
                alt={`Foto penuh bukti pengiriman ${trackingNumber}`}
                className="max-h-[75vh] w-auto rounded object-contain"
              />
            </div>

            {receiverNotes && (
              <div className="border-t border-slate-800 px-4 py-2.5 text-xs text-slate-300">
                Catatan: {receiverNotes}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
