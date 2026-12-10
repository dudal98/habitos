-- Lembretes no celular. Rode depois de social.sql e de publicar a função "push". Pode rodar mais de uma vez.
create extension if not exists pg_net;
create extension if not exists pg_cron;

-- Segredo entre o banco e a função "push", criado aqui mesmo. As chaves são criadas pela função.
create table if not exists public.push_config (
  id          int  primary key default 1 check (id = 1),
  secret      text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  public_key  text,
  private_key jsonb
);
insert into public.push_config default values on conflict do nothing;

-- Aparelhos que pediram lembretes.
create table if not exists public.push_subs (
  endpoint   text primary key check (length(endpoint) <= 1000 and endpoint ~ '^https://(fcm\.googleapis\.com|[a-z0-9-]+\.push\.apple\.com|updates\.push\.services\.mozilla\.com|[a-z0-9.-]+\.notify\.windows\.com)/'),
  user_id    uuid not null references auth.users on delete cascade,
  p256dh     text not null check (p256dh ~ '^[A-Za-z0-9_-]{80,100}$'),
  auth       text not null check (auth ~ '^[A-Za-z0-9_-]{16,40}$'),
  tz         text not null,
  created_at timestamptz not null default now()
);
create index if not exists push_subs_user on public.push_subs (user_id);

-- O que já foi avisado, para não repetir.
create table if not exists public.push_sent (
  user_id uuid not null references auth.users on delete cascade,
  key     text not null,
  day     text not null,
  primary key (user_id, key, day)
);
create index if not exists records_push on public.records (user_id) where data->>'kind' in ('habit', 'todo');

alter table public.push_config enable row level security;
alter table public.push_subs enable row level security;
alter table public.push_sent enable row level security;
revoke all on public.push_config, public.push_subs, public.push_sent from public, anon, authenticated;
grant select, update on public.push_config to service_role;
grant select, delete on public.push_subs to service_role;

create or replace function public.push_key() returns text
language sql stable security definer set search_path = '' as $$ select public_key from public.push_config; $$;

create or replace function public.save_sub(p_endpoint text, p_p256dh text, p_auth text, p_tz text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.'; end if;
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = p_tz) then p_tz := 'America/Sao_Paulo'; end if;
  -- O mesmo aparelho pode ter trocado de conta.
  insert into public.push_subs (endpoint, user_id, p256dh, auth, tz) values (p_endpoint, auth.uid(), p_p256dh, p_auth, p_tz)
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, tz = excluded.tz, created_at = now();
  delete from public.push_subs where endpoint in (select endpoint from public.push_subs where user_id = auth.uid() order by created_at desc offset 10);
end $$;

create or replace function public.delete_sub(p_endpoint text) returns void
language sql security definer set search_path = '' as $$ delete from public.push_subs where endpoint = p_endpoint and user_id = auth.uid(); $$;

