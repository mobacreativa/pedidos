import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { APP_NAME } from "@/lib/config";
import { logout } from "../actions";
import DraftLink from "./draft-link";

export const dynamic = "force-dynamic";

export default async function ClientLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <div className="shell cliente">
      <header className="topbar">
        <Link href="/catalogo" className="brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-mark.svg" alt={APP_NAME} className="brand-logo" width={56} height={46} />
        </Link>
        <nav className="topnav">
          <Link href="/catalogo">Productos</Link>
          <Link href="/mis-pedidos">Mis pedidos</Link>
          {(user.role === "admin" || user.role === "viewer") && <Link href="/admin/pedidos">Backoffice</Link>}
        </nav>
        <div className="topbar-end">
          <DraftLink userId={user.id} />
          <form action={logout}>
            <button className="btn btn-ghost btn-sm" title={`Salir (${user.email})`}>Salir</button>
          </form>
        </div>
      </header>
      <main className="page">{children}</main>
    </div>
  );
}
