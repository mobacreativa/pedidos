import type { Metadata } from "next";
import Link from "next/link";
import { getPool } from "@/db/postgres";
import { requireUser } from "@/lib/auth";
import { formatDate } from "@/lib/config";
import { formatMoney } from "@/lib/money";

export const metadata: Metadata = { title: "Mis pedidos" };

export default async function MyOrders() {
  const user = await requireUser();
  const { rows } = await getPool().query<{ id: number; order_number: string; created_at: Date; total_units: number; lines: number; total: number | null; cancelled_at: Date | null }>(
    `SELECT o.id::int AS id, o.order_number, o.created_at, o.total_units, o.total::float8 AS total, o.cancelled_at, COUNT(i.id)::int AS lines
       FROM orders o LEFT JOIN order_items i ON i.order_id = o.id
      WHERE o.user_id = $1 GROUP BY o.id ORDER BY o.created_at DESC LIMIT 200`,
    [user.id]
  );
  return (
    <>
      <div className="page-head"><h1>Mis pedidos</h1></div>
      {!rows.length ? (
        <div className="empty">
          <p>Aún no has hecho ningún pedido.</p>
          <Link href="/catalogo" className="btn btn-primary">Ver productos</Link>
        </div>
      ) : (
        <div className="table-wrap card">
          <table className="table">
            <thead><tr><th>Pedido</th><th>Fecha</th><th className="num">Productos</th><th className="num">Unidades</th><th className="num">Total</th><th></th></tr></thead>
            <tbody>
              {rows.map((o) => (
                <tr key={o.id} className={o.cancelled_at ? "row-cancelled" : undefined}>
                  <td data-label="Pedido">
                    <b>{o.order_number}</b>
                    {o.cancelled_at && <> <span className="tag error">Anulado</span></>}
                  </td>
                  <td data-label="Fecha">{formatDate(o.created_at)}</td>
                  <td data-label="Productos" className="num">{o.lines}</td>
                  <td data-label="Unidades" className="num">{o.total_units}</td>
                  <td data-label="Total" className="num">{o.total !== null ? formatMoney(o.total) : "—"}</td>
                  <td className="actions"><a className="btn btn-ghost btn-sm" href={`/api/pedidos/${o.id}/pdf`} target="_blank">PDF</a></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
