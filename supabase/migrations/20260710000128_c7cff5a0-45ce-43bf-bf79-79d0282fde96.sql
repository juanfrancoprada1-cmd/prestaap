-- Rename enum value from super_admin to super-admin (hyphenated)
ALTER TYPE public.app_role RENAME VALUE 'super_admin' TO 'super-admin';

-- Update functions referencing the old literal
CREATE OR REPLACE FUNCTION public.claim_super_admin(_secret text)
RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE me uuid := auth.uid(); existing_count int;
BEGIN
  IF me IS NULL THEN RAISE EXCEPTION 'auth required'; END IF;
  IF _secret IS DISTINCT FROM 'PRESTAPP-OWNER-2026' THEN
    RETURN json_build_object('ok', false, 'error', 'bad_secret');
  END IF;
  SELECT count(*) INTO existing_count FROM public.user_roles WHERE role = 'super-admin';
  IF existing_count > 0 AND NOT EXISTS(SELECT 1 FROM public.user_roles WHERE role = 'super-admin' AND user_id = me) THEN
    RETURN json_build_object('ok', false, 'error', 'already_claimed');
  END IF;
  INSERT INTO public.user_roles(user_id, role) VALUES (me, 'super-admin') ON CONFLICT DO NOTHING;
  RETURN json_build_object('ok', true);
END $$;

CREATE OR REPLACE FUNCTION public.list_all_accounts()
RETURNS TABLE(user_id uuid, email text, username citext, display_name text, created_at timestamptz, last_sign_in_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'super-admin') THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  RETURN QUERY
    SELECT p.user_id, p.email, p.username, p.display_name, p.created_at, p.last_sign_in_at
    FROM public.profiles p
    ORDER BY p.created_at DESC;
END $$;

-- New RPC: check current user's role against user_roles table
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT role::text FROM public.user_roles WHERE user_id = auth.uid() LIMIT 1;
$$;
GRANT EXECUTE ON FUNCTION public.get_my_role() TO authenticated;