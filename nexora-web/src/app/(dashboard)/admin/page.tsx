import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Suspense } from "react";
import { AdminShipmentsFilter } from "@/components/admin/admin-shipments-filter";
import { LiveSyncIndicator } from "@/components/shared/live-sync-indicator";
import { ShipmentStatus } from "@/generated/prisma/enums";
import { getAdminSession } from "@/lib/admin-auth";
import { getDashboardPathByRole } from "@/lib/auth.config";
import { prisma } from "@/lib/prisma";
import { SHIPMENT_STATUS_META, formatRupiah } from "@/lib/shipment-status";

const VALID_STATUSES = new Set<string>(Object.values(ShipmentStatus));

function AdminDashboardSkeleton() {
  return (
    <div className="mx-auto max-w-6xl space-y-5 animate-pulse">
      <div className="h-8 w-56 rounded bg-slate-200/70" />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="h-20 rounded-lg border border-slate-200/80 bg-white" />
        <div className="h-20 rounded-lg border border-slate-200/80 bg-white" />
        <div className="h-20 rounded-lg border border-slate-200/80 bg-white" />
      </div>
      <div className="h-80 rounded-lg border border-slate-200/80 bg-white" />
    </div>
  );
}

async function AdminDashboardContent({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string }>;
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
  const searchQuery = query.q?.trim() ?? "";
  const rawStatus = query.status?.trim() ?? "";
  const statusFilter = VALID_STATUSES.has(rawStatus)
    ? (rawStatus as ShipmentStatus)
    : undefined;

  const [waitingPickupCount, inTransitCount, deliveredCount, shipments] =
    await Promise.all([
      prisma.shipment.count({
        where: {
          tenantId: admin.tenantId,
          status: { in: [ShipmentStatus.PENDING, ShipmentStatus.VERIFIED] },
        },
      }),
      prisma.shipment.count({
        where: {
          tenantId: admin.tenantId,
          status: {
            in: [
              ShipmentStatus.PICKED_UP,
              ShipmentStatus.IN_TRANSIT,
              ShipmentStatus.OUT_FOR_DELIVERY,
            ],
          },
        },
      }),
      prisma.shipment.count({
        where: {
          tenantId: admin.tenantId,
          status: ShipmentStatus.DELIVERED,
        },
      }),
      prisma.shipment.findMany({
        where: {
          tenantId: admin.tenantId,
          ...(searchQuery
            ? {
                trackingNumber: {
                  contains: searchQuery,
                  mode: "insensitive",
                },
              }
            : {}),
          ...(statusFilter ? { status: statusFilter } : {}),
        },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          trackingNumber: true,
          originCity: true,
          destCity: true,
          receiverName: true,
          receiverPhone: true,
          receiverAddress: true,
          weightKg: true,
          shippingCost: true,
          status: true,
          createdAt: true,
          courier: {
            select: {
              id: true,
              name: true,
              vehicleInfo: true,
            },
          },
        },
      }),
    ]);

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      {/* Compact Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-slate-900">
            Pengiriman
          </h1>
          <span className="inline-flex items-center rounded-md border border-slate-200/80 bg-white px-2 py-0.5 text-xs font-medium text-slate-600">
            {admin.tenant.name} ·{" "}
            <span className="ml-1 font-mono text-[11px] text-slate-400">
              {admin.tenant.codePrefix}
            </span>
          </span>
        </div>

        <LiveSyncIndicator />
      </div>

      {/* Compact 3 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-lg border border-slate-200/80 bg-white px-4 py-3.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">
              Menunggu Penjemputan
            </span>
            <span className="text-[11px] text-slate-400">Perlu penugasan</span>
          </div>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {waitingPickupCount}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200/80 bg-white px-4 py-3.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">
              Dalam Perjalanan
            </span>
            <span className="text-[11px] text-slate-400">Aktif di rute</span>
          </div>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {inTransitCount}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200/80 bg-white px-4 py-3.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">Selesai</span>
            <span className="text-[11px] text-slate-400">Terkirim</span>
          </div>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {deliveredCount}
          </p>
        </div>
      </div>

      {/* Dense Shipments Table */}
      <section className="rounded-lg border border-slate-200/80 bg-white overflow-hidden">
        <AdminShipmentsFilter
          initialQuery={searchQuery}
          initialStatus={statusFilter ?? ""}
          totalResults={shipments.length}
        />

        {shipments.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm font-medium text-slate-900">
              Tidak ada pengiriman yang cocok
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {searchQuery || statusFilter
                ? "Ubah kata kunci nomor resi atau filter status untuk melihat data lainnya."
                : "Belum ada pesanan pengiriman pada ekspedisi Anda."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50/60 text-[11px] font-medium text-slate-500">
                  <th className="px-4 py-2.5">Nomor Resi</th>
                  <th className="px-4 py-2.5">Rute</th>
                  <th className="px-4 py-2.5">Penerima</th>
                  <th className="px-4 py-2.5">Kurir</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80">
                {shipments.map((shipment) => {
                  const statusMeta = SHIPMENT_STATUS_META[shipment.status];
                  return (
                    <tr
                      key={shipment.id}
                      className="hover:bg-slate-50/70 transition"
                    >
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <Link
                          href={`/admin/shipments/${shipment.id}`}
                          className="font-mono text-xs font-medium text-slate-900 hover:text-[#2563EB] transition"
                        >
                          {shipment.trackingNumber}
                        </Link>
                        <p className="mt-0.5 font-mono text-[11px] text-slate-400 tabular-nums">
                          {Number(shipment.weightKg)} kg ·{" "}
                          {formatRupiah(Number(shipment.shippingCost))}
                        </p>
                      </td>

                      <td className="px-4 py-2.5 whitespace-nowrap text-xs text-slate-700">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="font-medium text-slate-900">
                            {shipment.originCity}
                          </span>
                          <ArrowRight className="h-3 w-3 text-slate-400" />
                          <span className="font-medium text-slate-900">
                            {shipment.destCity}
                          </span>
                        </span>
                      </td>

                      <td className="px-4 py-2.5 max-w-[230px]">
                        <p className="text-xs font-medium text-slate-900 truncate">
                          {shipment.receiverName}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500 truncate">
                          <span className="font-mono">
                            {shipment.receiverPhone}
                          </span>{" "}
                          · {shipment.receiverAddress}
                        </p>
                      </td>

                      <td className="px-4 py-2.5 whitespace-nowrap">
                        {shipment.courier ? (
                          <div>
                            <p className="text-xs font-medium text-slate-900">
                              {shipment.courier.name}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-400">
                              {shipment.courier.vehicleInfo ?? "Armada aktif"}
                            </p>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">
                            Belum ditugaskan
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium ${statusMeta.badgeClass}`}
                        >
                          <span
                            aria-hidden="true"
                            className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`}
                          />
                          {statusMeta.label}
                        </span>
                      </td>

                      <td className="px-4 py-2.5 whitespace-nowrap text-right">
                        <Link
                          href={`/admin/shipments/${shipment.id}`}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200/80 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition"
                        >
                          <span>Detail</span>
                          <ArrowRight className="h-3 w-3 text-slate-400" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default function AdminDashboardPage(props: {
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  return (
    <Suspense fallback={<AdminDashboardSkeleton />}>
      <AdminDashboardContent searchParams={props.searchParams} />
    </Suspense>
  );
}
