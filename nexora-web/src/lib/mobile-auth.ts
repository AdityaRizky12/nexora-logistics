import { AccountStatus, Role } from "@/generated/prisma/enums";
import { verifyMobileToken } from "@/lib/mobile-jwt";
import { prisma } from "@/lib/prisma";

export interface AuthenticatedMobileCourier {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: Role;
  status: AccountStatus;
  tenantId: string;
  vehicleInfo: string | null;
  licenseNumber: string | null;
  isAvailable: boolean;
  createdAt: Date;
  tenant: {
    id: string;
    name: string;
    slug: string;
    codePrefix: string;
  };
}

export type MobileCourierSessionResult =
  | { ok: true; courier: AuthenticatedMobileCourier }
  | { ok: false; status: 401 | 403; error: string };

function extractBearerToken(request: Request): string | null {
  const authHeader = request.headers.get("authorization");
  if (!authHeader) return null;

  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) return null;

  const token = match[1]?.trim();
  return token ? token : null;
}

/**
 * Validates a Bearer JWT from a mobile client against authoritative
 * database state: user must exist, have role COURIER, ACTIVE status,
 * and belong to an active Tenant.
 */
export async function getMobileCourierSession(
  request: Request
): Promise<MobileCourierSessionResult> {
  const token = extractBearerToken(request);
  if (!token) {
    return {
      ok: false,
      status: 401,
      error: "Token autentikasi Bearer tidak ditemukan.",
    };
  }

  let payloadId: string | undefined;
  try {
    const payload = await verifyMobileToken(token);
    payloadId = typeof payload.id === "string" ? payload.id : payload.sub;
  } catch {
    return {
      ok: false,
      status: 401,
      error: "Sesi token tidak valid atau telah kedaluwarsa.",
    };
  }

  if (!payloadId) {
    return {
      ok: false,
      status: 401,
      error: "Payload token autentikasi tidak valid.",
    };
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: payloadId },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      status: true,
      tenantId: true,
      vehicleInfo: true,
      licenseNumber: true,
      isAvailable: true,
      createdAt: true,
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

  if (!dbUser) {
    return {
      ok: false,
      status: 401,
      error: "Akun kurir tidak ditemukan.",
    };
  }

  if (dbUser.role !== Role.COURIER) {
    return {
      ok: false,
      status: 403,
      error: "Akses ditolak. Endpoint ini khusus untuk akun Kurir.",
    };
  }

  if (dbUser.status === AccountStatus.PENDING_APPROVAL) {
    return {
      ok: false,
      status: 403,
      error: "Akun kurir Anda sedang menunggu verifikasi dari Super Admin.",
    };
  }

  if (dbUser.status === AccountStatus.REJECTED) {
    return {
      ok: false,
      status: 403,
      error: "Akun kurir Anda sedang nonaktif atau ditolak.",
    };
  }

  if (!dbUser.tenantId || !dbUser.tenant || !dbUser.tenant.isActive) {
    return {
      ok: false,
      status: 403,
      error: "Perusahaan ekspedisi Anda sedang nonaktif atau belum terhubung.",
    };
  }

  return {
    ok: true,
    courier: {
      id: dbUser.id,
      name: dbUser.name,
      email: dbUser.email,
      phone: dbUser.phone,
      role: dbUser.role,
      status: dbUser.status,
      tenantId: dbUser.tenantId,
      vehicleInfo: dbUser.vehicleInfo,
      licenseNumber: dbUser.licenseNumber,
      isAvailable: dbUser.isAvailable,
      createdAt: dbUser.createdAt,
      tenant: {
        id: dbUser.tenant.id,
        name: dbUser.tenant.name,
        slug: dbUser.tenant.slug,
        codePrefix: dbUser.tenant.codePrefix,
      },
    },
  };
}
