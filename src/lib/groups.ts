import { supabase } from "@/integrations/supabase/client";

export type GroupRole = "admin" | "editor" | "viewer";

export type RolePerms = {
  nequi: boolean;
  active_clients: boolean;
  old_clients: boolean;
  loans: boolean;
  add_clients: boolean;
  add_loans: boolean;
};

export type RolePermissions = { editor: RolePerms; viewer: RolePerms };

export const DEFAULT_PERMS: RolePermissions = {
  editor: { nequi: true, active_clients: true, old_clients: true, loans: true, add_clients: true, add_loans: true },
  viewer: { nequi: false, active_clients: true, old_clients: true, loans: true, add_clients: false, add_loans: false },
};

export const PERM_LABELS: Record<keyof RolePerms, string> = {
  nequi: "Ver balance (nequi)",
  active_clients: "Ver clientes activos",
  old_clients: "Ver clientes antiguos",
  loans: "Ver préstamos",
  add_clients: "Agregar clientes",
  add_loans: "Agregar préstamos",
};

export type Group = {
  id: string;
  name: string;
  description: string | null;
  avatar_url: string | null;
  invite_code: string;
  owner_id: string;
  role_permissions: RolePermissions;
  created_at: string;
};

export type GroupMembership = { group: Group; role: GroupRole };

export type GroupMember = {
  user_id: string;
  role: GroupRole;
  joined_at: string;
  email: string | null;
  username: string | null;
  display_name: string | null;
};

function normalizePerms(raw: unknown): RolePermissions {
  const p = (raw ?? {}) as Partial<RolePermissions>;
  return {
    editor: { ...DEFAULT_PERMS.editor, ...(p.editor ?? {}) },
    viewer: { ...DEFAULT_PERMS.viewer, ...(p.viewer ?? {}) },
  };
}

/** Groups the current user belongs to, with their role in each. */
export async function fetchMyGroups(): Promise<GroupMembership[]> {
  const { data: auth } = await supabase.auth.getUser();
  const uid = auth.user?.id;
  if (!uid) return [];

  const { data: memberships, error } = await supabase
    .from("group_members")
    .select("group_id, role, joined_at")
    .eq("user_id", uid)
    .order("joined_at");
  if (error) throw error;
  const ids = (memberships ?? []).map((m) => m.group_id);
  if (ids.length === 0) return [];

  const { data: groups, error: gErr } = await supabase.from("groups").select("*").in("id", ids);
  if (gErr) throw gErr;

  return (memberships ?? [])
    .map((m) => {
      const g = (groups ?? []).find((x) => x.id === m.group_id);
      if (!g) return null;
      return {
        role: m.role as GroupRole,
        group: { ...g, role_permissions: normalizePerms(g.role_permissions) } as Group,
      };
    })
    .filter((x): x is GroupMembership => x !== null);
}

export async function fetchGroupMembers(groupId: string): Promise<GroupMember[]> {
  const { data, error } = await supabase.rpc("list_group_members", { _group_id: groupId });
  if (error) throw error;
  return (data ?? []) as GroupMember[];
}

export async function avatarSignedUrl(path: string | null): Promise<string | null> {
  if (!path) return null;
  if (path.startsWith("http")) return path;
  const { data } = await supabase.storage.from("group-avatars").createSignedUrl(path, 3600);
  return data?.signedUrl ?? null;
}

export async function uploadGroupAvatar(file: File): Promise<string> {
  const { data: auth } = await supabase.auth.getUser();
  const uid = auth.user?.id;
  if (!uid) throw new Error("Sesión requerida");
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "png";
  const path = `${uid}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from("group-avatars").upload(path, file, { upsert: true });
  if (error) throw error;
  return path;
}

export async function createGroup(input: { name: string; description?: string; avatarPath?: string | null }) {
  const { data: auth } = await supabase.auth.getUser();
  const uid = auth.user?.id;
  if (!uid) throw new Error("Sesión requerida");
  const { data, error } = await supabase
    .from("groups")
    .insert({
      name: input.name.trim(),
      description: input.description?.trim() || null,
      avatar_url: input.avatarPath ?? null,
      owner_id: uid,
      invite_code: "",
    })
    .select("*")
    .single();
  if (error) throw error;
  const { error: mErr } = await supabase
    .from("group_members")
    .insert({ group_id: data.id, user_id: uid, role: "admin" });
  if (mErr) throw mErr;
  return data;
}

export async function joinGroupByCode(code: string) {
  const { data, error } = await supabase.rpc("join_group_by_code", { _code: code });
  if (error) throw error;
  const res = data as { ok: boolean; error?: string; name?: string };
  if (!res.ok) {
    if (res.error === "not_found") throw new Error("El código de invitación no existe.");
    if (res.error === "already_member") throw new Error("Ya eres miembro de este grupo.");
    throw new Error("No se pudo unir al grupo.");
  }
  return res;
}

export async function regenerateInviteCode(groupId: string) {
  const { data, error } = await supabase.rpc("regenerate_invite_code", { _group_id: groupId });
  if (error) throw error;
  return data as unknown as string;
}

export async function updateGroup(
  groupId: string,
  patch: { name?: string; description?: string | null; avatar_url?: string | null; role_permissions?: RolePermissions },
) {
  const { error } = await supabase.from("groups").update(patch).eq("id", groupId);
  if (error) throw error;
}

export async function deleteGroup(groupId: string) {
  const { error } = await supabase.from("groups").delete().eq("id", groupId);
  if (error) throw error;
}

export async function setMemberRole(groupId: string, userId: string, role: GroupRole) {
  const { error } = await supabase.from("group_members").update({ role }).eq("group_id", groupId).eq("user_id", userId);
  if (error) throw error;
}

export async function removeMember(groupId: string, userId: string) {
  const { error } = await supabase.from("group_members").delete().eq("group_id", groupId).eq("user_id", userId);
  if (error) throw error;
}

export function canEdit(role: GroupRole | null | undefined): boolean {
  return role === "admin" || role === "editor";
}

export function permsFor(group: Group | null | undefined, role: GroupRole | null | undefined): RolePerms {
  if (!group || !role) return DEFAULT_PERMS.editor;
  if (role === "admin") return { nequi: true, active_clients: true, old_clients: true, loans: true, add_clients: true, add_loans: true };
  return group.role_permissions[role] ?? DEFAULT_PERMS.viewer;
}

export function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
}
