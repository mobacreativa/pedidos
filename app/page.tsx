import { redirect } from "next/navigation";
import { getCurrentUser, homeFor } from "@/lib/auth";
import { APP_NAME } from "@/lib/config";
import LoginForm from "./login-form";

export const dynamic = "force-dynamic";

export default async function Home() {
  const user = await getCurrentUser();
  if (user) redirect(homeFor(user));
  return (
    <main className="login-page">
      <div className="login-card">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.svg" alt={APP_NAME} className="login-logo" width={150} height={150} />
        <h1>Acceso clientes</h1>
        <p className="muted">Entra con el usuario y la contraseña que te hemos facilitado.</p>
        <LoginForm />
      </div>
    </main>
  );
}
