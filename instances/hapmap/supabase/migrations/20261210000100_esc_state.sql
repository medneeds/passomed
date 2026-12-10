-- Escalas (MedNeeds) no HapMap: guarda compacta, uma linha por setor para o que é permanente
-- (key = 'config': equipe, turnos, padrão de duas semanas, ausências, regras) e uma por mês
-- (key = 'AAAA-MM': plantões, versões, ciência, auditoria).
create table if not exists public.esc_state (
  hospital_unit_id uuid not null references public.hospital_units(id) on delete cascade,
  department text not null,
  key text not null,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid(),
  primary key (hospital_unit_id, department, key)
);

alter table public.esc_state enable row level security;

-- Leitura: qualquer usuário autenticado (a escala publicada é da equipe).
drop policy if exists "esc_state leitura" on public.esc_state;
create policy "esc_state leitura" on public.esc_state for select to authenticated using (true);

-- Escrita: só administradores, enquanto os papéis de escalista não existem.
drop policy if exists "esc_state escrita" on public.esc_state;
create policy "esc_state escrita" on public.esc_state for all to authenticated
  using (exists (select 1 from public.user_roles r where r.user_id = auth.uid() and r.role::text = 'admin'))
  with check (exists (select 1 from public.user_roles r where r.user_id = auth.uid() and r.role::text = 'admin'));

-- Senhas do ambiente de Escalas (gestão e profissional), por unidade. Só o resumo cifrado é guardado.
create table if not exists public.esc_access (
  hospital_unit_id uuid not null references public.hospital_units(id) on delete cascade,
  kind text not null check (kind in ('gestao', 'profissional')),
  pass_hash text not null,
  updated_at timestamptz not null default now(),
  primary key (hospital_unit_id, kind)
);
alter table public.esc_access enable row level security;
-- Sem políticas: ninguém lê nem escreve direto; só pelas funções abaixo.

create or replace function public.esc_set_password(p_unit uuid, p_kind text, p_password text)
returns void language plpgsql security definer set search_path = public, extensions as $$
begin
  if not exists (select 1 from public.user_roles r where r.user_id = auth.uid() and r.role::text = 'admin') then
    raise exception 'Só administradores definem a senha das escalas.';
  end if;
  if length(coalesce(p_password, '')) < 4 then raise exception 'Senha muito curta.'; end if;
  insert into public.esc_access (hospital_unit_id, kind, pass_hash)
  values (p_unit, p_kind, crypt(p_password, gen_salt('bf')))
  on conflict (hospital_unit_id, kind) do update set pass_hash = excluded.pass_hash, updated_at = now();
end $$;

-- Devolve 'ok', 'errada' ou 'sem_senha' (ainda não definida para a unidade).
create or replace function public.esc_unlock(p_unit uuid, p_kind text, p_password text)
returns text language plpgsql security definer set search_path = public, extensions as $$
declare h text;
begin
  select pass_hash into h from public.esc_access where hospital_unit_id = p_unit and kind = p_kind;
  if h is null then return 'sem_senha'; end if;
  if crypt(coalesce(p_password, ''), h) = h then return 'ok'; end if;
  perform pg_sleep(0.6);
  return 'errada';
end $$;

revoke all on function public.esc_set_password(uuid, text, text) from public, anon;
revoke all on function public.esc_unlock(uuid, text, text) from public, anon;
grant execute on function public.esc_set_password(uuid, text, text) to authenticated;
grant execute on function public.esc_unlock(uuid, text, text) to authenticated;
