"use client";

import { useState } from "react";

type Values = { min_quantity?: number; category_id?: number | null; name?: string; reference?: string | null; description?: string | null; price?: number | null; active?: boolean; image?: string | null };

export default function ProductFields({ product = {}, categories }: { product?: Values; categories: { id: number; name: string }[] }) {
  const [preview, setPreview] = useState<string | null>(product.image ?? null);
  const [removed, setRemoved] = useState(false);
  return (
    <div className="product-form">
      <div className="photo-input">
        <div className="photo-preview">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {preview && !removed ? <img src={preview} alt="" /> : <span>Sin foto</span>}
        </div>
        <label className="btn btn-ghost btn-sm file-btn">
          {preview ? "Cambiar foto" : "Subir foto"}
          <input
            type="file"
            name="image"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) { setPreview(URL.createObjectURL(f)); setRemoved(false); }
            }}
          />
        </label>
        {product.image && (
          <label className="check small">
            <input type="checkbox" name="remove_image" checked={removed} onChange={(e) => setRemoved(e.target.checked)} />
            Quitar foto
          </label>
        )}
        <span className="hint">JPG, PNG o WebP · máx. 5 MB</span>
      </div>
      <div className="fields">
        <label>Nombre *<input name="name" required maxLength={200} defaultValue={product.name ?? ""} /></label>
        <label>
          Categoría *
          <select name="category_id" required defaultValue={product.category_id ?? ""}>
            <option value="" disabled>Elige una categoría…</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <span className="hint">Solo lo verán los clientes que tengan esta categoría.</span>
        </label>
        <div className="grid-2">
          <label>Referencia<input name="reference" maxLength={80} defaultValue={product.reference ?? ""} /></label>
          <label>
            Precio sin IVA (€)
            <input name="price" inputMode="decimal" placeholder="Ej.: 1,80" defaultValue={product.price != null ? String(product.price.toFixed(2)).replace(".", ",") : ""} />
          </label>
        </div>
        <label>
          Pedido mínimo (unidades)
          <input name="min_quantity" type="number" inputMode="numeric" min={1} max={100000} required defaultValue={product.min_quantity ?? 1} />
          <span className="hint">El cliente no podrá pedir menos de esta cantidad. 1 = sin mínimo.</span>
        </label>
        <label>Descripción<textarea name="description" rows={3} maxLength={2000} defaultValue={product.description ?? ""} /></label>
        <label className="check">
          <input type="checkbox" name="active" defaultChecked={product.active ?? true} />
          Visible para los clientes
        </label>
      </div>
    </div>
  );
}
