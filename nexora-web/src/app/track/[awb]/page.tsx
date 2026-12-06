import Link from "next/link";
import { ArrowLeft, SearchX } from "lucide-react";
import { Suspense } from "react";
import { LiveSyncIndicator } from "@/components/shared/live-sync-indicator";
import { TrackingSearchForm } from "@/components/tracking/tracking-search-form";
import { TrackingView } from "@/components/tracking/tracking-view";
import { getShipmentByAwb } from "@/lib/tracking";

function TrackingSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-44 rounded-lg border border-slate-200 bg-white" />
      <div className="h-28 rounded-lg border border-slate-200 bg-white" />
      <div className="h-64 rounded-lg border border-slate-200 bg-white" />
    </div>
  );
}

async function TrackingResult({
  params,
}: {
  params: Promise<{ awb: string }>;
}) {
  const { awb } = await params;
  const decodedAwb = decodeURIComponent(awb).trim();
  const shipment = await getShipmentByAwb(decodedAwb);

  if (!shipment) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-8 sm:p-10 text-center">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-slate-600">
          <SearchX className="h-5 w-5" />
        </div>
        <h1 className="mt-4 text-lg font-semibold text-[#0F172A]">
          Nomor resi tidak ditemukan
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Resi{" "}
          <span className="font-mono font-medium text-[#0F172A]">
            {decodedAwb}
          </span>{" "}
          tidak terdaftar pada sistem kami. Periksa kembali penulisan nomor
          resi Anda.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/track/NXR-20261130-001"
            className="inline-flex h-9 items-center rounded-md border border-slate-200 bg-slate-50 px-4 font-mono text-xs font-medium text-[#2563EB] hover:bg-slate-100 transition"
          >
            Coba NXR-20261130-001
          </Link>
          <Link
            href="/"
            className="inline-flex h-9 items-center rounded-md bg-slate-900 px-4 text-xs font-medium text-white hover:bg-slate-800 transition"
          >
            Kembali ke Beranda
          </Link>
        </div>
      </div>
    );
  }

  return <TrackingView shipment={shipment} />;
}

export default function TrackAwbPage(props: PageProps<"/track/[awb]">) {
  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      {/* Top Navigation & Search Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between sm:justify-start gap-4">
            <Link href="/" className="inline-flex items-center gap-2">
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

            <span className="h-4 w-px bg-slate-200 hidden sm:block" />

            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-[#0F172A] transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Beranda</span>
            </Link>
          </div>

          <TrackingSearchForm
            variant="compact"
            placeholder="Cari nomor resi lain..."
          />
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-medium text-slate-500">
            Status &amp; Riwayat Pelacakan
          </p>
          <LiveSyncIndicator />
        </div>

        <Suspense fallback={<TrackingSkeleton />}>
          <TrackingResult params={props.params} />
        </Suspense>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-5 sm:px-6 lg:px-8 text-xs text-slate-500">
          <span>© 2026 PT Nexora Teknologi Logistik</span>
          <Link href="/login" className="hover:text-[#0F172A] transition">
            Portal Operasional
          </Link>
        </div>
      </footer>
    </div>
  );
}
