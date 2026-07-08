
-- 1) Unicidad para agrupar por cliente
CREATE UNIQUE INDEX IF NOT EXISTS clients_owner_key_uniq ON public.clients(owner_id, client_key);

-- 2) Realtime
ALTER TABLE public.clients REPLICA IDENTITY FULL;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND tablename='clients') THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.clients';
  END IF;
END $$;

-- 3) Trigger updated_at en clients
DROP TRIGGER IF EXISTS clients_set_updated_at ON public.clients;
CREATE TRIGGER clients_set_updated_at BEFORE UPDATE ON public.clients
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4) claim_super_admin: mecanismo one-shot con secreto
CREATE OR REPLACE FUNCTION public.claim_super_admin(_secret text)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  me uuid := auth.uid();
  existing_count int;
BEGIN
  IF me IS NULL THEN RAISE EXCEPTION 'auth required'; END IF;
  IF _secret IS DISTINCT FROM 'PRESTAPP-OWNER-2026' THEN
    RETURN json_build_object('ok', false, 'error', 'bad_secret');
  END IF;
  SELECT count(*) INTO existing_count FROM public.user_roles WHERE role='super_admin';
  IF existing_count > 0 AND NOT EXISTS(SELECT 1 FROM public.user_roles WHERE role='super_admin' AND user_id=me) THEN
    RETURN json_build_object('ok', false, 'error', 'already_claimed');
  END IF;
  INSERT INTO public.user_roles(user_id, role) VALUES (me, 'super_admin')
    ON CONFLICT DO NOTHING;
  RETURN json_build_object('ok', true);
END $$;

GRANT EXECUTE ON FUNCTION public.claim_super_admin(text) TO authenticated;

-- 5) Migración de user_settings.data.clientes → public.clients
CREATE OR REPLACE FUNCTION public.migrate_user_settings_to_clients()
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  s record;
  cli jsonb;
  raw_name text;
  raw_nequi text;
  ckey text;
  total int := 0;
BEGIN
  FOR s IN SELECT user_id, data FROM public.user_settings WHERE data ? 'clientes' LOOP
    FOR cli IN SELECT * FROM jsonb_array_elements(COALESCE(s.data->'clientes','[]'::jsonb)) LOOP
      raw_name := COALESCE(cli->>'nombre', cli->>'name', '');
      raw_nequi := COALESCE(cli->>'nequi', cli->>'telefono', '');
      IF raw_name = '' THEN CONTINUE; END IF;
      ckey := lower(regexp_replace(raw_name, '\s+', ' ', 'g')) || '|' || regexp_replace(raw_nequi, '\D', '', 'g');

      INSERT INTO public.clients(owner_id, client_key, name, nequi, tags, active_loan, history)
      VALUES (
        s.user_id, ckey, raw_name, NULLIF(raw_nequi,''),
        COALESCE(ARRAY(SELECT jsonb_array_elements_text(cli->'tags')), '{}'),
        cli, '[]'::jsonb
      )
      ON CONFLICT (owner_id, client_key) DO UPDATE
      SET history = public.clients.history ||
                    CASE WHEN public.clients.active_loan IS NOT NULL
                         THEN jsonb_build_array(public.clients.active_loan)
                         ELSE '[]'::jsonb END,
          active_loan = EXCLUDED.active_loan,
          updated_at = now();
      total := total + 1;
    END LOOP;
  END LOOP;
  RETURN json_build_object('ok', true, 'processed', total);
END $$;

GRANT EXECUTE ON FUNCTION public.migrate_user_settings_to_clients() TO authenticated;
