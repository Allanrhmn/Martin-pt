-- Martin PT: databaseskema til Supabase.
--
-- Profiler har egne kolonner, fordi adgangsreglerne bygger på rollen.
-- Resten gemmes som dokumenter: én række pr. post med felterne fra
-- src/data/types.ts i kolonnen data (jsonb). client_id bruges til adgang.
--
-- Adgang (Row Level Security):
--   Træneren kan se og rette alt.
--   En kunde ser kun sine egne rækker og kan kun ændre det, kunden selv ejer
--   (træningslog, egne beskeder, egne bookinger).

-- ---------- Profiler ----------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'client' check (role in ('trainer', 'client')),
  name text not null default '',
  email text not null default '',
  phone text not null default '',
  photo text,
  created_at timestamptz not null default now()
);

create or replace function public.is_trainer() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'trainer')
$$;

-- Bruges på login-siden: findes der allerede en træner?
create or replace function public.has_trainer() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where role = 'trainer')
$$;

-- ---------- Dokumenttabeller ----------

do $$
declare t text;
begin
  foreach t in array array['intakes','exercises','programs','nutrition','goals','notes','bookings','messages','logs']
  loop
    execute format($f$
      create table public.%I (
        id text primary key,
        client_id uuid references public.profiles (id) on delete cascade,
        data jsonb not null,
        updated_at timestamptz not null default now()
      )$f$, t);
    execute format('create index on public.%I (client_id)', t);
  end loop;
end $$;

-- Trænerprofil, indstillinger og faste tider. Kan læses af alle (også besøgende).
create table public.app_config (
  id text primary key check (id in ('trainer', 'settings', 'availability', 'pricing')),
  data jsonb not null,
  updated_at timestamptz not null default now()
);

-- ---------- Ny bruger ----------
-- Navn, telefon, tilmeldingssvar og evt. opstartsmøde sendes med i signUp(options.data).
-- Nye kunder starter uden beskeder eller andet indhold.
-- Det virker også, når kunden først skal bekræfte sin e-mail.

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  now_txt text := to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
  is_first_trainer boolean := (meta->>'claim_trainer') = 'true' and not public.has_trainer();
  bid text;
  first_name text := split_part(coalesce(meta->>'name', ''), ' ', 1);
begin
  insert into public.profiles (id, role, name, email, phone)
  values (new.id, case when is_first_trainer then 'trainer' else 'client' end,
          coalesce(meta->>'name', ''), new.email, coalesce(meta->>'phone', ''));

  if is_first_trainer then
    return new;
  end if;

  if meta ? 'intake' then
    insert into public.intakes (id, client_id, data)
    values (new.id::text, new.id, (meta->'intake') || jsonb_build_object('clientId', new.id::text, 'createdAt', now_txt));
  end if;

  if (meta->'booking'->>'start') is not null
     and (meta->'booking'->>'start')::timestamptz > now()
     and not exists (
       select 1 from public.bookings b
       where b.data->>'status' = 'booket' and (b.data->>'start')::timestamptz = (meta->'booking'->>'start')::timestamptz
     ) then
    bid := gen_random_uuid()::text;
    insert into public.bookings (id, client_id, data)
    values (bid, new.id, jsonb_build_object(
      'id', bid, 'clientId', new.id::text, 'start', meta->'booking'->>'start',
      'minutes', coalesce((meta->'booking'->>'minutes')::int, 60), 'kind', 'Opstartsmøde',
      'status', 'booket', 'note', coalesce(meta->'booking'->>'note', ''), 'createdAt', now_txt));
  end if;

  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- Optagne tider uden navne, så kunder og besøgende ikke kan dobbeltbooke
create or replace function public.busy_slots(from_ts timestamptz, to_ts timestamptz)
returns table (start timestamptz, minutes int)
language sql stable security definer set search_path = public as $$
  select (data->>'start')::timestamptz, coalesce((data->>'minutes')::int, 60)
  from public.bookings
  where data->>'status' = 'booket'
    and (data->>'start')::timestamptz >= from_ts and (data->>'start')::timestamptz < to_ts
