"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

type RegisterRole = "CUSTOMER" | "COURIER";

interface TenantOption {
  id: string;
  name: string;
  slug: string;
  codePrefix: string;
}

export function RegisterForm() {
  const router = useRouter();

  const [role, setRole] = useState<RegisterRole>("CUSTOMER");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [tenants, setTenants] = useState<TenantOption[]>([]);
  const [isLoadingTenants, setIsLoadingTenants] = useState(false);
  const [tenantId, setTenantId] = useState("");
  const [vehicleInfo, setVehicleInfo] = useState("");
  const [licenseNumber, setLicenseNumber] = useState("");

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [courierSuccessMessage, setCourierSuccessMessage] = useState<
    string | null
  >(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let isMounted = true;

    async function fetchTenants() {
      setIsLoadingTenants(true);
      try {
        const res = await fetch("/api/tenants", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { tenants?: TenantOption[] };
        if (isMounted && data.tenants) {
          setTenants(data.tenants);
          if (data.tenants.length > 0) {
            const list = data.tenants;
            setTenantId((prev) => prev || list[0].id);
          }
        }
      } catch {
        // Ignore transient fetch errors
      } finally {
        if (isMounted) {
          setIsLoadingTenants(false);
        }
      }
    }

    fetchTenants();
    return () => {
      isMounted = false;
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setCourierSuccessMessage(null);
    setIsSubmitting(true);

    try {
      const payload =
        role === "CUSTOMER"
          ? {
              role: "CUSTOMER" as const,
              name,
              email,
              phone,
              password,
            }
          : {
              role: "COURIER" as const,
              name,
              email,
              phone,
              password,
              tenantId,
              vehicleInfo,
              licenseNumber,
            };

      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await response.json()) as {
        error?: string;
        message?: string;
      };

      if (!response.ok) {
        setErrorMessage(
          data.error ?? "Gagal mendaftar. Periksa kembali data Anda."
        );
        return;
      }

      if (role === "COURIER") {
        setCourierSuccessMessage(
          data.message ??
            "Pendaftaran mitra kurir berhasil. Akun Anda sedang menunggu konfirmasi dari Super Admin."
        );
        return;
      }

      router.push("/login?registered=customer");
    } catch {
      setErrorMessage("Terjadi gangguan koneksi. Silakan coba lagi.");
    } finally {
      setIsSubmitting(false);
    }
  }

  if (courierSuccessMessage) {
    return (
      <div className="space-y-4">
        <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
            <CheckCircle2 className="h-4.5 w-4.5 text-[#0D9488]" />
            <span>Pendaftaran Mitra Kurir Terkirim</span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            {courierSuccessMessage}
          </p>
          <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            Status: <span className="font-mono font-medium">PENDING_APPROVAL</span>{" "}
            — Menunggu konfirmasi Super Admin.
          </div>
        </div>

        <Link
          href="/login"
          className="inline-flex w-full items-center justify-center rounded-md bg-[#0F172A] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#1E293B]"
        >
          Kembali ke Halaman Masuk
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Minimalist Hairline Role Tabs */}
      <div className="grid grid-cols-2 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-1">
        <button
          type="button"
          onClick={() => {
            setRole("CUSTOMER");
            setErrorMessage(null);
          }}
          className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
            role === "CUSTOMER"
              ? "bg-white text-[#0F172A] border border-[#E2E8F0]"
              : "text-slate-500 hover:text-[#0F172A]"
          }`}
        >
          Customer
        </button>

        <button
          type="button"
          onClick={() => {
            setRole("COURIER");
            setErrorMessage(null);
          }}
          className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
            role === "COURIER"
              ? "bg-white text-[#0F172A] border border-[#E2E8F0]"
              : "text-slate-500 hover:text-[#0F172A]"
          }`}
        >
          Mitra Kurir
        </button>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <p>{errorMessage}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="name"
            className="block text-xs font-medium text-[#0F172A] mb-1.5"
          >
            Nama Lengkap
          </label>
          <input
            id="name"
            name="name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Budi Santoso"
            className="w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] placeholder:text-slate-400 transition focus:border-[#0F172A] focus:outline-none focus:ring-1 focus:ring-[#0F172A]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label
              htmlFor="reg-email"
              className="block text-xs font-medium text-[#0F172A] mb-1.5"
            >
              Email
            </label>
            <input
              id="reg-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@perusahaan.co.id"
              className="w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] placeholder:text-slate-400 transition focus:border-[#0F172A] focus:outline-none focus:ring-1 focus:ring-[#0F172A]"
            />
          </div>

          <div>
            <label
              htmlFor="phone"
              className="block text-xs font-medium text-[#0F172A] mb-1.5"
            >
              Nomor HP{" "}
              {role === "COURIER" && <span className="text-red-500">*</span>}
            </label>
            <input
              id="phone"
              name="phone"
              type="tel"
              required={role === "COURIER"}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="081234567890"
              className="w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] placeholder:text-slate-400 transition focus:border-[#0F172A] focus:outline-none focus:ring-1 focus:ring-[#0F172A]"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="reg-password"
            className="block text-xs font-medium text-[#0F172A] mb-1.5"
          >
            Password
          </label>
          <div className="relative">
            <input
              id="reg-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              minLength={6}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 6 karakter"
              className="w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 pr-10 text-sm text-[#0F172A] placeholder:text-slate-400 transition focus:border-[#0F172A] focus:outline-none focus:ring-1 focus:ring-[#0F172A]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={
                showPassword ? "Sembunyikan password" : "Lihat password"
              }
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {role === "COURIER" && (
          <div className="space-y-3.5 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-4">
            <p className="text-xs font-medium text-[#0F172A]">
              Data Operasional Mitra Kurir
            </p>

            <div>
              <label
                htmlFor="tenantId"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Perusahaan Logistik
              </label>
              <select
                id="tenantId"
                name="tenantId"
                required
                disabled={isLoadingTenants || tenants.length === 0}
                value={tenantId}
                onChange={(e) => setTenantId(e.target.value)}
                className="w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] transition focus:border-[#0F172A] focus:outline-none focus:ring-1 focus:ring-[#0F172A] disabled:bg-slate-100"
              >
                {isLoadingTenants ? (
                  <option value="">Memuat perusahaan...</option>
                ) : tenants.length === 0 ? (
                  <option value="">
                    Belum ada perusahaan aktif (jalankan seed database)
                  </option>
                ) : (
                  tenants.map((tenant) => (
                    <option key={tenant.id} value={tenant.id}>
                      {tenant.name} ({tenant.codePrefix})
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label
                htmlFor="vehicleInfo"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Jenis & Plat Kendaraan
              </label>
              <input
                id="vehicleInfo"
                name="vehicleInfo"
                type="text"
                required
                value={vehicleInfo}
                onChange={(e) => setVehicleInfo(e.target.value)}
                placeholder="Motor - B 4123 XYZ"
                className="w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] placeholder:text-slate-400 transition focus:border-[#0F172A] focus:outline-none focus:ring-1 focus:ring-[#0F172A]"
              />
            </div>

            <div>
              <label
                htmlFor="licenseNumber"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Nomor SIM
              </label>
              <input
                id="licenseNumber"
                name="licenseNumber"
                type="text"
                required
                value={licenseNumber}
                onChange={(e) => setLicenseNumber(e.target.value)}
                placeholder="SIM-C-998123"
                className="w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] placeholder:text-slate-400 transition focus:border-[#0F172A] focus:outline-none focus:ring-1 focus:ring-[#0F172A]"
              />
            </div>

            <p className="text-[11px] text-slate-500 leading-relaxed">
              Pendaftaran kurir berstatus{" "}
              <span className="font-mono font-medium text-[#0F172A]">
                PENDING_APPROVAL
              </span>{" "}
              hingga dikonfirmasi oleh Super Admin.
            </p>
          </div>
        )}

        <button
          type="submit"
          disabled={
            isSubmitting || (role === "COURIER" && tenants.length === 0)
          }
          className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#0F172A] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#0F172A]/25 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Memproses...
            </>
          ) : role === "COURIER" ? (
            "Ajukan Pendaftaran Kurir"
          ) : (
            "Daftar Akun Customer"
          )}
        </button>
      </form>

      <div className="pt-4 border-t border-[#E2E8F0] text-xs text-slate-500">
        Sudah memiliki akun?{" "}
        <Link
          href="/login"
          className="font-medium text-[#2563EB] hover:text-[#1D4ED8] hover:underline"
        >
          Masuk ke Nexora
        </Link>
      </div>
    </div>
  );
}
