import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { APP_NAME } from "@/lib/config";
import { mailConfigured } from "@/lib/mail";
import { logout } from "../actions";
import AdminNav from "./admin-nav";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireStaff();
  const isAdmin = admin.role === "admin";
  return (
    <div className="shell admin">
      <header className="topbar">
        <Link href="/admin/pedidos" className="brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-mark.svg" alt={APP_NAME} className="brand-logo" width={56} height={46} />
          <span className="brand-name"><small>Backoffice</small></span>
        </Link>
        <AdminNav isAdmin={isAdmin} />
        <div className="topbar-end">
          {isAdmin && <Link href="/catalogo" className="btn btn-ghost btn-sm hide-sm">Ver tienda</Link>}
          <form action={logout}>
            <button className="btn btn-ghost btn-sm" title={`Salir (${admin.email})`}>Salir</button>
          </form>
        </div>
      </header>
      <main className="page">
        {isAdmin && !mailConfigured() && (
          <p className="notice warn">
            El envío de correo no está configurado: los pedidos se guardan, pero no se envían por email. Configura
            BREVO_API_KEY (o RESEND_API_KEY / SMTP_HOST) en el servidor.
          </p>
        )}
        {children}
      </main>
    </div>
  );
}
