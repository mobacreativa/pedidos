import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { listCategories, listProducts } from "@/lib/products";
import ActionForm, { ConfirmButton } from "../../action-form";
import { deleteProduct, updateProduct } from "../../actions";
import ProductFields from "../product-fields";

export const metadata: Metadata = { title: "Editar producto" };

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const id = Number((await params).id);
  const [products, categories] = await Promise.all([listProducts(), listCategories()]);
  const product = products.find((p) => p.id === id);
  if (!product) notFound();
  return (
    <>
      <div className="page-head">
        <h1>{product.name}</h1>
        <Link href="/admin/productos" className="btn btn-ghost btn-sm">← Volver</Link>
      </div>
      <div className="stack">
        <section className="card narrow">
          <ActionForm action={updateProduct} submit="Guardar cambios">
            <input type="hidden" name="id" value={product.id} />
            <ProductFields product={product} categories={categories} />
          </ActionForm>
        </section>
        <section className="card narrow danger-zone">
          <h2>Eliminar producto</h2>
          <p className="muted small">Los pedidos anteriores lo conservan. Si solo quieres que deje de verse, desmarca «Visible para los clientes».</p>
          <form action={deleteProduct}>
            <input type="hidden" name="id" value={product.id} />
            <ConfirmButton message={`¿Eliminar «${product.name}»?`}>Eliminar producto</ConfirmButton>
          </form>
        </section>
      </div>
    </>
  );
}
