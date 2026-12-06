"use client";

import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Lock,
  Send,
} from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import type { ShipmentStatus, TransportMode } from "@/generated/prisma/enums";
import {
  buildIssuePresets,
  buildMultimodalPresets,
  type IssuePreset,
  type StagePreset,
  type UpdatableStatus,
} from "@/lib/shipment-stages";
import { TRANSPORT_MODE_META } from "@/lib/shipment-status";

interface UpdateStatusFormProps {
  shipmentId: string;
  transportMode: TransportMode;
  originCity: string;
  destCity: string;
  currentStatus: ShipmentStatus;
  currentStep: number;
}

export function UpdateStatusForm({
  shipmentId,
  transportMode,
  originCity,
  destCity,
  currentStatus,
  currentStep,
}: UpdateStatusFormProps) {
  const router = useRouter();
  const presets = useMemo(
    () => buildMultimodalPresets(transportMode, originCity, destCity),
    [transportMode, originCity, destCity]
  );
  const issuePresets = useMemo(
    () => buildIssuePresets(transportMode, originCity, destCity),
    [transportMode, originCity, destCity]
  );

  const totalSteps = presets.length;
  const isAllStepsCompleted = currentStep >= totalSteps;
  const nextPreset = isAllStepsCompleted
    ? null
    : presets.find((p) => p.step === currentStep + 1) ?? null;

  const [selectedStep, setSelectedStep] = useState<number | null>(
    nextPreset?.step ?? null
  );
  const [selectedIssueKey, setSelectedIssueKey] = useState<string | null>(null);
  const [status, setStatus] = useState<UpdatableStatus>(
    nextPreset?.status ?? "ISSUE"
  );
  const [location, setLocation] = useState(nextPreset?.location ?? "");
  const [description, setDescription] = useState(
    nextPreset?.description ?? ""
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (currentStatus === "DELIVERED") {
    return (
      <div className="flex items-start gap-3 rounded-md border border-emerald-200 bg-emerald-50/70 px-4 py-3.5 text-xs text-emerald-800">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
        <div>
          <p className="font-semibold">
            Pengiriman Telah Diselesaikan oleh Kurir (DELIVERED)
          </p>
          <p className="mt-0.5 text-emerald-700 leading-relaxed">
            Paket telah diterima oleh penerima dan dikonfirmasi oleh kurir.
            Pembaruan status dari panel Admin dinonaktifkan.
          </p>
        </div>
      </div>
    );
  }

  function handleSelectPreset(preset: StagePreset) {
    if (preset.step !== currentStep + 1) return;
    setSelectedStep(preset.step);
    setSelectedIssueKey(null);
    setStatus(preset.status);
    setLocation(preset.location);
    setDescription(preset.description);
    setErrorMessage(null);
    setSuccessMessage(null);
  }

  function handleSelectIssuePreset(preset: IssuePreset) {
    setSelectedStep(null);
    setSelectedIssueKey(preset.key);
    setStatus("ISSUE");
    setLocation(preset.location);
    setDescription(preset.description);
    setErrorMessage(null);
    setSuccessMessage(null);
  }

  function handleStatusChange(nextValue: UpdatableStatus) {
    setErrorMessage(null);
    setSuccessMessage(null);

    if (nextValue === "ISSUE") {
      setStatus("ISSUE");
      setSelectedStep(null);
      setSelectedIssueKey(null);
      if (nextPreset && location === nextPreset.location) {
        setLocation("");
      }
      if (nextPreset && description === nextPreset.description) {
        setDescription("");
      }
      return;
    }

    if (nextPreset && nextValue === nextPreset.status) {
      handleSelectPreset(nextPreset);
    }
  }

  function handleToggleIssueMode() {
    if (status === "ISSUE") {
      if (nextPreset) {
        handleSelectPreset(nextPreset);
      }
      return;
    }
    handleStatusChange("ISSUE");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (status !== "ISSUE" && selectedStep !== currentStep + 1) {
      setErrorMessage(
        `Tahap harus dijalankan berurutan. Selesaikan tahap ${
          currentStep + 1
        } terlebih dahulu.`
      );
      return;
    }

    setIsSubmitting(true);

    try {
      const payload: {
        status: UpdatableStatus;
        step?: number;
        location: string;
        description: string;
      } = {
        status,
        location,
        description,
      };

      if (status !== "ISSUE" && selectedStep !== null) {
        payload.step = selectedStep;
      }

      const response = await fetch(
        `/api/admin/shipments/${encodeURIComponent(shipmentId)}/status`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      const data = (await response.json()) as {
        error?: string;
        message?: string;
        shipment?: { currentStep?: number };
      };

      if (!response.ok) {
        setErrorMessage(data.error ?? "Gagal memperbarui status pengiriman.");
        return;
      }

      setSuccessMessage(
        data.message ?? "Status & riwayat perjalanan berhasil ditambahkan."
      );

      if (status === "ISSUE") {
        setSelectedIssueKey(null);
        if (nextPreset) {
          setSelectedStep(nextPreset.step);
          setStatus(nextPreset.status);
          setLocation(nextPreset.location);
          setDescription(nextPreset.description);
        } else {
          setLocation("");
          setDescription("");
        }
      } else if (selectedStep !== null) {
        const upcoming =
          presets.find((p) => p.step === selectedStep + 1) ?? null;
        if (upcoming) {
          setSelectedStep(upcoming.step);
          setStatus(upcoming.status);
          setLocation(upcoming.location);
          setDescription(upcoming.description);
        } else {
          setSelectedStep(null);
          setStatus("ISSUE");
          setLocation("");
          setDescription("");
        }
      }

      router.refresh();
    } catch {
      setErrorMessage("Terjadi gangguan koneksi. Silakan coba lagi.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const modeMeta = TRANSPORT_MODE_META[transportMode];
  const isIssueMode = status === "ISSUE";

  return (
    <div className="space-y-5">
      {/* Tahapan Standar Berurutan */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <span className="text-xs font-medium text-[#0F172A]">
            Tahapan Standar ({modeMeta.label}) — Progres {currentStep}/
            {totalSteps}
          </span>
          <div className="flex items-center gap-2.5">
            <span className="text-[11px] text-slate-400 hidden sm:inline">
              Urutan 1 → {totalSteps}
            </span>
            {!isAllStepsCompleted && (
              <button
                type="button"
                onClick={handleToggleIssueMode}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                  isIssueMode
                    ? "border-amber-300 bg-amber-50 text-amber-900"
                    : "border-slate-200 bg-white text-slate-600 hover:border-amber-200 hover:bg-amber-50/50 hover:text-amber-900"
                }`}
              >
                <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                <span>
                  {isIssueMode ? "Tutup Kendala" : "Laporkan Kendala"}
                </span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {presets.map((preset) => {
            const isCompleted = preset.step <= currentStep;
            const isNext =
              !isAllStepsCompleted && preset.step === currentStep + 1;
            const isSelected = isNext && selectedStep === preset.step;

            return (
              <button
                key={preset.step}
                type="button"
                disabled={!isNext}
                onClick={() => handleSelectPreset(preset)}
                className={`flex items-start justify-between gap-2 rounded-md border px-3 py-2 text-left text-xs transition ${
                  isCompleted
                    ? "border-emerald-200 bg-emerald-50/70 text-emerald-900 cursor-not-allowed"
                    : isSelected
                    ? "border-[#0F172A] bg-slate-900 text-white"
                    : isNext
                    ? "border-[#2563EB]/40 bg-blue-50/40 text-[#0F172A] hover:border-[#2563EB] hover:bg-blue-50/70"
                    : "border-slate-200 bg-slate-100/80 text-slate-400 opacity-60 cursor-not-allowed"
                }`}
              >
                <span className="leading-snug flex items-start gap-1.5">
                  {isCompleted ? (
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  ) : !isNext ? (
                    <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                  ) : (
                    <span
                      className={`font-mono text-[11px] ${
                        isSelected ? "text-slate-300" : "text-[#2563EB]"
                      }`}
                    >
                      {preset.step}.
                    </span>
                  )}
                  <span>
                    {isCompleted && (
                      <span className="font-mono text-[11px] mr-1">
                        {preset.step}.
                      </span>
                    )}
                    {preset.label}
                  </span>
                </span>

                <span
                  className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] ${
                    isCompleted
                      ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                      : isSelected
                      ? "bg-white/15 text-white"
                      : isNext
                      ? "bg-white border border-blue-200 text-[#2563EB]"
                      : "bg-white/70 border border-slate-200 text-slate-400"
                  }`}
                >
                  {isCompleted ? "Selesai" : preset.status}
                </span>
              </button>
            );
          })}
        </div>

        {/* Preset Kendala Cepat (muncul saat mode ISSUE aktif) */}
        {isIssueMode && (
          <div className="mt-4 rounded-md border border-amber-200/80 bg-amber-50/30 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-amber-950">
                Preset Kendala Cepat ({modeMeta.label})
              </span>
              <span className="text-[11px] text-amber-700">
                Klik untuk isi otomatis tanpa mengubah progres tahap
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {issuePresets.map((preset) => {
                const isActive = selectedIssueKey === preset.key;
                return (
                  <button
                    key={preset.key}
                    type="button"
                    onClick={() => handleSelectIssuePreset(preset)}
                    className={`flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-left text-xs transition ${
                      isActive
                        ? "border-amber-400 bg-amber-100/80 text-amber-950 font-medium"
                        : "border-amber-200/80 bg-amber-50/50 text-amber-900 hover:bg-amber-50"
                    }`}
                  >
                    <span>{preset.label}</span>
                    <span className="shrink-0 font-mono text-[10px] text-amber-700">
                      Kendala
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {isAllStepsCompleted ? (
          <div className="mt-3 flex items-start gap-2.5 rounded-md border border-[#0D9488]/30 bg-[#0D9488]/10 px-3.5 py-2.5 text-xs text-[#0F766E]">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0D9488]" />
            <p>
              Seluruh tahapan operasional Hub ({totalSteps}/{totalSteps}) telah
              selesai. Paket siap di-scan oleh kurir lokal untuk pengantaran
              akhir. Anda tetap dapat melaporkan kendala di bawah jika terjadi
              hambatan.
            </p>
          </div>
        ) : (
          <p className="mt-2.5 text-xs text-slate-500 leading-relaxed">
            Tahap pengantaran ke penerima dan konfirmasi terkirim (DELIVERED)
            akan diperbarui otomatis oleh kurir melalui scan QR di aplikasi
            Kurir.
          </p>
        )}
      </div>

      {/* Form Input Terkontrol / Kendala Lapangan */}
      <form
        onSubmit={handleSubmit}
        className="space-y-4 pt-4 border-t border-slate-200"
      >
        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <p>{errorMessage}</p>
          </div>
        )}

        {successMessage && (
          <div className="flex items-start gap-2.5 rounded-md border border-[#0D9488]/30 bg-[#0D9488]/10 px-3 py-2.5 text-xs text-[#0F766E]">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0D9488]" />
            <p>{successMessage}</p>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="update-status"
              className="block text-xs font-medium text-[#0F172A] mb-1.5"
            >
              Status Pengiriman
            </label>
            <select
              id="update-status"
              name="status"
              value={status}
              onChange={(e) =>
                handleStatusChange(e.target.value as UpdatableStatus)
              }
              className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 font-mono text-xs font-medium text-[#0F172A] focus:border-[#0F172A] focus:outline-none focus:ring-1 focus:ring-[#0F172A]"
            >
              {nextPreset && (
                <option value={nextPreset.status}>
                  {nextPreset.status} — Tahap {nextPreset.step} (
                  {nextPreset.status === "PICKED_UP"
                    ? "Dijemput"
                    : "Dalam Perjalanan"}
                  )
                </option>
              )}
              <option value="ISSUE">ISSUE (Kendala Pengiriman)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="update-location"
              className="block text-xs font-medium text-[#0F172A] mb-1.5"
            >
              Lokasi Hub / Pelabuhan / Bandara
            </label>
            <input
              id="update-location"
              name="location"
              type="text"
              required
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder={
                isIssueMode
                  ? `Contoh: Hub ${originCity}`
                  : `Contoh: Pelabuhan ${originCity}`
              }
              className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#0F172A] focus:outline-none focus:ring-1 focus:ring-[#0F172A]"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="update-description"
            className="block text-xs font-medium text-[#0F172A] mb-1.5"
          >
            Keterangan Aktivitas (opsional tambah no. kontainer / penerbangan)
          </label>
          <textarea
            id="update-description"
            name="description"
            rows={2}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={
              isIssueMode
                ? "Jelaskan kendala pengiriman di lapangan..."
                : "Catatan progres perjalanan paket..."
            }
            className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#0F172A] focus:outline-none focus:ring-1 focus:ring-[#0F172A]"
          />
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className={`inline-flex h-10 items-center justify-center gap-2 rounded-md px-4 text-sm font-medium text-white transition disabled:cursor-not-allowed disabled:opacity-60 ${
            isIssueMode
              ? "bg-red-600 hover:bg-red-700"
              : "bg-[#2563EB] hover:bg-[#1D4ED8]"
          }`}
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Menyimpan Status...</span>
            </>
          ) : (
            <>
              <Send className="h-4 w-4" />
              <span>
                {isIssueMode
                  ? "Laporkan Kendala"
                  : `Simpan Tahap ${selectedStep ?? currentStep + 1}`}
              </span>
            </>
          )}
        </button>
      </form>
    </div>
  );
}
