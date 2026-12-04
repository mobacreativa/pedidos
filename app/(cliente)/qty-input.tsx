"use client";

type Props = { value: number; onChange: (n: number) => void; min?: number; label: string };

/** Selector de cantidad con botones grandes para pantallas táctiles. */
export default function QtyInput({ value, onChange, min = 1, label }: Props) {
  const set = (n: number) => onChange(Math.max(min, Math.min(99999, Number.isFinite(n) ? Math.floor(n) : min)));
  return (
    <div className="qty" role="group" aria-label={label}>
      <button type="button" onClick={() => set(value - 1)} disabled={value <= min} aria-label="Restar uno">−</button>
      <input
        type="number"
        inputMode="numeric"
        min={min}
        value={value}
        onChange={(e) => set(Number(e.target.value))}
        onFocus={(e) => e.target.select()}
        aria-label={label}
      />
      <button type="button" onClick={() => set(value + 1)} aria-label="Sumar uno">+</button>
    </div>
  );
}
