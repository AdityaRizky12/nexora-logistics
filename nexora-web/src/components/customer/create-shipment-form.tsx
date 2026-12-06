"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Loader2,
  Plane,
  Ship,
  Truck,
} from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import type { TransportMode } from "@/generated/prisma/enums";
import { groupCities } from "@/lib/regions";
import {
  TRANSPORT_MODE_META,
  TRANSPORT_MODE_ORDER,
  formatRupiah,
} from "@/lib/shipment-status";

export interface TenantChoice {
  id: string;
  name: string;
  slug: string;
  codePrefix: string;
}

export interface PricingRuleChoice {
  id: string;
  tenantId: string;
  originCity: string;
  destCity: string;
  transportMode: TransportMode;
  basePrice: number;
  pricePerKg: number;
  estDays: number;
}

interface CreateShipmentFormProps {
  tenants: TenantChoice[];
  pricingRules: PricingRuleChoice[];
  defaultSenderName: string;
  defaultSenderPhone: string;
  initialOrigin?: string;
  initialDest?: string;
  initialWeight?: string;
  initialTenantId?: string;
  initialTransportMode?: string;
}

function ModeIcon({
  mode,
  selected,
}: {
  mode: TransportMode;
  selected: boolean;
}) {
  const colorClass = selected ? "text-[#F25C05]" : "text-slate-500";
  switch (mode) {
    case "SEA":
      return <Ship className={`h-4 w-4 shrink-0 ${colorClass}`} />;
    case "AIR":
      return <Plane className={`h-4 w-4 shrink-0 ${colorClass}`} />;
    default:
      return <Truck className={`h-4 w-4 shrink-0 ${colorClass}`} />;
  }
}

const INPUT_CLASS =
  "h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-[#18181B] placeholder:text-slate-400 focus:border-[#F25C05] focus:outline-none focus:ring-2 focus:ring-[#F25C05]/15 transition";

const TEXTAREA_CLASS =
  "w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-[#18181B] placeholder:text-slate-400 focus:border-[#F25C05] focus:outline-none focus:ring-2 focus:ring-[#F25C05]/15 transition";

