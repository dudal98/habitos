-- Testa as regras de amigos e grupos com três pessoas fictícias.
-- Termina sempre com um erro de propósito, que desfaz tudo: "TUDO CERTO" quer dizer que passou.
do $test$
declare
  a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); c uuid := gen_random_uuid();
  t uuid; s jsonb; code_b text; bad text := '';
begin
  insert into auth.users (id) values (a), (b), (c);
  execute 'set local role authenticated';

  perform set_config('request.jwt.claims', json_build_object('sub', b)::text, true);
  perform public.set_name('Bia');
  code_b := public.social_state()->'me'->>'code';
  perform set_config('request.jwt.claims', json_build_object('sub', c)::text, true);
  perform public.set_name('Caio');
  perform set_config('request.jwt.claims', json_build_object('sub', a)::text, true);
  perform public.set_name('Ana');

  -- As tabelas não abrem direto.
  begin perform 1 from public.profiles; bad := bad || ' tabela-aberta'; exception when insufficient_privilege then null; end;
  begin perform 1 from public.team_progress; bad := bad || ' progresso-aberto'; exception when insufficient_privilege then null; end;

  -- Pedido pendente não vale como amizade; quem pediu não aceita o próprio pedido.
  perform public.add_friend(left(code_b, 5) || '-' || lower(substr(code_b, 6)));
  perform public.accept_friend(b);
  if (public.social_state()->'friends'->0->>'accepted')::boolean then bad := bad || ' aceitou-o-proprio-pedido'; end if;
  t := public.save_team('{"name":"Teste","color":"#9fa8da","mode":"sum","target":100,"unit":"km","period":"month","start":"2026-01-01","end":""}');
  begin perform public.invite_team(t, b); bad := bad || ' convidou-sem-amizade'; exception when raise_exception then null; end;
  perform public.set_progress(t, current_date, 5);

  perform set_config('request.jwt.claims', json_build_object('sub', b)::text, true);
  perform public.accept_friend(a);
  perform set_config('request.jwt.claims', json_build_object('sub', a)::text, true);
  perform public.invite_team(t, b);
  begin perform public.invite_team(t, c); bad := bad || ' convidou-estranho'; exception when raise_exception then null; end;

  -- Convidada ainda não vê nem registra.
  perform set_config('request.jwt.claims', json_build_object('sub', b)::text, true);
  s := public.social_state();
  if s->'teams'->0->'members' <> '[]' then bad := bad || ' convidado-ve-membros'; end if;
  begin perform public.set_progress(t, current_date, 5); bad := bad || ' convidado-registra'; exception when raise_exception then null; end;
  perform public.join_team(t);
  perform public.set_progress(t, current_date, 7);
  if jsonb_array_length(public.social_state()->'teams'->0->'members') <> 2 then bad := bad || ' membro-nao-ve-grupo'; end if;
  begin perform public.save_team(jsonb_build_object('id', t, 'name', 'x', 'color', '#9fa8da', 'target', 1)); bad := bad || ' membro-edita'; exception when raise_exception then null; end;
  begin perform public.leave_team(t, a); bad := bad || ' membro-remove-dono'; exception when raise_exception then null; end;
  perform public.delete_team(t);
  if jsonb_array_length(public.social_state()->'teams') <> 1 then bad := bad || ' membro-apagou-grupo'; end if;

  -- Estranho não vê, não entra e não mexe.
  perform set_config('request.jwt.claims', json_build_object('sub', c)::text, true);
  perform public.join_team(t);
  perform public.delete_team(t);
  begin perform public.set_progress(t, current_date, 9); bad := bad || ' estranho-registra'; exception when raise_exception then null; end;
  begin perform public.leave_team(t, b); bad := bad || ' estranho-remove'; exception when raise_exception then null; end;
  s := public.social_state();
  if s->'teams' <> '[]' or s->'friends' <> '[]' then bad := bad || ' estranho-ve'; end if;

  -- Sem login, nada roda.
  execute 'set local role anon';
  begin perform public.social_state(); bad := bad || ' anonimo-entra'; exception when insufficient_privilege then null; end;

  -- Quem sai leva o próprio progresso embora.
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', b)::text, true);
  perform public.leave_team(t, b);
  perform set_config('request.jwt.claims', json_build_object('sub', a)::text, true);
  if jsonb_array_length(public.social_state()->'teams'->0->'members') <> 1 then bad := bad || ' saida-falhou'; end if;

  raise exception 'RESULTADO: %', case when bad = '' then 'TUDO CERTO' else 'FALHOU:' || bad end;
end $test$;
