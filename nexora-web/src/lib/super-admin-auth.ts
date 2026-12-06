import { AccountStatus, Role } from "@/generated/prisma/enums";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export interface AuthenticatedSuperAdmin {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export type SuperAdminSessionResult =
  | { ok: true; superAdmin: AuthenticatedSuperAdmin }
  | { ok: false; reason: "UNAUTHENTICATED" | "FORBIDDEN"; role?: Role };

/**
 * Verifies on the server that the current session belongs to an ACTIVE SUPER_ADMIN
 * using authoritative database state.
 */
export async function getSuperAdminSession(): Promise<SuperAdminSessionResult> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, reason: "UNAUTHENTICATED" };
  }

  if (session.user.role !== Role.SUPER_ADMIN) {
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
    },
  });

  if (
    !dbUser ||
    dbUser.role !== Role.SUPER_ADMIN ||
    dbUser.status !== AccountStatus.ACTIVE
  ) {
    return {
      ok: false,
      reason: "FORBIDDEN",
      role: dbUser?.role ?? session.user.role,
    };
  }

  return {
    ok: true,
    superAdmin: {
      id: dbUser.id,
      name: dbUser.name,
      email: dbUser.email,
      role: dbUser.role,
    },
  };
}
