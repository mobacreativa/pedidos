/** Normaliza para buscar sin distinguir mayúsculas ni acentos. */
export const normalize = (s: string) =>
  s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();

export function matches(query: string, ...fields: (string | null | undefined)[]) {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const haystack = normalize(fields.filter(Boolean).join(" "));
  return words.every((w) => haystack.includes(w));
}
