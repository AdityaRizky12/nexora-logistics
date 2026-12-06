import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";

interface AuthShellProps {
  title: string;
  subtitle: string;
  maxWidthClass?: string;
  children: ReactNode;
}

export function AuthShell({
  title,
  subtitle,
  maxWidthClass = "max-w-[400px]",
  children,
}: AuthShellProps) {
  return (
    <div
      className="relative min-h-screen bg-slate-950 bg-cover bg-center bg-no-repeat flex flex-col items-center justify-center p-4"
      style={{ backgroundImage: "url('/images/login-bg.jpg')" }}
    >
      {/* Semi-transparent dark overlay */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-slate-950/75 backdrop-blur-[2px]"
      />

      {/* Top-Left Back to Home Link */}
      <Link
        href="/"
        className="relative z-10 self-start sm:absolute sm:top-7 sm:left-8 mb-6 sm:mb-0 inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white transition"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Beranda</span>
      </Link>

      <div className={`relative z-10 w-full ${maxWidthClass}`}>
        {/* White NEXORA Logo Centered Above Card */}
        <div className="mb-6 flex justify-center">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              className="shrink-0"
            >
              <rect
                x="2"
                y="2"
                width="20"
                height="20"
                rx="5"
                stroke="#FFFFFF"
                strokeWidth="1.75"
              />
              <path
                d="M7.5 16.5V7.5L16.5 16.5V7.5"
                stroke="#FFFFFF"
                strokeWidth="1.9"
                strokeLinecap="square"
                strokeLinejoin="miter"
              />
            </svg>
            <span className="text-lg font-bold tracking-[0.14em] text-white">
              NEXORA
            </span>
          </Link>
        </div>

        {/* Main Card */}
        <main className="w-full rounded-lg border border-slate-200 bg-white p-6 sm:p-7 shadow-sm">
          <div className="mb-6">
            <h1 className="text-xl font-semibold tracking-tight text-[#0F172A]">
              {title}
            </h1>
            <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
          </div>
          {children}
        </main>

        <p className="mt-6 text-center text-[11px] text-slate-300">
          © 2026 PT Nexora Teknologi Logistik
        </p>
      </div>
    </div>
  );
}
