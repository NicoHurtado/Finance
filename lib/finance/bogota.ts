/**
 * Calendario de Colombia (America/Bogota). Colombia no tiene horario de
 * verano: la hora local es siempre UTC−5. Los días "de hoy" del servidor
 * (cron, sincronizaciones) se cuentan en hora de Colombia, no en UTC: si no,
 * desde las 7 p. m. el servidor ya estaría en el día siguiente.
 */
const OFFSET_MS = 5 * 60 * 60 * 1000;

export interface BogotaDay {
  year: number;
  /** 1-12 */
  month: number;
  day: number;
  /** "YYYY-MM-DD" */
  date: string;
  /** "YYYY-MM" */
  monthKey: string;
  /** Inicio y fin (exclusivo) del día en UTC ISO, para filtrar `occurredAt`. */
  startIso: string;
  endIso: string;
}

export function bogotaDay(now: Date = new Date()): BogotaDay {
  const local = new Date(now.getTime() - OFFSET_MS);
  const year = local.getUTCFullYear();
  const month = local.getUTCMonth() + 1;
  const day = local.getUTCDate();
  const start = Date.UTC(year, month - 1, day) + OFFSET_MS;
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    year,
    month,
    day,
    date: `${year}-${pad(month)}-${pad(day)}`,
    monthKey: `${year}-${pad(month)}`,
    startIso: new Date(start).toISOString(),
    endIso: new Date(start + 24 * 60 * 60 * 1000).toISOString(),
  };
}
