"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { getSession, signIn } from "next-auth/react";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { getDashboardPathByRole } from "@/lib/auth.config";

const DEMO_ACCOUNTS = [
  {
    label: "Super Admin",
    roleHint: "Platform",
    email: "superadmin@nexora.id",
    password: "superadmin123",
  },
  {
    label: "Admin",
    roleHint: "PT Nexora Express",
    email: "admin@nexora.id",
    password: "admin123",
  },
  {
    label: "Customer",
    roleHint: "Pengirim",
    email: "customer@nexora.id",
    password: "password123",
  },
] as const;

function resolveAuthErrorMessage(code?: string, error?: string): string {
  if (code === "PENDING_APPROVAL") {
    return "Akun kurir Anda sedang menunggu konfirmasi dari Super Admin.";
  }
  if (code === "REJECTED") {
    return "Pendaftaran akun Anda ditolak.";
  }
  if (error) {
    return "Email atau password yang Anda masukkan salah.";
  }
  return "Gagal masuk. Silakan coba lagi.";
}

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const registeredRole = searchParams.get("registered");
  const callbackUrl = searchParams.get("callbackUrl");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showForgotHint, setShowForgotHint] = useState(false);
  const [showDemoMenu, setShowDemoMenu] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeDemoEmail, setActiveDemoEmail] = useState<string | null>(null);

  async function performLogin(targetEmail: string, targetPassword: string) {
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const result = await signIn("credentials", {
        email: targetEmail,
        password: targetPassword,
        redirect: false,
      });

      if (!result || result.error) {
        setErrorMessage(
          resolveAuthErrorMessage(
            result?.code,
            result?.error ?? "CredentialsSignin"
          )
        );
        return;
      }

      const session = await getSession();
      const role = session?.user?.role;
      const defaultPath = getDashboardPathByRole(role);
      const isSafeCallback =
        callbackUrl &&
        callbackUrl.startsWith("/") &&
        !callbackUrl.startsWith("//") &&
        ((role === "CUSTOMER" && callbackUrl.startsWith("/customer")) ||
          (role === "ADMIN" && callbackUrl.startsWith("/admin")) ||
          (role === "SUPER_ADMIN" &&
            (callbackUrl.startsWith("/super-admin") ||
              callbackUrl.startsWith("/admin"))));

      router.push(isSafeCallback ? callbackUrl : defaultPath);
      router.refresh();
    } catch {
      setErrorMessage("Terjadi gangguan koneksi. Silakan coba lagi.");
    } finally {
      setIsSubmitting(false);
      setActiveDemoEmail(null);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setActiveDemoEmail(null);
    await performLogin(email, password);
  }

  async function handleQuickDemoLogin(demoEmail: string, demoPassword: string) {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setActiveDemoEmail(demoEmail);
    await performLogin(demoEmail, demoPassword);
  }

  return (
    <div className="space-y-4">
      {registeredRole === "customer" && !errorMessage && (
        <div className="flex items-start gap-2.5 rounded-md border border-[#0D9488]/30 bg-[#0D9488]/[0.06] px-3 py-2.5 text-xs text-[#0F766E]">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0D9488]" />
          <p>
            Akun customer berhasil dibuat. Silakan masuk dengan kredensial Anda.
          </p>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <p>{errorMessage}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
        <div>
          <label
            htmlFor="email"
            className="block text-xs font-medium text-[#0F172A] mb-1.5"
          >
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="off"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nama@perusahaan.co.id"
            className="h-10 w-full rounded-md border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] placeholder:text-slate-400 transition focus:border-[#0F172A] focus:outline-none focus:ring-1 focus:ring-[#0F172A]"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="password"
              className="block text-xs font-medium text-[#0F172A]"
            >
              Password
            </label>
            <button
              type="button"
              onClick={() => setShowForgotHint((prev) => !prev)}
              className="text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8] transition"
            >
              Lupa password?
            </button>
          </div>
          <div className="relative">
            <input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="h-10 w-full rounded-md border border-[#E2E8F0] bg-white px-3 pr-10 text-sm text-[#0F172A] placeholder:text-slate-400 transition focus:border-[#0F172A] focus:outline-none focus:ring-1 focus:ring-[#0F172A]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Sembunyikan password" : "Lihat password"}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600 transition"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
          {showForgotHint && (
            <p className="mt-1.5 text-xs text-slate-500">
              Hubungi Administrator perusahaan Anda atau Super Admin untuk reset
              akses.
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-[#0F172A] px-4 text-sm font-medium text-white transition hover:bg-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#0F172A]/25 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting && !activeDemoEmail ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Memverifikasi...
            </>
          ) : (
            "Masuk"
          )}
        </button>
      </form>

      {/* Subtle Collapsible Demo Account Switcher */}
      <div>
        <button
          type="button"
          onClick={() => setShowDemoMenu((prev) => !prev)}
          aria-expanded={showDemoMenu}
          className="text-xs font-medium text-slate-500 hover:text-[#0F172A] transition"
        >
          Akses Akun Pengujian {showDemoMenu ? "▴" : "▾"}
        </button>

        {showDemoMenu && (
          <div className="mt-2 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] divide-y divide-[#E2E8F0]">
            {DEMO_ACCOUNTS.map((demo) => {
              const isLoadingThis =
                isSubmitting && activeDemoEmail === demo.email;
              return (
                <button
                  key={demo.email}
                  type="button"
                  disabled={isSubmitting}
                  onClick={() =>
                    handleQuickDemoLogin(demo.email, demo.password)
                  }
                  className="flex w-full items-center justify-between px-3 py-2 text-left text-xs transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <div>
                    <span className="font-medium text-[#0F172A]">
                      {demo.label}
                    </span>
                    <span className="ml-2 text-slate-500">{demo.roleHint}</span>
                  </div>
                  <div className="flex items-center gap-1.5 font-mono text-[11px] text-slate-400">
                    <span>{demo.email}</span>
                    {isLoadingThis && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0F172A]" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="pt-4 border-t border-[#E2E8F0] text-center text-xs text-slate-500">
        Belum memiliki akun?{" "}
        <Link
          href="/register"
          className="font-medium text-[#2563EB] hover:text-[#1D4ED8] hover:underline"
        >
          Daftar akun
        </Link>
      </div>
    </div>
  );
}
