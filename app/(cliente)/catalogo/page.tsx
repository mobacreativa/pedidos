import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { listProducts } from "@/lib/products";
import Catalog from "./catalog";

export const metadata: Metadata = { title: "Productos" };

export default async function CatalogPage() {
  const user = await requireUser();
  const products = await listProducts({ onlyActive: true });
  return <Catalog userId={user.id} products={products} />;
}
