"use client";

import Link from "next/link";
import { useState } from "react";
import { formatMoney } from "@/lib/money";
import type { Product } from "@/lib/products";
import { useDraft } from "../draft";
import QtyInput from "../qty-input";
import { matches } from "../search";

export default function Catalog({ userId, products, title, showBack = false }: { userId: number; products: Product[]; title: string; showBack?: boolean }) {
  const [query, setQuery] = useState("");
  const { draft, add } = useDraft(userId);
  const visible = products.filter((p) => matches(query, p.name, p.reference, p.description));

  return (
    <>
      {showBack && <Link href="/catalogo" className="back-link">← Todas las categorías</Link>}
      <div className="page-head">
        <h1>{title}</h1>
        <div className="search">
          <svg viewBox="0 0 24 24" aria-hidden><path d="m21 21-4.3-4.3M11 18a7 7 0 1 1 0-14 7 7 0 0 1 0 14Z" /></svg>
          <input
            type="search"
            placeholder="Buscar por nombre o referencia…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Buscar productos"
          />
        </div>
      </div>
      <p className="muted small">
        {visible.length} {visible.length === 1 ? "producto" : "productos"}
        {query && ` para «${query}»`}
      </p>

      <div className="product-grid">
        {visible.map((p) => (
          <ProductCard key={p.id} product={p} inDraft={draft[p.id] ?? 0} onAdd={(q) => add(p.id, q)} />
        ))}
        {!visible.length && (
          <div className="empty">
            {products.length ? "No hay productos que coincidan con la búsqueda." : "Todavía no hay productos en esta categoría."}
          </div>
        )}
      </div>
    </>
  );
}

function ProductCard({ product, inDraft, onAdd }: { product: Product; inDraft: number; onAdd: (q: number) => void }) {
  const min = product.min_quantity;
  const [qty, setQty] = useState(min);
  const [flash, setFlash] = useState(false);
  return (
    <article className="product-card">
      <div className="product-photo">
        {product.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={product.image} alt={product.name} loading="lazy" />
        ) : (
          <span className="no-photo">Sin foto</span>
        )}
        {inDraft > 0 && <span className="in-draft">En pedido: {inDraft}</span>}
      </div>
      <div className="product-body">
        {product.reference && <span className="ref">{product.reference}</span>}
        <h2>{product.name}</h2>
        {product.description && <p>{product.description}</p>}
        {product.price !== null && (
          <p className="price">{formatMoney(product.price)} <small>+ IVA</small></p>
        )}
        {min > 1 && <p className="min-qty">Pedido mínimo: {min} uds.</p>}
        <div className="product-actions">
          <QtyInput value={qty} onChange={setQty} min={min} label={`Cantidad de ${product.name}`} />
          <button
            className={`btn ${flash ? "btn-success" : "btn-primary"}`}
            onClick={() => {
              onAdd(qty);
              setQty(min);
              setFlash(true);
              setTimeout(() => setFlash(false), 1200);
            }}
          >
            {flash ? "Añadido ✓" : "Añadir"}
          </button>
        </div>
      </div>
    </article>
  );
}
