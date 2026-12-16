import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPool } from "@/db/postgres";
import { requireAdmin, type User } from "@/lib/auth";
import { formatDate } from "@/lib/config";
import { MIN_PASSWORD_LENGTH } from "@/lib/password";
import { listCategories, userCategoryIds } from "@/lib/products";
import ActionForm, { ConfirmButton } from "../../action-form";
import { deleteUser, setUserPassword, updateUser } from "../../actions";
import UserFields from "../user-fields";

export const metadata: Metadata = { title: "Editar usuario" };

export default async function EditUserPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ creado?: string }> }) {
  const admin = await requireAdmin();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const { rows } = await getPool().query<User & { last_login_at: Date | null; login_count: number }>(
    "SELECT id::int AS id, username, email, role, name, company, tax_id, phone, address, active, must_change_password, last_login_at, login_count FROM users WHERE id = $1",
    [id]
  );
  const user = rows[0];
  if (!user) notFound();
  const isSelf = user.id === admin.id;
  const [categories, selected] = await Promise.all([listCategories(), userCategoryIds(user.id)]);

  return (
    <>
      <div className="page-head">
        <h1>{user.company || user.name}</h1>
        <div className="row-actions">
          <Link href={`/admin/pedidos?cliente=${user.id}`} className="btn btn-ghost btn-sm">Ver pedidos</Link>
          <Link href="/admin/usuarios" className="btn btn-ghost btn-sm">← Volver</Link>
        </div>
      </div>
      <p className="muted small">
        {user.last_login_at
          ? <>Último acceso: <b>{formatDate(user.last_login_at)}</b> · {user.login_count} {user.login_count === 1 ? "acceso" : "accesos"}</>
          : <>Todavía no ha entrado nunca en la web.</>}
      </p>
      {(await searchParams).creado && <p className="notice success">Usuario creado. Ya puede entrar con su usuario de acceso (o su correo) y la contraseña indicada.</p>}

      <div className="stack">
        <section className="card narrow">
          <h2>Datos</h2>
          <ActionForm action={updateUser} submit="Guardar cambios">
            <input type="hidden" name="id" value={user.id} />
            <UserFields user={user} categories={categories} selected={selected} />
            <label className="check">
              <input type="checkbox" name="active" defaultChecked={user.active} disabled={isSelf} />
              {isSelf && <input type="hidden" name="active" value="on" />}
              Cuenta activa (si la desactivas, no podrá entrar)
            </label>
          </ActionForm>
        </section>

        <section className="card narrow">
          <h2>Cambiar contraseña</h2>
          {user.must_change_password && (
            <p className="notice info small">Todavía no ha cambiado la contraseña provisional: se le pedirá al entrar.</p>
          )}
          <ActionForm action={setUserPassword} submit="Cambiar contraseña">
            <input type="hidden" name="id" value={user.id} />
            <div className="grid-2">
              <label>Nueva contraseña<input name="password" type="password" required minLength={MIN_PASSWORD_LENGTH} autoComplete="new-password" /></label>
              <label>Repetir contraseña<input name="password2" type="password" required minLength={MIN_PASSWORD_LENGTH} autoComplete="new-password" /></label>
            </div>
            {!isSelf && (
              <label className="check">
                <input type="checkbox" name="must_change" defaultChecked />
                Pedirle que la cambie la próxima vez que entre
              </label>
            )}
          </ActionForm>
        </section>

        {!isSelf && (
          <section className="card narrow danger-zone">
            <h2>Eliminar usuario</h2>
            <p className="muted small">Sus pedidos anteriores se conservan. Si solo quieres impedir el acceso, desactiva la cuenta.</p>
            <form action={deleteUser}>
              <input type="hidden" name="id" value={user.id} />
              <ConfirmButton message={`¿Eliminar definitivamente a ${user.email}?`}>Eliminar usuario</ConfirmButton>
            </form>
          </section>
        )}
      </div>
    </>
  );
}
