-- Testa os lembretes com duas pessoas fictícias. Termina sempre com um erro de propósito, que desfaz tudo: "TUDO CERTO" quer dizer que passou.
do $test$
declare
  a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); bad text := ''; n int; k text;
  z timestamptz := '2026-12-13 11:02:30+00'; -- domingo, 8h02 em São Paulo
  habit jsonb := '{"kind":"habit","type":"count","goal":"pos","target":2,"period":"day","sched":"every","start":"2026-12-01","remind":"08:00"}';
begin
  insert into auth.users (id) values (a), (b);
  perform set_config('request.jwt.claims', json_build_object('sub', a)::text, true);
  execute 'set local role authenticated';
  begin perform public.save_sub('https://evil.com/x', repeat('a', 87), repeat('a', 22), 'America/Sao_Paulo'); bad := bad || ' endereco-estranho'; exception when check_violation then null; end;
  perform public.save_sub('https://fcm.googleapis.com/fcm/send/teste' || a, repeat('a', 87), repeat('a', 22), 'America/Sao_Paulo');
  begin perform 1 from public.push_subs; bad := bad || ' aparelhos-abertos'; exception when insufficient_privilege then null; end;
  begin perform secret from public.push_config; bad := bad || ' segredo-aberto'; exception when insufficient_privilege then null; end;
  begin perform public.push_call('{}'); bad := bad || ' envio-aberto'; exception when insufficient_privilege then null; end;
  begin perform public.push_tick(); bad := bad || ' rotina-aberta'; exception when insufficient_privilege then null; end;
  perform public.push_test();
  begin perform public.push_test(); bad := bad || ' teste-sem-limite'; exception when raise_exception then null; end;
  execute 'reset role';
  delete from public.push_sent where user_id = a;

  insert into public.records (user_id, id, data, updated_at)
  select a, i, d || jsonb_build_object('id', i), 1 from (values
    ('sim', habit || '{"name":"sim"}'), ('cedo', habit || '{"remind":"07:50"}'), ('tarde', habit || '{"remind":"08:03"}'), ('sem', habit - 'remind'),
    ('domingo', habit || '{"sched":"days","days":[0]}'), ('segunda', habit || '{"sched":"days","days":[1]}'), ('dia13', habit || '{"sched":"mdays","mdays":[13]}'), ('dia31', habit || '{"sched":"mdays","mdays":[31]}'),
    ('quinze-sim', habit || '{"sched":"gap","gap":15,"since":"2026-11-28"}'), ('quinze-nao', habit || '{"sched":"gap","gap":15,"since":"2026-11-29"}'), ('quinze-torto', habit || '{"sched":"gap","gap":"x","since":"abc"}'),
    ('metade', habit), ('feito', habit), ('humor', habit || '{"type":"mood","target":1}'), ('arquivado', habit || '{"archived":true}'), ('apagado', habit || '{"deleted":true}'), ('futuro', habit || '{"start":"2027-01-01"}'), ('estranho', habit || '{"remind":{"x":1},"target":"abc"}'),
    ('log:metade:1', '{"kind":"log","habitId":"metade","date":"2026-12-13","value":1}'::jsonb), ('log:feito:1', '{"kind":"log","habitId":"feito","date":"2026-12-13","value":2}'), ('log:humor:1', '{"kind":"log","habitId":"humor","date":"2026-12-13","value":0}'),
    ('tarefa', '{"kind":"todo","title":"tarefa","date":"2026-12-13","time":"08:02"}'), ('tarefa-feita', '{"kind":"todo","date":"2026-12-13","time":"08:02","done":true}'), ('tarefa-ontem', '{"kind":"todo","date":"2026-12-12","time":"08:02"}')) v(i, d);
  insert into public.records (user_id, id, data, updated_at) values (b, 'sem-aparelho', habit, 1);

  select string_agg(split_part(key, '@', 1), ',' order by key) into k from public.push_due(z);
  if k is distinct from 'dia13,domingo,metade,quinze-sim,quinze-torto,sim,tarefa' then bad := bad || ' lista=' || coalesce(k, 'vazia'); end if;
  select string_agg(split_part(key, '@', 1), ',' order by key) into k from public.push_due('2027-02-28 11:02:00+00') where key like 'dia31%';
  if k is distinct from 'dia31' then bad := bad || ' ultimo-dia-do-mes'; end if;
  insert into public.records (user_id, id, data, updated_at) values (a, 'log:off:2026-12-13', '{"kind":"log","habitId":"off","date":"2026-12-13","value":1}', 1);
  select string_agg(split_part(key, '@', 1), ',') into k from public.push_due(z);
  if k is distinct from 'tarefa' then bad := bad || ' folga=' || coalesce(k, 'vazia'); end if;

  -- O mesmo aviso não sai duas vezes.
  insert into public.records (user_id, id, data, updated_at) values (a, 'agora', '{"kind":"todo","title":"agora"}'::jsonb || jsonb_build_object('date', to_char(now() at time zone 'America/Sao_Paulo', 'YYYY-MM-DD'), 'time', to_char(now() at time zone 'America/Sao_Paulo', 'HH24:MI')), 1);
  perform public.push_tick(); perform public.push_tick();
  select count(*) into n from public.push_sent where user_id = a;
  if n <> 1 then bad := bad || ' enviados=' || n; end if;

  perform public.delete_sub('https://fcm.googleapis.com/fcm/send/teste' || a);
  if exists (select 1 from public.push_subs where user_id = a) then bad := bad || ' aparelho-nao-sai'; end if;
  raise exception 'RESULTADO: %', case when bad = '' then 'TUDO CERTO' else 'FALHOU:' || bad end;
end $test$;
