-- Amigos e grupos de metas. Rode depois de schema.sql. Pode rodar mais de uma vez.
-- As tabelas não são acessíveis direto pelo app: tudo passa pelas funções abaixo, que conferem quem está pedindo.

create table if not exists public.profiles (
  user_id uuid primary key references auth.users on delete cascade,
  name    text not null check (length(btrim(name)) between 1 and 40),
  code    text not null unique default upper(left(md5(gen_random_uuid()::text), 10))
);

-- Foto de perfil: um JPEG pequeno, já reduzido pelo app.
alter table public.profiles add column if not exists photo text
  check (length(photo) <= 40000 and photo ~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$');

-- Quantidade de medalhas, para o ranking dos amigos.
alter table public.profiles add column if not exists medals int not null default 0 check (medals between 0 and 100000);

create table if not exists public.friendships (
  requester uuid not null references public.profiles on delete cascade,
  addressee uuid not null references public.profiles on delete cascade,
  accepted  boolean not null default false,
  primary key (requester, addressee),
  check (requester <> addressee)
);
create unique index if not exists friendships_pair on public.friendships (least(requester, addressee), greatest(requester, addressee));
create index if not exists friendships_addressee on public.friendships (addressee);

create table if not exists public.teams (
  id         uuid primary key default gen_random_uuid(),
  owner      uuid not null references public.profiles on delete cascade,
  name       text not null check (length(btrim(name)) between 1 and 40),
  color      text not null check (color ~ '^#[0-9a-f]{6}$'),
  mode       text not null check (mode in ('sum', 'each')),
  target     numeric not null check (target > 0 and target <= 100000000),
  unit       text not null check (length(unit) between 1 and 20),
  period     text not null check (period in ('day', 'week', 'month', 'total')),
  start_on   date not null,
  end_on     date check (end_on >= start_on),
  created_at timestamptz not null default now(),
  check (period <> 'total' or end_on is not null)
);
create index if not exists teams_owner on public.teams (owner);

create table if not exists public.team_members (
  team_id uuid not null references public.teams on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  joined  boolean not null default false,
  primary key (team_id, user_id)
);
-- Desde quando a pessoa participa: a sequência do grupo só cobra os períodos inteiros dela.
alter table public.team_members add column if not exists since date;
create index if not exists team_members_user on public.team_members (user_id);

create table if not exists public.team_progress (
  team_id uuid not null,
  user_id uuid not null,
  day     date not null,
  value   numeric not null check (value > 0 and value <= 10000000),
  primary key (team_id, user_id, day),
  foreign key (team_id, user_id) references public.team_members on delete cascade
);

-- Reações entre membros do grupo. 👉 é a cutucada.
create table if not exists public.cheers (
  team_id    uuid not null,
  from_id    uuid not null,
  to_id      uuid not null check (to_id <> from_id),
  day        date not null default (now() at time zone 'America/Sao_Paulo')::date,
  emoji      text not null,
  seen       boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (team_id, from_id, to_id, day, emoji),
  foreign key (team_id, from_id) references public.team_members on delete cascade,
  foreign key (team_id, to_id) references public.team_members on delete cascade
);
-- Qualquer emoji, mas só emoji.
alter table public.cheers drop constraint if exists cheers_emoji_check;
alter table public.cheers add constraint cheers_emoji_check check (emoji ~ '^[‍⃣←-⯿〰〽㊗㊙️\U0001f000-\U0001faff\U000e0020-\U000e007f]{1,16}$');
-- Mensagem curta de quem criou a própria reação.
alter table public.cheers add column if not exists msg text not null default '' check (length(msg) <= 40);
create index if not exists cheers_to on public.cheers (to_id) where not seen;

update public.team_members m set since = coalesce((select min(day) from public.team_progress g where g.team_id = m.team_id and g.user_id = m.user_id), (now() at time zone 'America/Sao_Paulo')::date) where joined and since is null;
alter table public.cheers enable row level security;
revoke all on public.cheers from public, anon, authenticated;
alter table public.profiles enable row level security;
alter table public.friendships enable row level security;
alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.team_progress enable row level security;
revoke all on public.profiles, public.friendships, public.teams, public.team_members, public.team_progress from public, anon, authenticated;

-- De quem a pessoa pode ver a foto: dela mesma, dos amigos, de quem pediu amizade a ela e de quem participa do mesmo grupo.
create or replace function public.photo_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select auth.uid()
  union select addressee from public.friendships where requester = auth.uid() and accepted
  union select requester from public.friendships where addressee = auth.uid()
  union select x.user_id from public.team_members m join public.team_members x on x.team_id = m.team_id and x.joined
    where m.user_id = auth.uid() and m.joined;
$$;

create or replace function public.get_photos(p_ids uuid[]) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(user_id, photo), '{}') from public.profiles
  where photo is not null and user_id = any(p_ids) and user_id in (select public.photo_ids());
