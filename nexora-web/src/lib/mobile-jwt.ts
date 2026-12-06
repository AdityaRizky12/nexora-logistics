import { SignJWT, jwtVerify, type JWTPayload } from "jose";
import type { AccountStatus, Role } from "@/generated/prisma/enums";

export interface MobileTokenClaims {
  id: string;
  email: string;
  name: string;
  role: Role;
  tenantId: string | null;
  status: AccountStatus;
}

export type MobileTokenPayload = JWTPayload & MobileTokenClaims;

function getAuthSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  if (!secret) {
    throw new Error("AUTH_SECRET environment variable is not configured.");
  }
  return new TextEncoder().encode(secret);
}

/**
 * Sign a Bearer JWT for authenticated mobile courier clients.
 */
export async function signMobileToken(
  payload: MobileTokenClaims
): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.id)
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getAuthSecret());
}

/**
 * Verify and decode a Bearer JWT issued for mobile courier clients.
 */
export async function verifyMobileToken(
  token: string
): Promise<MobileTokenPayload> {
  const { payload } = await jwtVerify(token, getAuthSecret());
  return payload as MobileTokenPayload;
}
