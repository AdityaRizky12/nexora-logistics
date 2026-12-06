import { redirect } from "next/navigation";
import { FileSpreadsheet } from "lucide-react";
import { Suspense } from "react";
import { CompletedShipmentsReport } from "@/components/reports/completed-shipments-report";
import { LiveSyncIndicator } from "@/components/shared/live-sync-indicator";
import { Role, ShipmentStatus, TransportMode } from "@/generated/prisma/enums";
import { getAdminSession } from "@/lib/admin-auth";
import { getDashboardPathByRole } from "@/lib/auth.config";
import {
  getCompletedShipmentsReport,
  normalizeDateParam,
} from "@/lib/completed-reports";
import { prisma } from "@/lib/prisma";
import { formatRupiah } from "@/lib/shipment-status";

const MODE_REPORT_META: Record<
  TransportMode,
  { label: string; dotClass: string; barClass: string }
> = {
  LAND: {
    label: "Darat",
    dotClass: "bg-slate-500",
    barClass: "bg-slate-600",
  },
  SEA: {
    label: "Laut",
    dotClass: "bg-teal-600",
    barClass: "bg-teal-600",
  },
  AIR: {
    label: "Udara",
    dotClass: "bg-[#F25C05]",
    barClass: "bg-[#F25C05]",
  },
};

const MODES_IN_ORDER: TransportMode[] = [
  TransportMode.LAND,
  TransportMode.SEA,
  TransportMode.AIR,
];

function formatWeightKg(weight: number): string {
  return `${weight.toLocaleString("id-ID", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })} kg`;
}

function AdminReportsSkeleton() {
  return (
    <div className="mx-auto max-w-6xl space-y-5 animate-pulse">
      <div className="flex items-center justify-between gap-3">
        <div className="h-8 w-56 rounded bg-slate-200/70" />
        <div className="h-9 w-40 rounded bg-slate-200/70" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="h-20 rounded-lg border border-slate-200/80 bg-white" />
        <div className="h-20 rounded-lg border border-slate-200/80 bg-white" />
        <div className="h-20 rounded-lg border border-slate-200/80 bg-white" />
        <div className="h-20 rounded-lg border border-slate-200/80 bg-white" />
      </div>
      <div className="h-72 rounded-lg border border-slate-200/80 bg-white" />
      <div className="h-32 rounded-lg border border-slate-200/80 bg-white" />
    </div>
  );
}

