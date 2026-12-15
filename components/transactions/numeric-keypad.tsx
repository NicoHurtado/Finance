"use client"
import { Delete } from "lucide-react"

export function NumericKeypad({ onPress }: { onPress: (key: string) => void }) {
  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "back"]
  return (
    <div className="grid grid-cols-3 gap-2">
      {keys.map((k) => (
        <button
          key={k}
          type="button"
          onClick={() => onPress(k)}
          className="flex h-14 items-center justify-center rounded-lg bg-muted text-xl font-medium transition hover:bg-accent active:scale-95"
        >
          {k === "back" ? <Delete className="size-5" /> : k}
        </button>
      ))}
    </div>
  )
}