$$;

-- Nulo remove a foto.
create or replace function public.set_photo(p_photo text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_photo is not null and (length(p_photo) > 40000 or p_photo !~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$') then raise exception 'Não foi possível usar essa foto.'; end if;
  update public.profiles set photo = p_photo where user_id = auth.uid();
  if not found then raise exception 'Escolha seu nome primeiro.'; end if;
end $$;

-- Tudo o que a pessoa pode ver. Convidado que ainda não aceitou não vê membros nem progresso.
create or replace function public.social_state() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'me', (select jsonb_build_object('id', p.user_id, 'name', p.name, 'code', p.code, 'medals', p.medals) from public.profiles p where p.user_id = auth.uid()),
    -- Só a versão de cada foto; o app baixa as que mudaram com get_photos.
    'photos', coalesce((select jsonb_object_agg(user_id, left(md5(photo), 8)) from public.profiles where photo is not null and user_id in (select public.photo_ids())), '{}'),
    'cheers', coalesce((
      select jsonb_agg(jsonb_build_object('team', t.id, 'teamName', t.name, 'from', p.user_id, 'name', p.name, 'emoji', c.emoji, 'msg', c.msg, 'day', c.day) order by c.created_at desc)
      from public.cheers c join public.teams t on t.id = c.team_id join public.profiles p on p.user_id = c.from_id
      where c.to_id = auth.uid() and not c.seen and c.created_at > now() - interval '14 days'), '[]'),
    'cheered', coalesce((
      select jsonb_agg(jsonb_build_object('team', c.team_id, 'to', c.to_id, 'emoji', c.emoji)) from public.cheers c
      where c.from_id = auth.uid() and c.day = (now() at time zone 'America/Sao_Paulo')::date), '[]'),
    'friends', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.user_id, 'name', p.name, 'accepted', f.accepted, 'mine', f.requester = auth.uid(), 'medals', case when f.accepted then p.medals end) order by lower(p.name))
      from public.friendships f
      join public.profiles p on p.user_id = case when f.requester = auth.uid() then f.addressee else f.requester end
      where auth.uid() in (f.requester, f.addressee)), '[]'),
    'teams', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', t.id, 'name', t.name, 'color', t.color, 'mode', t.mode, 'target', t.target, 'unit', t.unit, 'period', t.period,
        'start', t.start_on, 'end', t.end_on, 'owner', t.owner, 'ownerName', o.name, 'joined', m.joined,
        'members', case when not m.joined then '[]'::jsonb else (
          select jsonb_agg(jsonb_build_object('id', x.user_id, 'name', xp.name, 'joined', x.joined, 'since', x.since, 'progress', coalesce((
            select jsonb_object_agg(g.day::text, g.value) from public.team_progress g
            where g.team_id = x.team_id and g.user_id = x.user_id and (t.period = 'total' or g.day >= current_date - 400)), '{}')))
          from public.team_members x join public.profiles xp on xp.user_id = x.user_id
          where x.team_id = t.id and (x.joined or t.owner = auth.uid())) end
      ) order by t.created_at)
      from public.team_members m
      join public.teams t on t.id = m.team_id
      join public.profiles o on o.user_id = t.owner
      where m.user_id = auth.uid()), '[]'));
$$;

