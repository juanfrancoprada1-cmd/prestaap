import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, Loader2, Save, Upload } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { GroupAvatar } from "@/components/groups/GroupAvatar";
import { InviteCodeCard } from "@/components/groups/InviteCodeCard";
import { useMyGroups } from "@/lib/use-group";
import {
  DEFAULT_PERMS,
  PERM_LABELS,
  regenerateInviteCode,
  updateGroup,
  uploadGroupAvatar,
  type RolePerms,
  type RolePermissions,
} from "@/lib/groups";

export const Route = createFileRoute("/_authenticated/admin/groups/settings")({
  head: () => ({
    meta: [
      { title: "Configuración del grupo — PrestApp Admin" },
      { name: "description", content: "Edita el nombre, la imagen, el código de invitación y los permisos por rol de tu grupo." },
      { property: "og:title", content: "Configuración del grupo — PrestApp Admin" },
      { property: "og:description", content: "Ajusta datos y permisos por rol de tu grupo de PrestApp." },
    ],
  }),
  component: GroupSettingsPage,
});

const PERM_KEYS = Object.keys(PERM_LABELS) as (keyof RolePerms)[];

function GroupSettingsPage() {
  const { data: groups, isLoading } = useMyGroups();
  const qc = useQueryClient();
  const owned = (groups ?? []).filter((m) => m.role === "admin");
  const active = owned[0] ?? null;

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [avatarPath, setAvatarPath] = useState<string | null>(null);
  const [perms, setPerms] = useState<RolePermissions>(DEFAULT_PERMS);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!active) return;
    setName(active.group.name);
    setDescription(active.group.description ?? "");
    setAvatarPath(active.group.avatar_url);
    setPerms(active.group.role_permissions);
  }, [active?.group.id]);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (!active) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Sin grupos propios</CardTitle>
          <CardDescription>Solo el dueño de un grupo puede abrir esta configuración.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild variant="outline">
            <Link to="/admin/groups">
              <ArrowLeft className="mr-2 h-4 w-4" /> Volver a Grupos
            </Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const groupId = active.group.id;

  const onUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const path = await uploadGroupAvatar(file);
      setAvatarPath(path);
      toast.success("Imagen lista, recuerda guardar los cambios.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo subir la imagen");
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    if (!name.trim()) {
      toast.error("El nombre es obligatorio.");
      return;
    }
    setSaving(true);
    try {
      await updateGroup(groupId, {
        name: name.trim(),
        description: description.trim() || null,
        avatar_url: avatarPath,
        role_permissions: perms,
      });
      await qc.invalidateQueries({ queryKey: ["my-groups"] });
      toast.success("Cambios guardados.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudieron guardar los cambios");
    } finally {
      setSaving(false);
    }
  };

  const regen = async () => {
    try {
      await regenerateInviteCode(groupId);
      await qc.invalidateQueries({ queryKey: ["my-groups"] });
      toast.success("Código regenerado. El anterior ya no funciona.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo regenerar el código");
    }
  };

  const togglePerm = (role: "editor" | "viewer", key: keyof RolePerms, value: boolean) => {
    setPerms((prev) => ({ ...prev, [role]: { ...prev[role], [key]: value } }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Configuración del grupo</h1>
          <p className="text-sm text-muted-foreground">Datos, código de invitación y permisos por rol.</p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link to="/admin/groups">
            <ArrowLeft className="mr-2 h-4 w-4" /> Volver
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Datos del grupo</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-4">
            <GroupAvatar path={avatarPath} name={name || active.group.name} className="h-16 w-16" />
            <div>
              <input
                id="group-avatar"
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => void onUpload(e.target.files?.[0])}
              />
              <Button asChild variant="outline" size="sm" disabled={uploading}>
                <label htmlFor="group-avatar" className="cursor-pointer">
                  {uploading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
                  Cambiar imagen
                </label>
              </Button>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="group-name">Nombre</Label>
            <Input id="group-name" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="group-desc">Descripción</Label>
            <Textarea id="group-desc" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
          </div>
        </CardContent>
      </Card>

      <InviteCodeCard code={active.group.invite_code} canRegenerate onRegenerate={regen} />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Permisos por rol</CardTitle>
          <CardDescription>Define qué puede hacer cada rol dentro del grupo. El admin siempre tiene todo.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-6 md:grid-cols-2">
          {(["editor", "viewer"] as const).map((role) => (
            <div key={role} className="rounded-lg border border-border/60 p-4">
              <div className="mb-3 text-sm font-semibold capitalize">{role}</div>
              <div className="space-y-3">
                {PERM_KEYS.map((k) => (
                  <div key={k} className="flex items-center justify-between gap-3">
                    <Label htmlFor={`${role}-${k}`} className="text-sm font-normal text-muted-foreground">
                      {PERM_LABELS[k]}
                    </Label>
                    <Switch
                      id={`${role}-${k}`}
                      checked={perms[role][k]}
                      onCheckedChange={(v) => togglePerm(role, k, v)}
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button onClick={() => void save()} disabled={saving}>
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
          Guardar cambios
        </Button>
      </div>
    </div>
  );
}
