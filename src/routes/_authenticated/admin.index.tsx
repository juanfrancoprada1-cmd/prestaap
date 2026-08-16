import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { Wallet, ClipboardList, Users2, Loader2 } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/")({
  component: DashboardPage,
});

type Metrics = {
  capitalActivo: number;
  solicitudesPendientes: number;
  clientesTotales: number;
};

function money(n: number) {
  return new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(n);
}

function DashboardPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [m, setM] = useState<Metrics>({ capitalActivo: 0, solicitudesPendientes: 0, clientesTotales: 0 });

  useEffect(() => {
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const [clientsRes, profilesRes] = await Promise.all([
          supabase.from("clients").select("active_loan").eq("archived", false),
          supabase.from("profiles").select("user_id", { count: "exact", head: true }),
        ]);
        if (clientsRes.error) throw clientsRes.error;
        if (profilesRes.error) throw profilesRes.error;

        let capital = 0;
        let pendientes = 0;
        for (const row of clientsRes.data ?? []) {
          const loan = (row as { active_loan: Record<string, unknown> | null }).active_loan;
          if (!loan) continue;
          const monto = Number(
            (loan.monto as number | string | undefined) ??
              (loan.capital as number | string | undefined) ??
              (loan.amount as number | string | undefined) ??
              0,
          );
          if (!Number.isNaN(monto)) capital += monto;
          const status = String(loan.status ?? loan.estado ?? "").toLowerCase();
          if (status === "pendiente" || status === "pending" || status === "") pendientes += 1;
        }

        setM({
          capitalActivo: capital,
          solicitudesPendientes: pendientes,
          clientesTotales: profilesRes.count ?? 0,
        });
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error al cargar métricas");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const cards = [
    { title: "Capital activo en la calle", value: money(m.capitalActivo), icon: Wallet, hint: "Suma de préstamos activos", to: "/admin/loans" as const },
    { title: "Solicitudes pendientes", value: m.solicitudesPendientes.toString(), icon: ClipboardList, hint: "Créditos por aprobar", to: "/admin/loans" as const },
    { title: "Clientes registrados", value: m.clientesTotales.toString(), icon: Users2, hint: "Total de perfiles — gestionar cuentas", to: "/admin/accounts" as const },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-sm text-muted-foreground">Resumen operativo en tiempo real.</p>
      </div>

      {error && (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        {cards.map((c) => (
          <Card
            key={c.title}
            onClick={() => navigate({ to: c.to })}
            className="group relative cursor-pointer overflow-hidden border-border/60 bg-card/70 backdrop-blur transition-all hover:border-primary/50 hover:shadow-lg hover:-translate-y-0.5"
          >
            <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-transparent via-primary to-transparent opacity-0 transition-opacity group-hover:opacity-100" />
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{c.title}</CardTitle>
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary/10 text-primary">
                <c.icon className="h-4 w-4" />
              </span>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold tracking-tight">
                {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : c.value}
              </div>
              <p className="text-xs text-muted-foreground mt-1">{c.hint}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
