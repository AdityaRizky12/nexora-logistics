import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LiveSyncIndicator } from "@/components/shared/live-sync-indicator";
import { AccountStatus, Role, ShipmentStatus } from "@/generated/prisma/enums";
import { getAdminSession } from "@/lib/admin-auth";
import { getDashboardPathByRole } from "@/lib/auth.config";
import { prisma } from "@/lib/prisma";

const COURIER_STATUS_META: Record<
  AccountStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  ACTIVE: {
    label: "Aktif",
    badgeClass: "border-emerald-200/80 bg-emerald-50/70 text-emerald-700",
    dotClass: "bg-emerald-500",
  },
  PENDING_APPROVAL: {
    label: "Menunggu Verifikasi",
    badgeClass: "border-amber-200/80 bg-amber-50/70 text-amber-800",
    dotClass: "bg-amber-500",
  },
  REJECTED: {
    label: "Nonaktif",
    badgeClass: "border-slate-200 bg-slate-100/70 text-slate-600",
    dotClass: "bg-slate-400",
  },
};

function AdminCouriersSkeleton() {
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

async function AdminCouriersContent() {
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

  const rawCouriers = await prisma.user.findMany({
    where: {
      role: Role.COURIER,
      tenantId: admin.tenantId,
    },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      vehicleInfo: true,
      licenseNumber: true,
      status: true,
      isAvailable: true,
      courierShipments: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          trackingNumber: true,
          status: true,
          destCity: true,
        },
      },
    },
  });

  const couriers = rawCouriers.map((courier) => {
    const activeShipments = courier.courierShipments.filter(
      (s) => s.status !== ShipmentStatus.DELIVERED
    );
    const deliveredCount = courier.courierShipments.length - activeShipments.length;

    return {
      ...courier,
      activeShipments,
      deliveredCount,
    };
  });

  const totalCouriers = couriers.length;
  const activeCouriersCount = couriers.filter(
    (c) => c.status === AccountStatus.ACTIVE
  ).length;
  const deliveringCouriersCount = couriers.filter(
    (c) => c.activeShipments.length > 0
  ).length;

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      {/* Compact Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-slate-900">
            Armada &amp; Kurir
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
              Total Kurir
            </span>
            <span className="text-[11px] text-slate-400">Terdaftar</span>
          </div>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {totalCouriers}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200/80 bg-white px-4 py-3.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">
              Kurir Aktif
            </span>
            <span className="text-[11px] text-slate-400">Siap ditugaskan</span>
          </div>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {activeCouriersCount}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200/80 bg-white px-4 py-3.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">
              Sedang Mengantar
            </span>
            <span className="text-[11px] text-slate-400">
              Memiliki tugas aktif
            </span>
          </div>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {deliveringCouriersCount}
          </p>
        </div>
      </div>

      {/* Couriers Table */}
      <section className="rounded-lg border border-slate-200/80 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 px-4 py-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Daftar Mitra Kurir
          </h2>
          <span className="text-xs text-slate-400 tabular-nums">
            {totalCouriers} kurir
          </span>
        </div>

        {couriers.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm font-medium text-slate-900">
              Belum ada kurir terdaftar
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Kurir yang mendaftar untuk ekspedisi Anda akan tampil di sini
              setelah diverifikasi platform.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50/60 text-[11px] font-medium text-slate-500">
                  <th className="px-4 py-2.5">Kurir</th>
                  <th className="px-4 py-2.5">Kendaraan &amp; SIM</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Beban Tugas Aktif</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80">
                {couriers.map((courier) => {
                  const statusMeta = COURIER_STATUS_META[courier.status];
                  return (
                    <tr
                      key={courier.id}
                      className="hover:bg-slate-50/70 transition"
                    >
                      <td className="px-4 py-3 whitespace-nowrap align-top">
                        <p className="text-xs font-medium text-slate-900">
                          {courier.name}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          <span className="font-mono">
                            {courier.phone ?? "No. HP belum diisi"}
                          </span>{" "}
                          · {courier.email}
                        </p>
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap align-top">
                        <p className="text-xs text-slate-900">
                          {courier.vehicleInfo ?? "Kendaraan belum tercatat"}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                          {courier.licenseNumber
                            ? `SIM ${courier.licenseNumber}`
                            : "SIM belum tercatat"}
                        </p>
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap align-top">
                        <div className="flex flex-col items-start gap-1">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium ${statusMeta.badgeClass}`}
                          >
                            <span
                              aria-hidden="true"
                              className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`}
                            />
                            {statusMeta.label}
                          </span>
                          {courier.status === AccountStatus.ACTIVE && (
                            <span className="text-[11px] text-slate-400 tabular-nums">
                              {courier.deliveredCount} paket selesai
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-3 align-top min-w-[240px]">
                        {courier.activeShipments.length === 0 ? (
                          <span className="text-xs text-slate-400">
                            0 paket · Siap ditugaskan
                          </span>
                        ) : (
                          <div className="space-y-1.5">
                            <p className="text-xs font-medium text-slate-800 tabular-nums">
                              {courier.activeShipments.length} paket aktif
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {courier.activeShipments.map((shipment) => (
                                <Link
                                  key={shipment.id}
                                  href={`/admin/shipments/${shipment.id}`}
                                  title={`Tujuan: ${shipment.destCity}`}
                                  className="inline-flex items-center rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-800 hover:border-slate-300 hover:bg-white hover:text-[#2563EB] transition"
                                >
                                  {shipment.trackingNumber}
                                </Link>
                              ))}
                            </div>
                          </div>
                        )}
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

export default function AdminCouriersPage() {
  return (
    <Suspense fallback={<AdminCouriersSkeleton />}>
      <AdminCouriersContent />
    </Suspense>
  );
}
