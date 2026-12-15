"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { parsePrice } from "@/lib/money";
import { importProduct, type ImportResult } from "../../actions";
import { parseFileName } from "./parse";

const MAX_WIDTH = 1400; // px: suficiente para verse nítido en cualquier pantalla
const CONCURRENCY = 3;

/** Reduce la foto en el navegador antes de subirla (las fotos HD pesan mucho y no hace falta). */
async function shrink(file: File): Promise<Blob> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  try {
    const bitmap = await createImageBitmap(file);
    if (bitmap.width <= MAX_WIDTH && file.size < 600_000) return file;
    const scale = Math.min(1, MAX_WIDTH / bitmap.width);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff"; // fondo blanco para PNG con transparencia
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
    return blob && blob.size < file.size ? blob : file;
  } catch {
    return file;
  }
}

type Row = { file: File; result?: ImportResult };

export default function Importer({ categories }: { categories: { id: number; name: string }[] }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [category, setCategory] = useState("");
  const [minQty, setMinQty] = useState("1");
  const [price, setPrice] = useState("1,80");
  const [simple, setSimple] = useState(false);
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(0);

  const parsedPrice = parsePrice(price);
  const priceError = Number.isNaN(parsedPrice);
  const parsed = useMemo(() => rows.map((r) => parseFileName(r.file.name, simple)), [rows, simple]);
  const finished = rows.length > 0 && done === rows.length && !running;
  const count = (s: ImportResult["status"]) => rows.filter((r) => r.result?.status === s).length;

  async function start() {
    setRunning(true);
    setDone(0);
    let next = 0;
    const worker = async () => {
      while (next < rows.length) {
        const i = next++;
        const { name, reference, description } = parsed[i];
        let result: ImportResult;
        try {
          const form = new FormData();
          form.set("name", name);
          if (reference) form.set("reference", reference);
          if (description) form.set("description", description);
          form.set("price", price);
          form.set("category_id", category);
          form.set("min_quantity", minQty);
          form.set("image", await shrink(rows[i].file), rows[i].file.name);
          result = await importProduct(form);
        } catch {
          result = { status: "error", message: "Error de conexión" };
        }
        setRows((cur) => cur.map((r, j) => (j === i ? { ...r, result } : r)));
        setDone((d) => d + 1);
      }
    };
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));
    setRunning(false);
  }

  return (
    <div className="form">
      <label>
        Fotos
        <input
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,image/gif"
          disabled={running}
          onChange={(e) => {
            const files = [...(e.target.files ?? [])].sort((a, b) => a.name.localeCompare(b.name, "es", { numeric: true }));
            setRows(files.map((file) => ({ file })));
            setDone(0);
          }}
        />
        <span className="hint">Puedes seleccionar todas las fotos de la carpeta a la vez (Ctrl+A o Cmd+A en el selector).</span>
      </label>

      <label>
        Categoría *
        <select value={category} onChange={(e) => setCategory(e.target.value)} disabled={running}>
          <option value="">Elige la categoría de estas fotos…</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <span className="hint">Todos los productos de esta tanda se guardan en esa categoría.</span>
      </label>

      <div className="grid-2">
        <label>
          Precio sin IVA para todas (€)
          <input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} disabled={running} placeholder="Vacío = sin precio" />
          {priceError && <span className="hint" style={{ color: "var(--danger)" }}>Escribe el precio así: 1,80</span>}
        </label>
        <label>
          Pedido mínimo para todas (unidades)
          <input type="number" inputMode="numeric" min={1} value={minQty} onChange={(e) => setMinQty(e.target.value)} disabled={running} />
        </label>
        <label className="check" style={{ alignSelf: "end", minHeight: 46 }}>
          <input type="checkbox" checked={simple} onChange={(e) => setSimple(e.target.checked)} disabled={running} />
          Usar el nombre del archivo tal cual
        </label>
      </div>

      {rows.length > 0 && (
        <>
          <div className="import-list">
            <div className="import-head"><span>Ref.</span><span>Nombre del producto</span><span>Descripción</span><span></span></div>
            {rows.map((r, i) => (
              <div key={i} className="import-row">
                <span className="muted">{parsed[i].reference ?? "—"}</span>
                <b>{parsed[i].name || <em className="muted">sin nombre</em>}</b>
                <span className="muted">{parsed[i].description ?? ""}</span>
                <span>
                  {r.result?.status === "created" && <span className="tag ok">Creado</span>}
                  {r.result?.status === "updated" && <span className="tag">Actualizado</span>}
                  {r.result?.status === "error" && <span className="tag error" title={r.result.message}>{r.result.message}</span>}
                </span>
              </div>
            ))}
          </div>

          {(running || done > 0) && (
            <div className="progress" aria-label="Progreso">
              <i style={{ width: `${(done / rows.length) * 100}%` }} />
              <span>{done} de {rows.length}</span>
            </div>
          )}

          {finished ? (
            <p className="notice success">
              Importación terminada: {count("created")} creados, {count("updated")} actualizados
              {count("error") > 0 && `, ${count("error")} con error`}. <Link href="/admin/productos">Ver productos →</Link>
            </p>
          ) : (
            <div className="row-actions">
              <button className="btn btn-primary" onClick={start} disabled={running || priceError || !category || parsed.some((p) => !p.name)}>
                {running ? `Importando… ${done}/${rows.length}` : `Importar ${rows.length} ${rows.length === 1 ? "foto" : "fotos"}`}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
