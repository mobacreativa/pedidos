/** Teléfono razonable: solo dígitos, espacios, guiones, puntos, paréntesis y «+», con al menos 9 dígitos. */
export function validPhone(value: string) {
  const v = value.trim();
  return /^[+\d][\d\s().-]*$/.test(v) && v.replace(/\D/g, "").length >= 9;
}