$$;

-- Kunden sletter selv sin konto (GDPR). Alle rækker forsvinder via "on delete cascade".
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.is_trainer() then
    raise exception 'Trænerkontoen kan ikke slettes herfra';
  end if;
  delete from auth.users where id = auth.uid();
end $$;

-- Træneren sletter en kunde med alt indhold.
create or replace function public.delete_client(target uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_trainer() then
    raise exception 'Kun træneren kan slette kunder';
  end if;
  if not exists (select 1 from public.profiles where id = target and role = 'client') then
    raise exception 'Kunden findes ikke';
  end if;
  delete from auth.users where id = target;
end $$;

-- ---------- Row Level Security ----------

alter table public.profiles enable row level security;
alter table public.app_config enable row level security;
do $$
declare t text;
begin
  foreach t in array array['profiles','intakes','exercises','programs','nutrition','goals','notes','bookings','messages','logs','app_config']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "trainer_all" on public.%I for all to authenticated using (public.is_trainer()) with check (public.is_trainer())', t);
  end loop;
end $$;

-- Profiler: egen profil og trænerens profil
create policy "profile_read" on public.profiles for select to authenticated using (id = auth.uid() or role = 'trainer');
create policy "own_profile_update" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid() and role = 'client');

-- Læseadgang til egne data
create policy "own_read" on public.intakes for select to authenticated using (client_id = auth.uid());
create policy "own_read" on public.programs for select to authenticated using (client_id = auth.uid() and coalesce((data->>'draft')::boolean, false) = false);
create policy "own_read" on public.nutrition for select to authenticated using (client_id = auth.uid() and coalesce((data->>'draft')::boolean, false) = false);
create policy "own_read" on public.goals for select to authenticated using (client_id = auth.uid());
create policy "own_shared_notes" on public.notes for select to authenticated using (client_id = auth.uid() and (data->>'shared')::boolean);
create policy "library_read" on public.exercises for select to authenticated using (true);

-- Bookinger: opret egne fremtidige, aflys egne mindst 24 timer før
create policy "own_read" on public.bookings for select to authenticated using (client_id = auth.uid());
create policy "own_insert" on public.bookings for insert to authenticated
  with check (client_id = auth.uid() and data->>'status' = 'booket' and (data->>'start')::timestamptz > now());
create policy "own_cancel" on public.bookings for update to authenticated
  using (client_id = auth.uid() and (data->>'start')::timestamptz > now() + interval '24 hours')
  with check (client_id = auth.uid() and data->>'status' = 'aflyst');

-- Beskeder: egen tråd, skriv som kunde, markér som læst
create policy "own_read" on public.messages for select to authenticated using (client_id = auth.uid());
create policy "own_insert" on public.messages for insert to authenticated with check (client_id = auth.uid() and data->>'from' = 'client');
create policy "own_mark_read" on public.messages for update to authenticated using (client_id = auth.uid()) with check (client_id = auth.uid());

-- Træningslog: kunden ejer sine egne pas
create policy "own_all" on public.logs for all to authenticated using (client_id = auth.uid()) with check (client_id = auth.uid());

-- Trænerprofil, tider og indstillinger er offentlige
create policy "public_read" on public.app_config for select to anon, authenticated using (true);

grant execute on function public.has_trainer() to anon, authenticated;
grant execute on function public.busy_slots(timestamptz, timestamptz) to anon, authenticated;
revoke execute on function public.delete_my_account() from anon;
revoke execute on function public.delete_client(uuid) from public, anon;
grant execute on function public.delete_client(uuid) to authenticated;

-- ---------- Realtime ----------
alter publication supabase_realtime add table
  public.profiles, public.intakes, public.exercises, public.programs, public.nutrition,
  public.goals, public.notes, public.bookings, public.messages, public.logs, public.app_config;

-- ---------- Betaling ----------
-- Se supabase/payments.sql (tabellen subscriptions) og supabase/functions.
