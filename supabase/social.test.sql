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
  begin perform public.set_photo('data:image/jpeg;base64,AAAA'); bad := bad || ' foto-sem-perfil'; exception when raise_exception then null; end;
  perform public.set_name('Bia');
  perform public.set_photo('data:image/jpeg;base64,BBBB');
  begin perform public.set_photo('data:image/svg+xml;base64,AAAA'); bad := bad || ' foto-invalida'; exception when raise_exception then null; end;
  begin perform public.photo_ids(); bad := bad || ' funcao-interna-aberta'; exception when insufficient_privilege then null; end;
  code_b := public.social_state()->'me'->>'code';
  perform set_config('request.jwt.claims', json_build_object('sub', c)::text, true);
  perform public.set_name('Caio');
  perform set_config('request.jwt.claims', json_build_object('sub', a)::text, true);
  perform public.set_name('Ana');
  perform public.set_photo('data:image/jpeg;base64,AAAA');
  if public.get_photos(array[a, b]) <> jsonb_build_object(a, 'data:image/jpeg;base64,AAAA') then bad := bad || ' estranha-ve-foto'; end if;

  -- As tabelas não abrem direto.
  begin perform 1 from public.profiles; bad := bad || ' tabela-aberta'; exception when insufficient_privilege then null; end;
  begin perform 1 from public.team_progress; bad := bad || ' progresso-aberto'; exception when insufficient_privilege then null; end;

  -- Pedido pendente não vale como amizade; quem pediu não aceita o próprio pedido.
  perform public.add_friend(left(code_b, 5) || '-' || lower(substr(code_b, 6)));
  perform public.accept_friend(b);
  if public.get_photos(array[b]) <> '{}' then bad := bad || ' pedido-ja-ve-foto'; end if;
  perform public.set_medals(7);
  if public.social_state()->'me'->>'medals' <> '7' then bad := bad || ' medalhas'; end if;
  if (public.social_state()->'friends'->0->>'medals') is not null then bad := bad || ' pedido-ja-ve-medalhas'; end if;
  if (public.social_state()->'friends'->0->>'accepted')::boolean then bad := bad || ' aceitou-o-proprio-pedido'; end if;
  t := public.save_team('{"name":"Teste","color":"#9fa8da","mode":"sum","target":100,"unit":"km","period":"month","start":"2026-01-01","end":""}');
  begin perform public.invite_team(t, b); bad := bad || ' convidou-sem-amizade'; exception when raise_exception then null; end;
  perform public.set_progress(t, current_date, 5);
  perform public.save_team(jsonb_build_object('id', t, 'name', 'Teste 2', 'color', '#9fa8da', 'mode', 'each', 'target', 3, 'unit', 'vez', 'period', 'week', 'start', '2026-01-01', 'end', ''));
  s := public.social_state()->'teams'->0;
  if s->>'period' <> 'week' or s->>'unit' <> 'vez' or s->>'mode' <> 'each' then bad := bad || ' dono-nao-edita'; end if;

  perform set_config('request.jwt.claims', json_build_object('sub', b)::text, true);
  perform public.accept_friend(a);
  if public.social_state()->'friends'->0->>'medals' is distinct from '7' then bad := bad || ' ranking-do-amigo'; end if;
  if public.get_photos(array[a]) = '{}' or not (public.social_state()->'photos') ? a::text then bad := bad || ' amigo-nao-ve-foto'; end if;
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
  if exists (select 1 from jsonb_array_elements(public.social_state()->'teams'->0->'members') x where x->>'since' is null) then bad := bad || ' sem-data-de-entrada'; end if;
  perform public.send_cheer(t, a, '👏'); perform public.send_cheer(t, a, '👏');
  begin perform public.send_cheer(t, b, '👏'); bad := bad || ' reagiu-a-si'; exception when raise_exception then null; end;
  begin perform public.send_cheer(t, a, '<b>'); bad := bad || ' reacao-html'; exception when raise_exception then null; end;
  begin perform public.send_cheer(t, a, '👏oi'); bad := bad || ' reacao-texto'; exception when raise_exception then null; end;
  perform public.send_cheer(t, a, '👨‍👩‍👧‍👦'); perform public.send_cheer(t, a, '❤️'); perform public.send_cheer(t, a, '🦄', E' Bora
treinar ' || repeat('x', 60)); perform public.send_cheer(t, a, '🇧🇷');
  begin perform public.send_cheer(t, a, 'oi'); bad := bad || ' reacao-invalida'; exception when raise_exception then null; end;
  s := public.social_state();
  if jsonb_array_length(s->'cheered') <> 5 or s->'cheers' <> '[]' then bad := bad || ' reacao-enviada'; end if;
  perform public.see_cheers();
  perform set_config('request.jwt.claims', json_build_object('sub', a)::text, true);
  if not exists (select 1 from jsonb_array_elements(public.social_state()->'cheers') x where x->>'emoji' = '🦄' and x->>'msg' like 'Bora treinar xx%' and length(x->>'msg') = 40) or not exists (select 1 from jsonb_array_elements(public.social_state()->'cheers') x where x->>'emoji' = '👏' and x->>'msg' = '') then bad := bad || ' mensagem'; end if;
  if public.social_state()->'cheers'->0->>'name' is distinct from 'Bia' then bad := bad || ' reacao-nao-chega'; end if;
  perform public.see_cheers();
  if public.social_state()->'cheers' <> '[]' then bad := bad || ' reacao-nao-some'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', b)::text, true);
  begin perform public.save_team(jsonb_build_object('id', t, 'name', 'x', 'color', '#9fa8da', 'target', 1)); bad := bad || ' membro-edita'; exception when raise_exception then null; end;
  begin perform public.leave_team(t, a); bad := bad || ' membro-remove-dono'; exception when raise_exception then null; end;
  perform public.delete_team(t);
  if jsonb_array_length(public.social_state()->'teams') <> 1 then bad := bad || ' membro-apagou-grupo'; end if;

  -- Estranho não vê, não entra e não mexe.
  perform set_config('request.jwt.claims', json_build_object('sub', c)::text, true);
  perform public.join_team(t);
  perform public.delete_team(t);
  begin perform public.send_cheer(t, b, '👏'); bad := bad || ' estranho-reage'; exception when raise_exception then null; end;
  begin perform public.set_progress(t, current_date, 9); bad := bad || ' estranho-registra'; exception when raise_exception then null; end;
  begin perform public.leave_team(t, b); bad := bad || ' estranho-remove'; exception when raise_exception then null; end;
  s := public.social_state();
  if public.get_photos(array[a, b]) <> '{}' or s->'photos' <> '{}' then bad := bad || ' estranho-ve-foto'; end if;
  if s->'teams' <> '[]' or s->'friends' <> '[]' then bad := bad || ' estranho-ve'; end if;

  -- Sem login, nada roda.
  execute 'set local role anon';
  begin perform public.get_photos(array[a]); bad := bad || ' anonimo-ve-foto'; exception when insufficient_privilege then null; end;
  begin perform public.social_state(); bad := bad || ' anonimo-entra'; exception when insufficient_privilege then null; end;

  -- Quem sai leva o próprio progresso embora.
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', b)::text, true);
  perform public.leave_team(t, b);
  perform set_config('request.jwt.claims', json_build_object('sub', a)::text, true);
  if jsonb_array_length(public.social_state()->'teams'->0->'members') <> 1 then bad := bad || ' saida-falhou'; end if;

  raise exception 'RESULTADO: %', case when bad = '' then 'TUDO CERTO' else 'FALHOU:' || bad end;
end $test$;
