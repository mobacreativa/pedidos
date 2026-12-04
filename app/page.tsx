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
        <div className="brand brand-lg">
          <span className="brand-mark">{APP_NAME.charAt(0)}</span>
          <span>{APP_NAME}</span>
        </div>
        <h1>Acceso clientes</h1>
        <p className="muted">Entra con el usuario y la contraseña que te hemos facilitado.</p>
        <LoginForm />
      </div>
    </main>
  );
}
