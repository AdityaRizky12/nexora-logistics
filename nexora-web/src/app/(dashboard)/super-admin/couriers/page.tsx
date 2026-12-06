import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LiveSyncIndicator } from "@/components/shared/live-sync-indicator";
import { CouriersPanel } from "@/components/super-admin/couriers-panel";
import { AccountStatus, Role, ShipmentStatus } from "@/generated/prisma/enums";
import { getDashboardPathByRole } from "@/lib/auth.config";
import { prisma } from "@/lib/prisma";
import { getSuperAdminSession } from "@/lib/super-admin-auth";

const STATUS_SORT_WEIGHT: Record<AccountStatus, number> = {
  PENDING_APPROVAL: 0,
  ACTIVE: 1,
  REJECTED: 2,
};

const ACTIVE_COURIER_SHIPMENT_STATUSES = new Set<ShipmentStatus>([
  ShipmentStatus.PENDING,
  ShipmentStatus.VERIFIED,
  ShipmentStatus.PICKED_UP,
  ShipmentStatus.IN_TRANSIT,
  ShipmentStatus.OUT_FOR_DELIVERY,
]);

const VALID_ACCOUNT_STATUSES = new Set<string>(Object.values(AccountStatus));

function CouriersPageSkeleton() {
  return (
    <div className="mx-auto max-w-6xl space-y-5 animate-pulse">
      <div className="h-8 w-56 rounded bg-slate-200/70" />
      <div className="h-80 rounded-lg border border-slate-200/80 bg-white" />
    </div>
  );
}

async function SuperAdminCouriersContent({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; tenantId?: string; q?: string }>;
}) {
  const authResult = await getSuperAdminSession();
  if (!authResult.ok) {
    if (authResult.reason === "UNAUTHENTICATED") {
      redirect("/login");
    }
    redirect(getDashboardPathByRole(authResult.role));
  }

  const [query, rawCouriers, tenants] = await Promise.all([
    searchParams,
    prisma.user.findMany({
      where: { role: Role.COURIER },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        vehicleInfo: true,
        licenseNumber: true,
        isAvailable: true,
        status: true,
        createdAt: true,
        tenantId: true,
        tenant: {
          select: {
            name: true,
            codePrefix: true,
          },
        },
        courierShipments: {
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            trackingNumber: true,
            originCity: true,
            destCity: true,
            status: true,
            createdAt: true,
          },
        },
      },
    }),
    prisma.tenant.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        codePrefix: true,
      },
    }),
  ]);

  const couriers = rawCouriers
    .slice()
    .sort(
      (a, b) => STATUS_SORT_WEIGHT[a.status] - STATUS_SORT_WEIGHT[b.status]
    )
    .map((courier) => {
      let activeShipmentCount = 0;
      let deliveredShipmentCount = 0;

      for (const s of courier.courierShipments) {
        if (ACTIVE_COURIER_SHIPMENT_STATUSES.has(s.status)) {
          activeShipmentCount += 1;
        } else if (s.status === ShipmentStatus.DELIVERED) {
          deliveredShipmentCount += 1;
        }
      }

      const recentShipments = courier.courierShipments
        .slice(0, 5)
        .map((s) => ({
          id: s.id,
          trackingNumber: s.trackingNumber,
          originCity: s.originCity,
          destCity: s.destCity,
          status: s.status,
          createdAt: s.createdAt.toISOString(),
        }));

      return {
        id: courier.id,
        name: courier.name,
        email: courier.email,
        phone: courier.phone,
        vehicleInfo: courier.vehicleInfo,
        licenseNumber: courier.licenseNumber,
        isAvailable: courier.isAvailable,
        status: courier.status,
        createdAt: courier.createdAt.toISOString(),
        tenantId: courier.tenantId,
        tenantName: courier.tenant?.name ?? null,
        tenantPrefix: courier.tenant?.codePrefix ?? null,
        activeShipmentCount,
        deliveredShipmentCount,
        recentShipments,
      };
    });

  const rawStatus = query.status?.trim() ?? "";
  const initialStatus = VALID_ACCOUNT_STATUSES.has(rawStatus)
    ? (rawStatus as AccountStatus)
    : "ALL";

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-slate-900">
            Verifikasi Kurir
          </h1>
          <span className="inline-flex items-center rounded-md border border-slate-200/80 bg-white px-2 py-0.5 text-xs font-medium text-slate-600">
            Validasi Mitra Lapangan
          </span>
        </div>

        <LiveSyncIndicator />
      </div>

      <CouriersPanel
        couriers={couriers}
        tenants={tenants}
        initialStatus={initialStatus}
        initialTenantId={query.tenantId?.trim() ?? ""}
        initialQuery={query.q?.trim() ?? ""}
      />
    </div>
  );
}

export default function SuperAdminCouriersPage(props: {
  searchParams: Promise<{ status?: string; tenantId?: string; q?: string }>;
}) {
  return (
    <Suspense fallback={<CouriersPageSkeleton />}>
      <SuperAdminCouriersContent searchParams={props.searchParams} />
    </Suspense>
  );
}
