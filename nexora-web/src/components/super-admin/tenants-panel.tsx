"use client";

import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Pencil,
  Plus,
  UserPlus,
  X,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import type { AccountStatus } from "@/generated/prisma/enums";
import { roundRateToCleanMultiple } from "@/lib/default-shipping-rates";
import { formatRupiah } from "@/lib/shipment-status";

type RateSchemeKey = "0.9" | "0.95" | "1" | "1.05" | "1.1" | "CUSTOM";

const RATE_SCHEME_OPTIONS: { key: RateSchemeKey; label: string }[] = [
  { key: "0.9", label: "Ekonomis / Kargo (-10%)" },
  { key: "0.95", label: "Hemat (-5%)" },
  { key: "1", label: "Standar Reguler (0%)" },
  { key: "1.05", label: "Express (+5%)" },
  { key: "1.1", label: "Prioritas / Premium (+10%)" },
  { key: "CUSTOM", label: "Kustom (%)" },
];

function computeMultiplierFromScheme(
  scheme: RateSchemeKey,
  customPercentStr: string
): { ok: true; multiplier: number } | { ok: false; error: string } {
  if (scheme !== "CUSTOM") {
    return { ok: true, multiplier: Number(scheme) };
  }
  const parsed = Number(customPercentStr);
  if (!Number.isFinite(parsed) || parsed < -30 || parsed > 50) {
    return {
      ok: false,
      error: "Persentase tarif kustom harus antara -30% sampai +50%.",
    };
  }
  return { ok: true, multiplier: Number((1 + parsed / 100).toFixed(4)) };
}

function getSampleJakartaBandungRate(multiplier: number): {
  base: number;
  perKg: number;
  total: number;
} {
  const base =
    multiplier === 1
      ? 15000
      : roundRateToCleanMultiple(15000 * multiplier, 500);
  const perKg =
    multiplier === 1 ? 8000 : roundRateToCleanMultiple(8000 * multiplier, 500);
  return { base, perKg, total: base + perKg };
}

function RateSchemeSelector({
  idPrefix,
  scheme,
  customPercent,
  onSchemeChange,
  onCustomPercentChange,
  actionVerb,
}: {
  idPrefix: string;
  scheme: RateSchemeKey;
  customPercent: string;
  onSchemeChange: (next: RateSchemeKey) => void;
  onCustomPercentChange: (next: string) => void;
  actionVerb: "dibuat" | "diperbarui";
}) {
  const resolved = computeMultiplierFromScheme(scheme, customPercent);
  const sample = getSampleJakartaBandungRate(
    resolved.ok ? resolved.multiplier : 1
  );

  return (
    <div className="space-y-2.5">
      <div>
        <label
          htmlFor={`${idPrefix}-rate-scheme`}
          className="block text-xs font-medium text-slate-900 mb-1.5"
        >
          Skema Tarif Ongkir
        </label>
        <select
          id={`${idPrefix}-rate-scheme`}
          value={scheme}
          onChange={(e) => onSchemeChange(e.target.value as RateSchemeKey)}
          className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-300"
        >
          {RATE_SCHEME_OPTIONS.map((opt) => {
            const optMult =
              opt.key === "CUSTOM" ? null : Number(opt.key);
            const optSample =
              optMult !== null ? getSampleJakartaBandungRate(optMult) : null;
            return (
              <option key={opt.key} value={opt.key}>
                {optSample
                  ? `${opt.label} — Jkt→Bdg 1 kg: ${formatRupiah(optSample.total)}`
                  : opt.label}
              </option>
            );
          })}
        </select>
      </div>

      {scheme === "CUSTOM" && (
        <div>
          <label
            htmlFor={`${idPrefix}-custom-percent`}
            className="block text-xs font-medium text-slate-700 mb-1"
          >
            Persentase Penyesuaian (-30% s.d. +50%)
          </label>
          <div className="relative">
            <input
              id={`${idPrefix}-custom-percent`}
              type="number"
              min={-30}
              max={50}
              step={1}
              required
              value={customPercent}
              onChange={(e) => onCustomPercentChange(e.target.value)}
              className="h-9 w-full rounded-md border border-slate-200 bg-white pl-3 pr-8 text-sm text-slate-900 tabular-nums focus:border-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-300"
            />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-500">
              %
            </span>
          </div>
        </div>
      )}

      <div className="rounded-md border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-[11px] text-slate-600 space-y-0.5">
        {resolved.ok ? (
          <p className="font-medium text-slate-800 tabular-nums">
            Contoh Jakarta → Bandung (1 kg):{" "}
            <span className="text-[#EA580C] font-semibold">
              {formatRupiah(sample.total)}
            </span>{" "}
            <span className="font-normal text-slate-500">
              (Dasar {formatRupiah(sample.base)} + {formatRupiah(sample.perKg)}
              /kg)
            </span>
          </p>
        ) : (
          <p className="font-medium text-red-600">{resolved.error}</p>
        )}
        <p className="text-slate-500">
          Seluruh 1.786 rute Darat, Laut, &amp; Udara otomatis {actionVerb}{" "}
          mengikuti skema ini (dibulatkan ke Rp 500).
        </p>
      </div>
    </div>
  );
}

