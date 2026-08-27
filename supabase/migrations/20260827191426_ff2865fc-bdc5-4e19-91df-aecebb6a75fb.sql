REVOKE EXECUTE ON FUNCTION public.is_group_member(uuid, uuid) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.is_group_owner(uuid, uuid) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.shares_group_with(uuid, uuid) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.group_can_edit(uuid, uuid) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.can_write_owner(uuid) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.regenerate_invite_code(uuid) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.join_group_by_code(text) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.list_group_members(uuid) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.generate_invite_code() FROM anon, public;

GRANT EXECUTE ON FUNCTION public.is_group_member(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_group_owner(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.shares_group_with(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.group_can_edit(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_write_owner(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.regenerate_invite_code(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.join_group_by_code(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_group_members(uuid) TO authenticated;