export function CreateShipmentForm({
  tenants,
  pricingRules,
  defaultSenderName,
  defaultSenderPhone,
  initialOrigin,
  initialDest,
  initialWeight,
  initialTenantId,
  initialTransportMode,
}: CreateShipmentFormProps) {
  const router = useRouter();

  const resolvedInitialTenant = useMemo(() => {
    if (initialTenantId) {
      const normalized = initialTenantId.trim().toLowerCase();
      const matched = tenants.find(
        (t) =>
          t.id.toLowerCase() === normalized ||
          t.slug.toLowerCase() === normalized ||
          t.codePrefix.toLowerCase() === normalized
      );
      if (matched) return matched;
    }
    return tenants.find((t) => t.slug === "nexora-express") ?? tenants[0];
  }, [tenants, initialTenantId]);

  const [tenantId, setTenantId] = useState(resolvedInitialTenant?.id ?? "");

  const allCities = useMemo(() => {
    const citySet = new Set<string>();
    for (const r of pricingRules) {
      citySet.add(r.originCity);
      citySet.add(r.destCity);
    }
    return Array.from(citySet).sort((a, b) => a.localeCompare(b, "id"));
  }, [pricingRules]);

  const groupedCities = useMemo(() => groupCities(allCities), [allCities]);

  const resolvedInitialOrigin = useMemo(() => {
    if (initialOrigin) {
      const matched = allCities.find(
        (c) => c.toLowerCase() === initialOrigin.trim().toLowerCase()
      );
      if (matched) return matched;
    }
    return allCities.includes("Jakarta") ? "Jakarta" : allCities[0] ?? "";
  }, [allCities, initialOrigin]);

  const resolvedInitialDest = useMemo(() => {
    if (initialDest) {
      const matched = allCities.find(
        (c) =>
          c.toLowerCase() === initialDest.trim().toLowerCase() &&
          c !== resolvedInitialOrigin
      );
      if (matched) return matched;
    }
    if (resolvedInitialOrigin !== "Bandung" && allCities.includes("Bandung")) {
      return "Bandung";
    }
    return allCities.find((c) => c !== resolvedInitialOrigin) ?? "";
  }, [allCities, initialDest, resolvedInitialOrigin]);

  const [senderName, setSenderName] = useState(defaultSenderName);
  const [senderPhone, setSenderPhone] = useState(defaultSenderPhone);
  const [originCity, setOriginCity] = useState(resolvedInitialOrigin);
  const [senderAddress, setSenderAddress] = useState("");

  const [receiverName, setReceiverName] = useState("");
  const [receiverPhone, setReceiverPhone] = useState("");
  const [destCity, setDestCity] = useState(resolvedInitialDest);
  const [receiverAddress, setReceiverAddress] = useState("");

  const [packageDesc, setPackageDesc] = useState("");
  const [weightKg, setWeightKg] = useState(() => {
    const n = Number(initialWeight);
    return Number.isFinite(n) && n > 0 ? String(n) : "1";
  });

  const [selectedMode, setSelectedMode] = useState<TransportMode>(() => {
    const normalized = initialTransportMode?.trim().toUpperCase();
    if (normalized === "SEA" || normalized === "AIR" || normalized === "LAND") {
      return normalized;
    }
    return "LAND";
  });

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const activeDestCity = useMemo(() => {
    if (destCity && destCity !== originCity && allCities.includes(destCity)) {
      return destCity;
    }
    return allCities.find((c) => c !== originCity) ?? "";
  }, [allCities, originCity, destCity]);

  const availableRouteRules = useMemo(() => {
    return pricingRules
      .filter(
        (r) =>
          r.tenantId === tenantId &&
          r.originCity === originCity &&
          r.destCity === activeDestCity
      )
      .sort(
        (a, b) =>
          TRANSPORT_MODE_ORDER[a.transportMode] -
          TRANSPORT_MODE_ORDER[b.transportMode]
      );
  }, [pricingRules, tenantId, originCity, activeDestCity]);

  const matchedRule = useMemo(() => {
    return (
      availableRouteRules.find((r) => r.transportMode === selectedMode) ??
      availableRouteRules[0] ??
      null
    );
  }, [availableRouteRules, selectedMode]);

  const selectedTenant = useMemo(
    () => tenants.find((t) => t.id === tenantId) ?? null,
    [tenants, tenantId]
  );

  const parsedWeight = Number(weightKg);
  const isWeightValid = Number.isFinite(parsedWeight) && parsedWeight > 0;
  const totalCost =
    matchedRule && isWeightValid
      ? Math.round(matchedRule.basePrice + parsedWeight * matchedRule.pricePerKg)
      : null;

  function handleOriginChange(nextOrigin: string) {
    setOriginCity(nextOrigin);
    if (nextOrigin === destCity) {
      const fallback = allCities.find((c) => c !== nextOrigin) ?? "";
      setDestCity(fallback);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    if (!matchedRule) {
      setErrorMessage(
        "Tarif untuk operator, rute kota, dan moda pengiriman yang dipilih belum tersedia."
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/shipments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenantId,
          senderName,
          senderPhone,
          originCity,
          senderAddress,
          receiverName,
          receiverPhone,
          destCity: activeDestCity,
          receiverAddress,
          packageDesc,
          weightKg: parsedWeight,
          transportMode: matchedRule.transportMode,
        }),
      });

      const data = (await response.json()) as {
        error?: string;
        shipment?: { id: string; trackingNumber: string };
      };

      if (!response.ok || !data.shipment) {
        setErrorMessage(data.error ?? "Gagal membuat pesanan pengiriman.");
        return;
      }

      router.push(`/customer/shipments/${data.shipment.id}/label`);
      router.refresh();
    } catch {
      setErrorMessage("Terjadi gangguan koneksi. Silakan coba lagi.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div>
        <Link
          href="/customer"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-[#18181B] transition"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Kembali ke Daftar Pengiriman</span>
        </Link>
        <h1 className="mt-2 text-xl sm:text-2xl font-semibold tracking-tight text-[#18181B]">
          Buat Pengiriman Baru
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Lengkapi detail pengirim, penerima, muatan, dan moda pengiriman untuk
          menerbitkan resi otomatis.
        </p>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <p>{errorMessage}</p>
        </div>
      )}

      {/* 2-Column Checkout Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Kolom Kiri (Form Input) */}
        <div className="lg:col-span-8 space-y-6">
          {/* Bagian 1: Pengirim & Penerima */}
          <section className="rounded-lg border border-slate-200/90 bg-white p-5 sm:p-6">
            <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FFF4ED] text-xs font-semibold text-[#F25C05]">
                1
              </span>
              <div>
                <h2 className="text-sm font-semibold text-[#18181B]">
                  Pengirim &amp; Penerima
                </h2>
                <p className="text-xs text-slate-500">
                  Kontak dan alamat penjemputan serta tujuan pengantaran.
                </p>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Pengirim */}
              <div className="space-y-4">
                <h3 className="text-xs font-semibold text-slate-700">
                  Data Pengirim (Penjemputan)
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="senderName"
                      className="block text-xs font-medium text-[#18181B] mb-1.5"
                    >
                      Nama Pengirim
                    </label>
                    <input
                      id="senderName"
                      type="text"
                      required
                      value={senderName}
                      onChange={(e) => setSenderName(e.target.value)}
                      placeholder="Nama pengirim"
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="senderPhone"
                      className="block text-xs font-medium text-[#18181B] mb-1.5"
                    >
                      No. HP Pengirim
                    </label>
                    <input
                      id="senderPhone"
                      type="tel"
                      required
                      value={senderPhone}
                      onChange={(e) => setSenderPhone(e.target.value)}
                      placeholder="0812xxxxxxxx"
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="originCity"
                    className="block text-xs font-medium text-[#18181B] mb-1.5"
                  >
                    Kota Asal
                  </label>
                  <select
                    id="originCity"
                    required
                    value={originCity}
                    onChange={(e) => handleOriginChange(e.target.value)}
                    className={INPUT_CLASS}
                  >
                    {groupedCities.map((group) => (
                      <optgroup key={group.label} label={group.label}>
                        {group.cities.map((city) => (
                          <option key={city} value={city}>
                            {city}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="senderAddress"
                    className="block text-xs font-medium text-[#18181B] mb-1.5"
                  >
                    Alamat Lengkap Penjemputan
                  </label>
                  <textarea
                    id="senderAddress"
                    rows={3}
                    required
                    value={senderAddress}
                    onChange={(e) => setSenderAddress(e.target.value)}
                    placeholder="Nama jalan, nomor bangunan, RT/RW, kecamatan..."
                    className={TEXTAREA_CLASS}
                  />
                </div>
              </div>

              {/* Penerima */}
              <div className="space-y-4">
                <h3 className="text-xs font-semibold text-slate-700">
                  Data Penerima (Tujuan)
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="receiverName"
                      className="block text-xs font-medium text-[#18181B] mb-1.5"
                    >
                      Nama Penerima
                    </label>
                    <input
                      id="receiverName"
                      type="text"
                      required
                      value={receiverName}
                      onChange={(e) => setReceiverName(e.target.value)}
                      placeholder="Nama lengkap penerima"
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="receiverPhone"
                      className="block text-xs font-medium text-[#18181B] mb-1.5"
                    >
                      No. HP Penerima
                    </label>
                    <input
                      id="receiverPhone"
                      type="tel"
                      required
                      value={receiverPhone}
                      onChange={(e) => setReceiverPhone(e.target.value)}
                      placeholder="0815xxxxxxxx"
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="destCity"
                    className="block text-xs font-medium text-[#18181B] mb-1.5"
                  >
                    Kota Tujuan
                  </label>
                  <select
                    id="destCity"
                    required
                    value={activeDestCity}
                    onChange={(e) => setDestCity(e.target.value)}
                    className={INPUT_CLASS}
                  >
                    {groupedCities.map((group) => (
                      <optgroup key={group.label} label={group.label}>
                        {group.cities.map((city) => (
                          <option
                            key={city}
                            value={city}
                            disabled={city === originCity}
                          >
                            {city}
                            {city === originCity ? " (Kota Asal)" : ""}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="receiverAddress"
                    className="block text-xs font-medium text-[#18181B] mb-1.5"
                  >
                    Alamat Lengkap Tujuan
                  </label>
                  <textarea
                    id="receiverAddress"
                    rows={3}
                    required
                    value={receiverAddress}
                    onChange={(e) => setReceiverAddress(e.target.value)}
                    placeholder="Nama jalan, nomor rumah/kantor, patokan lokasi..."
                    className={TEXTAREA_CLASS}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Bagian 2: Detail Muatan & Layanan */}
          <section className="rounded-lg border border-slate-200/90 bg-white p-5 sm:p-6 space-y-5">
            <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FFF4ED] text-xs font-semibold text-[#F25C05]">
                2
              </span>
              <div>
                <h2 className="text-sm font-semibold text-[#18181B]">
                  Detail Muatan &amp; Layanan
                </h2>
                <p className="text-xs text-slate-500">
                  Deskripsi isi paket, berat, operator logistik, dan pilihan
                  moda.
                </p>
              </div>
            </div>

            <div>
              <label
                htmlFor="packageDesc"
                className="block text-xs font-medium text-[#18181B] mb-1.5"
              >
                Deskripsi Isi Paket
              </label>
              <input
                id="packageDesc"
                type="text"
                required
                value={packageDesc}
                onChange={(e) => setPackageDesc(e.target.value)}
                placeholder="Contoh: Perangkat Elektronik & Dokumen Kontrak"
                className={INPUT_CLASS}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="weightKg"
                  className="block text-xs font-medium text-[#18181B] mb-1.5"
                >
                  Berat Paket (Kg)
                </label>
                <input
                  id="weightKg"
                  type="number"
                  min="0.1"
                  step="0.1"
                  required
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>

              <div>
                <label
                  htmlFor="tenantId"
                  className="block text-xs font-medium text-[#18181B] mb-1.5"
                >
                  Perusahaan Logistik
                </label>
                <select
                  id="tenantId"
                  required
                  value={tenantId}
                  onChange={(e) => setTenantId(e.target.value)}
                  className={INPUT_CLASS}
                >
                  {tenants.map((tenant) => (
                    <option key={tenant.id} value={tenant.id}>
                      {tenant.name} ({tenant.codePrefix})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Pilihan Moda Pengiriman */}
            <div>
              <span className="block text-xs font-medium text-[#18181B] mb-2">
                Moda Pengiriman
              </span>

              {availableRouteRules.length === 0 ? (
                <p className="rounded-md border border-dashed border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-amber-700">
                  Belum ada moda pengiriman untuk rute ini pada operator yang
                  dipilih.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {availableRouteRules.map((rule) => {
                    const modeMeta = TRANSPORT_MODE_META[rule.transportMode];
                    const isSelected =
                      matchedRule?.transportMode === rule.transportMode;
                    const optionTotal = isWeightValid
                      ? Math.round(
                          rule.basePrice + parsedWeight * rule.pricePerKg
                        )
                      : null;

                    return (
                      <button
                        key={rule.id}
                        type="button"
                        onClick={() => setSelectedMode(rule.transportMode)}
                        aria-pressed={isSelected}
                        className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-left transition ${
                          isSelected
                            ? "border-[#F25C05] bg-[#FFF4ED]/60 text-[#18181B] shadow-xs"
                            : "border-slate-200 bg-white text-[#18181B] hover:border-slate-300 hover:bg-slate-50/70"
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <ModeIcon
                            mode={rule.transportMode}
                            selected={isSelected}
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#18181B]">
                              {modeMeta.label}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              Estimasi {rule.estDays} hari kerja
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          {optionTotal !== null && (
                            <span className="text-xs sm:text-sm font-semibold text-[#18181B] tabular-nums">
                              {formatRupiah(optionTotal)}
                            </span>
                          )}
                          <span
                            aria-hidden="true"
                            className={`inline-flex h-4 w-4 items-center justify-center rounded-full border transition ${
                              isSelected
                                ? "border-[#F25C05] bg-[#F25C05] text-white"
                                : "border-slate-300 bg-white"
                            }`}
                          >
                            {isSelected && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Kolom Kanan (Sticky Ringkasan Ongkir) */}
        <aside className="lg:col-span-4 lg:sticky lg:top-20">
          <div className="rounded-lg border border-slate-200/90 bg-white p-5 sm:p-6 shadow-xs">
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100">
              <h2 className="text-sm font-semibold text-[#18181B]">
                Ringkasan Ongkir
              </h2>
              <span className="rounded bg-[#FFF4ED] px-2 py-0.5 text-[11px] font-medium text-[#EA580C]">
                Otomatis
              </span>
            </div>

            <div className="mt-4 space-y-2.5 text-xs text-slate-600">
              <div className="flex items-center justify-between gap-2">
                <span>Operator</span>
                <span className="font-medium text-[#18181B] text-right truncate">
                  {selectedTenant?.name ?? "—"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>Rute</span>
                <span className="font-medium text-[#18181B] text-right">
                  {originCity} → {activeDestCity}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>Moda Pengiriman</span>
                <span className="font-medium text-[#18181B]">
                  {matchedRule
                    ? TRANSPORT_MODE_META[matchedRule.transportMode].label
                    : "—"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>Tarif Dasar</span>
                <span className="font-medium text-[#18181B] tabular-nums">
                  {matchedRule ? formatRupiah(matchedRule.basePrice) : "—"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>
                  Biaya Berat (
                  {isWeightValid
                    ? parsedWeight.toLocaleString("id-ID", {
                        maximumFractionDigits: 2,
                      })
                    : 0}{" "}
                  kg)
                </span>
                <span className="font-medium text-[#18181B] tabular-nums">
                  {matchedRule && isWeightValid
                    ? formatRupiah(
                        Math.round(parsedWeight * matchedRule.pricePerKg)
                      )
                    : "—"}
                </span>
              </div>
            </div>

            <div className="mt-4 pt-4 border-t border-slate-200/80 flex items-baseline justify-between gap-2">
              <span className="text-xs font-medium text-slate-600">
                Total Ongkir
              </span>
              <span className="text-2xl font-bold tracking-tight text-[#18181B] tabular-nums">
                {totalCost !== null ? formatRupiah(totalCost) : "—"}
              </span>
            </div>

            {matchedRule ? (
              <div className="mt-3.5 inline-flex w-full items-center gap-2 rounded-md border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-xs text-slate-600">
                <Clock className="h-3.5 w-3.5 shrink-0 text-[#F25C05]" />
                <span>
                  Estimasi tiba:{" "}
                  <strong className="font-semibold text-[#18181B]">
                    {matchedRule.estDays} hari kerja
                  </strong>
                </span>
              </div>
            ) : (
              <p className="mt-3.5 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700">
                Aturan tarif rute ini belum tersedia pada operator yang
                dipilih.
              </p>
            )}

            <button
              type="submit"
              disabled={isSubmitting || !matchedRule || !isWeightValid}
              className="mt-5 inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-[#F25C05] px-4 text-sm font-semibold text-white shadow-xs transition hover:bg-[#D94E04] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Menerbitkan Resi...</span>
                </>
              ) : (
                <>
                  <span>Buat Pesanan &amp; Cetak Label</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </aside>
      </div>
    </form>
  );
}
