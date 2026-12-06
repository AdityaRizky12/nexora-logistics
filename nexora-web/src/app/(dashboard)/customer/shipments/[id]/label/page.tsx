import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ShippingLabel } from "@/components/customer/shipping-label";
import { auth } from "@/lib/auth";
import { getDashboardPathByRole } from "@/lib/auth.config";
import { prisma } from "@/lib/prisma";

function LabelSkeleton() {
  return (
    <div className="mx-auto max-w-2xl space-y-5 animate-pulse">
      <div className="h-9 w-full rounded bg-slate-200/70" />
      <div className="h-96 rounded-md border border-slate-200 bg-white" />
    </div>
  );
}

async function ShipmentLabelLoader({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  const { id } = await params;

  const shipment = await prisma.shipment.findUnique({
    where: { id },
    select: {
      id: true,
      customerId: true,
      trackingNumber: true,
      senderName: true,
      senderPhone: true,
      originCity: true,
      senderAddress: true,
      receiverName: true,
      receiverPhone: true,
      destCity: true,
      receiverAddress: true,
      packageDesc: true,
      weightKg: true,
      shippingCost: true,
      transportMode: true,
      createdAt: true,
      estimatedAt: true,
      tenant: {
        select: {
          name: true,
          codePrefix: true,
        },
      },
    },
  });

  if (!shipment) {
    return (
      <div className="mx-auto max-w-lg rounded-lg border border-slate-200 bg-white p-8 text-center">
        <h1 className="text-lg font-semibold text-[#0F172A]">
          Label resi tidak ditemukan
        </h1>
        <p className="mt-1.5 text-sm text-slate-500">
          Data pengiriman yang Anda cari tidak tersedia.
        </p>
        <Link
          href="/customer"
          className="mt-5 inline-flex h-9 items-center rounded-md bg-[#0F172A] px-4 text-xs font-medium text-white hover:bg-slate-800 transition"
        >
          Kembali ke Pengiriman Saya
        </Link>
      </div>
    );
  }

  if (
    session.user.role === "CUSTOMER" &&
    shipment.customerId !== session.user.id
  ) {
    redirect("/customer");
  }

  if (
    session.user.role !== "CUSTOMER" &&
    session.user.role !== "ADMIN" &&
    session.user.role !== "SUPER_ADMIN"
  ) {
    redirect(getDashboardPathByRole(session.user.role));
  }

  const reqHeaders = await headers();
  const host =
    reqHeaders.get("x-forwarded-host") ??
    reqHeaders.get("host") ??
    "localhost:3000";
  const proto =
    reqHeaders.get("x-forwarded-proto") ??
    (host.startsWith("localhost") || host.startsWith("127.0.0.1")
      ? "http"
      : "https");
  const trackingUrl = `${proto}://${host}/track/${encodeURIComponent(
    shipment.trackingNumber
  )}`;

  return (
    <ShippingLabel
      trackingUrl={trackingUrl}
      shipment={{
        id: shipment.id,
        trackingNumber: shipment.trackingNumber,
        senderName: shipment.senderName,
        senderPhone: shipment.senderPhone,
        originCity: shipment.originCity,
        senderAddress: shipment.senderAddress,
        receiverName: shipment.receiverName,
        receiverPhone: shipment.receiverPhone,
        destCity: shipment.destCity,
        receiverAddress: shipment.receiverAddress,
        packageDesc: shipment.packageDesc,
        weightKg: Number(shipment.weightKg),
        shippingCost: Number(shipment.shippingCost),
        transportMode: shipment.transportMode,
        createdAt: shipment.createdAt.toISOString(),
        estimatedAt: shipment.estimatedAt?.toISOString() ?? null,
        tenant: shipment.tenant,
      }}
    />
  );
}

export default function ShipmentLabelPage(props: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<LabelSkeleton />}>
      <ShipmentLabelLoader params={props.params} />
    </Suspense>
  );
}
