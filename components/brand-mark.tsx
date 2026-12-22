/** Velas del logo: [x, arriba, abajo, ¿sube?]. Mismo trazo que el ícono. */
const CANDLES: [number, number, number, boolean][] = [
  [112, 308, 345, true],
  [131, 289, 317, true],
  [149.5, 298, 336, false],
  [168, 273, 301, true],
  [187, 282, 301, false],
  [205.5, 254, 292, true],
  [224, 245, 264, true],
  [240.5, 216, 254, true],
  [252.5, 256, 285, false],
  [271, 261, 298, false],
  [290, 280, 317, false],
  [308.5, 289, 317, false],
  [327, 289, 327, false],
  [346, 261, 298, true],
  [364, 242, 270, true],
  [383, 195, 242, true],
  [400.5, 213, 232, true],
  [402, 167, 205, true],
]

/** Logo con los colores de datos del tema: verde sube, rojo baja. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="102 162 310 188" aria-hidden="true" className={className}>
      {CANDLES.map(([x, top, bottom, up]) => (
        <rect
          key={x}
          x={x - 4.75}
          y={top}
          width={9.5}
          height={bottom - top}
          rx={4.75}
          className={up ? "fill-positive" : "fill-destructive"}
        />
      ))}
    </svg>
  )
}
