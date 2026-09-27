import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { AlertTriangle, Clock, Loader2 } from "lucide-react";
import { AppShell } from "@/components/AppNav";
import { computeMetrics, fetchPortfolio, money, type PClient } from "@/lib/portfolio";
import { useActiveGroup, useCurrentUserId } from "@/lib/use-group";
import { initialsOf, permsFor } from "@/lib/groups";

export const Route = createFileRoute("/_authenticated/panel")({
  head: () => ({
    meta: [
      { title: "Panel de préstamos — PrestApp" },
      { name: "description", content: "Tu cartera activa, cobros del mes, mora y próximos pagos en un solo vistazo." },
      { property: "og:title", content: "Panel de préstamos — PrestApp" },
      { property: "og:description", content: "Balance estilo Nequi con cartera, mora y próximos cobros." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PanelPage,
});

function PanelPage() {
  const uid = useCurrentUserId();
  const { membership } = useActiveGroup();
  const group = membership?.group ?? null;
  const canSeeGroup = !!group && permsFor(group, membership?.role).nequi;
  const [scope, setScope] = useState<"mine" | "group">("mine");
  const { data, isLoading, error } = useQuery({ queryKey: ["portfolio"], queryFn: fetchPortfolio });

  const all = data ?? [];
  const mine = all.filter((c) => c.owner_id === uid);
  const view: PClient[] = scope === "group" && canSeeGroup ? all : mine;
  const m = computeMetrics(view);
  const groupCartera = computeMetrics(all).cartera;

  return (
    <AppShell title="Panel">
      {isLoading ? (
        <div className="grid place-items-center py-24"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
      ) : error ? (
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">No se pudo cargar tu cartera. Intenta de nuevo.</div>
      ) : (
        <div className="space-y-5">
          {canSeeGroup && (
            <div className="inline-flex rounded-full border border-border/60 bg-card p-1 text-sm">
              {(["mine", "group"] as const).map((s) => (
                <button key={s} onClick={() => setScope(s)}
                  className={`rounded-full px-4 py-1.5 transition-colors ${scope === s ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
                  {s === "mine" ? "Solo mis datos" : "Todo el grupo"}
                </button>
              ))}
            </div>
          )}

          {m.morosos > 0 && (
            <div className="flex items-center gap-2 rounded-xl border border-destructive/40 bg-destructive/15 px-4 py-3 text-sm">
              <AlertTriangle className="h-4 w-4 text-destructive" />
              <span><b>{m.morosos}</b> {m.morosos === 1 ? "cliente está" : "clientes están"} en mora</span>
            </div>
          )}
          {m.venceHoyManana > 0 && (
            <div className="flex items-center gap-2 rounded-xl border border-yellow-500/40 bg-yellow-500/10 px-4 py-3 text-sm">
              <Clock className="h-4 w-4 text-yellow-400" />
              <span><b>{m.venceHoyManana}</b> {m.venceHoyManana === 1 ? "cuota vence" : "cuotas vencen"} hoy o mañana</span>
            </div>
          )}

          <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-700 via-emerald-600 to-cyan-500 p-6 text-white shadow-xl sm:p-8">
            <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10 blur-2xl" />
            <p className="text-sm text-white/75">Cartera activa</p>
            <p className="mt-1 text-4xl font-bold tracking-tight sm:text-5xl">{money(m.cartera)}</p>
            <div className="mt-5 space-y-1 text-sm text-white/90">
              <p>📥 {money(m.porCobrarMes)} por cobrar este mes</p>
              {canSeeGroup && <p>👥 {group!.name}: {money(groupCartera)} en cartera</p>}
            </div>
          </section>

          <div className="grid grid-cols-2 gap-3">
            <Stat emoji="🟢" label="Clientes activos" value={String(m.activos)} />
            <Stat emoji="🔴" label="En mora" value={String(m.morosos)} hint={money(m.moraMonto)} />
            <Stat emoji="📈" label="Prestado este mes" value={money(m.prestadoMes)} />
            <Stat emoji="✅" label="Cobrado este mes" value={money(m.cobradoMes)} />
          </div>

          <section className="rounded-2xl border border-border/60 bg-card p-4">
            <h2 className="mb-3 font-semibold">Próximos cobros</h2>
            {m.upcoming.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No tienes cuotas pendientes. 🎉</p>
            ) : (
              <ul className="divide-y divide-border/60">
                {m.upcoming.map(({ client, cuota, days }) => {
                  const tone = days < 0 ? "bg-destructive/20 text-destructive" : days < 3 ? "bg-yellow-500/15 text-yellow-400" : "bg-emerald-500/15 text-emerald-400";
                  const label = days < 0 ? `Vencida ${-days}d` : days === 0 ? "Hoy" : days === 1 ? "Mañana" : `En ${days}d`;
                  return (
                    <li key={client.owner_id + client.id + cuota.num}>
                      <a href="/prestapp.html" className="flex items-center gap-3 py-3">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/15 text-sm font-bold text-primary">{initialsOf(client.name || "?")}</span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium">{client.name}</p>
                          <p className="text-xs text-muted-foreground">Cuota {cuota.num} · {cuota.date}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold">{money(Number(cuota.value) || 0)}</p>
                          <span className={`mt-0.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${tone}`}>{label}</span>
                        </div>
                      </a>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      )}
    </AppShell>
  );
}

function Stat({ emoji, label, value, hint }: { emoji: string; label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-border/60 bg-card p-4">
      <p className="text-xs text-muted-foreground">{emoji} {label}</p>
      <p className="mt-1 truncate text-xl font-bold sm:text-2xl">{value}</p>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
