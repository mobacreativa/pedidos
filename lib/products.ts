import "server-only";
import { getPool } from "@/db/postgres";

export type Product = {
  id: number;
  name: string;
  reference: string | null;
  description: string | null;
  price: number | null; // sin IVA
  active: boolean;
  image: string | null; // URL de la foto
};

export async function listProducts({ onlyActive }: { onlyActive: boolean }): Promise<Product[]> {
  const { rows } = await getPool().query<Omit<Product, "image"> & { has_image: boolean; image_version: number }>(
    `SELECT id::int AS id, name, reference, description, price::float8 AS price, active, image IS NOT NULL AS has_image, image_version
       FROM products ${onlyActive ? "WHERE active" : ""} ORDER BY lower(name), id`
  );
  return rows.map(({ has_image, image_version, ...p }) => ({
    ...p,
    image: has_image ? `/api/productos/${p.id}/imagen?v=${image_version}` : null,
  }));
}
