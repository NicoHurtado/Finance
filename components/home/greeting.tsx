"use client"
import { useSettingsStore } from "@/lib/store/settings"

export function Greeting() {
  const name = useSettingsStore((s) => s.userName)
  const today = new Date().toLocaleDateString("es-CO", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  })
  return (
    <div className="flex flex-col gap-1">
      <span className="coffee-label hidden md:block">
        Panorama general ·{" "}
        <span className="font-mono tracking-normal normal-case">{today}</span>
      </span>
      <h1 className="text-[22px] font-semibold tracking-[-0.03em] md:text-[24px]">
        {name ? `Hola, ${name}` : "Hola"}
      </h1>
    </div>
  )
}
