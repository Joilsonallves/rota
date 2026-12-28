-- ROTA: esquema do Supabase (projeto juklxddeivpvirmleeni). Já aplicado como a migração "rota_schema_inicial".
-- Guarde este arquivo: com ele o banco pode ser recriado em qualquer projeto novo.
create table public.app_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  version integer not null default 1,
  updated_at timestamptz not null default now()
);
alter table public.app_state enable row level security;
create policy app_state_select on public.app_state for select to authenticated using (user_id = (select auth.uid()));
create policy app_state_insert on public.app_state for insert to authenticated with check (user_id = (select auth.uid()));
create policy app_state_update on public.app_state for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create table public.missoes_xp (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  k text not null, p text not null, xp integer not null,
  em timestamptz not null default now(),
  unique (user_id, k, p)
);
alter table public.missoes_xp enable row level security;
create policy missoes_xp_select on public.missoes_xp for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.excluir_minha_conta() returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'não autenticado'; end if;
  delete from auth.users where id = auth.uid();
end $$;

-- ATENÇÃO: o arquivo original supabase-fase3.sql se perdeu; as regras de missões abaixo são uma recriação.
create or replace function public.verificar_missoes() returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  d jsonb; mov jsonb; lg jsonb; mt jsonb;
  hoje date := (now() at time zone 'America/Bahia')::date;
  hj text; sm text;
  cat jsonb; m jsonb; per text; prog numeric; alvo numeric;
  novas text[] := '{}'; xpt integer; hist jsonb; ins integer;
begin
  if v_uid is null then raise exception 'não autenticado'; end if;
  hj := hoje::text; sm := date_trunc('week', hoje)::date::text;
  select data into d from app_state where user_id = v_uid;
  d := coalesce(d, '{}'::jsonb);
  mov := coalesce(d->'mov', '[]'::jsonb);
  lg := coalesce(d->'log', '[]'::jsonb);
  mt := coalesce(d->'metas', '[]'::jsonb);
  cat := jsonb_build_array(
    jsonb_build_object('k','reg_dia','nome','Registrar o dia','icone','🧾','tipo','Diária','xp',10,'dica','Registre um ganho ou uma despesa de hoje','dif','Fácil','alvo',1),
    jsonb_build_object('k','guardar_dia','nome','Guardar hoje','icone','💰','tipo','Diária','xp',15,'dica','Reserve qualquer valor para uma meta hoje','dif','Fácil','alvo',1),
    jsonb_build_object('k','reg_semana','nome','Constância na semana','icone','📅','tipo','Semanal','xp',40,'dica','Registre movimentos em 5 dias diferentes da semana','dif','Médio','alvo',5),
    jsonb_build_object('k','guardar_semana','nome','Desafio semanal','icone','🐷','tipo','Semanal','xp',50,'dica','Guarde o valor do seu desafio semanal nas metas','dif','Médio','alvo',coalesce(nullif(d->'cfg'->>'des','')::numeric, 30)),
    jsonb_build_object('k','primeira_meta','nome','Primeira meta','icone','🎯','tipo','Especial','xp',20,'dica','Crie sua primeira meta','dif','Fácil','alvo',1),
    jsonb_build_object('k','primeiro_guardado','nome','Primeira reserva','icone','🪙','tipo','Especial','xp',30,'dica','Reserve um valor em uma meta pela primeira vez','dif','Fácil','alvo',1),
    jsonb_build_object('k','meta_concluida','nome','Meta concluída','icone','🏆','tipo','Especial','xp',100,'dica','Complete uma meta','dif','Difícil','alvo',1)
  );
  for m in select * from jsonb_array_elements(cat) loop
    alvo := (m->>'alvo')::numeric;
    case m->>'k'
      when 'reg_dia' then
        select count(*) into prog from jsonb_array_elements(mov) e where e->>'d' = hj; per := hj;
      when 'guardar_dia' then
        select count(*) into prog from jsonb_array_elements(lg) e where e->>'d' = hj and coalesce(nullif(e->>'v','')::numeric,0) > 0; per := hj;
      when 'reg_semana' then
        select count(distinct e->>'d') into prog from jsonb_array_elements(mov) e where e->>'d' >= sm and e->>'d' <= hj; per := sm;
      when 'guardar_semana' then
        select coalesce(sum(coalesce(nullif(e->>'v','')::numeric,0)),0) into prog from jsonb_array_elements(lg) e where e->>'d' >= sm and e->>'d' <= hj; per := sm;
      when 'primeira_meta' then
        select jsonb_array_length(mt) into prog; per := 'unico';
      when 'primeiro_guardado' then
        select count(*) into prog from jsonb_array_elements(lg) e where coalesce(nullif(e->>'v','')::numeric,0) > 0; per := 'unico';
      when 'meta_concluida' then
        select count(*) into prog from jsonb_array_elements(mt) e
         where coalesce((e->>'done')::boolean,false) or (coalesce(nullif(e->>'v','')::numeric,0) > 0 and coalesce(nullif(e->>'g','')::numeric,0) >= coalesce(nullif(e->>'v','')::numeric,0)); per := 'unico';
    end case;
    if prog >= alvo then
      insert into missoes_xp(user_id,k,p,xp) values (v_uid, m->>'k', per, (m->>'xp')::int) on conflict do nothing;
      get diagnostics ins = row_count;
      if ins > 0 then novas := novas || (m->>'k'); end if;
    end if;
    cat := jsonb_set(cat, array[(select ordinality-1 from jsonb_array_elements(cat) with ordinality t(x,ordinality) where x->>'k' = m->>'k')::text], m || jsonb_build_object('prog', prog, 'periodo', per));
  end loop;
  select coalesce(sum(xp),0) into xpt from missoes_xp where user_id = v_uid;
  select coalesce(jsonb_agg(jsonb_build_object('k',k,'p',p,'xp',xp,'em',em) order by em desc), '[]'::jsonb) into hist
    from (select * from missoes_xp where user_id = v_uid order by em desc limit 200) h;
  return jsonb_build_object('xp', xpt, 'missoes', cat, 'hist', hist, 'novas', to_jsonb(novas));
end $$;

revoke all on function public.excluir_minha_conta() from public, anon;
revoke all on function public.verificar_missoes() from public, anon;
grant execute on function public.excluir_minha_conta() to authenticated;
grant execute on function public.verificar_missoes() to authenticated;

-- Permissões da API (sem elas o app recebe "permission denied for table app_state"). Aplicada como "rota_grants_api".
grant usage on schema public to authenticated;
grant select, insert, update on public.app_state to authenticated;
grant select on public.missoes_xp to authenticated;
