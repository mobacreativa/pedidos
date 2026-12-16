import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { logout } from "../actions";
import { getCurrentUser, homeFor } from "@/lib/auth";
import { APP_NAME } from "@/lib/config";
import { MIN_PASSWORD_LENGTH } from "@/lib/password";
import ChangePasswordForm from "./form";

export const metadata: Metadata = { title: "Cambia tu contraseña" };
export const dynamic = "force-dynamic";

export default async function ChangePasswordPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/");
  if (!user.must_change_password) redirect(homeFor(user));
  return (
    <main className="login-page">
      <div className="login-card">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.svg" alt={APP_NAME} className="login-logo" width={150} height={150} />
        <h1>Cambia tu contraseña</h1>
        <p className="notice info">
          Hola, {user.name}. Has entrado con una contraseña provisional. Por seguridad, elige ahora una contraseña personal
          para seguir usando la web.
        </p>
        <ChangePasswordForm username={user.username ?? user.email} minLength={MIN_PASSWORD_LENGTH} />
        <form action={logout} style={{ textAlign: "center", marginTop: "1rem" }}>
          <button className="link muted small">Salir</button>
        </form>
      </div>
    </main>
  );
}
