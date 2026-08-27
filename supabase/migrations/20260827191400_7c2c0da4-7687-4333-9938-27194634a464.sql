-- ============ GROUPS ============
CREATE TABLE public.groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  avatar_url text,
  invite_code text NOT NULL UNIQUE,
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role_permissions jsonb NOT NULL DEFAULT '{
    "editor": {"nequi": true, "active_clients": true, "old_clients": true, "loans": true, "add_clients": true, "add_loans": true},
    "viewer": {"nequi": false, "active_clients": true, "old_clients": true, "loans": true, "add_clients": false, "add_loans": false}
  }'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.group_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'viewer' CHECK (role IN ('admin','editor','viewer')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (group_id, user_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.groups TO authenticated;
GRANT ALL ON public.groups TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.group_members TO authenticated;
GRANT ALL ON public.group_members TO service_role;

ALTER TABLE public.groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_members ENABLE ROW LEVEL SECURITY;

-- helper functions (security definer to avoid RLS recursion)
CREATE OR REPLACE FUNCTION public.is_group_member(_group_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS(SELECT 1 FROM public.group_members WHERE group_id = _group_id AND user_id = _user_id)
$$;

CREATE OR REPLACE FUNCTION public.is_group_owner(_group_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS(SELECT 1 FROM public.groups WHERE id = _group_id AND owner_id = _user_id)
$$;

CREATE OR REPLACE FUNCTION public.shares_group_with(_other uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS(
    SELECT 1 FROM public.group_members gm1
    JOIN public.group_members gm2 ON gm1.group_id = gm2.group_id
    WHERE gm1.user_id = _user_id AND gm2.user_id = _other
  )
$$;

CREATE OR REPLACE FUNCTION public.group_can_edit(_other uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS(
    SELECT 1 FROM public.group_members gm1
    JOIN public.group_members gm2 ON gm1.group_id = gm2.group_id
    WHERE gm1.user_id = _user_id AND gm2.user_id = _other
      AND gm1.role IN ('admin','editor')
  )
$$;

-- groups policies
CREATE POLICY "groups members read" ON public.groups FOR SELECT TO authenticated
  USING (owner_id = auth.uid() OR public.is_group_member(id, auth.uid()));
CREATE POLICY "groups owner insert" ON public.groups FOR INSERT TO authenticated
  WITH CHECK (owner_id = auth.uid());
CREATE POLICY "groups owner update" ON public.groups FOR UPDATE TO authenticated
  USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());
CREATE POLICY "groups owner delete" ON public.groups FOR DELETE TO authenticated
  USING (owner_id = auth.uid());

-- group_members policies
CREATE POLICY "members read same group" ON public.group_members FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_group_member(group_id, auth.uid()));
CREATE POLICY "members self join" ON public.group_members FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() OR public.is_group_owner(group_id, auth.uid()));
CREATE POLICY "members owner updates roles" ON public.group_members FOR UPDATE TO authenticated
  USING (public.is_group_owner(group_id, auth.uid()))
  WITH CHECK (public.is_group_owner(group_id, auth.uid()));
CREATE POLICY "members leave or owner kicks" ON public.group_members FOR DELETE TO authenticated
  USING (user_id = auth.uid() OR public.is_group_owner(group_id, auth.uid()));

CREATE TRIGGER groups_touch BEFORE UPDATE ON public.groups
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- invite code generation / regeneration
CREATE OR REPLACE FUNCTION public.generate_invite_code()
RETURNS text LANGUAGE plpgsql VOLATILE SET search_path = public AS $$
DECLARE
  chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  code text;
  i int;
BEGIN
  LOOP
    code := 'PREST-';
    FOR i IN 1..4 LOOP
      code := code || substr(chars, 1 + floor(random() * length(chars))::int, 1);
    END LOOP;
    EXIT WHEN NOT EXISTS(SELECT 1 FROM public.groups WHERE invite_code = code);
  END LOOP;
  RETURN code;
END $$;

CREATE OR REPLACE FUNCTION public.groups_set_invite_code()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.invite_code IS NULL OR NEW.invite_code = '' THEN
    NEW.invite_code := public.generate_invite_code();
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER groups_invite_code BEFORE INSERT ON public.groups
  FOR EACH ROW EXECUTE FUNCTION public.groups_set_invite_code();

CREATE OR REPLACE FUNCTION public.regenerate_invite_code(_group_id uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE code text;
BEGIN
  IF NOT public.is_group_owner(_group_id, auth.uid()) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  code := public.generate_invite_code();
  UPDATE public.groups SET invite_code = code WHERE id = _group_id;
  RETURN code;
END $$;

-- join by invite code
CREATE OR REPLACE FUNCTION public.join_group_by_code(_code text)
RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE g public.groups;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'auth required'; END IF;
  SELECT * INTO g FROM public.groups WHERE upper(invite_code) = upper(trim(_code)) LIMIT 1;
  IF g.id IS NULL THEN RETURN json_build_object('ok', false, 'error', 'not_found'); END IF;
  IF EXISTS(SELECT 1 FROM public.group_members WHERE group_id = g.id AND user_id = auth.uid()) THEN
    RETURN json_build_object('ok', false, 'error', 'already_member', 'group_id', g.id);
  END IF;
  INSERT INTO public.group_members(group_id, user_id, role) VALUES (g.id, auth.uid(), 'viewer');
  RETURN json_build_object('ok', true, 'group_id', g.id, 'name', g.name);
END $$;

-- members listing with profile info
CREATE OR REPLACE FUNCTION public.list_group_members(_group_id uuid)
RETURNS TABLE(user_id uuid, role text, joined_at timestamptz, email text, username citext, display_name text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_group_member(_group_id, auth.uid()) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  RETURN QUERY
    SELECT gm.user_id, gm.role, gm.joined_at, p.email, p.username, p.display_name
    FROM public.group_members gm
    LEFT JOIN public.profiles p ON p.user_id = gm.user_id
    WHERE gm.group_id = _group_id
    ORDER BY gm.joined_at;
END $$;

-- ============ SHARE EXISTING DATA WITH GROUP ============
CREATE OR REPLACE FUNCTION public.can_access_owner(_owner uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  select _owner = auth.uid()
      or exists(select 1 from public.client_access where owner_id = _owner and grantee_id = auth.uid())
      or public.shares_group_with(_owner, auth.uid())
$$;

CREATE OR REPLACE FUNCTION public.can_write_owner(_owner uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  select _owner = auth.uid()
      or exists(select 1 from public.client_access where owner_id = _owner and grantee_id = auth.uid())
      or public.group_can_edit(_owner, auth.uid())
$$;

DROP POLICY IF EXISTS "clients insert" ON public.clients;
DROP POLICY IF EXISTS "clients update" ON public.clients;
DROP POLICY IF EXISTS "clients delete" ON public.clients;
CREATE POLICY "clients insert" ON public.clients FOR INSERT TO authenticated
  WITH CHECK (public.can_write_owner(owner_id));
CREATE POLICY "clients update" ON public.clients FOR UPDATE TO authenticated
  USING (public.can_write_owner(owner_id)) WITH CHECK (public.can_write_owner(owner_id));
CREATE POLICY "clients delete" ON public.clients FOR DELETE TO authenticated
  USING (public.can_write_owner(owner_id));

CREATE POLICY "group members read settings" ON public.user_settings FOR SELECT TO authenticated
  USING (public.shares_group_with(user_id, auth.uid()));