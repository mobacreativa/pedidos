import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { APP_NAME } from "@/lib/config";
import { logout } from "../actions";
import DraftLink from "./draft-link";

export const dynamic = "force-dynamic";

export default async function ClientLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <div className="shell">
      <header className="topbar">
        <Link href="/catalogo" className="brand">
          <span className="brand-mark">{APP_NAME.charAt(0)}</span>
          <span className="brand-name">{APP_NAME}</span>
        </Link>
        <nav className="topnav">
          <Link href="/catalogo">Productos</Link>
          <Link href="/mis-pedidos">Mis pedidos</Link>
          {user.role === "admin" && <Link href="/admin/pedidos">Backoffice</Link>}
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
