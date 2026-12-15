"use client"
import { useCategoriesStore } from "@/lib/store/categories"
import { getCategoryIcon } from "@/lib/finance/categories"
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area"
import { cn } from "@/lib/utils"

export function CategoryPicker({
  value,
  onChange,
}: {
  value?: string
  onChange: (c: string) => void
}) {
  const categories = useCategoriesStore((s) => s.categories)
  return (
    <div className="space-y-2">
      <div className="text-xs text-muted-foreground">Seleccionar categoría</div>
      <ScrollArea className="-mx-4 w-full whitespace-nowrap">
        <div className="flex gap-2 px-4 pb-2">
          {categories.map((cat) => {
            const Icon = getCategoryIcon(cat.name)
            const active = cat.name === value
            return (
              <button
                key={cat.name}
                type="button"
                onClick={() => onChange(cat.name)}
                className={cn(
                  "flex min-w-16 flex-col items-center gap-1 rounded-lg border p-2 text-xs transition",
                  active
                    ? "border-foreground bg-foreground text-background"
                    : "bg-background hover:bg-accent"
                )}
              >
                <Icon className="size-5" />
                {cat.name}
              </button>
            )
          })}
        </div>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>
    </div>
  )
}
