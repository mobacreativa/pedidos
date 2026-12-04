"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useDraft } from "./draft";

export default function DraftLink({ userId }: { userId: number }) {
  const { units } = useDraft(userId);
  const pathname = usePathname();
  return (
    <>
      <Link href="/pedido" className="btn btn-dark btn-sm draft-link">
        Mi pedido {units > 0 && <b className="badge">{units}</b>}
      </Link>
      {/* Barra fija inferior en móvil */}
      {units > 0 && pathname !== "/pedido" && (
        <Link href="/pedido" className="mobile-bar">
          <span>Ver pedido · {units} {units === 1 ? "unidad" : "unidades"}</span>
          <span aria-hidden>→</span>
        </Link>
      )}
    </>
  );
}
