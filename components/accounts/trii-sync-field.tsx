"use client"
import Link from "next/link"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"

/**
 * Casilla para enlazar una cuenta de inversión con Trii. Trii no tiene API
 * pública: el valor de la cartera lo trae una tarea programada de Claude (con
 * el conector de Trii) y lo envía a /api/integrations/investments con el token
 * personal de Coffee. Esta casilla solo marca a qué cuenta va ese valor.
 */
export function TriiSyncField({
  checked,
  onCheckedChange,
}: {
  checked: boolean
  onCheckedChange: (v: boolean) => void
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <Checkbox
          id="trii-sync"
          checked={checked}
          onCheckedChange={(v) => onCheckedChange(v === true)}
        />
        <Label
          htmlFor="trii-sync"
          className="cursor-pointer text-sm font-normal"
        >
          Sincronizar el valor con mi cartera de Trii
        </Label>
      </div>
      {checked && (
        <p className="text-xs leading-relaxed text-muted-foreground">
          El valor se actualiza solo cuando llega desde Trii (acciones, fondos,
          efectivo y acciones de EE. UU.; los dólares se pasan a pesos con la
          TRM del día). Usa el token personal de{" "}
          <Link
            prefetch
            href="/cuentas/mensajes"
            className="underline underline-offset-2"
          >
            Cuentas → Mensajes
          </Link>
          .
        </p>
      )}
    </div>
  )
}
