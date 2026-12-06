import Link from "next/link";
import { ArrowRight, Layers, Navigation, ShieldCheck } from "lucide-react";
import { ShippingRateCalculator } from "@/components/pricing/shipping-rate-calculator";
import { TrackingSearchForm } from "@/components/tracking/tracking-search-form";

const CAPABILITIES = [
  {
    icon: Layers,
    title: "Multi-Tenant Fleet",
    description:
      "Isolasi operasional penuh untuk setiap perusahaan ekspedisi, aturan tarif per rute, serta manajemen armada masing-masing tenant.",
  },
  {
    icon: Navigation,
    title: "Real-Time Dispatch & GPS",
    description:
      "Sinkronisasi penugasan kurir dari dashboard admin ke aplikasi lapangan beserta pembaruan titik koordinat pengiriman.",
  },
  {
    icon: ShieldCheck,
    title: "Verifikasi & Proof of Delivery",
    description:
      "Audit riwayat perjalanan kronologis per hub hingga bukti foto penerimaan barang dan catatan penerima akhir.",
  },
] as const;

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-white text-[#0F172A]">
      {/* 1. Navbar Gelap Transparan */}
      <header className="sticky top-0 z-50 border-b border-white/10 bg-[#0B1120]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-8">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <svg
                width="22"
                height="22"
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
              <span className="text-base font-bold tracking-[0.14em] text-white">
                NEXORA
              </span>
            </Link>

            <nav className="hidden md:flex items-center gap-6 text-sm text-slate-300">
              <a href="#lacak" className="hover:text-white transition font-medium">
                Lacak Pengiriman
              </a>
              <a
                href="#kapabilitas"
                className="hover:text-white transition font-medium"
              >
                Solusi Armada
              </a>
              <a
                href="#cek-tarif"
                className="hover:text-white transition font-medium"
              >
                Cek Tarif
              </a>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="px-3 py-2 text-sm font-medium text-slate-300 hover:text-white transition"
            >
              Masuk
            </Link>
            <Link
              href="/register"
              className="inline-flex h-9 items-center justify-center rounded-md bg-blue-600 px-4 text-sm font-medium text-white transition hover:bg-blue-500"
            >
              Daftar
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* 2. Hero Section 1 Kolom yang Tegas & Lapang */}
        <section
          id="lacak"
          className="relative bg-[#0B1120] bg-cover bg-center bg-no-repeat border-b border-slate-800"
          style={{ backgroundImage: "url('/images/hero-bg.jpg')" }}
        >
          {/* Gradient Overlay */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#0B1120]/95 via-[#0B1120]/80 to-[#0B1120]/50"
          />

          <div className="relative z-10 mx-auto max-w-6xl px-4 py-24 sm:px-6 md:py-32 lg:px-8">
            <div className="max-w-3xl">
              <div className="max-w-2xl">
                <p className="font-mono text-xs font-medium uppercase tracking-wider text-teal-400">
                  NEXORA LOGISTICS PLATFORM
                </p>
                <h1 className="mt-3 text-3xl sm:text-5xl font-semibold tracking-tight text-white leading-[1.12]">
                  Infrastruktur Distribusi &amp; Pelacakan Logistik Terpusat.
                </h1>
                <p className="mt-4 text-base sm:text-lg text-slate-300 leading-relaxed">
                  Kelola pengiriman multi-tenant, penugasan armada kurir
                  lapangan, dan pelacakan status resi secara real-time.
                </p>

                <div className="mt-8">
                  <TrackingSearchForm variant="hero" />
                  <div className="mt-3.5 flex flex-wrap items-center gap-2 text-xs text-slate-300">
                    <span>Coba lacak resi aktif:</span>
                    <Link
                      href="/track/NXR-20261130-001"
                      className="inline-flex items-center gap-1 font-mono font-medium text-teal-300 hover:text-teal-200 hover:underline"
                    >
                      <span>NXR-20261130-001</span>
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Section Bawah (Latar Putih #FFFFFF) */}
        <section id="cek-tarif" className="bg-white border-b border-slate-200">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
            <div className="mb-8 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
              <div>
                <p className="font-mono text-xs font-medium uppercase tracking-wider text-[#2563EB]">
                  Cek Tarif
                </p>
                <h2 className="mt-1.5 text-xl sm:text-2xl font-semibold tracking-tight text-[#0F172A]">
                  Kalkulator Cek Ongkir Cepat
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Hitung estimasi biaya pengiriman berdasarkan rute aktif dan
                  berat paket langsung dari sistem.
                </p>
              </div>
            </div>

            <ShippingRateCalculator />
          </div>
        </section>

        {/* 3 Kolom Kapabilitas Operasional */}
        <section id="kapabilitas" className="bg-white">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
            <div className="mb-10 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
              <div>
                <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#0F172A]">
                  Kapabilitas Operasional Terintegrasi
                </h2>
                <p className="mt-1.5 text-sm text-slate-600">
                  Dirancang untuk transparansi rantai kirim dari pemesanan hingga
                  serah terima di tujuan.
                </p>
              </div>
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0F172A] hover:text-[#2563EB] transition"
              >
                <span>Buka Portal Operasional</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 rounded-lg border border-slate-200 bg-white divide-y md:divide-y-0 md:divide-x divide-slate-200">
              {CAPABILITIES.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="p-6 sm:p-7">
                    <div className="flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-[#0F172A]">
                      <Icon className="h-4 w-4" />
                    </div>
                    <h3 className="mt-4 text-sm font-semibold text-[#0F172A]">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-start sm:items-center justify-between gap-4 px-4 py-7 sm:px-6 lg:px-8 text-xs text-slate-500">
          <span>© 2026 PT Nexora Teknologi Logistik</span>
          <div className="flex flex-wrap items-center gap-5">
            <Link
              href="/track/NXR-20261130-001"
              className="hover:text-[#0F172A] transition"
            >
              Lacak Resi
            </Link>
            <a href="#cek-tarif" className="hover:text-[#0F172A] transition">
              Cek Tarif
            </a>
            <Link href="/login" className="hover:text-[#0F172A] transition">
              Portal Masuk
            </Link>
            <Link href="/register" className="hover:text-[#0F172A] transition">
              Registrasi Akun
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
