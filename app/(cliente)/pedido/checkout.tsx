"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { computeTotals, formatMoney, FREE_SHIPPING_FROM, MIN_ORDER_AMOUNT, SHIPPING_COST } from "@/lib/money";
import type { Product } from "@/lib/products";
import { confirmOrder, type ConfirmResult } from "../../actions";
import { validPhone } from "@/lib/phone";
import { useDraft } from "../draft";
import QtyInput from "../qty-input";

type Customer = { name: string; company: string | null; email: string };
type Shipping = { address: string; phone: string };

export default function Checkout({ userId, products, vatRate, customer, shipping }: { userId: number; products: Product[]; vatRate: number; customer: Customer; shipping: Shipping }) {
  const { draft, set, clear } = useDraft(userId);
  const [notes, setNotes] = useState("");
  const [address, setAddress] = useState(shipping.address);
  const [phone, setPhone] = useState(shipping.phone);
  const shippingMissing = !address.trim() || !validPhone(phone);
  const [result, setResult] = useState<ConfirmResult | null>(null);
  const [pending, startTransition] = useTransition();

  const byId = new Map(products.map((p) => [String(p.id), p]));
  const lines = Object.entries(draft).map(([id, quantity]) => ({ id, quantity, product: byId.get(id) }));
  const available = lines.filter((l) => l.product);
  const missing = lines.filter((l) => !l.product);
  const belowMin = available.filter((l) => l.quantity < l.product!.min_quantity);
  const units = available.reduce((a, l) => a + l.quantity, 0);
  const totals = computeTotals(available.map((l) => ({ quantity: l.quantity, price: l.product!.price })), vatRate);
  const productsAmount = totals?.products ?? 0;
  const missingAmount = Math.round((MIN_ORDER_AMOUNT - productsAmount) * 100) / 100;
  const toFreeShipping = Math.round((FREE_SHIPPING_FROM - productsAmount) * 100) / 100;

  if (result?.ok) {
    return (
      <div className="success-panel">
        <div className="success-icon" aria-hidden>✓</div>
        <h1>¡Pedido confirmado!</h1>
        <p>Tu número de pedido es <b>{result.orderNumber}</b>.</p>
        {result.email === "sent" && <p className="muted">Te hemos enviado una copia en PDF a <b>{customer.email}</b>.</p>}
        {result.email !== "sent" && (
          <p className="notice warn">Hemos recibido el pedido, pero no se ha podido enviar el correo. Puedes descargar el PDF aquí.</p>
        )}
        <div className="row-actions center">
          <a className="btn btn-ghost" href={`/api/pedidos/${result.orderId}/pdf`} target="_blank">Descargar PDF</a>
          <Link className="btn btn-primary" href="/catalogo">Hacer otro pedido</Link>
        </div>
      </div>
    );
  }

  function submit() {
    startTransition(async () => {
      const res = await confirmOrder({
        items: available.map((l) => ({ productId: Number(l.id), quantity: l.quantity })),
        notes,
        shipping: { address, phone },
      });
      if (res.ok) clear();
      setResult(res);
    });
  }

  return (
    <>
      <div className="page-head">
        <h1>Mi pedido</h1>
        <Link href="/catalogo" className="btn btn-ghost btn-sm">← Seguir añadiendo</Link>
      </div>

      {!lines.length ? (
        <div className="empty">
          <p>Todavía no has añadido productos.</p>
          <Link href="/catalogo" className="btn btn-primary">Ver productos</Link>
        </div>
      ) : (
        <div className="checkout">
          <section className="card">
            <ul className="order-lines">
              {available.map(({ id, quantity, product }) => (
                <li key={id}>
                  <div className="thumb">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {product!.image ? <img src={product!.image} alt="" /> : <span>—</span>}
                  </div>
                  <div className="line-info">
                    <b>{product!.name}</b>
                    {product!.reference && <span className="ref">{product!.reference}</span>}
                    {product!.min_quantity > 1 && (
                      <span className={`small ${quantity < product!.min_quantity ? "danger-text" : "muted"}`}>Pedido mínimo: {product!.min_quantity} uds.</span>
                    )}
                    {product!.price !== null && (
                      <span className="small muted">{quantity} × {formatMoney(product!.price)} = <b className="ink">{formatMoney(product!.price * quantity)}</b></span>
                    )}
                  </div>
                  <div className="line-qty">
                    <QtyInput value={quantity} onChange={(n) => set(Number(id), n)} min={product!.min_quantity} label={`Cantidad de ${product!.name}`} />
                    <button className="link danger" onClick={() => set(Number(id), 0)}>Quitar</button>
                  </div>
                </li>
              ))}
            </ul>
            {missing.length > 0 && (
              <p className="notice warn">
                {missing.length === 1 ? "Un producto ya no está disponible y no" : `${missing.length} productos ya no están disponibles y no`} se
                incluirá en el pedido.{" "}
                <button className="link" onClick={() => missing.forEach((m) => set(Number(m.id), 0))}>Quitarlos</button>
              </p>
            )}
          </section>

          <aside className="card summary">
            <h2>Resumen</h2>
            <dl>
              <dt>Productos</dt><dd>{available.length}</dd>
              <dt>Total unidades</dt><dd><b>{units}</b></dd>
              {totals && (
                <>
                  <dt>Productos</dt><dd>{formatMoney(totals.products)}</dd>
                  <dt>Gastos de envío</dt><dd>{totals.shipping ? formatMoney(totals.shipping) : "Gratis"}</dd>
                  <dt>Base imponible</dt><dd>{formatMoney(totals.subtotal)}</dd>
                  <dt>IVA ({totals.vatRate} %)</dt><dd>{formatMoney(totals.vatAmount)}</dd>
                  <dt className="total-row">Total</dt><dd className="total-row">{formatMoney(totals.total)}</dd>
                </>
              )}
            </dl>
            <div className="customer-box">
              <span className="label">Cliente</span>
              {customer.company && <b>{customer.company}</b>}
              <span>{customer.name}</span>
              <span>{customer.email}</span>
            </div>
            <fieldset className="shipping-box">
              <legend>Datos de envío</legend>
              <label className="form">
                Dirección de envío
                <textarea
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  maxLength={500}
                  rows={3}
                  required
                  autoComplete="street-address"
                  placeholder={"Calle y número\nCP, población y provincia"}
                />
              </label>
              <label className="form">
                Teléfono de contacto
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  maxLength={30}
                  required
                  autoComplete="tel"
                  inputMode="tel"
                  placeholder="Ej.: 614 319 703"
                />
              </label>
            </fieldset>
            <label className="form">
              Observaciones (opcional)
              <textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} rows={3} placeholder="Indicaciones de entrega, personalizaciones…" />
            </label>
            {belowMin.length > 0 && (
              <p className="notice warn">
                Sube la cantidad de {belowMin.map((l) => `${l.product!.name} (mín. ${l.product!.min_quantity})`).join(", ")} para poder confirmar.
              </p>
            )}
            {shippingMissing && available.length > 0 && (
              <p className="notice warn">Indica la dirección de envío y un teléfono de contacto para poder confirmar.</p>
            )}
            {missingAmount > 0 ? (
              <p className="notice warn">
                El pedido mínimo es de <b>{formatMoney(MIN_ORDER_AMOUNT)}</b> (sin IVA). Te faltan <b>{formatMoney(missingAmount)}</b>.
              </p>
            ) : toFreeShipping > 0 ? (
              <p className="notice info">
                Pedido de menos de {formatMoney(FREE_SHIPPING_FROM)}: se añaden <b>{formatMoney(SHIPPING_COST)}</b> de gastos de envío. Te faltan{" "}
                <b>{formatMoney(toFreeShipping)}</b> (sin IVA) para tener los portes pagados.
              </p>
            ) : (
              <p className="notice success">¡Portes pagados!</p>
            )}
            {result && !result.ok && <p className="notice error" role="alert">{result.error}</p>}
            <button className="btn btn-primary btn-block btn-lg" disabled={pending || !available.length || belowMin.length > 0 || missingAmount > 0 || shippingMissing} onClick={submit}>
              {pending ? "Enviando pedido…" : "Confirmar pedido"}
            </button>
            <button className="link muted small" onClick={() => confirm("¿Vaciar el pedido?") && clear()}>Vaciar pedido</button>
          </aside>
        </div>
      )}
    </>
  );
}
