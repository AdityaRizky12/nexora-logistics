import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { Suspense } from "react";
import {
  CustomerShipmentsList,
  type CustomerShipmentListItem,
} from "@/components/customer/customer-shipments-list";
import { auth } from "@/lib/auth";
import { getDashboardPathByRole } from "@/lib/auth.config";
import { prisma } from "@/lib/prisma";

function CustomerDashboardSkeleton() {
  return (
    <div className="mx-auto max-w-6xl space-y-5 animate-pulse">
      <div className="flex items-center justify-between gap-4">
        <div className="h-10 w-64 rounded bg-slate-200/70" />
        <div className="h-10 w-44 rounded bg-slate-200/70" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="h-20 rounded-lg border border-slate-200 bg-white" />
        <div className="h-20 rounded-lg border border-slate-200 bg-white" />
        <div className="h-20 rounded-lg border border-slate-200 bg-white" />
      </div>
      <div className="h-64 rounded-lg border border-slate-200 bg-white" />
    </div>
  );
}

async function CustomerDashboardContent() {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  if (session.user.role !== "CUSTOMER") {
    redirect(getDashboardPathByRole(session.user.role));
  }

  const rawShipments = await prisma.shipment.findMany({
    where: { customerId: session.user.id },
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
      status: true,
      podImageUrl: true,
      proofPhotoUrl: true,
      tenant: {
        select: {
          name: true,
        },
      },
    },
  });

  const shipments: CustomerShipmentListItem[] = rawShipments.map((s) => ({
    id: s.id,
    trackingNumber: s.trackingNumber,
    originCity: s.originCity,
    destCity: s.destCity,
    receiverName: s.receiverName,
    receiverPhone: s.receiverPhone,
    weightKg: Number(s.weightKg),
    shippingCost: Number(s.shippingCost),
    status: s.status,
    hasProofPhoto: Boolean(s.proofPhotoUrl || s.podImageUrl),
    tenantName: s.tenant.name,
  }));

  const totalCount = shipments.length;
  const inTransitCount = shipments.filter(
    (s) =>
      s.status === "IN_TRANSIT" ||
      s.status === "PICKED_UP" ||
      s.status === "OUT_FOR_DELIVERY"
  ).length;
  const deliveredCount = shipments.filter(
    (s) => s.status === "DELIVERED"
  ).length;

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#18181B]">
            Pengiriman Saya
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Pantau status pengiriman aktif dan cetak label resi QR Anda.
          </p>
        </div>

        <Link
          href="/customer/shipments/new"
          className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-md bg-[#F25C05] px-4 text-sm font-semibold text-white shadow-xs transition hover:bg-[#D94E04]"
        >
          <Plus className="h-4 w-4" />
          <span>Buat Pengiriman Baru</span>
        </Link>
      </div>

      {/* 3 Compact Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-lg border border-slate-200/90 bg-white px-4 py-3.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">
              Total Pengiriman
            </span>
            <span className="text-[11px] text-slate-400">Semua resi</span>
          </div>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight text-[#18181B] tabular-nums">
            {totalCount.toLocaleString("id-ID")}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200/90 bg-white px-4 py-3.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">
              Dalam Perjalanan
            </span>
            <span className="text-[11px] text-slate-400">Sedang dikirim</span>
          </div>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight text-[#18181B] tabular-nums">
            {inTransitCount.toLocaleString("id-ID")}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200/90 bg-white px-4 py-3.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">
              Paket Selesai
            </span>
            <span className="text-[11px] text-slate-400">Terkirim</span>
          </div>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight text-[#18181B] tabular-nums">
            {deliveredCount.toLocaleString("id-ID")}
          </p>
        </div>
      </div>

      {/* Daftar Pengiriman + Filter Bar */}
      <CustomerShipmentsList shipments={shipments} />
    </div>
  );
}

export default function CustomerDashboardPage() {
  return (
    <Suspense fallback={<CustomerDashboardSkeleton />}>
      <CustomerDashboardContent />
    </Suspense>
  );
}
