import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "PrestApp — Gestión de Préstamos" },
      { name: "description", content: "PrestApp: gestión rápida y segura de préstamos personales." },
      { property: "og:title", content: "PrestApp — Gestión de Préstamos" },
      { property: "og:description", content: "PrestApp: gestión rápida y segura de préstamos personales." },
    ],
  }),
  component: Index,
});

function Index() {
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await supabase.auth.getSession();
      if (cancelled) return;
      window.location.replace(data.session ? "/prestapp.html" : "/auth");
    })();
    return () => { cancelled = true; };
  }, []);
  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#0a0c10", color: "#e8edf5", fontFamily: "system-ui" }}>
      Cargando…
    </div>
  );
}
