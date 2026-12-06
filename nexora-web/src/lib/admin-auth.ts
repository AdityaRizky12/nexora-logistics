import { AccountStatus, Role } from "@/generated/prisma/enums";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export interface AuthenticatedAdmin {
  id: string;
  name: string;
  email: string;
  role: Role;
  tenantId: string;
  tenant: {
    id: string;
    name: string;
    slug: string;
    codePrefix: string;
  };
}

export type AdminSessionResult =
  | { ok: true; admin: AuthenticatedAdmin }
  | { ok: false; reason: "UNAUTHENTICATED" | "FORBIDDEN" | "NO_TENANT"; role?: Role };

/**
 * Verifies on the server that the current session belongs to an ACTIVE ADMIN
 * bound to an active tenant, using authoritative database state.
 */
export async function getAdminSession(): Promise<AdminSessionResult> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, reason: "UNAUTHENTICATED" };
  }

  if (session.user.role !== Role.ADMIN) {
    return { ok: false, reason: "FORBIDDEN", role: session.user.role };
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      status: true,
      tenantId: true,
      tenant: {
        select: {
          id: true,
          name: true,
          slug: true,
          codePrefix: true,
          isActive: true,
        },
      },
    },
  });

  if (
    !dbUser ||
    dbUser.role !== Role.ADMIN ||
    dbUser.status !== AccountStatus.ACTIVE
  ) {
    return {
      ok: false,
      reason: "FORBIDDEN",
      role: dbUser?.role ?? session.user.role,
    };
  }

  if (!dbUser.tenantId || !dbUser.tenant || !dbUser.tenant.isActive) {
    return { ok: false, reason: "NO_TENANT", role: dbUser.role };
  }

  return {
    ok: true,
    admin: {
      id: dbUser.id,
      name: dbUser.name,
      email: dbUser.email,
      role: dbUser.role,
      tenantId: dbUser.tenantId,
      tenant: {
        id: dbUser.tenant.id,
        name: dbUser.tenant.name,
        slug: dbUser.tenant.slug,
        codePrefix: dbUser.tenant.codePrefix,
      },
    },
  };
}
