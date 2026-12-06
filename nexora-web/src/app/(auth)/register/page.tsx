import { AuthShell } from "@/components/auth/auth-shell";
import { RegisterForm } from "@/components/auth/register-form";

export default function RegisterPage() {
  return (
    <AuthShell
      title="Buat Akun Nexora"
      subtitle="Daftar sebagai Customer atau ajukan kemitraan Kurir operasional."
      maxWidthClass="max-w-[460px]"
    >
      <RegisterForm />
    </AuthShell>
  );
}
