import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { LogOut, Settings, Trash2, Upload, Users2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { GroupAvatar } from "@/components/groups/GroupAvatar";
import { RoleBadge } from "@/components/groups/RoleBadge";
import { InviteCodeCard } from "@/components/groups/InviteCodeCard";
import { useCurrentUserId, useMyGroups } from "@/lib/use-group";
import {
  createGroup,
  deleteGroup,
  fetchGroupMembers,
  joinGroupByCode,
  regenerateInviteCode,
  removeMember,
  setMemberRole,
  uploadGroupAvatar,
  type GroupRole,
} from "@/lib/groups";

export const Route = createFileRoute("/_authenticated/admin/groups/")({
  head: () => ({
    meta: [
      { title: "Grupos — PrestApp Admin" },
      { name: "description", content: "Crea grupos, invita socios y comparte tu cartera de préstamos en PrestApp." },
      { property: "og:title", content: "Grupos — PrestApp Admin" },
      { property: "og:description", content: "Colabora con socios y empleados compartiendo clientes y préstamos." },
    ],
  }),
  component: GroupsPage,
});

function GroupsPage() {
  const { data: groups, isLoading } = useMyGroups();
  const uid = useCurrentUserId();
  const qc = useQueryClient();
  const [selected, setSelected] = useState<string | null>(null);
  const memberships = groups ?? [];
  const active = memberships.find((m) => m.group.id === selected) ?? memberships[0] ?? null;

  const { data: members, isLoading: loadingMembers } = useQuery({
    queryKey: ["group-members", active?.group.id],
    queryFn: () => fetchGroupMembers(active!.group.id),
    enabled: !!active,
  });

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ["my-groups"] });
    void qc.invalidateQueries({ queryKey: ["group-members"] });
  };

  const isOwner = !!active && active.role === "admin";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Grupos</h1>
        <p className="text-sm text-muted-foreground">
          Colabora con socios y empleados: comparte clientes y préstamos en tiempo real.
        </p>
      </div>

      <Tabs defaultValue={memberships.length ? "mine" : "join"}>
        <TabsList>
          <TabsTrigger value="mine">Mi grupo</TabsTrigger>
          <TabsTrigger value="join">Unirse a un grupo</TabsTrigger>
          <TabsTrigger value="create">Crear grupo</TabsTrigger>
        </TabsList>

        <TabsContent value="mine" className="mt-4 space-y-4">
          {isLoading ? (
            <Card>
              <CardContent className="space-y-3 p-6">
                <Skeleton className="h-12 w-12 rounded-full" />
                <Skeleton className="h-5 w-48" />
                <Skeleton className="h-20 w-full" />
              </CardContent>
            </Card>
          ) : !active ? (
            <Card>
              <CardContent className="p-8 text-center text-sm text-muted-foreground">
                Aún no perteneces a ningún grupo. Únete con un código o crea el tuyo.
              </CardContent>
            </Card>
          ) : (
            <>
              {memberships.length > 1 && (
                <Select value={active.group.id} onValueChange={setSelected}>
                  <SelectTrigger className="w-full sm:w-72">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {memberships.map((m) => (
                      <SelectItem key={m.group.id} value={m.group.id}>
                        {m.group.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}

              <Card>
                <CardContent className="flex flex-wrap items-center gap-4 p-6">
                  <GroupAvatar path={active.group.avatar_url} name={active.group.name} className="h-16 w-16" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h2 className="truncate text-lg font-semibold">{active.group.name}</h2>
                      <RoleBadge role={active.role} />
                    </div>
                    <p className="text-sm text-muted-foreground">{active.group.description || "Sin descripción"}</p>
                  </div>
                  {isOwner && (
                    <Button variant="outline" size="sm" asChild className="gap-1.5">
                      <Link to="/admin/groups/settings">
                        <Settings className="h-3.5 w-3.5" /> Configuración
                      </Link>
                    </Button>
                  )}
                </CardContent>
              </Card>

              <InviteCodeCard
                code={active.group.invite_code}
                canRegenerate={isOwner}
                onRegenerate={async () => {
                  try {
                    await regenerateInviteCode(active.group.id);
                    invalidate();
                    toast.success("Código regenerado");
                  } catch {
                    toast.error("No se pudo regenerar el código");
                  }
                }}
              />

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Users2 className="h-4 w-4" /> Miembros ({members?.length ?? 0})
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {loadingMembers ? (
                    <>
                      <Skeleton className="h-12 w-full" />
                      <Skeleton className="h-12 w-full" />
                    </>
                  ) : (
                    (members ?? []).map((mb) => (
                      <div
                        key={mb.user_id}
                        className="flex flex-wrap items-center gap-3 rounded-lg border border-border/60 p-3"
                      >
                        <GroupAvatar
                          path={null}
                          name={mb.display_name ?? mb.username ?? mb.email ?? "?"}
                          className="h-9 w-9"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-medium">
                            {mb.display_name ?? mb.username ?? "Sin nombre"}
                            {mb.user_id === uid && <span className="text-muted-foreground"> (tú)</span>}
                          </div>
                          <div className="truncate text-xs text-muted-foreground">
                            {mb.email ?? (mb.username ? `@${mb.username}` : "—")} ·{" "}
                            {new Date(mb.joined_at).toLocaleDateString("es-CO")}
                          </div>
                        </div>
                        <RoleBadge role={mb.role} />
                        {isOwner && mb.user_id !== active.group.owner_id && (
                          <div className="flex items-center gap-2">
                            <Select
                              value={mb.role}
                              onValueChange={async (v) => {
                                try {
                                  await setMemberRole(active.group.id, mb.user_id, v as GroupRole);
                                  invalidate();
                                  toast.success("Rol actualizado");
                                } catch {
                                  toast.error("No se pudo cambiar el rol");
                                }
                              }}
                            >
                              <SelectTrigger className="h-8 w-28 text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="editor">editor</SelectItem>
                                <SelectItem value="viewer">viewer</SelectItem>
                              </SelectContent>
                            </Select>
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button variant="ghost" size="icon" aria-label="Expulsar miembro">
                                  <Trash2 className="h-4 w-4 text-destructive" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>¿Expulsar del grupo?</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    El miembro perderá acceso a la cartera compartida de inmediato.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                  <AlertDialogAction
                                    onClick={async () => {
                                      try {
                                        await removeMember(active.group.id, mb.user_id);
                                        invalidate();
                                        toast.success("Miembro expulsado");
                                      } catch {
                                        toast.error("No se pudo expulsar al miembro");
                                      }
                                    }}
                                  >
                                    Expulsar
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

              <div className="flex flex-wrap gap-2">
                {!isOwner && (
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="outline" className="gap-1.5">
                        <LogOut className="h-4 w-4" /> Abandonar grupo
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>¿Abandonar el grupo?</AlertDialogTitle>
                        <AlertDialogDescription>
                          Dejarás de ver la cartera compartida. Puedes volver con el código de invitación.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={async () => {
                            if (!uid) return;
                            try {
                              await removeMember(active.group.id, uid);
                              setSelected(null);
                              invalidate();
                              toast.success("Saliste del grupo");
                            } catch {
                              toast.error("No se pudo abandonar el grupo");
                            }
                          }}
                        >
                          Abandonar
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                )}
                {isOwner && <DeleteGroupDialog groupName={active.group.name} groupId={active.group.id} onDone={() => { setSelected(null); invalidate(); }} />}
              </div>
            </>
          )}
        </TabsContent>

        <TabsContent value="join" className="mt-4">
          <JoinTab onJoined={invalidate} />
        </TabsContent>

        <TabsContent value="create" className="mt-4">
          <CreateTab onCreated={invalidate} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function DeleteGroupDialog({ groupId, groupName, onDone }: { groupId: string; groupName: string; onDone: () => void }) {
  const [text, setText] = useState("");
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="destructive" className="gap-1.5">
          <Trash2 className="h-4 w-4" /> Eliminar grupo
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Eliminar “{groupName}”</AlertDialogTitle>
          <AlertDialogDescription>
            Esta acción no se puede deshacer. Escribe <span className="font-mono font-semibold">ELIMINAR</span> para
            confirmar.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="ELIMINAR" />
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            disabled={text.trim().toUpperCase() !== "ELIMINAR"}
            onClick={async () => {
              try {
                await deleteGroup(groupId);
                onDone();
                toast.success("Grupo eliminado");
              } catch {
                toast.error("No se pudo eliminar el grupo");
              }
            }}
          >
            Eliminar
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function JoinTab({ onJoined }: { onJoined: () => void }) {
  const [code, setCode] = useState("");
  const mut = useMutation({
    mutationFn: () => joinGroupByCode(code),
    onSuccess: (res) => {
      setCode("");
      onJoined();
      toast.success(`Te uniste a ${res.name ?? "el grupo"}`);
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "No se pudo unir"),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Unirse con un código</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor="code">Código de invitación</Label>
          <Input
            id="code"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="PREST-XXXX"
            className="font-mono uppercase tracking-widest"
          />
        </div>
        <Button disabled={!code.trim() || mut.isPending} onClick={() => mut.mutate()}>
          {mut.isPending ? "Uniendo…" : "Unirse"}
        </Button>
        <p className="text-xs text-muted-foreground">Entrarás como <span className="font-medium">viewer</span> (solo lectura) hasta que el admin cambie tu rol.</p>
      </CardContent>
    </Card>
  );
}

function CreateTab({ onCreated }: { onCreated: () => void }) {
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!name.trim()) return;
    setBusy(true);
    try {
      const avatarPath = file ? await uploadGroupAvatar(file) : null;
      await createGroup({ name, description: desc, avatarPath });
      setName("");
      setDesc("");
      setFile(null);
      setPreview(null);
      onCreated();
      toast.success("Grupo creado");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo crear el grupo");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Crear un grupo</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center gap-4">
          <div className="grid h-16 w-16 place-items-center overflow-hidden rounded-full border border-border/60 bg-primary/10 text-primary">
            {preview ? (
              <img src={preview} alt="Vista previa del grupo" className="h-full w-full object-cover" />
            ) : (
              <Upload className="h-5 w-5" />
            )}
          </div>
          <div>
            <Label htmlFor="avatar" className="text-sm">Imagen del grupo</Label>
            <Input
              id="avatar"
              type="file"
              accept="image/*"
              className="mt-1"
              onChange={(e) => {
                const f = e.target.files?.[0] ?? null;
                setFile(f);
                setPreview(f ? URL.createObjectURL(f) : null);
              }}
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="gname">Nombre *</Label>
          <Input id="gname" value={name} onChange={(e) => setName(e.target.value)} placeholder="Prestamistas del Norte" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="gdesc">Descripción</Label>
          <Textarea id="gdesc" value={desc} onChange={(e) => setDesc(e.target.value)} rows={3} />
        </div>
        <Button disabled={!name.trim() || busy} onClick={submit}>
          {busy ? "Creando…" : "Crear grupo"}
        </Button>
      </CardContent>
    </Card>
  );
}
