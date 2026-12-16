import type { Metadata } from "next";
import Link from "next/link";
import { getPool } from "@/db/postgres";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "Usuarios" };

type Row = { categories: string | null; id: number; username: string | null; email: string; name: string; company: string | null; role: string; active: boolean; orders: number };

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireAdmin();
  const q = ((await searchParams).q ?? "").trim();
  const { rows } = await getPool().query<Row>(
    `SELECT u.id::int AS id, u.username, u.email, u.name, u.company, u.role, u.active,
            (SELECT COUNT(*)::int FROM orders o WHERE o.user_id = u.id) AS orders,
            (SELECT string_agg(c.name, ', ' ORDER BY c.position) FROM user_categories uc JOIN categories c ON c.id = uc.category_id
              WHERE uc.user_id = u.id) AS categories
       FROM users u
      WHERE $1 = '' OR u.email ILIKE '%' || $1 || '%' OR u.username ILIKE '%' || $1 || '%' OR u.name ILIKE '%' || $1 || '%' OR u.company ILIKE '%' || $1 || '%'
      ORDER BY u.role, lower(coalesce(u.company, u.name))`,
    [q]
  );
  return (
    <>
      <div className="page-head">
        <h1>Usuarios</h1>
        <Link href="/admin/usuarios/nuevo" className="btn btn-primary">+ Nuevo usuario</Link>
      </div>
      <form className="search search-form">
        <input type="search" name="q" defaultValue={q} placeholder="Buscar por nombre, empresa, usuario o correo…" aria-label="Buscar usuarios" />
        <button className="btn btn-ghost btn-sm">Buscar</button>
      </form>
      <div className="table-wrap card">
        <table className="table">
          <thead><tr><th>Cliente</th><th>Usuario</th><th>Correo</th><th>Rol</th><th>Categorías</th><th className="num">Pedidos</th><th>Estado</th><th></th></tr></thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.id}>
                <td data-label="Cliente"><div><b>{u.company || u.name}</b>{u.company && <div className="muted small">{u.name}</div>}</div></td>
                <td data-label="Usuario">{u.username ?? <span className="muted">—</span>}</td>
                <td data-label="Correo" className="break">{u.email}</td>
                <td data-label="Rol">{u.role === "admin" ? <span className="tag dark">Admin</span> : u.role === "viewer" ? <span className="tag">Consulta</span> : "Cliente"}</td>
                <td data-label="Categorías" className="small">
                  {u.role === "admin" ? <span className="muted">Todas</span> : u.role === "viewer" ? <span className="muted">—</span> : u.categories ?? <span className="tag off">Ninguna</span>}
                </td>
                <td data-label="Pedidos" className="num">{u.orders}</td>
                <td data-label="Estado">{u.active ? <span className="tag ok">Activo</span> : <span className="tag off">Desactivado</span>}</td>
                <td className="actions"><Link className="btn btn-ghost btn-sm" href={`/admin/usuarios/${u.id}`}>Editar</Link></td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={8} className="empty-cell">No hay usuarios.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
