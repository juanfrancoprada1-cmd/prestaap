import type { User } from "@supabase/supabase-js";

export const SUPER_ADMIN_UID = "26da9946-465f-4c90-820e-34ca57b8b2a2";

export type AdminRole = "super-admin" | "sub-admin" | "none";

export function getAdminRole(user: User | null | undefined): AdminRole {
  if (!user) return "none";
  if (user.id === SUPER_ADMIN_UID) return "super-admin";
  const role = (user.user_metadata as { role?: string } | null)?.role;
  if (role === "super-admin") return "super-admin";
  if (role === "sub-admin") return "sub-admin";
  return "none";
}

export function isAdmin(role: AdminRole): boolean {
  return role === "super-admin" || role === "sub-admin";
}
