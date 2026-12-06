import { redirect } from "next/navigation";
import { Suspense } from "react";
import { TenantsPanel } from "@/components/super-admin/tenants-panel";
import { Role } from "@/generated/prisma/enums";
import { getDashboardPathByRole } from "@/lib/auth.config";
import { prisma } from "@/lib/prisma";
import { getSuperAdminSession } from "@/lib/super-admin-auth";

function TenantsPageSkeleton() {
  return (
    <div className="mx-auto max-w-6xl space-y-5 animate-pulse">
      <div className="h-8 w-64 rounded bg-slate-200/70" />
      <div className="h-72 rounded-lg border border-slate-200/80 bg-white" />
    </div>
  );
}

async function SuperAdminTenantsContent() {
  const authResult = await getSuperAdminSession();
  if (!authResult.ok) {
    if (authResult.reason === "UNAUTHENTICATED") {
      redirect("/login");
    }
    redirect(getDashboardPathByRole(authResult.role));
  }

  const rawTenants = await prisma.tenant.findMany({
    orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
    select: {
      id: true,
      name: true,
      slug: true,
      codePrefix: true,
      isActive: true,
      _count: {
        select: {
          shipments: true,
        },
      },
      users: {
        where: {
          role: { in: [Role.ADMIN, Role.COURIER] },
        },
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          status: true,
        },
      },
    },
  });

  const tenants = rawTenants.map((tenant) => {
    const admins = tenant.users
      .filter((u) => u.role === Role.ADMIN)
      .map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        status: u.status,
      }));
    const courierCount = tenant.users.filter(
      (u) => u.role === Role.COURIER
    ).length;

    return {
      id: tenant.id,
      name: tenant.name,
      slug: tenant.slug,
      codePrefix: tenant.codePrefix,
      isActive: tenant.isActive,
      shipmentCount: tenant._count.shipments,
      courierCount,
      admins,
    };
  });

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-center gap-2.5">
        <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-slate-900">
          Perusahaan Ekspedisi
        </h1>
        <span className="inline-flex items-center rounded-md border border-slate-200/80 bg-white px-2 py-0.5 text-xs font-medium text-slate-600">
          Manajemen Tenant &amp; Admin
        </span>
      </div>

      <TenantsPanel tenants={tenants} />
    </div>
  );
}

export default function SuperAdminTenantsPage() {
  return (
    <Suspense fallback={<TenantsPageSkeleton />}>
      <SuperAdminTenantsContent />
    </Suspense>
  );
}
