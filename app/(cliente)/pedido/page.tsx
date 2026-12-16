import type { Metadata } from "next";
import { getPool } from "@/db/postgres";
import { requireUser } from "@/lib/auth";
import { VAT_RATE } from "@/lib/config";
import { listProducts } from "@/lib/products";
import Checkout from "./checkout";

export const metadata: Metadata = { title: "Mi pedido" };

export default async function OrderPage() {
  const user = await requireUser();
  const products = await listProducts({ forUser: user });
  // La dirección y el teléfono se rellenan con los del último pedido (o con los de la ficha del cliente)
  const last = await getPool().query<{
    customer_name: string;
    customer_company: string | null;
    customer_tax_id: string | null;
    customer_address: string | null;
    customer_phone: string | null;
  }>(
    `SELECT customer_name, customer_company, customer_tax_id, customer_address, customer_phone
       FROM orders WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1`,
    [user.id]
  );
  const billing = {
    name: last.rows[0]?.customer_name || user.name || "",
    company: last.rows[0]?.customer_company || user.company || "",
    taxId: last.rows[0]?.customer_tax_id || user.tax_id || "",
  };
  const shipping = {
    address: last.rows[0]?.customer_address || user.address || "",
    phone: last.rows[0]?.customer_phone || user.phone || "",
  };
  return (
    <Checkout
      userId={user.id}
      products={products}
      vatRate={VAT_RATE}
      email={user.email}
      billing={billing}
      shipping={shipping}
    />
  );
}
