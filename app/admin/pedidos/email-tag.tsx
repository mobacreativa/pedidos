export default function EmailTag({ status }: { status: string }) {
  if (status === "sent") return <span className="tag ok">Enviado</span>;
  if (status === "failed") return <span className="tag error">Error</span>;
  if (status === "skipped") return <span className="tag off">Sin configurar</span>;
  return <span className="tag">Pendiente</span>;
}
