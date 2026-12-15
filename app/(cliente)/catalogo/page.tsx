import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { categorySummaries } from "@/lib/products";

export const metadata: Metadata = { title: "Productos" };

export default async function CatalogHome() {
  const user = await requireUser();
  const categories = await categorySummaries(user);
  // Con una sola categoría no hace falta portada: se entra directamente a sus productos
  if (categories.length === 1) redirect(`/catalogo/${categories[0].id}`);

  return (
    <>
      <div className="page-head">
        <h1>Productos</h1>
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
