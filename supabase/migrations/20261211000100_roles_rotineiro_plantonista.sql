-- Papéis novos: médico rotineiro e médico plantonista.
-- Valores de enum só podem ser usados depois do commit; as regras ficam na migração seguinte.
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'rotineiro';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'plantonista';
