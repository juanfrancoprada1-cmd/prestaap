import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { fetchAdminRole, isAdmin } from "@/lib/admin-roles";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "PrestApp — Gestión de Préstamos" },
      { name: "description", content: "PrestApp: gestión rápida y segura de préstamos personales." },
    ],
  }),
  component: Index,
});

function Index() {
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await supabase.auth.getUser();
      if (cancelled) return;
      if (!data.user) {
        window.location.replace("/prestapp.html");
        return;
      }
      const role = await fetchAdminRole(data.user);
      if (isAdmin(role)) window.location.replace("/admin");
      else window.location.replace("/prestapp.html");
    })();
    return () => { cancelled = true; };
  }, []);
  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#0a0c10", color: "#e8edf5", fontFamily: "system-ui" }}>
      Cargando…
    </div>
  );
}
