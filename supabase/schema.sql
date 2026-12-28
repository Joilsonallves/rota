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

-- Funções: excluir_minha_conta() e verificar_missoes(). Corpo completo na migração aplicada no Supabase
-- (consulte em Database > Migrations > rota_schema_inicial). Ambas agem só sobre auth.uid().
