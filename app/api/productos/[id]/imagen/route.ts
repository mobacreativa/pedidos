import { getPool } from "@/db/postgres";
import { getCurrentUser } from "@/lib/auth";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getCurrentUser())) return new Response("No autorizado", { status: 401 });
  const id = Number((await params).id);
  if (!Number.isInteger(id)) return new Response("No encontrado", { status: 404 });
  const { rows } = await getPool().query<{ image: Buffer | null; image_type: string | null }>(
    "SELECT image, image_type FROM products WHERE id = $1",
    [id]
  );
  const row = rows[0];
  if (!row?.image) return new Response("No encontrado", { status: 404 });
  return new Response(new Uint8Array(row.image), {
    headers: {
      "Content-Type": row.image_type || "application/octet-stream",
      // La URL lleva ?v=versión, así que puede cachearse mucho tiempo
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
