import type { Transaction } from "@/lib/types"

const times = new WeakMap<object, number>()

/**
 * `occurredAt` de un movimiento en milisegundos, leído una sola vez.
 *
 * Saldos, gráficas y filtros recorren todos los movimientos muchas veces por
 * render (la gráfica del patrimonio, una vez por punto) y convertir el texto
 * ISO a fecha en cada vuelta era lo que más CPU gastaba. Los movimientos no se
 * modifican en el sitio (un cambio crea un objeto nuevo), así que guardar el
 * resultado por objeto es seguro.
 */
export function txTime(tx: Pick<Transaction, "occurredAt">): number {
  let time = times.get(tx)
  if (time === undefined) {
    time = new Date(tx.occurredAt).getTime()
    times.set(tx, time)
  }
  return time
}

/** Más recientes primero. */
export function byNewest(
  a: Pick<Transaction, "occurredAt">,
  b: Pick<Transaction, "occurredAt">
): number {
  return txTime(b) - txTime(a)
}
