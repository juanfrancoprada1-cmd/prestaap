import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { Loader2 } from "lucide-react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useQuery } from "@tanstack/react-query";
import { useActiveGroup, useCurrentUserId } from "@/lib/use-group";
import { fetchGroupMembers } from "@/lib/groups";

export const Route = createFileRoute("/_authenticated/admin/clients")({
  component: ClientsPage,
});

type Row = {
  user_id: string;
  email: string | null;
  username: string | null;
  display_name: string | null;
  last_sign_in_at: string | null;
};

function ClientsPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [scope, setScope] = useState<"mine" | "group">("group");
  const { membership } = useActiveGroup();
  const uid = useCurrentUserId();
  const { data: members } = useQuery({
    queryKey: ["group-members", membership?.group.id],
    queryFn: () => fetchGroupMembers(membership!.group.id),
    enabled: !!membership,
  });

  useEffect(() => {
    (async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from("profiles")
        .select("user_id, email, username, display_name, last_sign_in_at")
        .order("created_at", { ascending: false });
      if (error) setErr(error.message);
      else setRows((data ?? []) as Row[]);
      setLoading(false);
    })();
  }, []);

  const memberIds = new Set((members ?? []).map((m) => m.user_id));
  const visible =
    membership && scope === "mine" ? rows.filter((r) => !uid || r.user_id === uid) : membership ? rows.filter((r) => memberIds.size === 0 || memberIds.has(r.user_id)) : rows;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Clientes</h1>
        <p className="text-sm text-muted-foreground">Usuarios registrados en la base de datos.</p>
      </div>

      {membership && (
        <ToggleGroup
          type="single"
          value={scope}
          onValueChange={(v) => v && setScope(v as "mine" | "group")}
          className="justify-start"
        >
          <ToggleGroupItem value="mine">Ver solo mi cuenta</ToggleGroupItem>
          <ToggleGroupItem value="group">Ver todo el grupo</ToggleGroupItem>
        </ToggleGroup>
      )}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Registrados ({visible.length})</CardTitle>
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
                    <TableHead>UID</TableHead>
                    <TableHead>Email / Usuario</TableHead>
                    <TableHead>Nombre</TableHead>
                    <TableHead>Estado</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visible.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center text-muted-foreground py-8">
                        Sin registros
                      </TableCell>
                    </TableRow>
                  ) : (
                    visible.map((r) => {
                      const active = !!r.last_sign_in_at;
                      return (
                        <TableRow key={r.user_id}>
                          <TableCell className="font-mono text-xs">{r.user_id.slice(0, 8)}…</TableCell>
                          <TableCell>{r.email ?? (r.username ? `@${r.username}` : "—")}</TableCell>
                          <TableCell>{r.display_name ?? "—"}</TableCell>
                          <TableCell>
                            <Badge variant={active ? "default" : "secondary"}>
                              {active ? "Activo" : "Nuevo"}
                            </Badge>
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
