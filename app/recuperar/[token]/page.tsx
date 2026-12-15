import type { Metadata } from "next";
import Link from "next/link";
import { APP_NAME } from "@/lib/config";
import { MIN_PASSWORD_LENGTH } from "@/lib/password";
import { findResetUser } from "@/lib/reset";
import { NewPasswordForm } from "../forms";

export const metadata: Metadata = { title: "Nueva contraseña" };
export const dynamic = "force-dynamic";

export default async function ResetPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const user = await findResetUser(token);
  return (
    <main className="login-page">
      <div className="login-card">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.svg" alt={APP_NAME} className="login-logo" width={150} height={150} />
        {user ? (
          <>
            <h1>Nueva contraseña</h1>
            <p className="muted">Hola, {user.name}. Elige tu nueva contraseña.</p>
            <NewPasswordForm token={token} username={user.username ?? user.email} minLength={MIN_PASSWORD_LENGTH} />
          </>
        ) : (
          <>
            <h1>Enlace no válido</h1>
            <p className="muted">Este enlace ha caducado o ya se ha usado. Puedes pedir uno nuevo.</p>
            <Link href="/recuperar" className="btn btn-primary btn-block">Pedir otro enlace</Link>
          </>
        )}
      </div>
    </main>
  );
}
