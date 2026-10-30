-- Kladder: kunden kan ikke læse programmer og kostplaner, der er markeret som kladde.
drop policy if exists "own_read" on public.programs;
create policy "own_read" on public.programs for select to authenticated
  using (client_id = auth.uid() and coalesce((data->>'draft')::boolean, false) = false);

drop policy if exists "own_read" on public.nutrition;
create policy "own_read" on public.nutrition for select to authenticated
  using (client_id = auth.uid() and coalesce((data->>'draft')::boolean, false) = false);
