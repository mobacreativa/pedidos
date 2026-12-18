import type { Metadata } from "next";
import Link from "next/link";
import { getPool } from "@/db/postgres";
import { requireStaff } from "@/lib/auth";
import { formatDate } from "@/lib/config";
import { formatMoney } from "@/lib/money";
import EmailTag from "./email-tag";
import ErpTag from "./erp-tag";

export const metadata: Metadata = { title: "Pedidos" };

const PAGE = 50;
type Row = { id: number; order_number: string; created_at: Date; customer_name: string; customer_company: string | null; total_units: number; lines: number; email_status: string; erp_status: string; total: number | null; cancelled_at: Date | null };

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ q?: string; cliente?: string; p?: string; eliminado?: string }> }) {
  await requireStaff();
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const clientId = Number(sp.cliente) || null;
  const page = Math.max(1, Number(sp.p) || 1);
  const { rows } = await getPool().query<Row & { total_count: number }>(
    `SELECT o.id::int AS id, o.order_number, o.created_at, o.customer_name, o.customer_company, o.total_units, o.total::float8 AS total, o.email_status, o.erp_status, o.cancelled_at,
            (SELECT COUNT(*)::int FROM order_items i WHERE i.order_id = o.id) AS lines,
            COUNT(*) OVER ()::int AS total_count
       FROM orders o
      WHERE ($1 = '' OR o.order_number ILIKE '%' || $1 || '%' OR o.customer_name ILIKE '%' || $1 || '%'
             OR o.customer_company ILIKE '%' || $1 || '%' OR o.customer_email ILIKE '%' || $1 || '%')
        AND ($2::bigint IS NULL OR o.user_id = $2)
      ORDER BY o.created_at DESC LIMIT ${PAGE} OFFSET $3`,
    [q, clientId, (page - 1) * PAGE]
  );
  const total = rows[0]?.total_count ?? 0;
  const pages = Math.ceil(total / PAGE);
  const link = (p: number) => `/admin/pedidos?${new URLSearchParams({ ...(q && { q }), ...(clientId && { cliente: String(clientId) }), p: String(p) })}`;

  return (
    <>
      <div className="page-head">
        <h1>Pedidos</h1>
        <span className="muted small">{total} {total === 1 ? "pedido" : "pedidos"}</span>
      </div>
      <form className="search search-form">
        <input type="search" name="q" defaultValue={q} placeholder="Buscar por nº de pedido, cliente o correo…" aria-label="Buscar pedidos" />
        {clientId && <input type="hidden" name="cliente" value={clientId} />}
        <button className="btn btn-ghost btn-sm">Buscar</button>
        {(q || clientId) && <Link href="/admin/pedidos" className="btn btn-ghost btn-sm">Quitar filtros</Link>}
      </form>
      {sp.eliminado && <p className="notice success" role="status">Pedido eliminado.</p>}
      <div className="table-wrap card">
        <table className="table">
          <thead><tr><th>Pedido</th><th>Fecha</th><th>Cliente</th><th className="num">Productos</th><th className="num">Unidades</th><th className="num">Total</th><th>Email</th><th>ERP</th><th></th></tr></thead>
          <tbody>
            {rows.map((o) => (
              <tr key={o.id} className={o.cancelled_at ? "row-cancelled" : undefined}>
                <td data-label="Pedido">
                  <Link href={`/admin/pedidos/${o.id}`}><b>{o.order_number}</b></Link>
                  {o.cancelled_at && <> <span className="tag error">Anulado</span></>}
                </td>
                <td data-label="Fecha">{formatDate(o.created_at)}</td>
                <td data-label="Cliente"><div><b>{o.customer_company || o.customer_name}</b>{o.customer_company && <div className="muted small">{o.customer_name}</div>}</div></td>
                <td data-label="Productos" className="num">{o.lines}</td>
                <td data-label="Unidades" className="num">{o.total_units}</td>
                <td data-label="Total" className="num">{o.total !== null ? formatMoney(o.total) : "—"}</td>
                <td data-label="Email"><EmailTag status={o.email_status} /></td>
                <td data-label="ERP"><ErpTag status={o.erp_status} /></td>
                <td className="actions">
                  <Link className="btn btn-ghost btn-sm" href={`/admin/pedidos/${o.id}`}>Ver</Link>
                  <a className="btn btn-ghost btn-sm" href={`/api/pedidos/${o.id}/pdf`} target="_blank">PDF</a>
                </td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={9} className="empty-cell">No hay pedidos.</td></tr>}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <nav className="pager">
          {page > 1 && <Link className="btn btn-ghost btn-sm" href={link(page - 1)}>← Anteriores</Link>}
          <span className="muted small">Página {page} de {pages}</span>
          {page < pages && <Link className="btn btn-ghost btn-sm" href={link(page + 1)}>Siguientes →</Link>}
        </nav>
      )}
    </>
  );
}
