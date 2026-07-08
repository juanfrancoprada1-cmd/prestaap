
-- =========================================================
-- PrestApp v2 schema: perfiles, roles, accesos compartidos,
-- clientes por fila (con historial), rate limiting
-- =========================================================

create extension if not exists citext;

-- ------------- profiles -------------
create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username citext unique,
  email text,
  display_name text,
  last_sign_in_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

create policy "profiles self read"  on public.profiles for select to authenticated using (user_id = auth.uid());
create policy "profiles self write" on public.profiles for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "profiles self insert" on public.profiles for insert to authenticated with check (user_id = auth.uid());

create trigger profiles_touch before update on public.profiles
for each row execute function public.set_updated_at();

-- Crear perfil automáticamente al registrarse
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  uname citext;
begin
  uname := nullif(new.raw_user_meta_data->>'username','')::citext;
  insert into public.profiles(user_id, email, username, display_name)
  values (
    new.id,
    case when new.email like '%@username.prestapp.local' then null else new.email end,
    uname,
    coalesce(new.raw_user_meta_data->>'display_name', new.raw_user_meta_data->>'username', split_part(new.email,'@',1))
  )
  on conflict (user_id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- Actualizar last_sign_in cuando cambie en auth.users
create or replace function public.sync_last_sign_in()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.last_sign_in_at is distinct from old.last_sign_in_at then
    update public.profiles set last_sign_in_at = new.last_sign_in_at where user_id = new.id;
  end if;
  return new;
end $$;

create trigger on_auth_user_signin
after update of last_sign_in_at on auth.users
for each row execute function public.sync_last_sign_in();

-- Backfill perfiles para usuarios existentes
insert into public.profiles(user_id, email, display_name, last_sign_in_at, created_at)
select u.id, u.email, split_part(u.email,'@',1), u.last_sign_in_at, u.created_at
from auth.users u
on conflict (user_id) do nothing;

-- ------------- roles (super_admin) -------------
create type public.app_role as enum ('super_admin');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create policy "roles self read" on public.user_roles for select to authenticated using (user_id = auth.uid());

create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

-- ------------- rediseño de clients -------------
-- Guardar backup en jsonb de datos anteriores (si los hubiese) por seguridad
alter table public.clients rename to clients_legacy;

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  client_key text not null,
  name text not null,
  nequi text,
  tags text[] not null default '{}',
  active_loan jsonb,
  history jsonb not null default '[]'::jsonb,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, client_key)
);
grant select, insert, update, delete on public.clients to authenticated;
grant all on public.clients to service_role;
alter table public.clients enable row level security;

create trigger clients_touch before update on public.clients
for each row execute function public.set_updated_at();

create index clients_owner_idx on public.clients(owner_id);

-- ------------- accesos compartidos -------------
create table public.client_access (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  grantee_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (owner_id, grantee_id),
  check (owner_id <> grantee_id)
);
grant select, insert, delete on public.client_access to authenticated;
grant all on public.client_access to service_role;
alter table public.client_access enable row level security;

create policy "access owner manages" on public.client_access for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "access grantee reads" on public.client_access for select to authenticated
  using (grantee_id = auth.uid());

