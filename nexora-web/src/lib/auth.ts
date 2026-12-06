import bcrypt from "bcryptjs";
import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { AccountStatus } from "@/generated/prisma/enums";
import { authConfig } from "@/lib/auth.config";
import { prisma } from "@/lib/prisma";

export class PendingApprovalError extends CredentialsSignin {
  code = "PENDING_APPROVAL";
  constructor() {
    super("Akun kurir Anda sedang menunggu konfirmasi dari Super Admin.");
  }
}

export class AccountRejectedError extends CredentialsSignin {
  code = "REJECTED";
  constructor() {
    super("Pendaftaran akun Anda ditolak.");
  }
}

const credentialsSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = credentialsSchema.safeParse(credentials);
        if (!parsed.success) {
          return null;
        }

        const email = parsed.data.email.toLowerCase();
        const user = await prisma.user.findUnique({
          where: { email },
          select: {
            id: true,
            name: true,
            email: true,
            passwordHash: true,
            role: true,
            tenantId: true,
            status: true,
          },
        });

        if (!user) {
          return null;
        }

        const isPasswordValid = await bcrypt.compare(
          parsed.data.password,
          user.passwordHash
        );
        if (!isPasswordValid) {
          return null;
        }

        if (user.status === AccountStatus.PENDING_APPROVAL) {
          throw new PendingApprovalError();
        }

        if (user.status === AccountStatus.REJECTED) {
          throw new AccountRejectedError();
        }

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          tenantId: user.tenantId,
          status: user.status,
        };
      },
    }),
  ],
});
