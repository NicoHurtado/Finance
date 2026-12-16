import { HomeAccountsPicker } from "@/components/accounts/home-accounts-picker"
import { ProductList } from "@/components/accounts/product-row"
import { MonthFlowRows } from "./month-flow-rows"

/**
 * Las cuentas sin tarjeta (fiducuentas, cajitas, inversiones) como filas, en
 * el orden que eligió el usuario, y al final los ingresos y gastos del mes.
 */
export function HomeRows() {
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="coffee-label">Cuentas e inversiones</h2>
        <HomeAccountsPicker group="products" />
      </div>
      <div className="grid gap-2.5">
        <ProductList />
        <MonthFlowRows />
      </div>
    </section>
  )
}
