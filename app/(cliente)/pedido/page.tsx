import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { VAT_RATE } from "@/lib/config";
import { listProducts } from "@/lib/products";
import Checkout from "./checkout";

export const metadata: Metadata = { title: "Mi pedido" };

export default async function OrderPage() {
  const user = await requireUser();
  const products = await listProducts({ onlyActive: true });
  return (
    <Checkout
      userId={user.id}
      products={products}
      vatRate={VAT_RATE}
      customer={{ name: user.name, company: user.company, email: user.email, phone: user.phone, address: user.address }}
    />
  );
}
