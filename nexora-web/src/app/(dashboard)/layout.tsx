import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

function DashboardLayoutSkeleton() {
  return (
    <div className="min-h-screen flex bg-[#F8FAFC]">
      <aside className="hidden lg:block lg:sticky lg:top-0 lg:h-screen w-60 shrink-0 border-r border-slate-200 bg-white" />
      <div className="flex-1 flex flex-col">
        <header className="h-14 border-b border-slate-200 bg-white" />
        <main className="flex-1 p-6">
          <div className="h-8 w-48 rounded bg-slate-200/70 animate-pulse" />
        </main>
      </div>
    </div>
  );
}

async function AuthenticatedDashboard({ children }: { children: ReactNode }) {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  const tenant = session.user.tenantId
    ? await prisma.tenant.findUnique({
        where: { id: session.user.tenantId },
        select: { name: true, codePrefix: true },
      })
    : null;

  return (
    <DashboardShell
      user={{
        name: session.user.name ?? session.user.email ?? "Pengguna",
        email: session.user.email ?? "",
        role: session.user.role,
        tenant,
      }}
    >
      {children}
    </DashboardShell>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <Suspense fallback={<DashboardLayoutSkeleton />}>
      <AuthenticatedDashboard>{children}</AuthenticatedDashboard>
    </Suspense>
  );
}
