import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { formatMoney } from "@/lib/money";
import { listCategories, listProducts } from "@/lib/products";
import { matches } from "../../(cliente)/search";

export const metadata: Metadata = { title: "Productos" };

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ q?: string; cat?: string; creado?: string; guardado?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const cat = sp.cat ? Number(sp.cat) : undefined; // 0 = sin categoría
  const [all, categories] = await Promise.all([
    listProducts({ categoryId: Number.isInteger(cat) ? cat : undefined }),
    listCategories(),
  ]);
  const products = all.filter((p) => matches(q, p.name, p.reference, p.description));
  return (
    <>
      <div className="page-head">
        <h1>Productos</h1>
        <div className="row-actions">
          <Link href="/admin/productos/importar" className="btn btn-ghost">Importar fotos</Link>
          <Link href="/admin/productos/nuevo" className="btn btn-primary">+ Nuevo producto</Link>
        </div>
      </div>
      {sp.creado && <p className="notice success">Producto creado.</p>}
      {sp.guardado && <p className="notice success">Cambios guardados.</p>}
      <p className="muted small">{products.length} {products.length === 1 ? "producto" : "productos"}</p>
      <form className="search search-form">
        <select name="cat" defaultValue={sp.cat ?? ""} aria-label="Categoría">
          <option value="">Todas las categorías</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          <option value="0">Sin categoría</option>
        </select>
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
              <span className="ref">{p.reference || "Sin referencia"}{p.price !== null && <> · {formatMoney(p.price)}</>}{p.min_quantity > 1 && <> · mín. {p.min_quantity} uds.</>}</span>
              <span className="ref">{p.category ?? "Sin categoría"}</span>
            </div>
            {!p.active && <span className="tag off">Oculto</span>}
          </Link>
        ))}
        {!products.length && <div className="empty">{q ? "Ningún producto coincide." : "Aún no hay productos. Crea el primero."}</div>}
      </div>
    </>
  );
}
