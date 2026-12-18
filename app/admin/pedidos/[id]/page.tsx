import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { formatDate } from "@/lib/config";
import { formatMoney } from "@/lib/money";
import { getOrder } from "@/lib/orders";
import ActionForm, { ConfirmButton } from "../../action-form";
import { cancelOrder, deleteOrder, reactivateOrder, resendOrderEmail, resendOrderToErp } from "../../actions";
import EmailTag from "../email-tag";
import ErpTag from "../erp-tag";

export const metadata: Metadata = { title: "Pedido" };

export default async function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireStaff();
  const isAdmin = user.role === "admin";
  const id = Number((await params).id);
  const order = Number.isInteger(id) ? await getOrder(id) : null;
  if (!order) notFound();
  const priced = order.items.some((i) => i.unit_price !== null);
  return (
    <>
      <div className="page-head">
        <h1>
          Pedido {order.order_number} {order.cancelled_at && <span className="tag error">Anulado</span>}
        </h1>
        <div className="row-actions">
          <a className="btn btn-primary btn-sm" href={`/api/pedidos/${order.id}/pdf`} target="_blank">Descargar PDF</a>
          <Link href="/admin/pedidos" className="btn btn-ghost btn-sm">← Volver</Link>
        </div>
      </div>
      <div className="checkout">
        <section className="card">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Referencia</th><th>Producto</th><th className="num">Cantidad</th>
                  {priced && <><th className="num">Precio</th><th className="num">Importe</th></>}
                </tr>
              </thead>
              <tbody>
                {order.items.map((i, n) => (
                  <tr key={n}>
                    <td data-label="Referencia" className="muted">{i.product_reference || "—"}</td>
                    <td data-label="Producto"><b>{i.product_name}</b></td>
                    <td data-label="Cantidad" className="num"><b>{i.quantity}</b></td>
                    {priced && (
                      <>
                        <td data-label="Precio" className="num">{i.unit_price !== null ? formatMoney(i.unit_price) : "—"}</td>
                        <td data-label="Importe" className="num">{i.unit_price !== null ? formatMoney(i.unit_price * i.quantity) : "—"}</td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr><td colSpan={priced ? 4 : 2}>Total unidades</td><td className="num"><b>{order.total_units}</b></td></tr>
                {order.total !== null && (
                  <>
                    {order.shipping_cost !== null && (
                      <tr><td colSpan={priced ? 4 : 2}>Gastos de envío</td><td className="num">{order.shipping_cost ? formatMoney(order.shipping_cost) : "Gratis"}</td></tr>
                    )}
                    <tr><td colSpan={priced ? 4 : 2}>Base imponible</td><td className="num">{formatMoney(order.subtotal ?? 0)}</td></tr>
                    <tr><td colSpan={priced ? 4 : 2}>IVA ({order.vat_rate} %)</td><td className="num">{formatMoney(order.vat_amount ?? 0)}</td></tr>
                    <tr><td colSpan={priced ? 4 : 2}><b>Total</b></td><td className="num"><b>{formatMoney(order.total)}</b></td></tr>
                  </>
                )}
              </tfoot>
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
            {order.customer_tax_id && <span>CIF/NIF: {order.customer_tax_id}</span>}
            <a href={`mailto:${order.customer_email}`}>{order.customer_email}</a>
          </div>
          {(order.customer_address || order.customer_phone) && (
            <>
              <h2>Envío</h2>
              <div className="customer-box">
                {order.customer_address && <span className="pre">{order.customer_address}</span>}
                {order.customer_phone && <a href={`tel:${order.customer_phone}`}>{order.customer_phone}</a>}
              </div>
            </>
          )}
          <dl>
            <dt>Fecha</dt><dd>{formatDate(order.created_at)}</dd>
            <dt>Email</dt><dd><EmailTag status={order.email_status} /></dd>
            <dt>ERP</dt><dd><ErpTag status={order.erp_status} /></dd>
            {order.erp_sent_at && <><dt>Enviado al ERP</dt><dd>{formatDate(order.erp_sent_at)}</dd></>}
          </dl>
          {order.email_error && order.email_status === "failed" && <p className="notice error small">{order.email_error}</p>}
          {order.erp_error && order.erp_status !== "sent" && <p className="notice error small">ERP: {order.erp_error}</p>}
          {isAdmin && order.user_id && <Link className="link small" href={`/admin/usuarios/${order.user_id}`}>Ver ficha del cliente →</Link>}
          {order.cancelled_at && (
            <p className="notice error small">Pedido anulado el {formatDate(order.cancelled_at)}.</p>
          )}
          {isAdmin && !order.cancelled_at && (
            <ActionForm action={resendOrderEmail} submit="Reenviar correo" pendingText="Enviando…" className="compact">
              <input type="hidden" name="id" value={order.id} />
            </ActionForm>
          )}
          {isAdmin && !order.cancelled_at && order.erp_status !== "sent" && (
            <ActionForm action={resendOrderToErp} submit="Enviar al ERP" pendingText="Enviando…" className="compact">
              <input type="hidden" name="id" value={order.id} />
            </ActionForm>
          )}
        </aside>
      </div>
      {isAdmin && (
        <section className="card narrow danger-zone order-manage">
          <h2>Gestión del pedido</h2>
          {order.cancelled_at ? (
            <>
              <p className="muted small">El pedido está anulado. Puedes reactivarlo o eliminarlo definitivamente.</p>
              <form action={reactivateOrder}>
                <input type="hidden" name="id" value={order.id} />
                <ConfirmButton className="btn btn-ghost" message={`¿Reactivar el pedido ${order.order_number}?`}>Reactivar pedido</ConfirmButton>
              </form>
            </>
          ) : (
            <>
              <p className="muted small">
                <b>Anular</b> lo marca como anulado pero lo conserva (el cliente lo verá como anulado). <b>Eliminar</b> lo borra para
                siempre.
              </p>
              <form action={cancelOrder}>
                <input type="hidden" name="id" value={order.id} />
                <ConfirmButton className="btn btn-ghost danger-text" message={`¿Anular el pedido ${order.order_number}?`}>Anular pedido</ConfirmButton>
              </form>
            </>
          )}
          <form action={deleteOrder}>
            <input type="hidden" name="id" value={order.id} />
            <ConfirmButton message={`¿Eliminar definitivamente el pedido ${order.order_number}? No se puede deshacer.`}>Eliminar pedido</ConfirmButton>
          </form>
        </section>
      )}
    </>
  );
}
