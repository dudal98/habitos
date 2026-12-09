-- Cole tudo no SQL Editor do Supabase e clique em Run. Pode rodar mais de uma vez.
create sequence if not exists public.records_rev;

create table if not exists public.records (
  user_id    uuid   not null default auth.uid() references auth.users on delete cascade,
  id         text   not null check (length(id) between 1 and 200),
  data       jsonb  not null,
  updated_at bigint not null,
  rev        bigint not null default nextval('public.records_rev'),
  primary key (user_id, id)
);
create index if not exists records_user_rev on public.records (user_id, rev);

-- Cada conta só enxerga e altera os próprios registros.
alter table public.records enable row level security;
drop policy if exists "ler os proprios" on public.records;
drop policy if exists "criar os proprios" on public.records;
drop policy if exists "alterar os proprios" on public.records;
create policy "ler os proprios" on public.records for select to authenticated using ((select auth.uid()) = user_id);
create policy "criar os proprios" on public.records for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "alterar os proprios" on public.records for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.records from public, anon, authenticated;
grant select, insert, update on public.records to authenticated;
revoke all on sequence public.records_rev from public, anon, authenticated;
grant usage on sequence public.records_rev to authenticated;

-- Grava um lote. A edição mais recente de cada registro vence.
create or replace function public.push_records(items jsonb) returns void
language sql security invoker set search_path = '' as $$
  insert into public.records as r (user_id, id, data, updated_at)
  select auth.uid(), x->>'id', x, (x->>'updatedAt')::bigint
  from jsonb_array_elements(items) as x
  on conflict (user_id, id) do update
    set data = excluded.data, updated_at = excluded.updated_at, rev = nextval('public.records_rev')
    where excluded.updated_at > r.updated_at;
$$;
revoke all on function public.push_records(jsonb) from public, anon;
grant execute on function public.push_records(jsonb) to authenticated;

notify pgrst, 'reload schema';
