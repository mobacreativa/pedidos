import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { categoriesFor, listProducts } from "@/lib/products";
import Catalog from "../catalog";

export const metadata: Metadata = { title: "Productos" };

export default async function CategoryPage({ params }: { params: Promise<{ categoria: string }> }) {
  const user = await requireUser();
  const id = Number((await params).categoria);
  const categories = await categoriesFor(user);
  const category = categories.find((c) => c.id === id);
  if (!category) notFound(); // categoría inexistente o no asignada a este cliente
  const products = await listProducts({ forUser: user, categoryId: id });
  return <Catalog userId={user.id} products={products} title={category.name} showBack={categories.length > 1} />;
}