async function AdminReportsContent({
  searchParams,
}: {
  searchParams: Promise<{
    startDate?: string;
    endDate?: string;
    courierId?: string;
  }>;
}) {
  const authResult = await getAdminSession();
  if (!authResult.ok) {
    if (authResult.reason === "UNAUTHENTICATED") {
      redirect("/login");
    }
    if (authResult.reason === "FORBIDDEN") {
      redirect(getDashboardPathByRole(authResult.role));
    }
    return (
      <div className="mx-auto max-w-lg rounded-lg border border-slate-200/80 bg-white p-7 text-center">
        <h1 className="text-base font-semibold text-slate-900">
          Akun Admin Belum Terhubung ke Ekspedisi
        </h1>
        <p className="mt-1.5 text-xs text-slate-500">
          Akun Anda belum terikat pada tenant ekspedisi yang aktif. Hubungi Super
          Admin untuk penempatan tenant.
        </p>
      </div>
    );
  }

  const { admin } = authResult;
  const query = await searchParams;
  const startDate = normalizeDateParam(query.startDate);
  const endDate = normalizeDateParam(query.endDate);
  const courierId = query.courierId?.trim() ?? "";

  const exportParams = new URLSearchParams();
  if (startDate) exportParams.set("startDate", startDate);
  if (endDate) exportParams.set("endDate", endDate);
  if (courierId) exportParams.set("courierId", courierId);
  const exportQuery = exportParams.toString();
  const exportHref = `/api/reports/completed/export${exportQuery ? `?${exportQuery}` : ""}`;

  const [shipments, couriers, completedReport] = await Promise.all([
    prisma.shipment.findMany({
      where: { tenantId: admin.tenantId },
      select: {
        transportMode: true,
        weightKg: true,
        shippingCost: true,
        status: true,
      },
    }),
    prisma.user.findMany({
      where: {
        tenantId: admin.tenantId,
        role: Role.COURIER,
      },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
      },
    }),
    getCompletedShipmentsReport({
      tenantId: admin.tenantId,
      startDate,
      endDate,
      courierId,
    }),
  ]);

  let totalRevenue = 0;
  let totalWeightKg = 0;
  let deliveredCount = 0;
  let issueCount = 0;

  const modeStats: Record<
    TransportMode,
    { count: number; weightKg: number; revenue: number }
  > = {
    LAND: { count: 0, weightKg: 0, revenue: 0 },
    SEA: { count: 0, weightKg: 0, revenue: 0 },
    AIR: { count: 0, weightKg: 0, revenue: 0 },
  };

  for (const shipment of shipments) {
    const cost = Number(shipment.shippingCost);
    const weight = Number(shipment.weightKg);

    totalRevenue += cost;
    totalWeightKg += weight;

    if (shipment.status === ShipmentStatus.DELIVERED) {
      deliveredCount += 1;
    } else if (shipment.status === ShipmentStatus.ISSUE) {
      issueCount += 1;
    }

    const bucket = modeStats[shipment.transportMode];
    bucket.count += 1;
    bucket.weightKg += weight;
    bucket.revenue += cost;
  }

  const totalShipmentsCount = shipments.length;

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      {/* Top Page Header + Primary Export CTA */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-slate-900">
              Laporan Operasional
            </h1>
            <span className="inline-flex items-center rounded-md border border-slate-200/80 bg-white px-2 py-0.5 text-xs font-medium text-slate-600">
              {admin.tenant.name} ·{" "}
              <span className="ml-1 font-mono text-[11px] text-slate-400">
                {admin.tenant.codePrefix}
              </span>
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Ringkasan kinerja pengiriman dan rekapitulasi paket selesai siap
            audit.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <LiveSyncIndicator />
          <a
            href={exportHref}
            download
            className="inline-flex h-9 items-center gap-2 rounded-md bg-[#F25C05] px-3.5 text-xs font-semibold text-white shadow-xs hover:bg-[#D94E04] transition"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>Export Excel (.xlsx)</span>
          </a>
        </div>
      </div>

      {/* 4 Main KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-lg border border-slate-200/80 bg-white px-4 py-3.5">
          <span className="text-xs font-medium text-slate-500">
            Total Pendapatan Ongkir
          </span>
          <p className="mt-1.5 text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {formatRupiah(totalRevenue)}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200/80 bg-white px-4 py-3.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">
              Total Resi
            </span>
            <span className="text-[11px] text-slate-400">Semua status</span>
          </div>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {totalShipmentsCount.toLocaleString("id-ID")}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200/80 bg-white px-4 py-3.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">
              Paket Terkirim
            </span>
            <span className="text-[11px] text-slate-400">Selesai</span>
          </div>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {deliveredCount.toLocaleString("id-ID")}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200/80 bg-white px-4 py-3.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">
              Total Kendala
            </span>
            <span className="text-[11px] text-slate-400">Perlu perhatian</span>
          </div>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {issueCount.toLocaleString("id-ID")}
          </p>
        </div>
      </div>

      {/* Primary Focus: Completed Shipments Report */}
      <CompletedShipmentsReport
        rows={completedReport.rows}
        summary={completedReport.summary}
        couriers={couriers}
        initialStartDate={startDate}
        initialEndDate={endDate}
        initialCourierId={courierId}
      />

      {/* Compact 3-Card Mode Summary */}
      <section className="rounded-lg border border-slate-200/80 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Rekap per Moda Pengiriman
          </h2>
          <span className="text-xs text-slate-500 tabular-nums">
            Total muatan: {formatWeightKg(totalWeightKg)}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {MODES_IN_ORDER.map((mode) => {
            const modeMeta = MODE_REPORT_META[mode];
            const stat = modeStats[mode];
            const sharePercent =
              totalShipmentsCount > 0
                ? Math.round((stat.count / totalShipmentsCount) * 100)
                : 0;

            return (
              <div
                key={mode}
                className="rounded-md border border-slate-200/80 bg-slate-50/40 px-3.5 py-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-900">
                    <span
                      aria-hidden="true"
                      className={`h-2 w-2 rounded-full ${modeMeta.dotClass}`}
                    />
                    {modeMeta.label}
                  </span>
                  <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                    {sharePercent}%
                  </span>
                </div>

                <div className="mt-2 flex items-baseline justify-between gap-2">
                  <span className="text-xs text-slate-600 tabular-nums">
                    {stat.count.toLocaleString("id-ID")} resi ·{" "}
                    {formatWeightKg(stat.weightKg)}
                  </span>
                  <span className="text-xs font-semibold text-slate-900 tabular-nums">
                    {formatRupiah(stat.revenue)}
                  </span>
                </div>

                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/70">
                  <div
                    className={`h-full rounded-full ${modeMeta.barClass} transition-all`}
                    style={{ width: `${sharePercent}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export default function AdminReportsPage(props: {
  searchParams: Promise<{
    startDate?: string;
    endDate?: string;
    courierId?: string;
  }>;
}) {
  return (
    <Suspense fallback={<AdminReportsSkeleton />}>
      <AdminReportsContent searchParams={props.searchParams} />
    </Suspense>
  );
}