-- Función helper sin recursión de RLS
create or replace function public.can_access_owner(_owner uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select _owner = auth.uid()
      or exists(select 1 from public.client_access where owner_id = _owner and grantee_id = auth.uid())
$$;

-- Políticas de clients usando la función helper
create policy "clients read" on public.clients for select to authenticated
  using (public.can_access_owner(owner_id));
create policy "clients insert" on public.clients for insert to authenticated
  with check (public.can_access_owner(owner_id));
create policy "clients update" on public.clients for update to authenticated
  using (public.can_access_owner(owner_id)) with check (public.can_access_owner(owner_id));
create policy "clients delete" on public.clients for delete to authenticated
  using (public.can_access_owner(owner_id));

-- ------------- RPCs -------------
create or replace function public.resolve_identifier(_id text)
returns uuid language plpgsql stable security definer set search_path = public as $$
declare u uuid;
begin
  if _id is null then return null; end if;
  if position('@' in _id) > 0 and _id not like '@%' then
    -- email
    select user_id into u from public.profiles where lower(email) = lower(_id) limit 1;
  else
    -- username (con o sin @ inicial)
    select user_id into u from public.profiles
      where username = trim(leading '@' from _id)::citext limit 1;
  end if;
  return u;
end $$;

create or replace function public.grant_client_access(_identifier text)
returns json language plpgsql security definer set search_path = public as $$
declare
  target uuid;
  me uuid := auth.uid();
begin
  if me is null then raise exception 'auth required'; end if;
  target := public.resolve_identifier(_identifier);
  if target is null then return json_build_object('ok', false, 'error', 'not_found'); end if;
  if target = me then return json_build_object('ok', false, 'error', 'self'); end if;
  insert into public.client_access(owner_id, grantee_id) values (me, target)
    on conflict do nothing;
  return json_build_object('ok', true, 'grantee_id', target);
end $$;

create or replace function public.revoke_client_access(_grantee uuid)
returns void language sql security definer set search_path = public as $$
  delete from public.client_access where owner_id = auth.uid() and grantee_id = _grantee;
$$;

create or replace function public.link_email_to_current_user(_email text)
returns json language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'auth required'; end if;
  if exists(select 1 from public.profiles where lower(email) = lower(_email) and user_id <> auth.uid()) then
    return json_build_object('ok', false, 'error', 'email_taken');
  end if;
  update public.profiles set email = _email where user_id = auth.uid();
  return json_build_object('ok', true);
end $$;

create or replace function public.list_all_accounts()
returns table(user_id uuid, email text, username citext, display_name text, created_at timestamptz, last_sign_in_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.has_role(auth.uid(), 'super_admin') then
    raise exception 'forbidden';
  end if;
  return query
    select p.user_id, p.email, p.username, p.display_name, p.created_at, p.last_sign_in_at
    from public.profiles p
    order by p.created_at desc;
end $$;

create or replace function public.list_my_access_grants()
returns table(grantee_id uuid, email text, username citext, display_name text, granted_at timestamptz)
language sql stable security definer set search_path = public as $$
  select ca.grantee_id, p.email, p.username, p.display_name, ca.created_at
  from public.client_access ca
  join public.profiles p on p.user_id = ca.grantee_id
  where ca.owner_id = auth.uid()
  order by ca.created_at desc;
$$;

create or replace function public.list_owners_shared_with_me()
returns table(owner_id uuid, email text, username citext, display_name text, granted_at timestamptz)
language sql stable security definer set search_path = public as $$
  select ca.owner_id, p.email, p.username, p.display_name, ca.created_at
  from public.client_access ca
  join public.profiles p on p.user_id = ca.owner_id
  where ca.grantee_id = auth.uid()
  order by ca.created_at desc;
$$;

-- ------------- rate limit login -------------
create table public.login_attempts (
  id bigserial primary key,
  identifier text not null,
  success boolean not null,
  attempted_at timestamptz not null default now()
);
grant all on public.login_attempts to service_role;
alter table public.login_attempts enable row level security;
-- sin políticas: solo servicio (definers) puede leer

create index login_attempts_idx on public.login_attempts(identifier, attempted_at desc);

create or replace function public.check_login_rate_limit(_id text)
returns json language plpgsql security definer set search_path = public as $$
declare failed int;
begin
  select count(*) into failed
  from public.login_attempts
  where identifier = lower(_id)
    and success = false
    and attempted_at > now() - interval '15 minutes';
  return json_build_object('blocked', failed >= 5, 'failed', failed);
end $$;

create or replace function public.record_login_attempt(_id text, _ok boolean)
returns void language sql security definer set search_path = public as $$
  insert into public.login_attempts(identifier, success) values (lower(_id), _ok);
$$;

-- Ejecución pública (con auth anon) porque se llaman antes/después de login
grant execute on function public.check_login_rate_limit(text) to anon, authenticated;
grant execute on function public.record_login_attempt(text, boolean) to anon, authenticated;
grant execute on function public.resolve_identifier(text) to authenticated;
grant execute on function public.grant_client_access(text) to authenticated;
grant execute on function public.revoke_client_access(uuid) to authenticated;
grant execute on function public.link_email_to_current_user(text) to authenticated;
grant execute on function public.list_all_accounts() to authenticated;
grant execute on function public.list_my_access_grants() to authenticated;
grant execute on function public.list_owners_shared_with_me() to authenticated;
grant execute on function public.has_role(uuid, app_role) to authenticated;

-- Búsqueda de username disponible (para signup)
create or replace function public.username_available(_username text)
returns boolean language sql stable security definer set search_path = public as $$
  select not exists(select 1 from public.profiles where username = _username::citext)
$$;
grant execute on function public.username_available(text) to anon, authenticated;

-- Resolver username → email sintético para signIn
create or replace function public.email_for_username(_username text)
returns text language sql stable security definer set search_path = public as $$
  select u.email from auth.users u
  join public.profiles p on p.user_id = u.id
  where p.username = _username::citext
  limit 1
$$;
grant execute on function public.email_for_username(text) to anon, authenticated;

-- ------------- realtime -------------
alter table public.clients replica identity full;
alter table public.client_access replica identity full;
alter table public.profiles replica identity full;

alter publication supabase_realtime add table public.clients;
alter publication supabase_realtime add table public.client_access;
alter publication supabase_realtime add table public.profiles;