export interface TenantAdminInfo {
  id: string;
  name: string;
  email: string;
  status: AccountStatus;
}

export interface SuperAdminTenantItem {
  id: string;
  name: string;
  slug: string;
  codePrefix: string;
  isActive: boolean;
  shipmentCount: number;
  courierCount: number;
  admins: TenantAdminInfo[];
}

export function TenantsPanel({
  tenants,
}: {
  tenants: SuperAdminTenantItem[];
}) {
  const router = useRouter();

  // Modal Tambah Tenant (+ Akun Admin Awal)
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [name, setName] = useState("");
  const [codePrefix, setCodePrefix] = useState("");
  const [createRateScheme, setCreateRateScheme] =
    useState<RateSchemeKey>("1.05");
  const [createCustomPercent, setCreateCustomPercent] = useState("5");
  const [includeInitialAdmin, setIncludeInitialAdmin] = useState(true);
  const [initialAdminName, setInitialAdminName] = useState("");
  const [initialAdminEmail, setInitialAdminEmail] = useState("");
  const [initialAdminPassword, setInitialAdminPassword] = useState("");
  const [createError, setCreateError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  // Modal Tambah Admin ke Tenant yang sudah ada
  const [adminModalTenant, setAdminModalTenant] =
    useState<SuperAdminTenantItem | null>(null);
  const [newAdminName, setNewAdminName] = useState("");
  const [newAdminEmail, setNewAdminEmail] = useState("");
  const [newAdminPassword, setNewAdminPassword] = useState("");
  const [newAdminPhone, setNewAdminPhone] = useState("");
  const [adminModalError, setAdminModalError] = useState<string | null>(null);
  const [isSavingAdmin, setIsSavingAdmin] = useState(false);

  // Modal Edit Tenant
  const [editModalTenant, setEditModalTenant] =
    useState<SuperAdminTenantItem | null>(null);
  const [editTenantName, setEditTenantName] = useState("");
  const [editUpdateRates, setEditUpdateRates] = useState(false);
  const [editRateScheme, setEditRateScheme] = useState<RateSchemeKey>("1");
  const [editCustomPercent, setEditCustomPercent] = useState("0");
  const [editModalError, setEditModalError] = useState<string | null>(null);
  const [isSavingTenant, setIsSavingTenant] = useState(false);

  // Toggle aktivasi tenant & status akun admin
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [togglingAdminId, setTogglingAdminId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  function resetCreateModal() {
    setName("");
    setCodePrefix("");
    setCreateRateScheme("1.05");
    setCreateCustomPercent("5");
    setIncludeInitialAdmin(true);
    setInitialAdminName("");
    setInitialAdminEmail("");
    setInitialAdminPassword("");
    setCreateError(null);
  }

  function openAdminModal(tenant: SuperAdminTenantItem) {
    setAdminModalTenant(tenant);
    setNewAdminName("");
    setNewAdminEmail("");
    setNewAdminPassword("");
    setNewAdminPhone("");
    setAdminModalError(null);
  }

  function openEditModal(tenant: SuperAdminTenantItem) {
    setEditModalTenant(tenant);
    setEditTenantName(tenant.name);
    setEditUpdateRates(false);
    setEditRateScheme("1");
    setEditCustomPercent("0");
    setEditModalError(null);
  }

  async function handleCreateTenant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreateError(null);
    setFeedback(null);

    const rateResolution = computeMultiplierFromScheme(
      createRateScheme,
      createCustomPercent
    );
    if (!rateResolution.ok) {
      setCreateError(rateResolution.error);
      return;
    }

    setIsCreating(true);

    try {
      const response = await fetch("/api/super-admin/tenants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          codePrefix: codePrefix.trim().toUpperCase(),
          priceMultiplier: rateResolution.multiplier,
          admin: includeInitialAdmin
            ? {
                name: initialAdminName,
                email: initialAdminEmail,
                password: initialAdminPassword,
              }
            : null,
        }),
      });

      const data = (await response.json()) as {
        error?: string;
        message?: string;
      };

      if (!response.ok) {
        setCreateError(
          data.error ?? "Gagal menambahkan perusahaan ekspedisi."
        );
        return;
      }

      resetCreateModal();
      setIsCreateModalOpen(false);
      setFeedback({
        type: "success",
        text: data.message ?? "Perusahaan ekspedisi berhasil ditambahkan.",
      });
      router.refresh();
    } catch {
      setCreateError("Terjadi gangguan koneksi. Silakan coba lagi.");
    } finally {
      setIsCreating(false);
    }
  }

  async function handleAddAdmin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!adminModalTenant) return;

    setAdminModalError(null);
    setFeedback(null);
    setIsSavingAdmin(true);

    try {
      const response = await fetch(
        `/api/super-admin/tenants/${encodeURIComponent(
          adminModalTenant.id
        )}/admins`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: newAdminName,
            email: newAdminEmail,
            password: newAdminPassword,
            phone: newAdminPhone,
          }),
        }
      );

      const data = (await response.json()) as {
        error?: string;
        message?: string;
      };

      if (!response.ok) {
        setAdminModalError(data.error ?? "Gagal menambahkan akun admin.");
        return;
      }

      setAdminModalTenant(null);
      setFeedback({
        type: "success",
        text: data.message ?? "Akun admin berhasil ditambahkan.",
      });
      router.refresh();
    } catch {
      setAdminModalError("Terjadi gangguan koneksi. Silakan coba lagi.");
    } finally {
      setIsSavingAdmin(false);
    }
  }

  async function handleEditTenant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editModalTenant) return;

    setEditModalError(null);
    setFeedback(null);

    let priceMultiplierPayload: number | undefined;
    if (editUpdateRates) {
      const rateResolution = computeMultiplierFromScheme(
        editRateScheme,
        editCustomPercent
      );
      if (!rateResolution.ok) {
        setEditModalError(rateResolution.error);
        return;
      }
      priceMultiplierPayload = rateResolution.multiplier;
    }

    setIsSavingTenant(true);

    try {
      const response = await fetch(
        `/api/super-admin/tenants/${encodeURIComponent(editModalTenant.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: editTenantName,
            ...(priceMultiplierPayload !== undefined
              ? { priceMultiplier: priceMultiplierPayload }
              : {}),
          }),
        }
      );

      const data = (await response.json()) as {
        error?: string;
        message?: string;
      };

      if (!response.ok) {
        setEditModalError(
          data.error ?? "Gagal memperbarui nama perusahaan."
        );
        return;
      }

      setEditModalTenant(null);
      setFeedback({
        type: "success",
        text: data.message ?? "Data perusahaan berhasil diperbarui.",
      });
      router.refresh();
    } catch {
      setEditModalError("Terjadi gangguan koneksi. Silakan coba lagi.");
    } finally {
      setIsSavingTenant(false);
    }
  }

  async function handleToggleAdminStatus(admin: TenantAdminInfo) {
    setFeedback(null);
    setTogglingAdminId(admin.id);

    const nextStatus: AccountStatus =
      admin.status === "ACTIVE" ? "REJECTED" : "ACTIVE";

    try {
      const response = await fetch(
        `/api/super-admin/admins/${encodeURIComponent(admin.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: nextStatus }),
        }
      );

      const data = (await response.json()) as {
        error?: string;
        message?: string;
      };

      if (!response.ok) {
        setFeedback({
          type: "error",
          text: data.error ?? "Gagal memperbarui status akun admin.",
        });
        return;
      }

      setFeedback({
        type: "success",
        text: data.message ?? "Status akun admin berhasil diperbarui.",
      });
      router.refresh();
    } catch {
      setFeedback({
        type: "error",
        text: "Terjadi gangguan koneksi. Silakan coba lagi.",
      });
    } finally {
      setTogglingAdminId(null);
    }
  }

  async function handleToggleActive(tenant: SuperAdminTenantItem) {
    setFeedback(null);
    setTogglingId(tenant.id);

    try {
      const response = await fetch(
        `/api/super-admin/tenants/${encodeURIComponent(tenant.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isActive: !tenant.isActive }),
        }
      );

      const data = (await response.json()) as {
        error?: string;
        message?: string;
      };

      if (!response.ok) {
        setFeedback({
          type: "error",
          text: data.error ?? "Gagal memperbarui status perusahaan.",
        });
        return;
      }

      setFeedback({
        type: "success",
        text: data.message ?? "Status perusahaan berhasil diperbarui.",
      });
      router.refresh();
    } catch {
      setFeedback({
        type: "error",
        text: "Terjadi gangguan koneksi. Silakan coba lagi.",
      });
    } finally {
      setTogglingId(null);
    }
  }

  return (
    <section className="rounded-lg border border-slate-200/80 bg-white overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 border-b border-slate-200/80">
        <div className="flex items-center gap-2.5">
          <h2 className="text-sm font-semibold text-slate-900">
            Daftar Perusahaan Ekspedisi
          </h2>
          <span className="text-xs text-slate-400 tabular-nums">
            {tenants.length} tenant
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            resetCreateModal();
            setIsCreateModalOpen(true);
          }}
          className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#0F172A] px-3 text-xs font-medium text-white hover:bg-slate-800 transition"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Tambah Tenant</span>
        </button>
      </div>

      {feedback && (
        <div
          role={feedback.type === "error" ? "alert" : undefined}
          className={`mx-4 mt-3 flex items-start gap-2 rounded-md border px-3 py-2 text-xs ${
            feedback.type === "error"
              ? "border-red-200 bg-red-50 text-red-700"
              : "border-emerald-200 bg-emerald-50/70 text-emerald-800"
          }`}
        >
          {feedback.type === "error" ? (
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {tenants.length === 0 ? (
        <div className="px-6 py-10 text-center text-xs text-slate-500">
          Belum ada perusahaan ekspedisi terdaftar.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200/80 bg-slate-50/60 text-[11px] font-medium text-slate-500">
                <th className="px-4 py-2.5">Perusahaan</th>
                <th className="px-4 py-2.5">Prefix</th>
                <th className="px-4 py-2.5">Admin Terdaftar</th>
                <th className="px-4 py-2.5">Operasional</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80">
              {tenants.map((tenant) => {
                const isToggling = togglingId === tenant.id;
                return (
                  <tr
                    key={tenant.id}
                    className="hover:bg-slate-50/70 transition"
                  >
                    <td className="px-4 py-3 whitespace-nowrap align-top">
                      <p className="text-xs font-medium text-slate-900">
                        {tenant.name}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                        {tenant.slug}
                      </p>
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap align-top">
                      <span className="inline-flex rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs font-medium text-slate-800">
                        {tenant.codePrefix}
                      </span>
                    </td>

                    <td className="px-4 py-3 align-top min-w-[260px]">
                      {tenant.admins.length === 0 ? (
                        <span className="text-xs text-amber-700">
                          Belum ada admin
                        </span>
                      ) : (
                        <div className="flex flex-col gap-1.5">
                          {tenant.admins.map((admin) => {
                            const isAdminActive = admin.status === "ACTIVE";
                            const isTogglingAdmin = togglingAdminId === admin.id;
                            const statusLabel = isAdminActive
                              ? "Aktif"
                              : admin.status === "PENDING_APPROVAL"
                                ? "Menunggu"
                                : "Nonaktif";

                            return (
                              <div
                                key={admin.id}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200/70 bg-slate-50/50 px-2 py-1"
                              >
                                <div className="min-w-0 flex items-center gap-1.5">
                                  <span
                                    title={`${admin.name} (${admin.email})`}
                                    className="font-mono text-[11px] text-slate-800 truncate max-w-[165px]"
                                  >
                                    {admin.email}
                                  </span>
                                  <span
                                    className={`inline-flex shrink-0 items-center rounded px-1.5 py-0.5 text-[10px] font-medium ${
                                      isAdminActive
                                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200/70"
                                        : "bg-slate-100 text-slate-600 border border-slate-200"
                                    }`}
                                  >
                                    {statusLabel}
                                  </span>
                                </div>

                                <button
                                  type="button"
                                  disabled={isTogglingAdmin}
                                  onClick={() => handleToggleAdminStatus(admin)}
                                  className="inline-flex h-6 shrink-0 items-center gap-1 rounded border border-slate-200 bg-white px-2 text-[11px] font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-60 transition"
                                >
                                  {isTogglingAdmin && (
                                    <Loader2 className="h-2.5 w-2.5 animate-spin" />
                                  )}
                                  <span>
                                    {isAdminActive ? "Nonaktifkan" : "Aktifkan"}
                                  </span>
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap align-top text-xs text-slate-600 tabular-nums">
                      <span className="font-mono text-slate-900">
                        {tenant.shipmentCount}
                      </span>{" "}
                      resi · {tenant.courierCount} kurir
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap align-top">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium ${
                          tenant.isActive
                            ? "border-emerald-200/80 bg-emerald-50/70 text-emerald-700"
                            : "border-slate-200 bg-slate-100/70 text-slate-600"
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`h-1.5 w-1.5 rounded-full ${
                            tenant.isActive ? "bg-emerald-500" : "bg-slate-400"
                          }`}
                        />
                        {tenant.isActive ? "Aktif" : "Nonaktif"}
                      </span>
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap align-top text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(tenant)}
                          className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200/80 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition"
                        >
                          <Pencil className="h-3 w-3 text-slate-500" />
                          <span>Edit</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => openAdminModal(tenant)}
                          className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200/80 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition"
                        >
                          <UserPlus className="h-3 w-3 text-slate-500" />
                          <span>Admin</span>
                        </button>

                        <button
                          type="button"
                          disabled={isToggling}
                          onClick={() => handleToggleActive(tenant)}
                          className="inline-flex h-7 items-center gap-1.5 rounded-md border border-slate-200/80 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-60 transition"
                        >
                          {isToggling && (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          )}
                          <span>
                            {tenant.isActive ? "Nonaktifkan" : "Aktifkan"}
                          </span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal Tambah Tenant (+ Akun Admin Awal) */}
      {isCreateModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-add-tenant-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
        >
          <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-5 shadow-sm max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/80">
              <h3
                id="modal-add-tenant-title"
                className="text-sm font-semibold text-slate-900"
              >
                Tambah Perusahaan Ekspedisi
              </h3>
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                aria-label="Tutup modal"
                className="rounded p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateTenant} className="mt-4 space-y-4">
              {createError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
                >
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{createError}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="tenant-name"
                  className="block text-xs font-medium text-slate-900 mb-1.5"
                >
                  Nama Perusahaan
                </label>
                <input
                  id="tenant-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="PT Kilat Nusantara"
                  className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-300"
                />
              </div>

              <div>
                <label
                  htmlFor="tenant-prefix"
                  className="block text-xs font-medium text-slate-900 mb-1.5"
                >
                  Kode Prefix Resi
                </label>
                <input
                  id="tenant-prefix"
                  type="text"
                  required
                  maxLength={6}
                  value={codePrefix}
                  onChange={(e) => setCodePrefix(e.target.value.toUpperCase())}
                  placeholder="KLT"
                  className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 font-mono text-sm uppercase text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-300"
                />
                <p className="mt-1 text-[11px] text-slate-400">
                  2–6 huruf kapital atau angka sebagai awalan nomor resi.
                </p>
              </div>

              <RateSchemeSelector
                idPrefix="create-tenant"
                scheme={createRateScheme}
                customPercent={createCustomPercent}
                onSchemeChange={setCreateRateScheme}
                onCustomPercentChange={setCreateCustomPercent}
                actionVerb="dibuat"
              />

              {/* Opsi Akun Admin Awal */}
              <div className="rounded-md border border-slate-200/80 bg-slate-50/70 p-3.5 space-y-3">
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="text-xs font-medium text-slate-900">
                    Sekaligus buat akun Admin awal
                  </span>
                  <input
                    type="checkbox"
                    checked={includeInitialAdmin}
                    onChange={(e) => setIncludeInitialAdmin(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-400"
                  />
                </label>

                {includeInitialAdmin && (
                  <div className="space-y-3 pt-2 border-t border-slate-200/80">
                    <div>
                      <label
                        htmlFor="initial-admin-name"
                        className="block text-xs font-medium text-slate-700 mb-1"
                      >
                        Nama Admin
                      </label>
                      <input
                        id="initial-admin-name"
                        type="text"
                        required={includeInitialAdmin}
                        value={initialAdminName}
                        onChange={(e) => setInitialAdminName(e.target.value)}
                        placeholder="Admin Kilat Nusantara"
                        className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-300"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="initial-admin-email"
                        className="block text-xs font-medium text-slate-700 mb-1"
                      >
                        Email Login Admin
                      </label>
                      <input
                        id="initial-admin-email"
                        type="email"
                        required={includeInitialAdmin}
                        value={initialAdminEmail}
                        onChange={(e) => setInitialAdminEmail(e.target.value)}
                        placeholder="admin@kilatnusantara.id"
                        className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-300"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="initial-admin-password"
                        className="block text-xs font-medium text-slate-700 mb-1"
                      >
                        Password Awal
                      </label>
                      <input
                        id="initial-admin-password"
                        type="password"
                        minLength={6}
                        required={includeInitialAdmin}
                        value={initialAdminPassword}
                        onChange={(e) =>
                          setInitialAdminPassword(e.target.value)
                        }
                        placeholder="Minimal 6 karakter"
                        className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-300"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200/80">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="inline-flex h-9 items-center rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isCreating}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#0F172A] px-4 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60 transition"
                >
                  {isCreating && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  <span>Simpan Tenant</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Edit Perusahaan Ekspedisi */}
      {editModalTenant && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-edit-tenant-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
        >
          <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-5 shadow-sm max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/80">
              <div>
                <h3
                  id="modal-edit-tenant-title"
                  className="text-sm font-semibold text-slate-900"
                >
                  Edit Perusahaan Ekspedisi
                </h3>
                <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                  Prefix {editModalTenant.codePrefix} · {editModalTenant.slug}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditModalTenant(null)}
                aria-label="Tutup modal"
                className="rounded p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleEditTenant} className="mt-4 space-y-4">
              {editModalError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
                >
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{editModalError}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="edit-tenant-name"
                  className="block text-xs font-medium text-slate-900 mb-1.5"
                >
                  Nama Perusahaan
                </label>
                <input
                  id="edit-tenant-name"
                  type="text"
                  required
                  minLength={3}
                  maxLength={100}
                  value={editTenantName}
                  onChange={(e) => setEditTenantName(e.target.value)}
                  placeholder="Nama perusahaan ekspedisi"
                  className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-300"
                />
              </div>

              <div className="rounded-md border border-slate-200/80 bg-slate-50/70 p-3.5 space-y-3">
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <div>
                    <span className="block text-xs font-medium text-slate-900">
                      Perbarui Skema Tarif
                    </span>
                    <span className="block text-[11px] text-slate-500">
                      Biarkan tidak dicentang untuk mempertahankan tarif lama.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={editUpdateRates}
                    onChange={(e) => setEditUpdateRates(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-400"
                  />
                </label>

                {editUpdateRates && (
                  <div className="pt-2 border-t border-slate-200/80">
                    <RateSchemeSelector
                      idPrefix="edit-tenant"
                      scheme={editRateScheme}
                      customPercent={editCustomPercent}
                      onSchemeChange={setEditRateScheme}
                      onCustomPercentChange={setEditCustomPercent}
                      actionVerb="diperbarui"
                    />
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200/80">
                <button
                  type="button"
                  onClick={() => setEditModalTenant(null)}
                  className="inline-flex h-9 items-center rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingTenant}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#0F172A] px-4 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60 transition"
                >
                  {isSavingTenant && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  <span>Simpan Perubahan</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Tambah Admin ke Tenant */}
      {adminModalTenant && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-add-admin-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
        >
          <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-5 shadow-sm max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/80">
              <div>
                <h3
                  id="modal-add-admin-title"
                  className="text-sm font-semibold text-slate-900"
                >
                  Tambah Akun Admin
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {adminModalTenant.name} ({adminModalTenant.codePrefix})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAdminModalTenant(null)}
                aria-label="Tutup modal"
                className="rounded p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAddAdmin} className="mt-4 space-y-3.5">
              {adminModalError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
                >
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{adminModalError}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="new-admin-name"
                  className="block text-xs font-medium text-slate-900 mb-1"
                >
                  Nama Lengkap
                </label>
                <input
                  id="new-admin-name"
                  type="text"
                  required
                  value={newAdminName}
                  onChange={(e) => setNewAdminName(e.target.value)}
                  placeholder="Admin Operasional"
                  className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-300"
                />
              </div>

              <div>
                <label
                  htmlFor="new-admin-email"
                  className="block text-xs font-medium text-slate-900 mb-1"
                >
                  Email Login
                </label>
                <input
                  id="new-admin-email"
                  type="email"
                  required
                  value={newAdminEmail}
                  onChange={(e) => setNewAdminEmail(e.target.value)}
                  placeholder="admin@ekspedisi.co.id"
                  className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-300"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="new-admin-password"
                    className="block text-xs font-medium text-slate-900 mb-1"
                  >
                    Password
                  </label>
                  <input
                    id="new-admin-password"
                    type="password"
                    minLength={6}
                    required
                    value={newAdminPassword}
                    onChange={(e) => setNewAdminPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-300"
                  />
                </div>

                <div>
                  <label
                    htmlFor="new-admin-phone"
                    className="block text-xs font-medium text-slate-900 mb-1"
                  >
                    No. HP (Opsional)
                  </label>
                  <input
                    id="new-admin-phone"
                    type="tel"
                    value={newAdminPhone}
                    onChange={(e) => setNewAdminPhone(e.target.value)}
                    placeholder="0812xxxxxxxx"
                    className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-300"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200/80">
                <button
                  type="button"
                  onClick={() => setAdminModalTenant(null)}
                  className="inline-flex h-9 items-center rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingAdmin}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#0F172A] px-4 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60 transition"
                >
                  {isSavingAdmin && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  <span>Simpan Admin</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
