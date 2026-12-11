-- Rotineiro e plantonista têm as mesmas permissões do líder ('medico'): toda regra que pergunta
-- has_role(…, 'medico') — políticas e funções de movimentação, notas e alocação — passa a valer
-- para eles, sem reescrever cada uma. Comparação por texto para não depender do enum recém-criado.
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND (role = _role OR (_role::text = 'medico' AND role::text IN ('rotineiro', 'plantonista')))
  )
$$;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;
