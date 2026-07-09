import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Loader2, Percent } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/settings")({
  component: SettingsPage,
});

function SettingsPage() {
  const [rate, setRate] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return;
      const { data } = await supabase.from("user_settings").select("data").eq("user_id", u.user.id).maybeSingle();
      const d = (data?.data ?? {}) as { base_rate?: number };
      if (typeof d.base_rate === "number") setRate(String(d.base_rate));
      setLoading(false);
    })();
  }, []);

  const save = async () => {
    setSaving(true);
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) { setSaving(false); return; }
    const parsed = Number(rate);
    if (Number.isNaN(parsed) || parsed < 0) {
      toast.error("Tasa inválida");
      setSaving(false);
      return;
    }
    const { data: existing } = await supabase.from("user_settings").select("data").eq("user_id", u.user.id).maybeSingle();
    const merged = { ...(existing?.data as object ?? {}), base_rate: parsed };
    const { error } = await supabase.from("user_settings").upsert({ user_id: u.user.id, data: merged });
    if (error) toast.error(error.message);
    else toast.success("Tasa base actualizada");
    setSaving(false);
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Configuración</h1>
        <p className="text-sm text-muted-foreground">Parámetros globales del sistema.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Percent className="h-4 w-4" /> Tasa base
          </CardTitle>
          <CardDescription>Porcentaje de interés por defecto usado en nuevos préstamos.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {loading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Cargando…
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <Label htmlFor="rate">Tasa base (%)</Label>
                <div className="relative">
                  <Input
                    id="rate"
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    value={rate}
                    onChange={(e) => setRate(e.target.value)}
                    placeholder="Ej. 20"
                    className="pr-9"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">%</span>
                </div>
              </div>
              <Button onClick={save} disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Guardar cambios
              </Button>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
