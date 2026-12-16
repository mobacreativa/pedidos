import { getCurrentUser, isStaff } from "@/lib/auth";
import { getOrder } from "@/lib/orders";
import { orderPdf } from "@/lib/pdf";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response("No autorizado", { status: 401 });
  const id = Number((await params).id);
  const order = Number.isInteger(id) ? await getOrder(id) : null;
  if (!order || (!isStaff(user) && order.user_id !== user.id)) return new Response("No encontrado", { status: 404 });
  const pdf = await orderPdf(order);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="pedido-${order.order_number}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
