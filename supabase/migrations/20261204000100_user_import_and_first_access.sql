-- Importação de usuários por planilha e primeiro acesso por link.
--
-- O coordenador (ou o operador da plataforma) importa a equipe; cada pessoa
-- recebe um link de primeiro acesso, confirma o CPF e define a própria senha.
-- Ninguém além da própria pessoa conhece a senha. Idempotente.

-- 1. Dados cadastrais que faltavam no perfil ---------------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS cpf text,
  ADD COLUMN IF NOT EXISTS birth_date date,
  ADD COLUMN IF NOT EXISTS crm_state text,
  ADD COLUMN IF NOT EXISTS contact_email text;

CREATE UNIQUE INDEX IF NOT EXISTS profiles_cpf_key ON public.profiles (cpf) WHERE cpf IS NOT NULL;

CREATE OR REPLACE FUNCTION public.is_valid_cpf(p_cpf text)
RETURNS boolean
LANGUAGE plpgsql IMMUTABLE
SET search_path TO 'public'
AS $$
DECLARE
  d text := regexp_replace(coalesce(p_cpf, ''), '\D', '', 'g');
  s integer; i integer; dv integer;
BEGIN
  IF length(d) <> 11 OR d = repeat(substr(d, 1, 1), 11) THEN RETURN false; END IF;
  s := 0;
  FOR i IN 1..9 LOOP s := s + substr(d, i, 1)::integer * (11 - i); END LOOP;
  dv := (s * 10) % 11; IF dv = 10 THEN dv := 0; END IF;
  IF dv <> substr(d, 10, 1)::integer THEN RETURN false; END IF;
  s := 0;
  FOR i IN 1..10 LOOP s := s + substr(d, i, 1)::integer * (12 - i); END LOOP;
  dv := (s * 10) % 11; IF dv = 10 THEN dv := 0; END IF;
  RETURN dv = substr(d, 11, 1)::integer;
END;
$$;

-- 2. Convites (cadastro importado, aguardando o primeiro acesso) --------------
CREATE TABLE IF NOT EXISTS public.user_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hospital_unit_id uuid NOT NULL REFERENCES public.hospital_units(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  birth_date date,
  contact_email text,
  phone text,
  crm text,
  crm_state text,
  cpf text NOT NULL,
  role public.app_role NOT NULL,
  departments text[] NOT NULL DEFAULT '{}',
  username text NOT NULL,
  token_hash text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'activated', 'cancelled', 'locked')),
  failed_attempts integer NOT NULL DEFAULT 0,
  expires_at timestamptz NOT NULL DEFAULT now() + interval '30 days',
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  activated_at timestamptz,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS user_invites_open_cpf_key ON public.user_invites (cpf) WHERE status IN ('pending', 'locked');
CREATE UNIQUE INDEX IF NOT EXISTS user_invites_open_username_key ON public.user_invites (lower(username)) WHERE status IN ('pending', 'locked');
CREATE INDEX IF NOT EXISTS user_invites_unit_idx ON public.user_invites (hospital_unit_id, status);
CREATE INDEX IF NOT EXISTS user_invites_token_idx ON public.user_invites (token_hash);

ALTER TABLE public.user_invites ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Coordenação vê os convites da unidade" ON public.user_invites;
CREATE POLICY "Coordenação vê os convites da unidade"
  ON public.user_invites FOR SELECT TO authenticated
  USING (public.is_unit_admin(auth.uid(), hospital_unit_id));
-- Sem políticas de escrita: tudo passa pelas funções abaixo.

-- 3. Funções de apoio ----------------------------------------------------------
CREATE OR REPLACE FUNCTION public._new_invite_token()
RETURNS text
LANGUAGE sql VOLATILE
SET search_path TO 'public', 'extensions'
AS $$
  SELECT translate(encode(extensions.gen_random_bytes(15), 'base64'), '+/=', '-_');
$$;

CREATE OR REPLACE FUNCTION public._invite_token_hash(p_token text)
RETURNS text
LANGUAGE sql IMMUTABLE
SET search_path TO 'public', 'extensions'
AS $$
  SELECT encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex');
$$;

-- nome.sobrenome sem acento; se já existe, acrescenta 2, 3...
CREATE OR REPLACE FUNCTION public._invite_username(p_full_name text)
RETURNS text
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO 'public', 'extensions'
AS $$
DECLARE
  parts text[];
  base text;
  candidate text;
  n integer := 1;
