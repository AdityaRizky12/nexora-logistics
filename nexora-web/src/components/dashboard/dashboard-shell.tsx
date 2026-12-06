"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  BarChart3,
  Building2,
  Calculator,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  PlusSquare,
  ShieldCheck,
  Truck,
  UserCheck,
  X,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import type { Role } from "@/generated/prisma/enums";

interface NavItem {
  label: string;
  href: string;
  icon:
    | "dashboard"
    | "new"
    | "track"
    | "shipments"
    | "couriers"
    | "reports"
    | "pricing"
    | "tenants"
    | "approval";
}

const ROLE_DISPLAY_LABEL: Record<Role, string> = {
  SUPER_ADMIN: "Super Admin",
  ADMIN: "Admin Ekspedisi",
  COURIER: "Kurir",
  CUSTOMER: "Pelanggan",
};

function getNavItemsByRole(role: Role): NavItem[] {
  switch (role) {
    case "SUPER_ADMIN":
      return [
        { label: "Ringkasan Platform", href: "/super-admin", icon: "dashboard" },
        {
          label: "Perusahaan Ekspedisi",
          href: "/super-admin/tenants",
          icon: "tenants",
        },
        {
          label: "Verifikasi Kurir",
          href: "/super-admin/couriers",
          icon: "approval",
        },
        {
          label: "Pantauan Pengiriman",
          href: "/super-admin/shipments",
          icon: "shipments",
        },
      ];
    case "ADMIN":
      return [
        { label: "Pengiriman", href: "/admin", icon: "shipments" },
        { label: "Armada & Kurir", href: "/admin/couriers", icon: "couriers" },
        { label: "Laporan", href: "/admin/reports", icon: "reports" },
      ];
    case "CUSTOMER":
    default:
      return [
        { label: "Pengiriman Saya", href: "/customer", icon: "dashboard" },
        {
          label: "Buat Pengiriman",
          href: "/customer/shipments/new",
          icon: "new",
        },
      ];
  }
}

function NavIcon({ kind }: { kind: NavItem["icon"] }) {
  switch (kind) {
    case "dashboard":
      return <LayoutDashboard className="h-4 w-4 shrink-0" />;
    case "new":
      return <PlusSquare className="h-4 w-4 shrink-0" />;
    case "shipments":
      return <Package className="h-4 w-4 shrink-0" />;
    case "couriers":
      return <Truck className="h-4 w-4 shrink-0" />;
    case "reports":
      return <BarChart3 className="h-4 w-4 shrink-0" />;
    case "pricing":
      return <Calculator className="h-4 w-4 shrink-0" />;
    case "tenants":
      return <Building2 className="h-4 w-4 shrink-0" />;
    case "approval":
      return <UserCheck className="h-4 w-4 shrink-0" />;
    default:
      return <ShieldCheck className="h-4 w-4 shrink-0" />;
  }
}

interface DashboardShellProps {
  user: {
    name: string;
    email: string;
    role: Role;
    tenant?: {
      name: string;
      codePrefix: string;
    } | null;
  };
  children: ReactNode;
}

export function DashboardShell({ user, children }: DashboardShellProps) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navItems = getNavItemsByRole(user.role);

  const isRouteActive = (href: string) => {
    if (href === "/admin") {
      return pathname === "/admin" || pathname.startsWith("/admin/shipments");
    }
    if (href === "/customer" || href === "/super-admin") {
      return pathname === href;
    }
    return pathname.startsWith(href);
  };

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-[#0F172A]">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          aria-hidden="true"
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-40 bg-slate-950/40 lg:hidden print:hidden"
        />
      )}

      {/* Sidebar (Left) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-60 bg-white border-r border-slate-200/80 flex flex-col transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:shrink-0 lg:overflow-y-auto lg:translate-x-0 print:hidden ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-14 items-center justify-between px-4 border-b border-slate-200/80">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <svg
              width="20"
              height="20"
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
                fill="#0F172A"
              />
              <path
                d="M7.5 16.5V7.5L16.5 16.5V7.5"
                stroke="#FFFFFF"
                strokeWidth="1.9"
                strokeLinecap="square"
                strokeLinejoin="miter"
              />
            </svg>
            <span className="text-sm font-bold tracking-[0.14em] text-[#0F172A]">
              NEXORA
            </span>
          </Link>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Tutup menu"
            className="rounded p-1 text-slate-400 hover:text-slate-700 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scope / Active Tenant Block */}
        {user.role === "SUPER_ADMIN" && (
          <div className="px-3 pt-3">
            <div className="rounded-md border border-slate-200/80 bg-slate-50/70 px-3 py-2.5">
              <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                Lingkup Akses
              </p>
              <div className="mt-1 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900 truncate">
                  Platform Nexora
                </span>
                <span className="shrink-0 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                  Global
                </span>
              </div>
            </div>
          </div>
        )}

        {user.role === "ADMIN" && user.tenant && (
          <div className="px-3 pt-3">
            <div className="rounded-md border border-slate-200/80 bg-slate-50/70 px-3 py-2.5">
              <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                Ekspedisi Aktif
              </p>
              <div className="mt-1 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900 truncate">
                  {user.tenant.name}
                </span>
                <span className="shrink-0 rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-600">
                  {user.tenant.codePrefix}
                </span>
              </div>
            </div>
          </div>
        )}

        <nav className="flex-1 px-3 py-3 space-y-0.5">
          <p className="px-2.5 pb-1.5 text-[10px] font-medium uppercase tracking-wider text-slate-400">
            Menu
          </p>
          {navItems.map((item) => {
            const active = isRouteActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`group relative flex items-center gap-2.5 rounded-md px-3 py-2 text-sm transition ${
                  active
                    ? "bg-[#FFF4ED] text-[#EA580C] font-semibold"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-[#F25C05]"
                  />
                )}
                <span
                  className={
                    active
                      ? "text-[#F25C05]"
                      : "text-slate-400 group-hover:text-slate-600 transition-colors"
                  }
                >
                  <NavIcon kind={item.icon} />
                </span>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-200/80 p-3">
          <Link
            href="/"
            className="flex items-center justify-between rounded-md px-2.5 py-2 text-xs font-medium text-slate-500 hover:bg-slate-50 hover:text-slate-900 transition"
          >
            <span>Halaman Publik</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="sticky top-0 z-30 h-14 border-b border-slate-200/80 bg-white px-4 sm:px-6 flex items-center justify-between gap-4 print:hidden">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu navigasi"
              className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:text-slate-900 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="text-xs font-medium text-slate-500 hidden sm:inline">
              {user.role === "CUSTOMER" ? "Portal Pelanggan" : "Nexora Console"}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs sm:text-sm font-medium text-slate-900 truncate max-w-[140px] sm:max-w-[220px]">
                {user.name}
              </span>
              <span className="rounded border border-slate-200/80 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                {ROLE_DISPLAY_LABEL[user.role]}
              </span>
            </div>

            <span className="h-4 w-px bg-slate-200" aria-hidden="true" />

            <button
              type="button"
              onClick={() => signOut({ callbackUrl: "/login" })}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200/80 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Keluar</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 print:p-0">{children}</main>
      </div>
    </div>
  );
}
