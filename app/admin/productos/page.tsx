import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { listProducts } from "@/lib/products";
import { matches } from "../../(cliente)/search";

export const metadata: Metadata = { title: "Productos" };

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ q?: string; creado?: string; guardado?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const products = (await listProducts({ onlyActive: false })).filter((p) => matches(q, p.name, p.reference, p.description));
  return (
    <>
      <div className="page-head">
        <h1>Productos</h1>
        <Link href="/admin/productos/nuevo" className="btn btn-primary">+ Nuevo producto</Link>
      </div>
      {sp.creado && <p className="notice success">Producto creado.</p>}
      {sp.guardado && <p className="notice success">Cambios guardados.</p>}
      <form className="search search-form">
        <input type="search" name="q" defaultValue={q} placeholder="Buscar por nombre o referencia…" aria-label="Buscar productos" />
        <button className="btn btn-ghost btn-sm">Buscar</button>
      </form>
      <div className="admin-products">
        {products.map((p) => (
          <Link key={p.id} href={`/admin/productos/${p.id}`} className={`admin-product ${p.active ? "" : "inactive"}`}>
            <div className="thumb">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {p.image ? <img src={p.image} alt="" loading="lazy" /> : <span>—</span>}
            </div>
            <div className="line-info">
              <b>{p.name}</b>
              <span className="ref">{p.reference || "Sin referencia"}</span>
            </div>
            {!p.active && <span className="tag off">Oculto</span>}
          </Link>
        ))}
        {!products.length && <div className="empty">{q ? "Ningún producto coincide." : "Aún no hay productos. Crea el primero."}</div>}
      </div>
    </>
  );
}