BEGIN
  parts := regexp_split_to_array(
    trim(regexp_replace(lower(extensions.unaccent(coalesce(p_full_name, ''))), '[^a-z ]', '', 'g')), '\s+');
  IF parts IS NULL OR array_length(parts, 1) IS NULL OR parts[1] = '' THEN RETURN NULL; END IF;
  base := parts[1];
  IF array_length(parts, 1) > 1 THEN base := base || '.' || parts[array_length(parts, 1)]; END IF;
  candidate := base;
  WHILE EXISTS (SELECT 1 FROM auth.users WHERE email = candidate || '@sistema.local')
     OR EXISTS (SELECT 1 FROM public.user_invites WHERE lower(username) = candidate AND status IN ('pending', 'locked')) LOOP
    n := n + 1;
    candidate := base || n::text;
  END LOOP;
  RETURN candidate;
END;
$$;

-- 4. Importação ---------------------------------------------------------------
-- p_rows: [{full_name, birth_date (AAAA-MM-DD), email, phone, crm, crm_state, cpf, role, departments[]}]
-- Devolve uma linha de resultado por linha recebida; o token do link aparece
-- só aqui (no banco fica apenas o resumo).
CREATE OR REPLACE FUNCTION public.import_unit_users(p_hospital_unit_id uuid, p_rows jsonb)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public', 'extensions'
AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_platform boolean := public.is_platform_admin(auth.uid());
  v_valid_roles text[] := ARRAY(SELECT unnest(enum_range(NULL::public.app_role))::text);
  v_valid_departments text[] := ARRAY['URGÊNCIA E EMERGÊNCIA ADULTO', 'URGÊNCIA E EMERGÊNCIA PEDIÁTRICA', 'UTI', 'ENFERMARIA'];
  v_results jsonb := '[]'::jsonb;
  r record;
  v_name text; v_cpf text; v_role text; v_birth date; v_email text; v_uf text;
  v_departments text[]; v_username text; v_token text; v_error text;
BEGIN
  IF v_caller IS NULL OR NOT public.is_unit_admin(v_caller, p_hospital_unit_id) THEN
    RAISE EXCEPTION 'Acesso negado' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.hospital_units WHERE id = p_hospital_unit_id) THEN
    RAISE EXCEPTION 'Unidade não encontrada';
  END IF;
  IF jsonb_typeof(p_rows) IS DISTINCT FROM 'array' OR jsonb_array_length(p_rows) = 0 THEN
    RAISE EXCEPTION 'Nenhuma linha para importar';
  END IF;
  IF jsonb_array_length(p_rows) > 500 THEN
    RAISE EXCEPTION 'Importe no máximo 500 pessoas por vez';
  END IF;

  FOR r IN SELECT value AS row, ordinality AS n FROM jsonb_array_elements(p_rows) WITH ORDINALITY LOOP
    v_error := NULL; v_token := NULL; v_username := NULL;
    v_name := trim(regexp_replace(coalesce(r.row->>'full_name', ''), '\s+', ' ', 'g'));
    v_cpf := regexp_replace(coalesce(r.row->>'cpf', ''), '\D', '', 'g');
    v_role := lower(trim(coalesce(r.row->>'role', '')));
    v_email := nullif(lower(trim(coalesce(r.row->>'email', ''))), '');
    v_uf := nullif(upper(trim(coalesce(r.row->>'crm_state', ''))), '');
    v_birth := NULL;
    v_departments := ARRAY(SELECT jsonb_array_elements_text(
      CASE WHEN jsonb_typeof(r.row->'departments') = 'array' THEN r.row->'departments' ELSE '[]'::jsonb END));

    BEGIN
      IF nullif(r.row->>'birth_date', '') IS NOT NULL THEN v_birth := (r.row->>'birth_date')::date; END IF;
    EXCEPTION WHEN others THEN
      v_error := 'Data de nascimento inválida';
    END;

    IF v_error IS NULL THEN
      IF length(v_name) < 5 OR position(' ' IN v_name) = 0 THEN v_error := 'Informe o nome completo';
      ELSIF NOT public.is_valid_cpf(v_cpf) THEN v_error := 'CPF inválido';
      ELSIF v_birth IS NULL THEN v_error := 'Informe a data de nascimento';
      ELSIF v_birth > current_date - interval '16 years' OR v_birth < date '1920-01-01' THEN v_error := 'Data de nascimento fora do esperado';
      ELSIF v_email IS NOT NULL AND v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN v_error := 'E-mail inválido';
      ELSIF v_uf IS NOT NULL AND v_uf !~ '^[A-Z]{2}$' THEN v_error := 'UF do conselho inválida';
      ELSIF NOT (v_role = ANY (v_valid_roles)) THEN v_error := 'Papel não reconhecido';
      ELSIF v_role = 'admin' AND NOT v_platform THEN v_error := 'Só a gestão do PassoMed cadastra coordenador';
      ELSIF EXISTS (SELECT 1 FROM unnest(v_departments) d WHERE NOT (d = ANY (v_valid_departments))) THEN v_error := 'Setor não reconhecido';
      ELSIF EXISTS (SELECT 1 FROM public.profiles WHERE cpf = v_cpf) THEN v_error := 'CPF já tem cadastro ativo';
      ELSIF EXISTS (SELECT 1 FROM public.user_invites WHERE cpf = v_cpf AND status IN ('pending', 'locked')) THEN v_error := 'CPF já tem convite em aberto';
      END IF;
    END IF;

    IF v_error IS NULL THEN
      v_username := public._invite_username(v_name);
      IF v_username IS NULL THEN v_error := 'Não foi possível gerar o usuário a partir do nome'; END IF;
    END IF;

    IF v_error IS NULL THEN
      v_token := public._new_invite_token();
      INSERT INTO public.user_invites
        (hospital_unit_id, full_name, birth_date, contact_email, phone, crm, crm_state, cpf, role, departments,
         username, token_hash, created_by)
      VALUES
        (p_hospital_unit_id, v_name, v_birth, v_email, nullif(trim(coalesce(r.row->>'phone', '')), ''),
         nullif(upper(trim(coalesce(r.row->>'crm', ''))), ''), v_uf, v_cpf, v_role::public.app_role, v_departments,
         v_username, public._invite_token_hash(v_token), v_caller);
    END IF;

    v_results := v_results || jsonb_build_object(
      'row', r.n, 'ok', v_error IS NULL, 'error', v_error,
      'full_name', v_name, 'username', upper(v_username), 'token', v_token);
  END LOOP;

  RETURN v_results;
