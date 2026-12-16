import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { MIN_PASSWORD_LENGTH } from "@/lib/password";
import { listCategories } from "@/lib/products";
import ActionForm from "../../action-form";
import { createUser } from "../../actions";
import UserFields from "../user-fields";

export const metadata: Metadata = { title: "Nuevo usuario" };

export default async function NewUserPage() {
  await requireAdmin();
  const categories = await listCategories();
  return (
    <>
      <div className="page-head">
        <h1>Nuevo usuario</h1>
        <Link href="/admin/usuarios" className="btn btn-ghost btn-sm">← Volver</Link>
      </div>
      <section className="card narrow">
        <ActionForm action={createUser} submit="Crear usuario" pendingText="Creando…">
          <UserFields categories={categories} />
          <label>
            Contraseña inicial *
            <input name="password" type="text" required minLength={MIN_PASSWORD_LENGTH} autoComplete="new-password" />
            <span className="hint">Mínimo {MIN_PASSWORD_LENGTH} caracteres. Comunícasela al cliente para que pueda entrar.</span>
          </label>
          <label className="check">
            <input type="checkbox" name="must_change" defaultChecked />
            Pedirle que la cambie la primera vez que entre
          </label>
        </ActionForm>
      </section>
    </>
  );
}
