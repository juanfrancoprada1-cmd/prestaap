import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";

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
    window.location.replace("/prestapp.html");
  }, []);
  return null;
}
