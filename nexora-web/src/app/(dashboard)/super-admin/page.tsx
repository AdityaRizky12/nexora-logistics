import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Suspense } from "react";
import { LiveSyncIndicator } from "@/components/shared/live-sync-indicator";
import { SuperAdminExportButton } from "@/components/super-admin/super-admin-export-button";
import { AccountStatus, Role, ShipmentStatus } from "@/generated/prisma/enums";
import { getDashboardPathByRole } from "@/lib/auth.config";
import { prisma } from "@/lib/prisma";
import { getSuperAdminSession } from "@/lib/super-admin-auth";

const ACTIVE_SHIPMENT_STATUSES: ShipmentStatus[] = [
  ShipmentStatus.PENDING,
  ShipmentStatus.VERIFIED,
  ShipmentStatus.PICKED_UP,
  ShipmentStatus.IN_TRANSIT,
  ShipmentStatus.OUT_FOR_DELIVERY,
];

function SuperAdminOverviewSkeleton() {
  return (
    <div className="mx-auto max-w-6xl space-y-5 animate-pulse">
      <div className="h-8 w-56 rounded bg-slate-200/70" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="h-20 rounded-lg border border-slate-200/80 bg-white" />
        <div className="h-20 rounded-lg border border-slate-200/80 bg-white" />
        <div className="h-20 rounded-lg border border-slate-200/80 bg-white" />
        <div className="h-20 rounded-lg border border-slate-200/80 bg-white" />
      </div>
      <div className="h-72 rounded-lg border border-slate-200/80 bg-white" />
    </div>
  );
}

