import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { categoriesFor, listProducts } from "@/lib/products";
import Catalog from "./catalog";

export const metadata: Metadata = { title: "Productos" };

export default async function CatalogPage() {
  const user = await requireUser();
  const [products, categories] = await Promise.all([listProducts({ forUser: user }), categoriesFor(user)]);
  return <Catalog userId={user.id} products={products} categories={categories} />;
}
