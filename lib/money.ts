// Utilidades de importes (válidas en servidor y navegador).
const fmt = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" });

export const formatMoney = (n: number) => fmt.format(n);

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** Importes sin IVA: pedido mínimo, portes pagados a partir de… y gastos de envío por debajo de esa cifra. */
export const MIN_ORDER_AMOUNT = 150;
// Portes pagados en todos los pedidos que alcanzan el mínimo (antes era a partir de 300 €)
export const FREE_SHIPPING_FROM = MIN_ORDER_AMOUNT;
export const SHIPPING_COST = 4.99;

/** products: suma de productos · shipping: gastos de envío · subtotal: base imponible (productos + envío). */
export type Totals = { products: number; shipping: number; subtotal: number; vatRate: number; vatAmount: number; total: number };

/** Importes de un pedido. Las líneas sin precio no suman. Devuelve null si ninguna línea tiene precio. */
export function computeTotals(lines: { quantity: number; price: number | null }[], vatRate: number): Totals | null {
  const priced = lines.filter((l) => l.price !== null);
  if (!priced.length) return null;
  const products = round2(priced.reduce((sum, l) => sum + round2(l.quantity * (l.price as number)), 0));
  const shipping = products < FREE_SHIPPING_FROM ? SHIPPING_COST : 0;
  const subtotal = round2(products + shipping);
  const vatAmount = round2((subtotal * vatRate) / 100);
  return { products, shipping, subtotal, vatRate, vatAmount, total: round2(subtotal + vatAmount) };
}

/** Lee un precio escrito como «1,80», «1.80» o «1.234,56». Devuelve null si está vacío y NaN si no es válido. */
export function parsePrice(input: string): number | null {
  const s = input.trim().replace(/\s|€/g, "");
  if (!s) return null;
  const normalized = s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s;
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return NaN;
  return Number(normalized);
}
