"use client";

import { useEffect, useRef } from "react";

/** Visor de foto a pantalla completa. Se cierra con la X, pinchando fuera o con Esc. */
export default function Lightbox({ src, alt, onClose }: { src: string; alt: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="lightbox"
      aria-label={alt}
      onClose={onClose}
      onClick={(e) => {
        // Pinchar en el fondo (fuera de la foto) cierra el visor
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} />
      <p className="lightbox-caption">{alt}</p>
      <button type="button" className="lightbox-close" onClick={onClose} aria-label="Cerrar">×</button>
    </dialog>
  );
}
