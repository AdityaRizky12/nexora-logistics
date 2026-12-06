import type { NextAuthConfig } from "next-auth";
import type { AccountStatus, Role } from "@/generated/prisma/enums";

export function getDashboardPathByRole(role?: Role | string | null): string {
  switch (role) {
    case "SUPER_ADMIN":
      return "/super-admin";
    case "ADMIN":
      return "/admin";
    case "CUSTOMER":
      return "/customer";
    case "COURIER":
      return "/";
    default:
      return "/login";
  }
}

export const authConfig = {
  trustHost: true,
  pages: {
    signIn: "/login",
  },
  session: {
    strategy: "jwt",
  },
  providers: [],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.tenantId = user.tenantId;
        token.status = user.status;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.id;
        session.user.role = token.role as Role;
        session.user.tenantId = (token.tenantId as string | null) ?? null;
        session.user.status = token.status as AccountStatus;
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
