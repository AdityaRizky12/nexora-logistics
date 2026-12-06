import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, ExternalLink } from "lucide-react";
import { Suspense } from "react";
import { GlobalShipmentsFilter } from "@/components/super-admin/global-shipments-filter";
import { SuperAdminExportButton } from "@/components/super-admin/super-admin-export-button";
import { ShipmentStatus } from "@/generated/prisma/enums";
import { getDashboardPathByRole } from "@/lib/auth.config";
import { prisma } from "@/lib/prisma";
import {
  SHIPMENT_STATUS_META,
  TRANSPORT_MODE_META,
  formatDateTimeID,
  formatRupiah,
} from "@/lib/shipment-status";
import { getSuperAdminSession } from "@/lib/super-admin-auth";

const VALID_STATUSES = new Set<string>(Object.values(ShipmentStatus));

function GlobalShipmentsSkeleton() {
  return (
    <div className="mx-auto max-w-6xl space-y-5 animate-pulse">
      <div className="h-8 w-64 rounded bg-slate-200/70" />
      <div className="h-80 rounded-lg border border-slate-200/80 bg-white" />
    </div>
  );
}

async function GlobalShipmentsContent({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; tenantId?: string; status?: string }>;
}) {
  const authResult = await getSuperAdminSession();
  if (!authResult.ok) {
    if (authResult.reason === "UNAUTHENTICATED") {
      redirect("/login");
    }
    redirect(getDashboardPathByRole(authResult.role));
  }

  const query = await searchParams;
  const searchQuery = query.q?.trim() ?? "";
  const tenantIdFilter = query.tenantId?.trim() ?? "";
  const rawStatus = query.status?.trim() ?? "";
  const statusFilter = VALID_STATUSES.has(rawStatus)
    ? (rawStatus as ShipmentStatus)
    : undefined;

  const [tenants, shipments] = await Promise.all([
    prisma.tenant.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        codePrefix: true,
      },
    }),
    prisma.shipment.findMany({
      where: {
        ...(tenantIdFilter ? { tenantId: tenantIdFilter } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(searchQuery
          ? {
              trackingNumber: {
                contains: searchQuery,
                mode: "insensitive",
              },
            }
          : {}),
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        trackingNumber: true,
        originCity: true,
        destCity: true,
        receiverName: true,
        receiverPhone: true,
        weightKg: true,
        shippingCost: true,
        transportMode: true,
        status: true,
        createdAt: true,
        tenant: {
          select: {
            name: true,
            codePrefix: true,
          },
        },
        courier: {
          select: {
            name: true,
          },
        },
      },
    }),
  ]);

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-slate-900">
            Pantauan Pengiriman
          </h1>
          <span className="inline-flex items-center rounded-md border border-slate-200/80 bg-white px-2 py-0.5 text-xs font-medium text-slate-600">
            Audit Lintas Ekspedisi
          </span>
        </div>

        <SuperAdminExportButton tenantId={tenantIdFilter || undefined} />
      </div>

      <section className="rounded-lg border border-slate-200/80 bg-white overflow-hidden">
        <GlobalShipmentsFilter
          tenants={tenants}
          initialQuery={searchQuery}
          initialTenantId={tenantIdFilter}
          initialStatus={statusFilter ?? ""}
          totalResults={shipments.length}
        />

        {shipments.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm font-medium text-slate-900">
              Tidak ada pengiriman ditemukan
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Coba ubah filter ekspedisi, status, atau kata kunci nomor resi.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50/60 text-[11px] font-medium text-slate-500">
                  <th className="px-4 py-2.5">Nomor Resi</th>
                  <th className="px-4 py-2.5">Ekspedisi</th>
                  <th className="px-4 py-2.5">Rute &amp; Moda</th>
                  <th className="px-4 py-2.5">Penerima</th>
                  <th className="px-4 py-2.5">Kurir</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Dibuat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80">
                {shipments.map((shipment) => {
                  const statusMeta = SHIPMENT_STATUS_META[shipment.status];
                  const modeMeta = TRANSPORT_MODE_META[shipment.transportMode];

                  return (
                    <tr
                      key={shipment.id}
                      className="hover:bg-slate-50/70 transition"
                    >
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <Link
                          href={`/track/${encodeURIComponent(
                            shipment.trackingNumber
                          )}`}
                          className="inline-flex items-center gap-1 font-mono text-xs font-medium text-slate-900 hover:text-[#2563EB] transition"
                        >
                          <span>{shipment.trackingNumber}</span>
                          <ExternalLink className="h-3 w-3 text-slate-400" />
                        </Link>
                        <p className="mt-0.5 font-mono text-[11px] text-slate-400 tabular-nums">
                          {Number(shipment.weightKg)} kg ·{" "}
                          {formatRupiah(Number(shipment.shippingCost))}
                        </p>
                      </td>

                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <span className="text-xs font-medium text-slate-800">
                          {shipment.tenant.name}
                        </span>
                        <span className="ml-1.5 font-mono text-[11px] text-slate-400">
                          {shipment.tenant.codePrefix}
                        </span>
                      </td>

                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-900">
                          <span>{shipment.originCity}</span>
                          <ArrowRight className="h-3 w-3 text-slate-400" />
                          <span>{shipment.destCity}</span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          Moda {modeMeta.label}
                        </p>
                      </td>

                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <p className="text-xs font-medium text-slate-900">
                          {shipment.receiverName}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                          {shipment.receiverPhone}
                        </p>
                      </td>

                      <td className="px-4 py-2.5 whitespace-nowrap text-xs text-slate-700">
                        {shipment.courier ? (
                          shipment.courier.name
                        ) : (
                          <span className="text-slate-400">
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

                      <td className="px-4 py-2.5 whitespace-nowrap text-right font-mono text-[11px] text-slate-500 tabular-nums">
                        {formatDateTimeID(shipment.createdAt)}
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

export default function SuperAdminShipmentsPage(props: {
  searchParams: Promise<{ q?: string; tenantId?: string; status?: string }>;
}) {
  return (
    <Suspense fallback={<GlobalShipmentsSkeleton />}>
      <GlobalShipmentsContent searchParams={props.searchParams} />
    </Suspense>
  );
}
