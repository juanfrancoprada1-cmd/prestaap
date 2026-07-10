import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export type AdminRole = "super-admin" | "sub-admin" | "none";

/**
 * Fetch the current user's admin role from the `user_roles` table.
 * Role source of truth is the DB, NOT user_metadata.
 */
export async function fetchAdminRole(user: User | null | undefined): Promise<AdminRole> {
  if (!user) return "none";
  const { data, error } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id);
  if (error || !data) return "none";
  const roles = data.map((r) => String(r.role));
  if (roles.includes("super-admin")) return "super-admin";
  if (roles.includes("sub-admin")) return "sub-admin";
  return "none";
}

export function isAdmin(role: AdminRole): boolean {
  return role === "super-admin" || role === "sub-admin";
}

export function roleLabel(role: AdminRole): string {
  if (role === "super-admin") return "super-admin";
  if (role === "sub-admin") return "sub-admin";
  return "Usuario Normal";
}
