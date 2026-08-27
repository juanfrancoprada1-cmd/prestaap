import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { initialsOf } from "@/lib/groups";
import { useGroupAvatar } from "@/lib/use-group";
import { cn } from "@/lib/utils";

export function GroupAvatar({
  path,
  name,
  className,
}: {
  path: string | null | undefined;
  name: string;
  className?: string;
}) {
  const url = useGroupAvatar(path);
  return (
    <Avatar className={cn("h-12 w-12 border border-border/60", className)}>
      {url ? <AvatarImage src={url} alt={`Avatar del grupo ${name}`} /> : null}
      <AvatarFallback className="bg-primary/10 text-primary font-semibold">{initialsOf(name || "G")}</AvatarFallback>
    </Avatar>
  );
}
