-- Betaling (Stripe). Kør én gang i SQL Editor.

-- Priser gemmes i app_config sammen med trænerprofil og indstillinger
alter table public.app_config drop constraint if exists app_config_id_check;
alter table public.app_config add constraint app_config_id_check
  check (id in ('trainer', 'settings', 'availability', 'pricing'));

-- Kundens betaling. Skrives kun af serveren (edge functions med service role).
create table if not exists public.subscriptions (
  client_id uuid primary key references public.profiles (id) on delete cascade,
  status text not null default 'none',
  mode text check (mode in ('subscription', 'payment')),
  package_id text,
  package_name text,
  amount integer,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  stripe_customer_id text,
  stripe_subscription_id text,
  updated_at timestamptz not null default now()
);

alter table public.subscriptions enable row level security;
drop policy if exists "trainer_read" on public.subscriptions;
drop policy if exists "own_read" on public.subscriptions;
create policy "trainer_read" on public.subscriptions for select to authenticated using (public.is_trainer());
create policy "own_read" on public.subscriptions for select to authenticated using (client_id = auth.uid());

alter publication supabase_realtime add table public.subscriptions;
