import { Suspense } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";

export default function LoginPage() {
  return (
    <AuthShell
      title="Masuk ke Nexora"
      subtitle="Masukkan email dan password akun Anda."
      maxWidthClass="max-w-[400px]"
    >
      <Suspense
        fallback={
          <div className="py-6 text-xs text-slate-500">
            Memuat formulir masuk...
          </div>
        }
      >
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