async function SuperAdminOverviewContent() {
  const authResult = await getSuperAdminSession();
  if (!authResult.ok) {
    if (authResult.reason === "UNAUTHENTICATED") {
      redirect("/login");
    }
    redirect(getDashboardPathByRole(authResult.role));
  }

  const [
    activeTenantsCount,
    totalShipmentsCount,
    pendingCouriersCount,
    activeCouriersCount,
    tenants,
  ] = await Promise.all([
    prisma.tenant.count({ where: { isActive: true } }),
    prisma.shipment.count(),
    prisma.user.count({
      where: {
        role: Role.COURIER,
        status: AccountStatus.PENDING_APPROVAL,
      },
    }),
    prisma.user.count({
      where: {
        role: Role.COURIER,
        status: AccountStatus.ACTIVE,
      },
    }),
    prisma.tenant.findMany({
      orderBy: [{ isActive: "desc" }, { createdAt: "asc" }],
      select: {
        id: true,
        name: true,
        codePrefix: true,
        isActive: true,
        shipments: {
          select: {
            status: true,
          },
        },
        users: {
          where: {
            role: { in: [Role.ADMIN, Role.COURIER] },
          },
          select: {
            role: true,
            status: true,
          },
        },
      },
    }),
  ]);

  const tenantSummaries = tenants.map((tenant) => {
    let activeShipments = 0;
    let deliveredShipments = 0;
    let issueShipments = 0;

    for (const s of tenant.shipments) {
      if (ACTIVE_SHIPMENT_STATUSES.includes(s.status)) {
        activeShipments += 1;
      } else if (s.status === ShipmentStatus.DELIVERED) {
        deliveredShipments += 1;
      } else if (s.status === ShipmentStatus.ISSUE) {
        issueShipments += 1;
      }
    }

    const adminCount = tenant.users.filter(
      (u) => u.role === Role.ADMIN && u.status === AccountStatus.ACTIVE
    ).length;
    const activeCourierCount = tenant.users.filter(
      (u) => u.role === Role.COURIER && u.status === AccountStatus.ACTIVE
    ).length;

    return {
      id: tenant.id,
      name: tenant.name,
      codePrefix: tenant.codePrefix,
      isActive: tenant.isActive,
      activeShipments,
      deliveredShipments,
      issueShipments,
      adminCount,
      activeCourierCount,
    };
  });

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-slate-900">
            Ringkasan Platform
          </h1>
          <span className="inline-flex items-center rounded-md border border-slate-200/80 bg-white px-2 py-0.5 text-xs font-medium text-slate-600">
            Platform Nexora
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <LiveSyncIndicator />
          <SuperAdminExportButton />
          <Link
            href="/super-admin/tenants"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200/80 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition"
          >
            <span>Kelola Ekspedisi</span>
            <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
          </Link>
        </div>
      </div>

      {/* 4 Compact KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-lg border border-slate-200/80 bg-white px-4 py-3.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">
              Tenant Aktif
            </span>
            <span className="text-[11px] text-slate-400">Perusahaan</span>
          </div>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {activeTenantsCount}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200/80 bg-white px-4 py-3.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">
              Total Pengiriman
            </span>
            <span className="text-[11px] text-slate-400">Lintas tenant</span>
          </div>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {totalShipmentsCount}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200/80 bg-white px-4 py-3.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">
              Kurir Menunggu Verifikasi
            </span>
            <span className="text-[11px] text-slate-400">Perlu tinjau</span>
          </div>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {pendingCouriersCount}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200/80 bg-white px-4 py-3.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">
              Kurir Aktif
            </span>
            <span className="text-[11px] text-slate-400">Siap bertugas</span>
          </div>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {activeCouriersCount}
          </p>
        </div>
      </div>

      {/* Pintasan Cepat jika ada kurir menunggu verifikasi */}
      {pendingCouriersCount > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-amber-200/80 bg-amber-50/50 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="h-2 w-2 shrink-0 rounded-full bg-amber-500"
            />
            <p className="text-xs text-amber-950">
              Terdapat{" "}
              <strong className="font-semibold tabular-nums">
                {pendingCouriersCount} pendaftaran kurir
              </strong>{" "}
              yang menunggu konfirmasi sebelum dapat bertugas.
            </p>
          </div>
          <Link
            href="/super-admin/couriers?status=PENDING_APPROVAL"
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md bg-[#0F172A] px-3 text-xs font-medium text-white hover:bg-slate-800 transition self-start sm:self-auto"
          >
            <span>Verifikasi Kurir</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {/* Perbandingan Aktivitas per Tenant */}
      <section className="rounded-lg border border-slate-200/80 bg-white overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-200/80">
          <h2 className="text-sm font-semibold text-slate-900">
            Aktivitas per Ekspedisi
          </h2>
          <Link
            href="/super-admin/shipments"
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 transition"
          >
            <span>Lihat semua pengiriman</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {tenantSummaries.length === 0 ? (
          <div className="px-6 py-10 text-center text-xs text-slate-500">
            Belum ada perusahaan ekspedisi terdaftar.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50/60 text-[11px] font-medium text-slate-500">
                  <th className="px-4 py-2.5">Ekspedisi</th>
                  <th className="px-4 py-2.5">Resi Aktif</th>
                  <th className="px-4 py-2.5">Terkirim</th>
                  <th className="px-4 py-2.5">Kendala</th>
                  <th className="px-4 py-2.5">Tim &amp; Armada</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Audit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80">
                {tenantSummaries.map((tenant) => (
                  <tr
                    key={tenant.id}
                    className="hover:bg-slate-50/70 transition"
                  >
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-medium text-slate-900">
                          {tenant.name}
                        </span>
                        <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-600">
                          {tenant.codePrefix}
                        </span>
                      </div>
                    </td>

                    <td className="px-4 py-2.5 whitespace-nowrap font-mono text-xs text-slate-900 tabular-nums">
                      {tenant.activeShipments}
                    </td>

                    <td className="px-4 py-2.5 whitespace-nowrap font-mono text-xs text-emerald-700 tabular-nums">
                      {tenant.deliveredShipments}
                    </td>

                    <td className="px-4 py-2.5 whitespace-nowrap font-mono text-xs tabular-nums">
                      <span
                        className={
                          tenant.issueShipments > 0
                            ? "text-red-700 font-medium"
                            : "text-slate-400"
                        }
                      >
                        {tenant.issueShipments}
                      </span>
                    </td>

                    <td className="px-4 py-2.5 whitespace-nowrap text-xs text-slate-600 tabular-nums">
                      {tenant.adminCount} admin · {tenant.activeCourierCount}{" "}
                      kurir aktif
                    </td>

                    <td className="px-4 py-2.5 whitespace-nowrap">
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

                    <td className="px-4 py-2.5 whitespace-nowrap text-right">
                      <Link
                        href={`/super-admin/shipments?tenantId=${encodeURIComponent(
                          tenant.id
                        )}`}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200/80 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition"
                      >
                        <span>Resi</span>
                        <ArrowRight className="h-3 w-3 text-slate-400" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default function SuperAdminPage() {
  return (
    <Suspense fallback={<SuperAdminOverviewSkeleton />}>
      <SuperAdminOverviewContent />
    </Suspense>
  );
}