END;
$$;

-- 5. Novo link / cancelamento ---------------------------------------------------
CREATE OR REPLACE FUNCTION public.reissue_user_invite(p_invite_id uuid)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public', 'extensions'
AS $$
DECLARE v_unit uuid; v_token text;
BEGIN
  SELECT hospital_unit_id INTO v_unit FROM public.user_invites WHERE id = p_invite_id AND status IN ('pending', 'locked');
  IF v_unit IS NULL THEN RAISE EXCEPTION 'Convite não encontrado ou já utilizado'; END IF;
  IF auth.uid() IS NULL OR NOT public.is_unit_admin(auth.uid(), v_unit) THEN
    RAISE EXCEPTION 'Acesso negado' USING ERRCODE = '42501';
  END IF;
  v_token := public._new_invite_token();
  UPDATE public.user_invites
     SET token_hash = public._invite_token_hash(v_token), status = 'pending', failed_attempts = 0,
         expires_at = now() + interval '30 days'
   WHERE id = p_invite_id;
  RETURN v_token;
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_user_invite(p_invite_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE v_unit uuid;
BEGIN
  SELECT hospital_unit_id INTO v_unit FROM public.user_invites WHERE id = p_invite_id AND status IN ('pending', 'locked');
  IF v_unit IS NULL THEN RAISE EXCEPTION 'Convite não encontrado ou já utilizado'; END IF;
  IF auth.uid() IS NULL OR NOT public.is_unit_admin(auth.uid(), v_unit) THEN
    RAISE EXCEPTION 'Acesso negado' USING ERRCODE = '42501';
  END IF;
  UPDATE public.user_invites SET status = 'cancelled' WHERE id = p_invite_id;
END;
$$;

-- 6. Primeiro acesso (público) -------------------------------------------------
-- Quem abre o link vê só o primeiro nome e a instituição, para conferir.
CREATE OR REPLACE FUNCTION public.peek_user_invite(p_token text)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO 'public', 'extensions'
AS $$
  SELECT jsonb_build_object(
    'first_name', split_part(i.full_name, ' ', 1),
    'unit_name', h.name,
    'platform_name', b.platform_name,
    'slug', b.slug)
  FROM public.user_invites i
  JOIN public.hospital_units h ON h.id = i.hospital_unit_id
  LEFT JOIN public.institution_branding b ON b.hospital_unit_id = i.hospital_unit_id
  WHERE i.token_hash = public._invite_token_hash(p_token)
    AND i.status = 'pending' AND i.expires_at > now();
$$;

-- Confere link + CPF e cria a conta com a senha escolhida pela própria pessoa.
-- Devolve {ok, error?, username?, slug?}; cinco CPFs errados travam o convite.
CREATE OR REPLACE FUNCTION public.activate_user_invite(p_token text, p_cpf text, p_password text)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public', 'extensions'
AS $$
DECLARE
  inv public.user_invites%ROWTYPE;
  v_email text;
  v_id uuid := gen_random_uuid();
  v_slug text;
BEGIN
  SELECT * INTO inv FROM public.user_invites
   WHERE token_hash = public._invite_token_hash(p_token)
   FOR UPDATE;

  IF NOT FOUND OR inv.status <> 'pending' OR inv.expires_at <= now() THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Link inválido, vencido ou já utilizado. Peça um novo à coordenação.');
  END IF;

  IF regexp_replace(coalesce(p_cpf, ''), '\D', '', 'g') <> inv.cpf THEN
    UPDATE public.user_invites
       SET failed_attempts = failed_attempts + 1,
           status = CASE WHEN failed_attempts + 1 >= 5 THEN 'locked' ELSE status END
     WHERE id = inv.id;
    RETURN jsonb_build_object('ok', false, 'error',
      CASE WHEN inv.failed_attempts + 1 >= 5
           THEN 'Muitas tentativas. O link foi bloqueado; peça um novo à coordenação.'
           ELSE 'CPF não confere com o cadastro.' END);
  END IF;

  IF length(coalesce(p_password, '')) < 8 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'A senha precisa ter pelo menos 8 caracteres.');
  END IF;

  v_email := lower(inv.username) || '@sistema.local';
  IF EXISTS (SELECT 1 FROM auth.users WHERE email = v_email) OR EXISTS (SELECT 1 FROM public.profiles WHERE cpf = inv.cpf) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Já existe uma conta para este cadastro. Procure a coordenação.');
  END IF;

  INSERT INTO auth.users (
    id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  ) VALUES (
    v_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', v_email,
    extensions.crypt(p_password, extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('username', upper(inv.username), 'full_name', inv.full_name),
    now(), now(), '', '', '', ''
  );
  INSERT INTO auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  VALUES (gen_random_uuid(), v_id, v_id::text,
          jsonb_build_object('sub', v_id::text, 'email', v_email), 'email', now(), now(), now());

  -- O gatilho de novo usuário já pode ter criado perfil e papel: aqui fica o
  -- que a coordenação definiu na importação.
  INSERT INTO public.profiles (id, full_name, email, status, approved_at, approved_by, crm, crm_state, phone, cpf, birth_date, contact_email)
  VALUES (v_id, inv.full_name, NULL, 'approved', now(), inv.created_by, inv.crm, inv.crm_state, inv.phone, inv.cpf, inv.birth_date, inv.contact_email)
  ON CONFLICT (id) DO UPDATE
    SET full_name = EXCLUDED.full_name, status = 'approved', approved_at = now(), approved_by = EXCLUDED.approved_by,
        crm = EXCLUDED.crm, crm_state = EXCLUDED.crm_state, phone = EXCLUDED.phone, cpf = EXCLUDED.cpf,
        birth_date = EXCLUDED.birth_date, contact_email = EXCLUDED.contact_email;

  DELETE FROM public.user_roles WHERE user_id = v_id;
  INSERT INTO public.user_roles (user_id, role) VALUES (v_id, inv.role);

  DELETE FROM public.user_departments WHERE user_id = v_id;
  INSERT INTO public.user_departments (user_id, department) SELECT v_id, d FROM unnest(inv.departments) d;

  DELETE FROM public.user_hospital_assignments WHERE user_id = v_id;
  INSERT INTO public.user_hospital_assignments (user_id, hospital_unit_id) VALUES (v_id, inv.hospital_unit_id);

  UPDATE public.user_invites SET status = 'activated', activated_at = now(), user_id = v_id WHERE id = inv.id;

  SELECT slug INTO v_slug FROM public.institution_branding WHERE hospital_unit_id = inv.hospital_unit_id;
  RETURN jsonb_build_object('ok', true, 'username', upper(inv.username), 'slug', v_slug);
END;
$$;

-- 7. Permissões ------------------------------------------------------------------
REVOKE ALL ON FUNCTION public._new_invite_token() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._invite_token_hash(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._invite_username(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.import_unit_users(uuid, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.reissue_user_invite(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.cancel_user_invite(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.import_unit_users(uuid, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reissue_user_invite(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_user_invite(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_valid_cpf(text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.peek_user_invite(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.activate_user_invite(text, text, text) TO anon, authenticated;
