
CREATE OR REPLACE FUNCTION public.assign_sub_admin(_identifier text)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE target uuid;
BEGIN
  IF NOT public.has_role(auth.uid(), 'super-admin') THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  target := public.resolve_identifier(_identifier);
  IF target IS NULL THEN
    RETURN json_build_object('ok', false, 'error', 'not_found');
  END IF;
  INSERT INTO public.user_roles(user_id, role) VALUES (target, 'sub-admin')
    ON CONFLICT DO NOTHING;
  RETURN json_build_object('ok', true, 'user_id', target);
END $$;

CREATE OR REPLACE FUNCTION public.revoke_sub_admin(_user_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'super-admin') THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  DELETE FROM public.user_roles WHERE user_id = _user_id AND role = 'sub-admin';
  RETURN json_build_object('ok', true);
END $$;

CREATE OR REPLACE FUNCTION public.list_all_accounts_with_roles()
RETURNS TABLE(user_id uuid, email text, username citext, display_name text, created_at timestamptz, last_sign_in_at timestamptz, roles text[])
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'super-admin') THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  RETURN QUERY
  SELECT p.user_id, p.email, p.username, p.display_name, p.created_at, p.last_sign_in_at,
    COALESCE((SELECT array_agg(role::text) FROM public.user_roles ur WHERE ur.user_id = p.user_id), '{}'::text[])
  FROM public.profiles p
  ORDER BY p.created_at DESC;
END $$;
