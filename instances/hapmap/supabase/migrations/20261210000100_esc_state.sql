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
