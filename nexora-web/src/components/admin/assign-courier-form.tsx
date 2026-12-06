"use client";

import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2, Truck } from "lucide-react";
import { useState, type FormEvent } from "react";

export interface ActiveCourierOption {
  id: string;
  name: string;
  phone: string | null;
  vehicleInfo: string | null;
  licenseNumber: string | null;
  isAvailable: boolean;
}

interface AssignCourierFormProps {
  shipmentId: string;
  currentCourierId: string | null;
  couriers: ActiveCourierOption[];
}

export function AssignCourierForm({
  shipmentId,
  currentCourierId,
  couriers,
}: AssignCourierFormProps) {
  const router = useRouter();
  const [selectedCourierId, setSelectedCourierId] = useState(
    currentCourierId ?? couriers[0]?.id ?? ""
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!selectedCourierId) {
      setErrorMessage("Pilih kurir aktif terlebih dahulu.");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch(
        `/api/admin/shipments/${encodeURIComponent(shipmentId)}/courier`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ courierId: selectedCourierId }),
        }
      );

      const data = (await response.json()) as {
        error?: string;
        message?: string;
      };

      if (!response.ok) {
        setErrorMessage(data.error ?? "Gagal menyimpan penugasan kurir.");
        return;
      }

      setSuccessMessage(
        data.message ?? "Penugasan kurir berhasil disimpan."
      );
      router.refresh();
    } catch {
      setErrorMessage("Terjadi gangguan koneksi. Silakan coba lagi.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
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

      {couriers.length === 0 ? (
        <div className="rounded-md border border-dashed border-slate-200 bg-[#F8FAFC] p-4 text-xs text-slate-500">
          Belum ada kurir berstatus <span className="font-mono">ACTIVE</span>{" "}
          pada ekspedisi ini.
        </div>
      ) : (
        <>
          <div>
            <label
              htmlFor="courierId"
              className="block text-xs font-medium text-[#0F172A] mb-1.5"
            >
              Pilih Kurir Aktif Ekspedisi
            </label>
            <select
              id="courierId"
              name="courierId"
              value={selectedCourierId}
              onChange={(e) => setSelectedCourierId(e.target.value)}
              className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-[#0F172A] focus:border-[#0F172A] focus:outline-none focus:ring-1 focus:ring-[#0F172A]"
            >
              {couriers.map((courier) => (
                <option key={courier.id} value={courier.id}>
                  {courier.name}
                  {courier.vehicleInfo ? ` — ${courier.vehicleInfo}` : ""}
                </option>
              ))}
            </select>
          </div>

          <p className="text-[11px] text-slate-500 leading-relaxed">
            Penugasan kurir menetapkan penanggung jawab penjemputan tanpa
            mengubah status paket menjadi sudah dijemput.
          </p>

          <button
            type="submit"
            disabled={isSubmitting || !selectedCourierId}
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-[#0F172A] px-4 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Menyimpan...</span>
              </>
            ) : (
              <>
                <Truck className="h-4 w-4" />
                <span>Simpan Penugasan Kurir</span>
              </>
            )}
          </button>
        </>
      )}
    </form>
  );
}
