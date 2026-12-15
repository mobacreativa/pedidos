import type { Metadata } from "next";
import { APP_NAME } from "@/lib/config";
import { RequestForm } from "./forms";

export const metadata: Metadata = { title: "Recuperar contraseña" };

export default function ForgotPage() {
  return (
    <main className="login-page">
      <div className="login-card">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.svg" alt={APP_NAME} className="login-logo" width={150} height={150} />
        <h1>Recuperar contraseña</h1>
        <p className="muted">Escribe tu usuario o tu correo y te enviaremos un enlace para elegir una contraseña nueva.</p>
        <RequestForm />
      </div>
    </main>
  );
}
