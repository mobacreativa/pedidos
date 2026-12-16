"use client";

import { useActionState } from "react";
import { changeOwnPassword } from "../actions";

export default function ChangePasswordForm({ username, minLength }: { username: string; minLength: number }) {
  const [state, action, pending] = useActionState(changeOwnPassword, undefined);
  return (
    <form action={action} className="form">
      {/* Ayuda a los gestores de contraseñas a guardarla con el usuario correcto */}
      <input type="text" name="username" value={username} autoComplete="username" readOnly hidden />
      <label>
        Nueva contraseña
        <input name="password" type="password" required minLength={minLength} autoComplete="new-password" autoFocus />
        <span className="hint">Mínimo {minLength} caracteres.</span>
      </label>
      <label>
        Repite la nueva contraseña
        <input name="password2" type="password" required minLength={minLength} autoComplete="new-password" />
      </label>
      {state?.error && <p className="notice error" role="alert">{state.error}</p>}
      <button className="btn btn-primary btn-block" disabled={pending}>{pending ? "Guardando…" : "Guardar y continuar"}</button>
    </form>
  );
}