-- Chama a função "push" (interna).
create or replace function public.push_call(p_body jsonb) returns void
language sql security definer set search_path = '' as $$
  select net.http_post(url := 'https://ywbcwwdfpxcortwaypnt.supabase.co/functions/v1/push', body := p_body,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', secret), timeout_milliseconds := 15000) from public.push_config;
$$;
create or replace function public.push_send(p_user uuid, p_msg jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare v jsonb;
begin
  select jsonb_agg(jsonb_build_object('endpoint', endpoint, 'p256dh', p256dh, 'auth', auth)) into v from public.push_subs where user_id = p_user;
  if v is not null then perform public.push_call(jsonb_build_object('subs', v, 'msg', p_msg)); end if;
end $$;

-- Botão "Enviar teste": só para os próprios aparelhos, uma vez por minuto.
create or replace function public.push_test() returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.push_sent (user_id, key, day) values (auth.uid(), 'teste', to_char(now(), 'YYYY-MM-DD HH24:MI')) on conflict do nothing;
  if not found then raise exception 'Espere um minuto para testar de novo.'; end if;
  perform public.push_send(auth.uid(), '{"title": "Deu certo!", "body": "Seus lembretes vão aparecer assim.", "url": "#/config", "tag": "teste"}');
end $$;

-- Número guardado em jsonb, sem quebrar com outro tipo.
create or replace function public.push_num(v jsonb) returns numeric
language sql immutable set search_path = '' as $$ select case jsonb_typeof(v) when 'number' then (v #>> '{}')::numeric end; $$;

-- Hábito de tantos em tantos dias: diz se hoje é um deles. Na dúvida, avisa.
create or replace function public.push_gap(d jsonb, today text) returns boolean
language plpgsql immutable set search_path = '' as $$
begin
  if d->>'sched' is distinct from 'gap' or d->>'period' in ('week', 'month') then return true; end if;
  return coalesce((today::date - coalesce(nullif(d->>'since', ''), d->>'start')::date) % nullif((d->>'gap')::int, 0) = 0, true);
exception when others then return true;
end $$;

-- Lembretes da hora: tarefas com horário e hábitos com lembrete que ainda não foram feitos.
-- Só compara textos, para um dado estranho de uma conta não travar as outras.
create or replace function public.push_due(p_now timestamptz) returns table (user_id uuid, key text, day text, title text, body text, url text)
language sql stable security definer set search_path = '' as $$
  with u as (
    select distinct on (s.user_id) s.user_id, p_now at time zone s.tz as t from public.push_subs s order by s.user_id, s.created_at desc
  ), x as (
    select u.user_id, r.id, r.data, u.t, to_char(u.t, 'YYYY-MM-DD') as today, case r.data->>'kind' when 'habit' then r.data->>'remind' else r.data->>'time' end as at,
      extract(dow from u.t)::int as dow, extract(day from u.t)::int as dom, extract(day from u.t + interval '1 day')::int = 1 as last
    from u join public.records r on r.user_id = u.user_id
    where r.data->>'kind' in ('habit', 'todo') and r.data->'deleted' is distinct from 'true' and r.data->'archived' is distinct from 'true'
  )
  select x.user_id, x.id || '@' || x.at, x.today, left(coalesce(x.data->>'title', x.data->>'name', 'Lembrete'), 80),
    case x.data->>'kind' when 'todo' then 'Sua tarefa de agora' else 'Hora do seu hábito' end, '#/hoje'
  from x
  where x.at between to_char(greatest(x.t - interval '5 minutes', date_trunc('day', x.t)), 'HH24:MI') and to_char(x.t, 'HH24:MI')
    and case x.data->>'kind' when 'todo' then x.data->>'date' = x.today and x.data->'done' is distinct from 'true'
    else x.data->>'start' <= x.today and x.data->>'type' <> 'quit'
      and (x.data->>'sched' is distinct from 'days' or x.data->>'period' in ('week', 'month') or x.data->'days' @> to_jsonb(x.dow))
      and (x.data->>'sched' is distinct from 'mdays' or x.data->>'period' in ('week', 'month') or x.data->'mdays' @> to_jsonb(x.dom)
        or (x.last and exists (select 1 from generate_series(x.dom, 31) d where x.data->'mdays' @> to_jsonb(d))))
      and public.push_gap(x.data, x.today)
      and not exists (select 1 from public.records l where l.user_id = x.user_id and l.id = 'log:off:' || x.today and l.data->'deleted' is distinct from 'true')
      and (x.data->>'goal' = 'neg' or x.data->>'period' in ('week', 'month') or coalesce((select sum(case when x.data->>'type' in ('mood', 'weight') then 1 else public.push_num(l.data->'value') end) from public.records l
        where l.user_id = x.user_id and l.id like 'log:%' and l.data->>'habitId' = x.id and l.data->>'date' = x.today and l.data->'deleted' is distinct from 'true'), 0) < coalesce(public.push_num(x.data->'target'), 1))
      and (x.data->>'type' <> 'journal' or not exists (select 1 from public.records e where e.user_id = x.user_id and e.data->>'kind' = 'entry' and e.data->>'habitId' = x.id and e.data->>'date' = x.today and e.data->'deleted' is distinct from 'true'))
    end;
$$;

create or replace function public.push_tick() returns void
language plpgsql security definer set search_path = '' as $$
declare d record;
begin
  for d in select * from public.push_due(now()) loop
    insert into public.push_sent (user_id, key, day) values (d.user_id, d.key, d.day) on conflict do nothing;
    if found then perform public.push_send(d.user_id, jsonb_build_object('title', d.title, 'body', d.body, 'url', d.url, 'tag', d.key)); end if;
  end loop;
  delete from public.push_sent where day < to_char(now() - interval '3 days', 'YYYY-MM-DD');
  delete from cron.job_run_details where end_time < now() - interval '2 days';
end $$;

-- Reação no grupo também avisa. Falha no aviso não impede a reação.
create or replace function public.push_cheer() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.push_send(new.to_id, (select jsonb_build_object('title', p.name || ' ' || new.emoji, 'tag', 'cheer:' || new.team_id || new.from_id || new.emoji, 'url', '#/grupo/' || t.id,
    'body', case when new.msg <> '' then '“' || new.msg || '”' else case new.emoji when '👉' then 'Cutucou você' when '👏' then 'Mandou parabéns' when '🔥' then 'Disse que você está voando' when '💪' then 'Mandou força' else 'Reagiu a você' end end || ' em ' || t.name)
    from public.profiles p, public.teams t where p.user_id = new.from_id and t.id = new.team_id));
  return null;
exception when others then return null;
end $$;
drop trigger if exists push_cheer on public.cheers;
create trigger push_cheer after insert on public.cheers for each row execute function public.push_cheer();

revoke all on function public.push_key(), public.save_sub(text, text, text, text), public.delete_sub(text), public.push_test(), public.push_call(jsonb), public.push_send(uuid, jsonb),
  public.push_num(jsonb), public.push_gap(jsonb, text), public.push_due(timestamptz), public.push_tick(), public.push_cheer() from public, anon, authenticated;
grant execute on function public.push_key(), public.save_sub(text, text, text, text), public.delete_sub(text), public.push_test() to authenticated;

-- Cria as chaves na primeira vez e confere os lembretes a cada minuto.
select public.push_call('{"init": true}');
select cron.schedule('lembretes', '* * * * *', 'select public.push_tick()');
notify pgrst, 'reload schema';
