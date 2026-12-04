"use client";

import { useCallback, useSyncExternalStore } from "react";

/** Pedido en preparación: { idProducto: cantidad }, guardado en el navegador por usuario. */
export type Draft = Record<string, number>;

const EVENT = "pedido-borrador";
const key = (userId: number) => `pedido-borrador:${userId}`;
const EMPTY = "{}";

function read(userId: number): string {
  if (typeof window === "undefined") return EMPTY;
  return localStorage.getItem(key(userId)) ?? EMPTY;
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

const parseCache = new Map<string, Draft>();
function parse(raw: string): Draft {
  let value = parseCache.get(raw);
  if (!value) {
    try { value = JSON.parse(raw) as Draft; } catch { value = {}; }
    parseCache.clear();
    parseCache.set(raw, value);
  }
  return value;
}

export function useDraft(userId: number) {
  const raw = useSyncExternalStore(subscribe, () => read(userId), () => EMPTY);
  const draft = parse(raw);

  const write = useCallback((next: Draft) => {
    const clean = Object.fromEntries(Object.entries(next).filter(([, q]) => Number.isInteger(q) && q > 0));
    localStorage.setItem(key(userId), JSON.stringify(clean));
    window.dispatchEvent(new Event(EVENT));
  }, [userId]);

  const add = useCallback((id: number, qty: number) => {
    const current = parse(read(userId));
    write({ ...current, [id]: (current[id] ?? 0) + qty });
  }, [userId, write]);

  const set = useCallback((id: number, qty: number) => {
    write({ ...parse(read(userId)), [id]: qty });
  }, [userId, write]);

  const clear = useCallback(() => write({}), [write]);

  const units = Object.values(draft).reduce((a, b) => a + b, 0);
  return { draft, units, lines: Object.keys(draft).length, add, set, clear };
}
