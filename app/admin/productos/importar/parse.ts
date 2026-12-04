export type Parsed = { name: string; reference: string | null; description: string | null };

/**
 * Saca nombre, referencia y color del nombre de un archivo.
 *   «091_MARIA_DEL_CARMEN_rosa.jpg» → { name: "MARIA DEL CARMEN", reference: "091", description: "Color rosa" }
 * Con `simple`, el nombre es el del archivo tal cual (sin extensión y con espacios en lugar de «_»).
 */
export function parseFileName(fileName: string, simple = false): Parsed {
  const base = fileName.replace(/\.[^.]+$/, "").normalize("NFC").trim();
  if (simple) return { name: base.replace(/[_]+/g, " ").replace(/\s+/g, " ").trim(), reference: null, description: null };

  let rest = base;
  let reference: string | null = null;
  const num = /^(\d+)[\s_-]+(.+)$/.exec(rest);
  if (num) {
    reference = num[1];
    rest = num[2];
  }
  const tokens = rest.split(/[\s_]+/).filter(Boolean);
  let description: string | null = null;
  // Última palabra en minúsculas (p. ej. el color) → descripción, si el resto del nombre va en mayúsculas
  const last = tokens[tokens.length - 1];
  if (tokens.length > 1 && /^\p{Ll}+$/u.test(last) && tokens.slice(0, -1).every((t) => t === t.toUpperCase())) {
    description = `Color ${tokens.pop()}`;
  }
  return { name: tokens.join(" "), reference, description };
}