create or replace function public.set_name(p_name text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.'; end if;
  if length(btrim(coalesce(p_name, ''))) not between 1 and 40 then raise exception 'Use um nome de 1 a 40 letras.'; end if;
  insert into public.profiles (user_id, name) values (auth.uid(), btrim(p_name))
  on conflict (user_id) do update set name = excluded.name;
end $$;

create or replace function public.add_friend(p_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_other uuid; v_f public.friendships;
begin
  if not exists (select 1 from public.profiles where user_id = auth.uid()) then raise exception 'Escolha seu nome primeiro.'; end if;
  select user_id into v_other from public.profiles where code = upper(regexp_replace(coalesce(p_code, ''), '[^0-9A-Za-z]', '', 'g'));
  if v_other is null then raise exception 'Código não encontrado.'; end if;
  if v_other = auth.uid() then raise exception 'Esse é o seu próprio código.'; end if;
  select * into v_f from public.friendships
  where (requester = auth.uid() and addressee = v_other) or (requester = v_other and addressee = auth.uid());
  if found then
    if v_f.accepted then raise exception 'Vocês já são amigos.'; end if;
    if v_f.requester = auth.uid() then raise exception 'Você já enviou esse pedido.'; end if;
    update public.friendships set accepted = true where requester = v_other and addressee = auth.uid();
    return;
  end if;
  if (select count(*) from public.friendships where requester = auth.uid() and not accepted) >= 50 then raise exception 'Há pedidos demais sem resposta.'; end if;
  insert into public.friendships (requester, addressee) values (auth.uid(), v_other) on conflict do nothing;
end $$;

create or replace function public.accept_friend(p_user uuid) returns void
language sql security definer set search_path = '' as $$
  update public.friendships set accepted = true where requester = p_user and addressee = auth.uid();
$$;

-- Recusa, cancela ou desfaz a amizade.
create or replace function public.remove_friend(p_user uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.friendships
  where (requester = auth.uid() and addressee = p_user) or (requester = p_user and addressee = auth.uid());
$$;

create or replace function public.invite_team(p_team uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.teams where id = p_team and owner = auth.uid()) then raise exception 'Só quem criou o grupo pode convidar.'; end if;
  if not exists (select 1 from public.friendships where accepted
    and ((requester = auth.uid() and addressee = p_user) or (requester = p_user and addressee = auth.uid()))) then raise exception 'Só dá para convidar amigos.'; end if;
  if (select count(*) from public.team_members where team_id = p_team) >= 50 then raise exception 'O grupo chegou ao limite de 50 pessoas.'; end if;
  insert into public.team_members (team_id, user_id) values (p_team, p_user) on conflict do nothing;
end $$;

-- Cria (sem id) ou edita.
create or replace function public.save_team(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := nullif(p->>'id', '')::uuid; v_user text;
begin
  if not exists (select 1 from public.profiles where user_id = auth.uid()) then raise exception 'Escolha seu nome primeiro.'; end if;
  if v_id is not null then
    update public.teams set name = btrim(p->>'name'), color = lower(p->>'color'), target = (p->>'target')::numeric, end_on = nullif(p->>'end', '')::date,
      mode = p->>'mode', unit = p->>'unit', period = p->>'period', start_on = (p->>'start')::date
    where id = v_id and owner = auth.uid();
    if not found then raise exception 'Só quem criou o grupo pode editar.'; end if;
    return v_id;
  end if;
  if (select count(*) from public.teams where owner = auth.uid()) >= 30 then raise exception 'Você chegou ao limite de 30 grupos.'; end if;
  insert into public.teams (owner, name, color, mode, target, unit, period, start_on, end_on)
  values (auth.uid(), btrim(p->>'name'), lower(p->>'color'), p->>'mode', (p->>'target')::numeric, p->>'unit', p->>'period', (p->>'start')::date, nullif(p->>'end', '')::date)
  returning id into v_id;
  insert into public.team_members (team_id, user_id, joined, since) values (v_id, auth.uid(), true, (now() at time zone 'America/Sao_Paulo')::date);
  for v_user in select jsonb_array_elements_text(coalesce(p->'invite', '[]')) loop
    perform public.invite_team(v_id, v_user::uuid);
  end loop;
  return v_id;
end $$;

create or replace function public.join_team(p_team uuid) returns void
language sql security definer set search_path = '' as $$
  update public.team_members set joined = true, since = coalesce(since, (now() at time zone 'America/Sao_Paulo')::date) where team_id = p_team and user_id = auth.uid();
$$;

-- A própria pessoa sai ou recusa; quem criou pode remover outra pessoa.
create or replace function public.leave_team(p_team uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_owner uuid;
begin
  select owner into v_owner from public.teams where id = p_team;
  if v_owner is null or auth.uid() is null or (p_user <> auth.uid() and v_owner <> auth.uid()) then raise exception 'Você não pode fazer isso.'; end if;
  if p_user = v_owner then raise exception 'Quem criou o grupo só pode apagá-lo.'; end if;
  delete from public.team_members where team_id = p_team and user_id = p_user;
end $$;

create or replace function public.delete_team(p_team uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.teams where id = p_team and owner = auth.uid();
$$;

create or replace function public.set_progress(p_team uuid, p_day date, p_value numeric) returns void
language plpgsql security definer set search_path = '' as $$
declare v_t public.teams;
begin
  select t.* into v_t from public.teams t join public.team_members m on m.team_id = t.id
  where t.id = p_team and m.user_id = auth.uid() and m.joined;
  if not found then raise exception 'Você não participa desse grupo.'; end if;
  if p_day < v_t.start_on or p_day > coalesce(v_t.end_on, p_day) or p_day > current_date + 1 then raise exception 'Essa data está fora da meta do grupo.'; end if;
  if coalesce(p_value, 0) <= 0 then
    delete from public.team_progress where team_id = p_team and user_id = auth.uid() and day = p_day;
  else
    insert into public.team_progress (team_id, user_id, day, value) values (p_team, auth.uid(), p_day, p_value)
    on conflict (team_id, user_id, day) do update set value = excluded.value;
  end if;
end $$;

-- Uma reação de cada tipo por dia, só entre quem participa do grupo.
drop function if exists public.send_cheer(uuid, uuid, text);
create or replace function public.send_cheer(p_team uuid, p_to uuid, p_emoji text, p_msg text default '') returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_to = auth.uid() or (select count(*) from public.team_members where team_id = p_team and user_id in (auth.uid(), p_to) and joined) <> 2 then raise exception 'Só dá para reagir a quem está no mesmo grupo.'; end if;
  if coalesce(p_emoji, '') !~ '^[‍⃣←-⯿〰〽㊗㊙️\U0001f000-\U0001faff\U000e0020-\U000e007f]{1,16}$' then raise exception 'Escolha um emoji.'; end if;
  if (select count(*) from public.cheers where from_id = auth.uid() and to_id = p_to and created_at > now() - interval '1 day') >= 10 then raise exception 'Você já mandou 10 reações para essa pessoa hoje.'; end if;
  insert into public.cheers (team_id, from_id, to_id, emoji, msg) values (p_team, auth.uid(), p_to, p_emoji, left(btrim(regexp_replace(coalesce(p_msg, ''), '[[:cntrl:]]+', ' ', 'g')), 40)) on conflict do nothing;
end $$;

create or replace function public.see_cheers() returns void
language sql security definer set search_path = '' as $$
  update public.cheers set seen = true where to_id = auth.uid() and not seen;
$$;
create or replace function public.set_medals(p_medals int) returns void
language sql security definer set search_path = '' as $$
  update public.profiles set medals = least(greatest(coalesce(p_medals, 0), 0), 100000) where user_id = auth.uid();
$$;
revoke all on function public.set_medals(int) from public, anon;
grant execute on function public.set_medals(int) to authenticated;
revoke all on function public.send_cheer(uuid, uuid, text, text), public.see_cheers() from public, anon;
grant execute on function public.send_cheer(uuid, uuid, text, text), public.see_cheers() to authenticated;

revoke all on function public.photo_ids() from public, anon, authenticated;
revoke all on function public.get_photos(uuid[]), public.set_photo(text) from public, anon;
grant execute on function public.get_photos(uuid[]), public.set_photo(text) to authenticated;
revoke all on function public.social_state(), public.set_name(text), public.add_friend(text), public.accept_friend(uuid), public.remove_friend(uuid),
  public.invite_team(uuid, uuid), public.save_team(jsonb), public.join_team(uuid), public.leave_team(uuid, uuid), public.delete_team(uuid), public.set_progress(uuid, date, numeric) from public, anon;
grant execute on function public.social_state(), public.set_name(text), public.add_friend(text), public.accept_friend(uuid), public.remove_friend(uuid),
  public.invite_team(uuid, uuid), public.save_team(jsonb), public.join_team(uuid), public.leave_team(uuid, uuid), public.delete_team(uuid), public.set_progress(uuid, date, numeric) to authenticated;

notify pgrst, 'reload schema';
