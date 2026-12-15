// Utilidades de importes (válidas en servidor y navegador).
const fmt = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" });

export const formatMoney = (n: number) => fmt.format(n);

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export type Totals = { subtotal: number; vatRate: number; vatAmount: number; total: number };

/** Importes de un pedido. Las líneas sin precio no suman. Devuelve null si ninguna línea tiene precio. */
/** Importe mínimo del pedido y a partir del cual los portes son gratis (base imponible, sin IVA). */
export const MIN_ORDER_AMOUNT = 150;
export const FREE_SHIPPING_FROM = 300;

export function computeTotals(lines: { quantity: number; price: number | null }[], vatRate: number): Totals | null {
  const priced = lines.filter((l) => l.price !== null);
  if (!priced.length) return null;
  const subtotal = round2(priced.reduce((sum, l) => sum + round2(l.quantity * (l.price as number)), 0));
  const vatAmount = round2((subtotal * vatRate) / 100);
  return { subtotal, vatRate, vatAmount, total: round2(subtotal + vatAmount) };
}

/** Lee un precio escrito como «1,80», «1.80» o «1.234,56». Devuelve null si está vacío y NaN si no es válido. */
export function parsePrice(input: string): number | null {
  const s = input.trim().replace(/\s|€/g, "");
  if (!s) return null;
  const normalized = s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s;
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return NaN;
  return Number(normalized);
}
