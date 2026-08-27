import { Badge } from "@/components/ui/badge";
import type { GroupRole } from "@/lib/groups";

const STYLES: Record<GroupRole, string> = {
  admin: "border-amber-400/50 bg-amber-400/15 text-amber-500",
  editor: "border-sky-400/50 bg-sky-400/15 text-sky-500",
  viewer: "border-border bg-muted text-muted-foreground",
};

const LABELS: Record<GroupRole, string> = { admin: "admin", editor: "editor", viewer: "viewer" };

export function RoleBadge({ role }: { role: GroupRole }) {
  return (
    <Badge variant="outline" className={STYLES[role]}>
      {LABELS[role]}
    </Badge>
  );
}
