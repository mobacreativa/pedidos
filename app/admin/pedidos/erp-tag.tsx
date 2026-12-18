export default function ErpTag({ status }: { status: string }) {
  if (status === "sent") return <span className="tag ok">En el ERP</span>;
  if (status === "failed") return <span className="tag error">Error</span>;
  if (status === "skipped") return <span className="tag off">No enviado</span>;
  return <span className="tag">Pendiente</span>;
}
