import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { fetchAdminRole } from "@/lib/admin-roles";
import { toast } from "sonner";
import { Loader2, ShieldCheck, ShieldOff, UserPlus, Search } from "lucide-react";
import type { User } from "@supabase/supabase-js";

export const Route = createFileRoute("/_authenticated/admin/accounts")({
  component: AccountsPage,
});

type Row = {
  user_id: string;
  email: string | null;
  username: string | null;
  display_name: string | null;
  created_at: string;
  last_sign_in_at: string | null;
  roles: string[];
};

function AccountsPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [ident, setIdent] = useState("");
  const [busy, setBusy] = useState(false);
  const [isSuper, setIsSuper] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data: u } = await supabase.auth.getUser();
    const role = await fetchAdminRole(u.user as User | null);
    const superUser = role === "super-admin";
    setIsSuper(superUser);
    if (!superUser) {
      // Fallback: read profiles only
      const { data, error } = await supabase.from("profiles").select("*").order("created_at", { ascending: false });
      if (error) setErr(error.message);
      else setRows(((data ?? []) as unknown[]).map((r) => ({ ...(r as Row), roles: [] })));
    } else {
      const { data, error } = await supabase.rpc("list_all_accounts_with_roles");
      if (error) setErr(error.message);
      else setRows((data ?? []) as Row[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const assign = async () => {
    if (!ident.trim()) return;
    setBusy(true);
    const { data, error } = await supabase.rpc("assign_sub_admin", { _identifier: ident.trim() });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    const res = data as { ok: boolean; error?: string };
    if (!res?.ok) { toast.error(res?.error === "not_found" ? "Usuario no encontrado" : "No se pudo asignar"); return; }
    toast.success("Rol sub-admin asignado");
    setIdent("");
    void load();
  };

  const revoke = async (uid: string) => {
    setBusy(true);
    const { error } = await supabase.rpc("revoke_sub_admin", { _user_id: uid });
    setBusy(false);
    if (error) toast.error(error.message);
    else { toast.success("Permiso revocado"); void load(); }
  };

  const filtered = rows.filter((r) => {
    if (!q.trim()) return true;
    const s = q.toLowerCase();
    return (r.email ?? "").toLowerCase().includes(s)
      || (r.username ?? "").toLowerCase().includes(s)
      || (r.display_name ?? "").toLowerCase().includes(s);
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Cuentas</h1>
        <p className="text-sm text-muted-foreground">Todos los perfiles registrados en la plataforma.</p>
      </div>

      {isSuper && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <UserPlus className="h-4 w-4" /> Delegar permisos (sub-admin)
            </CardTitle>
            <CardDescription>Escribe un correo o nombre de usuario para asignar el rol.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col sm:flex-row gap-2">
            <Input
              placeholder="correo@ejemplo.com o @usuario"
              value={ident}
              onChange={(e) => setIdent(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && assign()}
            />
            <Button onClick={assign} disabled={busy || !ident.trim()}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <ShieldCheck className="h-4 w-4 mr-2" />}
              Asignar sub-admin
            </Button>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="gap-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <CardTitle className="text-base">Registrados ({filtered.length})</CardTitle>
            <div className="relative w-full sm:w-72">
              <Search className="h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar…" className="pl-8 h-9" />
            </div>
          </div>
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
                    <TableHead>Usuario</TableHead>
                    <TableHead>Correo</TableHead>
                    <TableHead>Rol</TableHead>
                    <TableHead>Estado</TableHead>
                    {isSuper && <TableHead className="text-right">Acciones</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={isSuper ? 5 : 4} className="text-center text-muted-foreground py-8">
                        Sin resultados
                      </TableCell>
                    </TableRow>
                  ) : (
                    filtered.map((r) => {
                      const role = r.roles?.includes("super-admin") ? "super-admin"
                        : r.roles?.includes("sub-admin") ? "sub-admin" : "usuario";
                      const active = !!r.last_sign_in_at;
                      return (
                        <TableRow key={r.user_id}>
                          <TableCell>
                            <div className="font-medium">{r.display_name ?? r.username ?? "—"}</div>
                            <div className="text-xs text-muted-foreground">{r.username ? `@${r.username}` : r.user_id.slice(0, 8)}</div>
                          </TableCell>
                          <TableCell className="text-muted-foreground">{r.email ?? "—"}</TableCell>
                          <TableCell>
                            <Badge variant={role === "super-admin" ? "default" : role === "sub-admin" ? "secondary" : "outline"}>
                              {role}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge variant={active ? "default" : "secondary"}>{active ? "Activo" : "Nuevo"}</Badge>
                          </TableCell>
                          {isSuper && (
                            <TableCell className="text-right">
                              {role === "sub-admin" ? (
                                <Button size="sm" variant="ghost" onClick={() => revoke(r.user_id)} disabled={busy}>
                                  <ShieldOff className="h-3.5 w-3.5 mr-1" /> Revocar
                                </Button>
                              ) : role === "usuario" ? (
                                <Button size="sm" variant="ghost" onClick={() => { setIdent(r.email ?? (r.username ? `@${r.username}` : "")); }}>
                                  <ShieldCheck className="h-3.5 w-3.5 mr-1" /> Promover
                                </Button>
                              ) : null}
                            </TableCell>
                          )}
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
