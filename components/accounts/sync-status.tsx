"use client";
import { formatDistanceToNow } from "date-fns";
import { es } from "date-fns/locale";
import { RefreshCw } from "lucide-react";
import { SYNC_SOURCES } from "@/lib/finance/sync";
import { formatMoneyLabeled } from "@/lib/finance/format";
import type { InvestmentAccount } from "@/lib/types";

/**
 * Estado de la sincronización con la plataforma de inversión: cuándo llegó el
 * último valor y de qué se compone (pesos y dólares tal como los reporta).
 */
export function SyncStatus({ account }: { account: InvestmentAccount }) {
  if (!account.syncSource) return null;
  const label = SYNC_SOURCES[account.syncSource];
  const at = account.lastSyncAt ? new Date(account.lastSyncAt) : null;
  const b = account.lastSyncBreakdown;
  const parts: string[] = [];
  if (b && b.cop) parts.push(formatMoneyLabeled(b.cop, "COP"));
  if (b && b.usd) parts.push(formatMoneyLabeled(b.usd, "USD"));

  return (
    <section className="surface flex items-start gap-3 px-4 py-3.5 text-sm">
      <RefreshCw className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0 space-y-0.5">
        <div className="font-medium">
          Sincronizada con {label}
          {at && (
            <span className="font-normal text-muted-foreground">
              {" · "}
              {formatDistanceToNow(at, { addSuffix: true, locale: es })}
            </span>
          )}
        </div>
        <div className="text-xs text-muted-foreground">
          {at
            ? parts.length > 1
              ? `${parts.join(" + ")}${b?.usdToCop ? ` (TRM ${Math.round(b.usdToCop).toLocaleString("es-CO")})` : ""}`
              : `Valor reportado por ${label}`
            : `Aún no ha llegado ningún valor desde ${label}.`}
        </div>
      </div>
    </section>
  );
}
