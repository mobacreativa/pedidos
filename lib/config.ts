export const APP_NAME = process.env.APP_NAME || "Pedidos";

/** Tipo de IVA en % (por defecto 21). */
export const VAT_RATE = (() => {
  const n = Number(process.env.VAT_RATE ?? 21);
  return Number.isFinite(n) && n >= 0 ? n : 21;
})();

export const formatDate = (date: Date | string) =>
  new Intl.DateTimeFormat("es-ES", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: process.env.APP_TIMEZONE || "Europe/Madrid",
  }).format(new Date(date));

/** Texto opcional de un formulario: recortado y con null si queda vacío. */
export function optionalText(form: FormData, key: string, max = 500) {
  const value = String(form.get(key) ?? "").replace(/\r\n?/g, "\n").trim().slice(0, max);
  return value || null;
}

export function requiredText(form: FormData, key: string, max = 500) {
  return String(form.get(key) ?? "").replace(/\r\n?/g, "\n").trim().slice(0, max);
}

export const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

/** Datos de la empresa que aparecen en el pie del PDF del pedido. */
export const COMPANY_FOOTER = [
  "MOBA Creativa S.L.  ·  CIF: B90429333",
  "Calle Almena 6. Coria del Río. Sevilla  ·  CP: 41100  ·  Tlf: 614319703",
];
