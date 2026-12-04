"use client";

import { useActionState } from "react";
import type { FormState } from "../actions";

type Props = {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  submit: string;
  pendingText?: string;
  className?: string;
  children: React.ReactNode;
};

/** Formulario de backoffice con mensaje de error/éxito y botón con estado de envío. */
export default function ActionForm({ action, submit, pendingText = "Guardando…", className = "", children }: Props) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className={`form ${className}`}>
      {children}
      {state?.error && <p className="notice error" role="alert">{state.error}</p>}
      {state?.ok && <p className="notice success" role="status">{state.ok}</p>}
      <div className="row-actions">
        <button className="btn btn-primary" disabled={pending}>{pending ? pendingText : submit}</button>
      </div>
    </form>
  );
}

/** Botón que pide confirmación antes de enviar (p. ej. para borrar). */
export function ConfirmButton({ message, children, className = "btn btn-danger" }: { message: string; children: React.ReactNode; className?: string }) {
  return (
    <button className={className} onClick={(e) => { if (!confirm(message)) e.preventDefault(); }}>
      {children}
    </button>
  );
}
