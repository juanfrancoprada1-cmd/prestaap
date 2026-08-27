import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { avatarSignedUrl, fetchMyGroups, type GroupMembership } from "@/lib/groups";

export function useMyGroups() {
  return useQuery({ queryKey: ["my-groups"], queryFn: fetchMyGroups, staleTime: 30_000 });
}

export function useCurrentUserId() {
  const { data } = useQuery({
    queryKey: ["current-uid"],
    queryFn: async () => (await supabase.auth.getUser()).data.user?.id ?? null,
    staleTime: 5 * 60_000,
  });
  return data ?? null;
}

/** The group used for shared views: first membership (users may belong to several). */
export function useActiveGroup(): { membership: GroupMembership | null; groups: GroupMembership[]; loading: boolean } {
  const { data, isLoading } = useMyGroups();
  const groups = data ?? [];
  return { membership: groups[0] ?? null, groups, loading: isLoading };
}

export function useGroupAvatar(path: string | null | undefined) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    void avatarSignedUrl(path ?? null).then((u) => {
      if (!cancelled) setUrl(u);
    });
    return () => {
      cancelled = true;
    };
  }, [path]);
  return url;
}
