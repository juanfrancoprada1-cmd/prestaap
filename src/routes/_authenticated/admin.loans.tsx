import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { Loader2 } from "lucide-react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useActiveGroup, useCurrentUserId } from "@/lib/use-group";

export const Route = createFileRoute("/_authenticated/admin/loans")({
  component: LoansPage,
});

type Row = {
  id: string;
  owner_id: string;
  name: string;
  nequi: string | null;
  active_loan: Record<string, unknown> | null;
  updated_at: string;
};

function money(n: number) {
  return new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(n);
}

function LoansPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [scope, setScope] = useState<"mine" | "group">("mine");
  const { membership } = useActiveGroup();
  const uid = useCurrentUserId();

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase
        .from("clients")
        .select("id, owner_id, name, nequi, active_loan, updated_at")
        .eq("archived", false)
        .not("active_loan", "is", null)
        .order("updated_at", { ascending: false });
      if (error) setErr(error.message);
      else {
        const filtered = ((data ?? []) as Row[]).filter((r) => {
          const s = String((r.active_loan?.status ?? r.active_loan?.estado ?? "") as string).toLowerCase();
          return s === "pendiente" || s === "pending" || s === "";
        });
        setRows(filtered);
      }
      setLoading(false);
    })();
  }, []);

  const visible = scope === "group" && membership ? rows : rows.filter((r) => !uid || r.owner_id === uid);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Préstamos</h1>
        <p className="text-sm text-muted-foreground">Solicitudes de crédito pendientes.</p>
      </div>

      {membership && (
        <ToggleGroup
          type="single"
          value={scope}
          onValueChange={(v) => v && setScope(v as "mine" | "group")}
          className="justify-start"
        >
          <ToggleGroupItem value="mine">Ver solo mis préstamos</ToggleGroupItem>
          <ToggleGroupItem value="group">Ver todo el grupo</ToggleGroupItem>
        </ToggleGroup>
      )}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Pendientes ({visible.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {err && <div className="p-4 text-sm text-destructive">{err}</div>}
          {loading ? (
            <div className="p-6 flex items-center gap-2 text-muted-foreground text-sm">
              <Loader2 className="h-4 w-4 animate-spin" /> Cargando…
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Cliente</TableHead>
                    <TableHead>Nequi</TableHead>
                    <TableHead>Monto</TableHead>
                    <TableHead>Tasa</TableHead>
                    <TableHead>Cuotas</TableHead>
                    <TableHead>Estado</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visible.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                        No hay solicitudes pendientes
                      </TableCell>
                    </TableRow>
                  ) : (
                    visible.map((r) => {
                      const l = r.active_loan ?? {};
                      const monto = Number((l.monto ?? l.capital ?? l.amount ?? 0) as number);
                      const tasa = (l.tasa ?? l.interes ?? l.rate ?? "—") as string | number;
                      const cuotas = (l.cuotas ?? l.plazo ?? l.terms ?? "—") as string | number;
                      return (
                        <TableRow key={r.id}>
                          <TableCell className="font-medium">{r.name}</TableCell>
                          <TableCell className="text-muted-foreground">{r.nequi ?? "—"}</TableCell>
                          <TableCell>{money(monto)}</TableCell>
                          <TableCell>{typeof tasa === "number" ? `${tasa}%` : tasa}</TableCell>
                          <TableCell>{cuotas}</TableCell>
                          <TableCell>
                            <Badge variant="outline">Pendiente</Badge>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
