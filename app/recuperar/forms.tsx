"use client";

import Link from "next/link";
import { useActionState } from "react";
import { requestPasswordReset, resetPassword } from "../actions";

export function RequestForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, undefined);
  if (state?.ok)
    return (
      <>
        <p className="notice success" role="status">{state.ok}</p>
        <Link href="/" className="btn btn-ghost btn-block">Volver al inicio de sesión</Link>
      </>
    );
  return (
    <form action={action} className="form">
      <label>
        Usuario o correo electrónico
        <input name="login" type="text" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} required autoFocus />
      </label>
      {state?.error && <p className="notice error" role="alert">{state.error}</p>}
      <button className="btn btn-primary btn-block" disabled={pending}>{pending ? "Enviando…" : "Enviar enlace"}</button>
      <Link href="/" className="link-center">Volver al inicio de sesión</Link>
    </form>
  );
}

export function NewPasswordForm({ token, username, minLength }: { token: string; username: string; minLength: number }) {
  const [state, action, pending] = useActionState(resetPassword, undefined);
  return (
    <form action={action} className="form">
      <input type="hidden" name="token" value={token} />
      {/* Ayuda a los gestores de contraseñas a guardarla con el usuario correcto */}
      <input type="text" name="username" value={username} autoComplete="username" readOnly hidden />
      <label>
        Nueva contraseña
        <input name="password" type="password" required minLength={minLength} autoComplete="new-password" autoFocus />
        <span className="hint">Mínimo {minLength} caracteres.</span>
      </label>
      <label>
        Repite la contraseña
        <input name="password2" type="password" required minLength={minLength} autoComplete="new-password" />
      </label>
      {state?.error && <p className="notice error" role="alert">{state.error}</p>}
      <button className="btn btn-primary btn-block" disabled={pending}>{pending ? "Guardando…" : "Guardar y entrar"}</button>
    </form>
  );
}
