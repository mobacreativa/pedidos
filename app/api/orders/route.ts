import { NextResponse } from "next/server";
import { getPool } from "@/db/postgres";

type OrderItem = { productId: number; name: string; quantity: number; unitPrice: number };
const catalog = new Map([
  [1, ["Burger Clásica", 10.9]], [2, ["Burger Trufada", 13.5]], [3, ["Pizza Burrata", 14.9]],
  [4, ["Pizza Diavola", 13.9]], [5, ["Tacos de pollo", 11.5]], [6, ["Tacos veggie", 10.9]],
  [7, ["Ensalada César", 9.9]], [8, ["Cheesecake", 5.5]], [9, ["Limonada casera", 3.5]],
] as [number, [string, number]][]);

export async function POST(request: Request) {
  let body: { customerName?: string; phone?: string; address?: string; notes?: string; items?: OrderItem[] };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Datos del pedido no válidos" }, { status: 400 }); }
  const { customerName, phone, address, notes, items } = body;
  if (!customerName?.trim() || !phone?.trim() || !address?.trim() || !items?.length) return NextResponse.json({ error: "Completa los datos de entrega y añade algún producto" }, { status: 400 });
  if (items.some((item) => !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 20 || !catalog.has(item.productId))) return NextResponse.json({ error: "El contenido del pedido no es válido" }, { status: 400 });

  const safeItems = items.map((item) => ({ productId: item.productId, quantity: item.quantity, name: catalog.get(item.productId)![0], unitPrice: catalog.get(item.productId)![1] as number }));
  const subtotal = safeItems.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
  const deliveryFee = subtotal >= 25 ? 0 : 1.9;
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const orderNumber = `PF-${Date.now().toString().slice(-6)}`;
    const order = await client.query<{ id: number }>(
      `INSERT INTO orders (order_number, customer_name, phone, address, notes, subtotal, delivery_fee, total)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
      [orderNumber, customerName.trim(), phone.trim(), address.trim(), notes?.trim() || null, subtotal, deliveryFee, subtotal + deliveryFee]
    );
    for (const item of safeItems) await client.query(
      `INSERT INTO order_items (order_id, product_id, product_name, quantity, unit_price) VALUES ($1,$2,$3,$4,$5)`,
      [order.rows[0].id, item.productId, item.name, item.quantity, item.unitPrice]
    );
    await client.query("COMMIT");
    return NextResponse.json({ orderNumber }, { status: 201 });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Order creation failed", error);
    return NextResponse.json({ error: "No se pudo guardar el pedido. Inténtalo de nuevo." }, { status: 500 });
  } finally { client.release(); }
}
