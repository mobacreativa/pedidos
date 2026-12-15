import type { Metadata } from "next";
import Link from "next/link";
import ActionForm from "../../action-form";
import { createProduct } from "../../actions";
import { requireAdmin } from "@/lib/auth";
import { listCategories } from "@/lib/products";
import ProductFields from "../product-fields";

export const metadata: Metadata = { title: "Nuevo producto" };

export default async function NewProductPage() {
  await requireAdmin();
  const categories = await listCategories();
  return (
    <>
      <div className="page-head">
        <h1>Nuevo producto</h1>
        <Link href="/admin/productos" className="btn btn-ghost btn-sm">← Volver</Link>
      </div>
      <section className="card narrow">
        <ActionForm action={createProduct} submit="Crear producto" pendingText="Creando…">
          <ProductFields categories={categories} />
        </ActionForm>
      </section>
    </>
  );
}
