import type { Metadata } from "next";
import Link from "next/link";
import ActionForm from "../../action-form";
import { createProduct } from "../../actions";
import ProductFields from "../product-fields";

export const metadata: Metadata = { title: "Nuevo producto" };

export default function NewProductPage() {
  return (
    <>
      <div className="page-head">
        <h1>Nuevo producto</h1>
        <Link href="/admin/productos" className="btn btn-ghost btn-sm">← Volver</Link>
      </div>
      <section className="card narrow">
        <ActionForm action={createProduct} submit="Crear producto" pendingText="Creando…">
          <ProductFields />
        </ActionForm>
      </section>
    </>
  );
}
