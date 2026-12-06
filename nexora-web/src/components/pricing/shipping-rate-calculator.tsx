"use client";

import Link from "next/link";
import {
  ArrowRight,
  Calculator,
  Clock,
  Loader2,
  Plane,
  Ship,
  Truck,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { TransportMode } from "@/generated/prisma/enums";
import { groupCities } from "@/lib/regions";
import {
  TRANSPORT_MODE_META,
  TRANSPORT_MODE_ORDER,
  formatRupiah,
} from "@/lib/shipment-status";

interface PricingRuleItem {
  id: string;
  originCity: string;
  destCity: string;
  transportMode: TransportMode;
  basePrice: number;
  pricePerKg: number;
  estDays: number;
  tenant: {
    id: string;
    name: string;
    codePrefix: string;
  };
}

function ModeIcon({ mode }: { mode: TransportMode }) {
  switch (mode) {
    case "SEA":
      return <Ship className="h-3.5 w-3.5 shrink-0" />;
    case "AIR":
      return <Plane className="h-3.5 w-3.5 shrink-0" />;
    default:
      return <Truck className="h-3.5 w-3.5 shrink-0" />;
  }
}

export function ShippingRateCalculator() {
  const [rules, setRules] = useState<PricingRuleItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [originCity, setOriginCity] = useState("");
  const [destCity, setDestCity] = useState("");
  const [weightInput, setWeightInput] = useState("2.5");
  const [selectedMode, setSelectedMode] = useState<TransportMode>("LAND");

  useEffect(() => {
    let isMounted = true;

    async function fetchRules() {
      setIsLoading(true);
      setLoadError(null);
      try {
        const res = await fetch("/api/pricing");
        if (!res.ok) {
          throw new Error("Failed to load pricing rules");
        }
        const data = (await res.json()) as { rules?: PricingRuleItem[] };
        const fetched = data.rules ?? [];
        if (isMounted) {
          setRules(fetched);
          if (fetched.length > 0) {
            const preferred =
              fetched.find(
                (r) => r.originCity === "Jakarta" && r.destCity === "Bandung"
              ) ?? fetched[0];
            setOriginCity(preferred.originCity);
            setDestCity(preferred.destCity);
            setSelectedMode(preferred.transportMode);
          }
        }
      } catch {
        if (isMounted) {
          setLoadError("Gagal memuat daftar tarif pengiriman dari database.");
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    fetchRules();
    return () => {
      isMounted = false;
    };
  }, []);

  const allCities = useMemo(() => {
    const citySet = new Set<string>();
    for (const rule of rules) {
      citySet.add(rule.originCity);
      citySet.add(rule.destCity);
    }
    return Array.from(citySet).sort((a, b) => a.localeCompare(b, "id"));
  }, [rules]);

  const groupedCities = useMemo(() => groupCities(allCities), [allCities]);

  const activeDestCity = useMemo(() => {
    if (destCity && destCity !== originCity && allCities.includes(destCity)) {
      return destCity;
    }
    return allCities.find((city) => city !== originCity) ?? "";
  }, [allCities, originCity, destCity]);

  const routeRules = useMemo(() => {
    return rules
      .filter(
        (r) => r.originCity === originCity && r.destCity === activeDestCity
      )
      .sort(
        (a, b) =>
          TRANSPORT_MODE_ORDER[a.transportMode] -
          TRANSPORT_MODE_ORDER[b.transportMode]
      );
  }, [rules, originCity, activeDestCity]);

  const matchedRule = useMemo(() => {
    return (
      routeRules.find((r) => r.transportMode === selectedMode) ??
      routeRules[0] ??
      null
    );
  }, [routeRules, selectedMode]);

  const parsedWeight = Number(weightInput);
  const isWeightValid = Number.isFinite(parsedWeight) && parsedWeight > 0;
  const estimatedCost =
    matchedRule && isWeightValid
      ? Math.round(matchedRule.basePrice + parsedWeight * matchedRule.pricePerKg)
      : null;

  function handleOriginChange(nextOrigin: string) {
    setOriginCity(nextOrigin);
    if (nextOrigin === destCity) {
      const fallbackDest =
        allCities.find((city) => city !== nextOrigin) ?? "";
      setDestCity(fallbackDest);
    }
  }

  function handleDestChange(nextDest: string) {
    if (nextDest === originCity) return;
    setDestCity(nextDest);
  }

  const shipmentHref =
    originCity && activeDestCity
      ? `/customer/shipments/new?origin=${encodeURIComponent(
          originCity
        )}&dest=${encodeURIComponent(activeDestCity)}&weight=${encodeURIComponent(
          isWeightValid ? String(parsedWeight) : "1"
        )}${
          matchedRule
            ? `&tenantId=${encodeURIComponent(
                matchedRule.tenant.id
              )}&transportMode=${encodeURIComponent(matchedRule.transportMode)}`
            : ""
        }`
      : "/customer/shipments/new";

  return (
    <div className="rounded-lg border border-slate-200 bg-white">
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        {/* Form Inputs */}
        <div className="lg:col-span-7 p-6 sm:p-7 flex flex-col justify-between">
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <Calculator className="h-4 w-4 text-[#2563EB]" />
                <span>Simulasi Tarif Pengiriman Nasional</span>
              </div>
              {allCities.length > 0 && (
                <span className="font-mono text-[11px] text-slate-400">
                  {allCities.length} Kota
                </span>
              )}
            </div>

            {isLoading ? (
              <div className="flex items-center gap-2 py-8 text-sm text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-slate-400" />
                <span>Memuat jaringan kota &amp; tarif dari database...</span>
              </div>
            ) : loadError ? (
              <p className="py-6 text-sm text-red-600">{loadError}</p>
            ) : rules.length === 0 ? (
              <p className="py-6 text-sm text-slate-500">
                Belum ada aturan tarif aktif di database.
              </p>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label
                      htmlFor="calc-origin"
                      className="block text-xs font-medium text-[#0F172A] mb-1.5"
                    >
                      Kota Asal
                    </label>
                    <select
                      id="calc-origin"
                      value={originCity}
                      onChange={(e) => handleOriginChange(e.target.value)}
                      className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-[#0F172A] transition focus:border-[#0F172A] focus:outline-none focus:ring-1 focus:ring-[#0F172A]"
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
                      htmlFor="calc-dest"
                      className="block text-xs font-medium text-[#0F172A] mb-1.5"
                    >
                      Kota Tujuan
                    </label>
                    <select
                      id="calc-dest"
                      value={activeDestCity}
                      onChange={(e) => handleDestChange(e.target.value)}
                      className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-[#0F172A] transition focus:border-[#0F172A] focus:outline-none focus:ring-1 focus:ring-[#0F172A]"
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
                      htmlFor="calc-weight"
                      className="block text-xs font-medium text-[#0F172A] mb-1.5"
                    >
                      Berat (Kg)
                    </label>
                    <input
                      id="calc-weight"
                      type="number"
                      min="0.1"
                      step="0.5"
                      value={weightInput}
                      onChange={(e) => setWeightInput(e.target.value)}
                      placeholder="1"
                      className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 font-mono text-sm text-[#0F172A] transition focus:border-[#0F172A] focus:outline-none focus:ring-1 focus:ring-[#0F172A]"
                    />
                  </div>
                </div>

                {/* Moda Pengiriman Tersedia */}
                {routeRules.length > 0 && (
                  <div>
                    <span className="block text-xs font-medium text-[#0F172A] mb-2">
                      Moda Pengiriman Tersedia
                    </span>
                    <div
                      className={`grid gap-2.5 ${
                        routeRules.length > 1
                          ? "grid-cols-1 sm:grid-cols-2"
                          : "grid-cols-1"
                      }`}
                    >
                      {routeRules.map((rule) => {
                        const modeMeta =
                          TRANSPORT_MODE_META[rule.transportMode];
                        const isSelected =
                          matchedRule?.transportMode === rule.transportMode;
                        const optionCost = isWeightValid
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
                            className={`flex items-center justify-between rounded-md border px-3.5 py-2.5 text-left transition ${
                              isSelected
                                ? "border-[#0F172A] bg-slate-900 text-white"
                                : "border-slate-200 bg-[#F8FAFC] text-[#0F172A] hover:border-slate-300 hover:bg-white"
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <ModeIcon mode={rule.transportMode} />
                              <div>
                                <p className="text-xs font-semibold">
                                  {modeMeta.label}
                                </p>
                                <p
                                  className={`text-[11px] ${
                                    isSelected
                                      ? "text-slate-300"
                                      : "text-slate-500"
                                  }`}
                                >
                                  Estimasi {rule.estDays} hari
                                </p>
                              </div>
                            </div>

                            {optionCost !== null && (
                              <span
                                className={`font-mono text-xs font-semibold tabular-nums ${
                                  isSelected ? "text-white" : "text-[#0F172A]"
                                }`}
                              >
                                {formatRupiah(optionCost)}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {matchedRule ? (
            <div className="mt-6 border-t border-slate-200 pt-4 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
              <span className="whitespace-nowrap">
                Operator:{" "}
                <strong className="font-medium text-[#0F172A]">
                  {matchedRule.tenant.name}
                </strong>
              </span>
              <span aria-hidden="true" className="text-slate-300">
                •
              </span>
              <span className="whitespace-nowrap">
                Moda:{" "}
                <strong className="font-medium text-[#0F172A]">
                  {TRANSPORT_MODE_META[matchedRule.transportMode].label}
                </strong>
              </span>
              <span aria-hidden="true" className="text-slate-300">
                •
              </span>
              <span className="whitespace-nowrap font-mono tabular-nums">
                Tarif dasar {formatRupiah(matchedRule.basePrice)} &amp;{" "}
                {formatRupiah(matchedRule.pricePerKg)}/kg
              </span>
            </div>
          ) : (
            !isLoading &&
            rules.length > 0 && (
              <div className="mt-6 border-t border-slate-200 pt-4 text-xs text-amber-700">
                Aturan tarif untuk rute {originCity} → {activeDestCity} belum
                tersedia.
              </div>
            )
          )}
        </div>

        {/* Live Calculation Result */}
        <div className="lg:col-span-5 bg-[#F8FAFC] p-6 sm:p-7 flex flex-col justify-between">
          <div>
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Estimasi Biaya Pengiriman
            </span>
            <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold tracking-tight text-[#0F172A] tabular-nums">
              {estimatedCost !== null ? formatRupiah(estimatedCost) : "—"}
            </p>

            {matchedRule && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-600">
                  <Clock className="h-3.5 w-3.5 text-[#0D9488]" />
                  <span>
                    Estimasi tiba:{" "}
                    <strong className="font-medium text-[#0F172A]">
                      {matchedRule.estDays} hari kerja
                    </strong>
                  </span>
                </div>

                <span
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium ${
                    TRANSPORT_MODE_META[matchedRule.transportMode].badgeClass
                  }`}
                >
                  <ModeIcon mode={matchedRule.transportMode} />
                  <span>
                    {TRANSPORT_MODE_META[matchedRule.transportMode].label}
                  </span>
                </span>
              </div>
            )}
          </div>

          <div className="mt-6 pt-4 border-t border-slate-200 flex items-center justify-between gap-3">
            <span className="text-xs text-slate-500">
              Siap kirim paket sekarang?
            </span>
            <Link
              href={shipmentHref}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md bg-[#2563EB] px-3.5 text-xs font-medium text-white transition hover:bg-[#1D4ED8]"
            >
              <span>Buat Pengiriman</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
