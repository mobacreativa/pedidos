import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { listCategories } from "@/lib/products";
import Importer from "./importer";

export const metadata: Metadata = { title: "Importar fotos" };

export default async function ImportPage() {
  await requireAdmin();
  const categories = await listCategories();
  return (
    <>
      <div className="page-head">
        <h1>Importar fotos</h1>
        <Link href="/admin/productos" className="btn btn-ghost btn-sm">← Volver</Link>
      </div>
      <section className="card narrow">
        <p className="muted small" style={{ marginTop: 0 }}>
          Selecciona varias fotos a la vez y se creará un producto por cada una, con el nombre del archivo.
          Por ejemplo, <b>091_MARIA_DEL_CARMEN_rosa.jpg</b> crea «MARIA DEL CARMEN» con referencia «091» y descripción
          «Color rosa». Si ya existe un producto con el mismo nombre en esa categoría, se actualizan su foto y su precio.
        </p>
        <Importer categories={categories} />
      </section>
    </>
  );
}
