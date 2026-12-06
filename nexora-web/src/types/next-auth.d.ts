import type { DefaultSession } from "next-auth";
import type { JWT as DefaultJWT } from "next-auth/jwt";
import type { AccountStatus, Role } from "@/generated/prisma/enums";

declare module "next-auth" {
  interface User {
    id: string;
    role: Role;
    tenantId: string | null;
    status: AccountStatus;
  }

  interface Session {
    user: {
      id: string;
      role: Role;
      tenantId: string | null;
      status: AccountStatus;
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT extends DefaultJWT {
    id: string;
    role: Role;
    tenantId: string | null;
    status: AccountStatus;
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    id: string;
    role: Role;
    tenantId: string | null;
    status: AccountStatus;
  }
}
