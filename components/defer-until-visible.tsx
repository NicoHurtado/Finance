"use client"
import { useEffect, useRef, useState, type ReactNode } from "react"

/**
 * Pinta `placeholder` y monta `children` solo cuando el bloque se acerca a la
 * pantalla. Para piezas caras (gráficas) que no hace falta tener listas para
 * el primer cuadro: la página aparece de una y la pieza llega después, sin
 * frenar la navegación. Si ya está a la vista, se monta justo después del
 * primer pintado.
 *
 * Con `ready` en false no se mira nada: sirve para esperar a que la página
 * tenga su contenido (con los datos aún vacíos todo cabe en pantalla y la
 * pieza parecería visible aunque luego quede muy abajo).
 */
export function DeferUntilVisible({
  children,
  placeholder,
  rootMargin = "300px",
  ready = true,
}: {
  children: ReactNode
  placeholder: ReactNode
  rootMargin?: string
  ready?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (!ready) return
    const node = ref.current
    if (!node || typeof IntersectionObserver === "undefined") {
      setVisible(true)
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true)
          observer.disconnect()
        }
      },
      { rootMargin }
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [rootMargin, ready])

  if (visible) return <>{children}</>
  return <div ref={ref}>{placeholder}</div>
}
