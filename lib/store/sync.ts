"use client"

/**
 * Estado compartido entre los stores sobre de dónde vienen los datos que se
 * ven y qué escrituras siguen en vuelo. No importa ningún store (los stores
 * lo importan a él), así que no hay ciclos.
 */
export const syncState = {
  /** Lo que se ve viene de la copia local (lib/store/snapshot) y aún no
   *  llegaron los datos frescos del servidor. */
  fromSnapshot: false,
  /** El usuario cambió algo mientras se veía la copia local: los datos del
   *  servidor (pedidos antes del cambio) ya no sirven y hay que volver a
   *  pedirlos cuando terminen de guardarse los cambios. */
  mutatedSinceSnapshot: false,
}

let pendingWrites = 0
let idleWaiters: (() => void)[] = []

/**
 * fetch para las escrituras (POST/PATCH/PUT/DELETE) de los stores. Lleva la
 * cuenta de las que siguen en vuelo y marca que hubo un cambio local.
 */
export function writeFetch(
  input: string,
  init: RequestInit
): Promise<Response> {
  if (syncState.fromSnapshot) syncState.mutatedSinceSnapshot = true
  pendingWrites++
  return fetch(input, init).finally(() => {
    pendingWrites--
    if (pendingWrites === 0) {
      const waiters = idleWaiters
      idleWaiters = []
      waiters.forEach((resolve) => resolve())
    }
  })
}

/** Se resuelve cuando no queda ninguna escritura en vuelo. */
export function whenWritesIdle(): Promise<void> {
  if (pendingWrites === 0) return Promise.resolve()
  return new Promise((resolve) => idleWaiters.push(resolve))
}
