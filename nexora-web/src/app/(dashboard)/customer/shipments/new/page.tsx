import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CreateShipmentForm } from "@/components/customer/create-shipment-form";
import { auth } from "@/lib/auth";
import { getDashboardPathByRole } from "@/lib/auth.config";
import { prisma } from "@/lib/prisma";

function CreateShipmentSkeleton() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 animate-pulse">
      <div className="h-14 w-64 rounded bg-slate-200/70" />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          <div className="h-80 rounded-lg border border-slate-200 bg-white" />
          <div className="h-72 rounded-lg border border-slate-200 bg-white" />
        </div>
        <div className="lg:col-span-4 h-72 rounded-lg border border-slate-200 bg-white" />
      </div>
    </div>
  );
}

async function CreateShipmentLoader({
  searchParams,
}: {
  searchParams: Promise<{
    origin?: string;
    dest?: string;
    weight?: string;
    tenantId?: string;
    transportMode?: string;
  }>;
}) {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }
  if (session.user.role !== "CUSTOMER") {
    redirect(getDashboardPathByRole(session.user.role));
  }

  const [query, dbUser, tenants, rawRules] = await Promise.all([
    searchParams,
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: { name: true, phone: true },
    }),
    prisma.tenant.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        slug: true,
        codePrefix: true,
      },
    }),
    prisma.pricingRule.findMany({
      where: { tenant: { isActive: true } },
      select: {
        id: true,
        tenantId: true,
        originCity: true,
        destCity: true,
        transportMode: true,
        basePrice: true,
        pricePerKg: true,
        estDays: true,
      },
    }),
  ]);

  const pricingRules = rawRules.map((r) => ({
    id: r.id,
    tenantId: r.tenantId,
    originCity: r.originCity,
    destCity: r.destCity,
    transportMode: r.transportMode,
    basePrice: Number(r.basePrice),
    pricePerKg: Number(r.pricePerKg),
    estDays: r.estDays,
  }));

  return (
    <div className="mx-auto max-w-6xl">
      <CreateShipmentForm
        tenants={tenants}
        pricingRules={pricingRules}
        defaultSenderName={dbUser?.name ?? session.user.name ?? ""}
        defaultSenderPhone={dbUser?.phone ?? ""}
        initialOrigin={query.origin}
        initialDest={query.dest}
        initialWeight={query.weight}
        initialTenantId={query.tenantId}
        initialTransportMode={query.transportMode}
      />
    </div>
  );
}

export default function NewCustomerShipmentPage(props: {
  searchParams: Promise<{
    origin?: string;
    dest?: string;
    weight?: string;
    tenantId?: string;
    transportMode?: string;
  }>;
}) {
  return (
    <Suspense fallback={<CreateShipmentSkeleton />}>
      <CreateShipmentLoader searchParams={props.searchParams} />
    </Suspense>
  );
}
