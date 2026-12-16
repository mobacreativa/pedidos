/** Normaliza un CIF/NIF: mayúsculas, sin espacios, puntos ni guiones. */
export const normalizeTaxId = (value: string) => value.toUpperCase().replace(/[\s.-]/g, "");

/** Comprobación básica (no valida la letra de control): de 8 a 15 letras o números. */
export const validTaxId = (value: string) => /^[A-Z0-9]{8,15}$/.test(normalizeTaxId(value));
