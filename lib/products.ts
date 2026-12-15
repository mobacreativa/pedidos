import "server-only";
import { getPool } from "@/db/postgres";
import type { User } from "@/lib/auth";

export type Category = { id: number; name: string };

export type Product = {
  id: number;
  name: string;
  reference: string | null;
  description: string | null;
  price: number | null; // sin IVA
  min_quantity: number; // pedido mínimo en unidades
  active: boolean;
  category_id: number | null;
  category: string | null;
  image: string | null; // URL de la foto
};

export async function listCategories(): Promise<Category[]> {
  const { rows } = await getPool().query<Category>("SELECT id::int AS id, name FROM categories ORDER BY position, lower(name)");
  return rows;
}

/** Categorías que puede ver un usuario: los administradores, todas. */
export async function categoriesFor(user: Pick<User, "id" | "role">): Promise<Category[]> {
  if (user.role === "admin") return listCategories();
  const { rows } = await getPool().query<Category>(
    `SELECT c.id::int AS id, c.name FROM user_categories uc JOIN categories c ON c.id = uc.category_id
      WHERE uc.user_id = $1 ORDER BY c.position, lower(c.name)`,
    [user.id]
  );
  return rows;
}

export async function userCategoryIds(userId: number): Promise<number[]> {
  const { rows } = await getPool().query<{ id: number }>("SELECT category_id::int AS id FROM user_categories WHERE user_id = $1", [userId]);
  return rows.map((r) => r.id);
}

/**
 * Productos del catálogo. Con `forUser` (cliente) solo salen los activos de las categorías que tiene asignadas;
 * sin él (backoffice), todos.
 */
export async function listProducts({ forUser, categoryId }: { forUser?: Pick<User, "id" | "role">; categoryId?: number } = {}): Promise<Product[]> {
  const where: string[] = [];
  const params: unknown[] = [];
  if (forUser) {
    where.push("p.active");
    if (forUser.role !== "admin") {
      params.push(forUser.id);
      where.push(`p.category_id IN (SELECT category_id FROM user_categories WHERE user_id = $${params.length})`);
    }
  }
  if (categoryId !== undefined) {
    if (categoryId === 0) where.push("p.category_id IS NULL");
    else {
      params.push(categoryId);
      where.push(`p.category_id = $${params.length}`);
    }
  }
  const { rows } = await getPool().query<Omit<Product, "image"> & { has_image: boolean; image_version: number }>(
    `SELECT p.id::int AS id, p.name, p.reference, p.description, p.price::float8 AS price, p.min_quantity, p.active,
            p.category_id::int AS category_id, c.name AS category, p.image IS NOT NULL AS has_image, p.image_version
       FROM products p LEFT JOIN categories c ON c.id = p.category_id
      ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
      ORDER BY c.position NULLS LAST, lower(p.name), p.id`,
    params
  );
  return rows.map(({ has_image, image_version, ...p }) => ({
    ...p,
    image: has_image ? `/api/productos/${p.id}/imagen?v=${image_version}` : null,
  }));
}

export type CategorySummary = Category & { count: number; image: string | null };

/** Categorías del usuario con el nº de productos visibles y una foto de muestra (la del primer producto con foto). */
export async function categorySummaries(user: Pick<User, "id" | "role">): Promise<CategorySummary[]> {
  const { rows } = await getPool().query<Category & { count: number; image_id: number | null; image_version: number | null }>(
    `SELECT c.id::int AS id, c.name,
            (SELECT COUNT(*)::int FROM products p WHERE p.category_id = c.id AND p.active) AS count,
            s.id::int AS image_id, s.image_version
       FROM categories c
       LEFT JOIN LATERAL (
         SELECT p.id, p.image_version FROM products p
          WHERE p.category_id = c.id AND p.active AND p.image IS NOT NULL
          ORDER BY lower(p.name), p.id LIMIT 1
       ) s ON TRUE
      WHERE $1 OR c.id IN (SELECT category_id FROM user_categories WHERE user_id = $2)
      ORDER BY c.position, lower(c.name)`,
    [user.role === "admin", user.id]
  );
  return rows.map(({ image_id, image_version, ...c }) => ({
    ...c,
    image: image_id ? `/api/productos/${image_id}/imagen?v=${image_version}` : null,
  }));
}
