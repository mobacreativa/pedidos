import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { formatDate } from "@/lib/config";
import { getOrder } from "@/lib/orders";
import ActionForm from "../../action-form";
import { resendOrderEmail } from "../../actions";
import EmailTag from "../email-tag";

export const metadata: Metadata = { title: "Pedido" };

export default async function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const id = Number((await params).id);
  const order = Number.isInteger(id) ? await getOrder(id) : null;
  if (!order) notFound();
  return (
    <>
      <div className="page-head">
        <h1>Pedido {order.order_number}</h1>
        <div className="row-actions">
          <a className="btn btn-primary btn-sm" href={`/api/pedidos/${order.id}/pdf`} target="_blank">Descargar PDF</a>
          <Link href="/admin/pedidos" className="btn btn-ghost btn-sm">← Volver</Link>
        </div>
      </div>
      <div className="checkout">
        <section className="card">
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Referencia</th><th>Producto</th><th className="num">Cantidad</th></tr></thead>
              <tbody>
                {order.items.map((i, n) => (
                  <tr key={n}>
                    <td data-label="Referencia" className="muted">{i.product_reference || "—"}</td>
                    <td data-label="Producto"><b>{i.product_name}</b></td>
                    <td data-label="Cantidad" className="num"><b>{i.quantity}</b></td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr><td colSpan={2}>Total unidades</td><td className="num"><b>{order.total_units}</b></td></tr></tfoot>
            </table>
          </div>
          {order.notes && (
            <div className="notes">
              <span className="label">Observaciones</span>
              <p className="pre">{order.notes}</p>
            </div>
          )}
        </section>
        <aside className="card summary">
          <h2>Cliente</h2>
          <div className="customer-box">
            {order.customer_company && <b>{order.customer_company}</b>}
            <span>{order.customer_name}</span>
            <a href={`mailto:${order.customer_email}`}>{order.customer_email}</a>
            {order.customer_phone && <a href={`tel:${order.customer_phone}`}>{order.customer_phone}</a>}
            {order.customer_address && <span className="pre">{order.customer_address}</span>}
          </div>
          <dl>
            <dt>Fecha</dt><dd>{formatDate(order.created_at)}</dd>
            <dt>Email</dt><dd><EmailTag status={order.email_status} /></dd>
          </dl>
          {order.email_error && order.email_status === "failed" && <p className="notice error small">{order.email_error}</p>}
          {order.user_id && <Link className="link small" href={`/admin/usuarios/${order.user_id}`}>Ver ficha del cliente →</Link>}
          <ActionForm action={resendOrderEmail} submit="Reenviar correo" pendingText="Enviando…" className="compact">
            <input type="hidden" name="id" value={order.id} />
          </ActionForm>
        </aside>
      </div>
    </>
  );
}
