import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppNav";
import { GroupsPage } from "@/components/groups/GroupsManager";

export const Route = createFileRoute("/_authenticated/grupos")({
  head: () => ({
    meta: [
      { title: "Mis Grupos — PrestApp" },
      { name: "description", content: "Crea grupos, invita socios con un código y comparte tu cartera de préstamos." },
      { property: "og:title", content: "Mis Grupos — PrestApp" },
      { property: "og:description", content: "Colabora con otros prestamistas compartiendo clientes y préstamos." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <AppShell title="Mis Grupos">
      <GroupsPage />
    </AppShell>
  ),
});
