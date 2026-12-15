"use client";
import { useSettingsStore } from "@/lib/store/settings";

export function Greeting() {
  const name = useSettingsStore((s) => s.userName);
  const today = new Date().toLocaleDateString("es-CO", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
  return (
    <div className="flex flex-col gap-1">
      <span className="hidden md:block coffee-label">
        Panorama general · <span className="font-mono normal-case tracking-normal">{today}</span>
      </span>
      <h1 className="text-[22px] md:text-[24px] font-semibold tracking-[-0.03em]">
        {name ? `Hola, ${name}` : "Hola"}
      </h1>
    </div>
  );
}
