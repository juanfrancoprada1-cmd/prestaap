import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/admin/groups/")({
  beforeLoad: () => {
    throw redirect({ to: "/grupos" });
  },
});
