import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { FREE_SHIPPING_FROM, MIN_ORDER_AMOUNT } from "@/lib/money";
import { categorySummaries } from "@/lib/products";

export const metadata: Metadata = { title: "Productos" };

export default async function CatalogHome() {
  const user = await requireUser();
  const categories = await categorySummaries(user);

  return (
    <>
      <div className="order-terms">
        <p>Pedido mínimo <b>{MIN_ORDER_AMOUNT} €</b> <small>(IVA no inc.)</small></p>
        <p>Portes pagados a partir de <b>{FREE_SHIPPING_FROM} €</b> <small>(IVA no inc.)</small></p>
      </div>
      {categories.length ? (
        <div className="category-grid">
          {categories.map((c) =>
            c.count ? (
              <Link key={c.id} href={`/catalogo/${c.id}`} className="category-card">
                <CardBody name={c.name} image={c.image} label={`${c.count} ${c.count === 1 ? "producto" : "productos"}`} />
              </Link>
            ) : (
              <div key={c.id} className="category-card soon" aria-disabled>
                <CardBody name={c.name} image={c.image} label="Próximamente" />
              </div>
            )
          )}
        </div>
      ) : (
        <div className="empty">Tu cuenta todavía no tiene productos asignados. Ponte en contacto con nosotros.</div>
      )}
    </>
  );
}

function CardBody({ name, image, label }: { name: string; image: string | null; label: string }) {
  return (
    <>
      <div className="category-photo">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {image ? <img src={image} alt="" /> : <span className="no-photo">{name}</span>}
      </div>
      <div className="category-body">
        <h2>{name}</h2>
        <span>{label}</span>
      </div>
    </>
  );
}
