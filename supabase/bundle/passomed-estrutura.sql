-- =====================================================================
-- PassoMed — estrutura completa do banco + usuário master da gestão
-- Destino: projeto Supabase jbyincgtjnmzrzuloyks (banco NOVO e VAZIO)
-- Como usar: Supabase > SQL Editor > New query > colar tudo > Run
-- Gerado em 03/12/2026 a partir de supabase/migrations (133 arquivos)
-- =====================================================================

-- Trava: só roda em banco vazio. Se já houver estrutura, para aqui.
DO $guard$
BEGIN
  IF to_regclass('public.patients') IS NOT NULL OR to_regclass('public.hospital_units') IS NOT NULL THEN
    RAISE EXCEPTION 'Este banco já tem estrutura (tabelas patients/hospital_units). Nada foi alterado.';
  END IF;
END
$guard$;

-- ---------------------------------------------------------------
-- 20251113014355_9b832a50-30db-427e-9cc6-9db8ff65bc69.sql
-- ---------------------------------------------------------------
BEGIN;
-- Criar tabela de solicitações de internação
CREATE TABLE public.internment_requests (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Habilitar Row Level Security
ALTER TABLE public.internment_requests ENABLE ROW LEVEL SECURITY;

-- Criar política para permitir que todos possam visualizar
CREATE POLICY "Qualquer um pode visualizar solicitações de internação" 
ON public.internment_requests 
FOR SELECT 
USING (true);

-- Criar política para permitir que todos possam criar
CREATE POLICY "Qualquer um pode criar solicitações de internação" 
ON public.internment_requests 
FOR INSERT 
WITH CHECK (true);

-- Criar política para permitir que todos possam atualizar
CREATE POLICY "Qualquer um pode atualizar solicitações de internação" 
ON public.internment_requests 
FOR UPDATE 
USING (true);

-- Criar política para permitir que todos possam deletar
CREATE POLICY "Qualquer um pode deletar solicitações de internação" 
ON public.internment_requests 
FOR DELETE 
USING (true);

-- Criar função para atualizar timestamps automaticamente
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Criar trigger para atualização automática de timestamps
CREATE TRIGGER update_internment_requests_updated_at
BEFORE UPDATE ON public.internment_requests
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251113014548_84813150-6bc6-4d5a-adc6-f14440f84e79.sql
-- ---------------------------------------------------------------
BEGIN;
-- Adicionar campos de dados do paciente à tabela de solicitações de internação
ALTER TABLE public.internment_requests
ADD COLUMN patient_name TEXT NOT NULL DEFAULT 'NÃO INFORMADO',
ADD COLUMN patient_age INTEGER,
ADD COLUMN patient_sex TEXT,
ADD COLUMN patient_record TEXT;

-- Remover constraint de default depois
ALTER TABLE public.internment_requests
ALTER COLUMN patient_name DROP DEFAULT;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251113022608_d57d1b62-f02e-4ef8-bd28-77720a0a955c.sql
-- ---------------------------------------------------------------
BEGIN;
-- Criar tabela para códigos médicos (exames, procedimentos, materiais, medicações)
CREATE TABLE public.medical_codes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  category TEXT NOT NULL CHECK (category IN ('EXAMES', 'PROCEDIMENTOS', 'MATERIAIS', 'MEDICAÇÕES')),
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  system_description TEXT NOT NULL
);

-- Habilitar RLS
ALTER TABLE public.medical_codes ENABLE ROW LEVEL SECURITY;

-- Políticas RLS para permitir leitura pública
CREATE POLICY "Qualquer um pode visualizar códigos médicos"
ON public.medical_codes
FOR SELECT
USING (true);

CREATE POLICY "Qualquer um pode criar códigos médicos"
ON public.medical_codes
FOR INSERT
WITH CHECK (true);

CREATE POLICY "Qualquer um pode atualizar códigos médicos"
ON public.medical_codes
FOR UPDATE
USING (true);

CREATE POLICY "Qualquer um pode deletar códigos médicos"
ON public.medical_codes
FOR DELETE
USING (true);

-- Trigger para atualizar updated_at
CREATE TRIGGER update_medical_codes_updated_at
BEFORE UPDATE ON public.medical_codes
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Criar índice para melhorar performance de busca por categoria
CREATE INDEX idx_medical_codes_category ON public.medical_codes(category);
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251113023030_b40c8743-5df5-4d97-b381-f3fa8a7dfb3f.sql
-- ---------------------------------------------------------------
BEGIN;
-- Criar enum para roles de usuário
CREATE TYPE public.app_role AS ENUM ('admin', 'medico');

-- Criar tabela de perfis de usuário
CREATE TABLE public.profiles (
  id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  full_name TEXT,
  email TEXT NOT NULL
);

-- Criar tabela de roles de usuário (separada por segurança)
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role app_role NOT NULL,
  UNIQUE (user_id, role)
);

-- Habilitar RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Criar função security definer para verificar role
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

-- Políticas RLS para profiles
CREATE POLICY "Usuários podem ver seu próprio perfil"
ON public.profiles
FOR SELECT
USING (auth.uid() = id);

CREATE POLICY "Usuários podem atualizar seu próprio perfil"
ON public.profiles
FOR UPDATE
USING (auth.uid() = id);

CREATE POLICY "Admins podem ver todos os perfis"
ON public.profiles
FOR SELECT
USING (public.has_role(auth.uid(), 'admin'));

-- Políticas RLS para user_roles
CREATE POLICY "Usuários podem ver suas próprias roles"
ON public.user_roles
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Admins podem ver todas as roles"
ON public.user_roles
FOR SELECT
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins podem gerenciar roles"
ON public.user_roles
FOR ALL
USING (public.has_role(auth.uid(), 'admin'));

-- Função para criar perfil automaticamente quando usuário se registra
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE PLPGSQL
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email)
  VALUES (
    NEW.id,
    NEW.raw_user_meta_data->>'full_name',
    NEW.email
  );
  
  -- Atribuir role de médico por padrão
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'medico');
  
  RETURN NEW;
END;
$$;

-- Trigger para criar perfil automaticamente
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Trigger para atualizar updated_at em profiles
CREATE TRIGGER update_profiles_updated_at
BEFORE UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251113023731_77f3b3d2-aecc-4bac-b829-3d87d4b39e2c.sql
-- ---------------------------------------------------------------
BEGIN;
-- Remover políticas públicas inseguras da tabela internment_requests
DROP POLICY IF EXISTS "Qualquer um pode visualizar solicitações de internação" ON public.internment_requests;
DROP POLICY IF EXISTS "Qualquer um pode criar solicitações de internação" ON public.internment_requests;
DROP POLICY IF EXISTS "Qualquer um pode atualizar solicitações de internação" ON public.internment_requests;
DROP POLICY IF EXISTS "Qualquer um pode deletar solicitações de internação" ON public.internment_requests;

-- Criar políticas seguras com autenticação obrigatória
-- Apenas usuários autenticados (médicos e admins) podem visualizar
CREATE POLICY "Usuários autenticados podem visualizar solicitações"
ON public.internment_requests
FOR SELECT
USING (auth.uid() IS NOT NULL);

-- Apenas usuários autenticados podem criar solicitações
CREATE POLICY "Usuários autenticados podem criar solicitações"
ON public.internment_requests
FOR INSERT
WITH CHECK (auth.uid() IS NOT NULL);

-- Apenas usuários autenticados podem atualizar solicitações
CREATE POLICY "Usuários autenticados podem atualizar solicitações"
ON public.internment_requests
FOR UPDATE
USING (auth.uid() IS NOT NULL);

-- Apenas usuários autenticados podem deletar solicitações
CREATE POLICY "Usuários autenticados podem deletar solicitações"
ON public.internment_requests
FOR DELETE
USING (auth.uid() IS NOT NULL);

-- Remover políticas públicas inseguras da tabela medical_codes
DROP POLICY IF EXISTS "Qualquer um pode visualizar códigos médicos" ON public.medical_codes;
DROP POLICY IF EXISTS "Qualquer um pode criar códigos médicos" ON public.medical_codes;
DROP POLICY IF EXISTS "Qualquer um pode atualizar códigos médicos" ON public.medical_codes;
DROP POLICY IF EXISTS "Qualquer um pode deletar códigos médicos" ON public.medical_codes;

-- Criar políticas seguras para medical_codes com autenticação obrigatória
CREATE POLICY "Usuários autenticados podem visualizar códigos"
ON public.medical_codes
FOR SELECT
USING (auth.uid() IS NOT NULL);

CREATE POLICY "Usuários autenticados podem criar códigos"
ON public.medical_codes
FOR INSERT
WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Usuários autenticados podem atualizar códigos"
ON public.medical_codes
FOR UPDATE
USING (auth.uid() IS NOT NULL);

CREATE POLICY "Usuários autenticados podem deletar códigos"
ON public.medical_codes
FOR DELETE
USING (auth.uid() IS NOT NULL);
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251113024041_44b9cfb2-794f-412b-a09d-6267bc7eb587.sql
-- ---------------------------------------------------------------
BEGIN;
-- Tornar o campo email nullable na tabela profiles
ALTER TABLE public.profiles ALTER COLUMN email DROP NOT NULL;

-- Atualizar a função de criar perfil para lidar com username
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE PLPGSQL
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email)
  VALUES (
    NEW.id,
    NEW.raw_user_meta_data->>'full_name',
    CASE 
      WHEN NEW.email LIKE '%@sistema.local' THEN NULL
      ELSE NEW.email
    END
  );
  
  -- Atribuir role de médico por padrão
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'medico');
  
  RETURN NEW;
END;
$$;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251113025615_97fc30a1-e855-4968-92dc-5ee28c9232da.sql
-- ---------------------------------------------------------------
BEGIN;
-- 1. Adicionar coluna created_by para rastrear criador das solicitações
ALTER TABLE public.internment_requests 
ADD COLUMN created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;

-- 2. Adicionar constraints de validação para internment_requests
ALTER TABLE public.internment_requests
ADD CONSTRAINT patient_name_length CHECK (length(patient_name) > 0 AND length(patient_name) <= 200),
ADD CONSTRAINT patient_age_valid CHECK (patient_age IS NULL OR (patient_age > 0 AND patient_age < 150)),
ADD CONSTRAINT title_not_empty CHECK (length(trim(title)) > 0),
ADD CONSTRAINT content_not_empty CHECK (length(trim(content)) > 0),
ADD CONSTRAINT patient_record_length CHECK (patient_record IS NULL OR length(patient_record) <= 50);

-- 3. Adicionar constraints de validação para medical_codes
ALTER TABLE public.medical_codes
ADD CONSTRAINT code_not_empty CHECK (length(trim(code)) > 0 AND length(code) <= 50),
ADD CONSTRAINT name_not_empty CHECK (length(trim(name)) > 0 AND length(name) <= 200),
ADD CONSTRAINT system_description_not_empty CHECK (length(trim(system_description)) > 0 AND length(system_description) <= 500),
ADD CONSTRAINT category_valid CHECK (category IN ('exames', 'procedimentos', 'materiais', 'medicacoes'));

-- 4. Remover políticas RLS antigas de internment_requests
DROP POLICY IF EXISTS "Usuários autenticados podem visualizar solicitações" ON public.internment_requests;
DROP POLICY IF EXISTS "Usuários autenticados podem criar solicitações" ON public.internment_requests;
DROP POLICY IF EXISTS "Usuários autenticados podem atualizar solicitações" ON public.internment_requests;
DROP POLICY IF EXISTS "Usuários autenticados podem deletar solicitações" ON public.internment_requests;

-- 5. Criar novas políticas RLS seguras para internment_requests
-- Usuários podem ver suas próprias solicitações
CREATE POLICY "Users can view own internment requests"
ON public.internment_requests
FOR SELECT
USING (auth.uid() = created_by);

-- Admins podem ver todas as solicitações
CREATE POLICY "Admins can view all internment requests"
ON public.internment_requests
FOR SELECT
USING (public.has_role(auth.uid(), 'admin'::app_role));

-- Usuários podem criar suas próprias solicitações (created_by será definido automaticamente)
CREATE POLICY "Users can create own internment requests"
ON public.internment_requests
FOR INSERT
WITH CHECK (auth.uid() = created_by);

-- Usuários podem atualizar suas próprias solicitações
CREATE POLICY "Users can update own internment requests"
ON public.internment_requests
FOR UPDATE
USING (auth.uid() = created_by);

-- Admins podem atualizar qualquer solicitação
CREATE POLICY "Admins can update all internment requests"
ON public.internment_requests
FOR UPDATE
USING (public.has_role(auth.uid(), 'admin'::app_role));

-- Usuários podem deletar suas próprias solicitações
CREATE POLICY "Users can delete own internment requests"
ON public.internment_requests
FOR DELETE
USING (auth.uid() = created_by);

-- Admins podem deletar qualquer solicitação
CREATE POLICY "Admins can delete all internment requests"
ON public.internment_requests
FOR DELETE
USING (public.has_role(auth.uid(), 'admin'::app_role));

-- 6. Remover políticas RLS antigas de medical_codes
DROP POLICY IF EXISTS "Usuários autenticados podem visualizar códigos" ON public.medical_codes;
DROP POLICY IF EXISTS "Usuários autenticados podem criar códigos" ON public.medical_codes;
DROP POLICY IF EXISTS "Usuários autenticados podem atualizar códigos" ON public.medical_codes;
DROP POLICY IF EXISTS "Usuários autenticados podem deletar códigos" ON public.medical_codes;

-- 7. Criar novas políticas RLS para medical_codes
-- Todos os usuários autenticados podem ver códigos
CREATE POLICY "Authenticated users can view medical codes"
ON public.medical_codes
FOR SELECT
USING (auth.uid() IS NOT NULL);

-- Apenas admins podem criar, atualizar e deletar códigos médicos
CREATE POLICY "Only admins can create medical codes"
ON public.medical_codes
FOR INSERT
WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Only admins can update medical codes"
ON public.medical_codes
FOR UPDATE
USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Only admins can delete medical codes"
ON public.medical_codes
FOR DELETE
USING (public.has_role(auth.uid(), 'admin'::app_role));
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251113144915_f84e7dc7-b0e2-486f-a997-89364c45d410.sql
-- ---------------------------------------------------------------
BEGIN;
-- Criar tabela para registro de passagens de plantão
CREATE TABLE public.shift_handovers (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  snapshot_data JSONB NOT NULL,
  notes TEXT,
  total_patients INTEGER NOT NULL DEFAULT 0,
  occupied_beds INTEGER NOT NULL DEFAULT 0,
  shift_type TEXT CHECK (shift_type IN ('DIURNO', 'NOTURNO', 'OUTRO'))
);

-- Criar índices para melhor performance
CREATE INDEX idx_shift_handovers_created_at ON public.shift_handovers(created_at DESC);
CREATE INDEX idx_shift_handovers_created_by ON public.shift_handovers(created_by);

-- Habilitar RLS
ALTER TABLE public.shift_handovers ENABLE ROW LEVEL SECURITY;

-- Políticas RLS: Todos autenticados podem visualizar passagens
CREATE POLICY "Usuários autenticados podem visualizar passagens"
ON public.shift_handovers
FOR SELECT
TO authenticated
USING (auth.uid() IS NOT NULL);

-- Apenas usuários autenticados podem criar passagens
CREATE POLICY "Usuários autenticados podem criar passagens"
ON public.shift_handovers
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = created_by);

-- Apenas admins podem deletar passagens
CREATE POLICY "Admins podem deletar passagens"
ON public.shift_handovers
FOR DELETE
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role));

-- Apenas criador ou admin podem atualizar passagens
CREATE POLICY "Criador ou admin podem atualizar passagens"
ON public.shift_handovers
FOR UPDATE
TO authenticated
USING (auth.uid() = created_by OR has_role(auth.uid(), 'admin'::app_role));

-- Trigger para atualizar updated_at
CREATE TRIGGER update_shift_handovers_updated_at
BEFORE UPDATE ON public.shift_handovers
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251113152315_5724c56b-5517-48d9-9362-c327dc01ada5.sql
-- ---------------------------------------------------------------
BEGIN;
-- Adicionar coluna para registrar o médico destinatário da passagem
ALTER TABLE public.shift_handovers
ADD COLUMN handover_to TEXT;

-- Adicionar coluna para data/hora específica da passagem
ALTER TABLE public.shift_handovers
ADD COLUMN handover_datetime TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW();

COMMENT ON COLUMN public.shift_handovers.handover_to IS 'Nome do médico para quem o plantão foi passado (opcional)';
COMMENT ON COLUMN public.shift_handovers.handover_datetime IS 'Data e hora específica do registro da passagem';
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251113152741_68abdd18-3a55-49ba-a2e1-2689d737020b.sql
-- ---------------------------------------------------------------
BEGIN;
-- Adicionar coluna para data/hora específica da passagem
ALTER TABLE public.shift_handovers
ADD COLUMN IF NOT EXISTS handover_datetime TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW();

COMMENT ON COLUMN public.shift_handovers.handover_datetime IS 'Data e hora específica do registro da passagem';
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251113153805_00a0692e-9436-4a53-bfaf-cc99dd92a6ba.sql
-- ---------------------------------------------------------------
BEGIN;
-- Adicionar coluna para médicos que estão passando o plantão
ALTER TABLE public.shift_handovers
ADD COLUMN IF NOT EXISTS handover_from TEXT;

COMMENT ON COLUMN public.shift_handovers.handover_from IS 'Médico(s) que estão passando o plantão - múltiplos nomes separados por vírgula';
COMMENT ON COLUMN public.shift_handovers.handover_to IS 'Médico(s) que estão recebendo o plantão - múltiplos nomes separados por vírgula';
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251115205747_03dc8adc-3bcf-4ca4-a5f6-f5f8fa4e69d9.sql
-- ---------------------------------------------------------------
BEGIN;
-- Corrigir políticas RLS da tabela medical_codes
-- Apenas administradores devem poder criar, atualizar e deletar códigos médicos
-- Todos os usuários autenticados podem visualizar

-- Remover políticas antigas permissivas
DROP POLICY IF EXISTS "Authenticated users can view medical codes" ON public.medical_codes;
DROP POLICY IF EXISTS "Only admins can create medical codes" ON public.medical_codes;
DROP POLICY IF EXISTS "Only admins can update medical codes" ON public.medical_codes;
DROP POLICY IF EXISTS "Only admins can delete medical codes" ON public.medical_codes;

-- Criar novas políticas com restrições adequadas
CREATE POLICY "All authenticated users can view medical codes"
ON public.medical_codes
FOR SELECT
TO authenticated
USING (auth.uid() IS NOT NULL);

CREATE POLICY "Only admins can create medical codes"
ON public.medical_codes
FOR INSERT
TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Only admins can update medical codes"
ON public.medical_codes
FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Only admins can delete medical codes"
ON public.medical_codes
FOR DELETE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role));
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251116190436_de1772f4-5b4d-4bf4-94ca-5c058864ad0b.sql
-- ---------------------------------------------------------------
BEGIN;
-- Criar tabela de pacientes
CREATE TABLE public.patients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bed_number TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  age INTEGER,
  sector TEXT NOT NULL CHECK (sector IN ('red', 'yellow', 'blue', 'outside')),
  diagnoses TEXT,
  medical_history TEXT,
  relevant_exams TEXT,
  pendencies TEXT,
  schedule TEXT,
  admission_history TEXT,
  admission_date TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  UNIQUE(bed_number)
);

-- Habilitar RLS
ALTER TABLE public.patients ENABLE ROW LEVEL SECURITY;

-- Políticas de acesso: todos os médicos autenticados podem ver e editar
CREATE POLICY "Médicos podem visualizar todos os pacientes"
  ON public.patients
  FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Médicos podem criar pacientes"
  ON public.patients
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Médicos podem atualizar pacientes"
  ON public.patients
  FOR UPDATE
  TO authenticated
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Admins podem deletar pacientes"
  ON public.patients
  FOR DELETE
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Trigger para atualizar updated_at
CREATE TRIGGER update_patients_updated_at
  BEFORE UPDATE ON public.patients
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Habilitar realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.patients;

-- Inserir leitos iniciais vazios (40 leitos distribuídos pelos setores)
INSERT INTO public.patients (bed_number, name, sector, created_by) VALUES
  -- Setor Vermelho (Críticos) - 10 leitos
  ('101', '', 'red', auth.uid()),
  ('102', '', 'red', auth.uid()),
  ('103', '', 'red', auth.uid()),
  ('104', '', 'red', auth.uid()),
  ('105', '', 'red', auth.uid()),
  ('106', '', 'red', auth.uid()),
  ('107', '', 'red', auth.uid()),
  ('108', '', 'red', auth.uid()),
  ('109', '', 'red', auth.uid()),
  ('110', '', 'red', auth.uid()),
  
  -- Setor Amarelo (Semi-intensivo) - 12 leitos
  ('201', '', 'yellow', auth.uid()),
  ('202', '', 'yellow', auth.uid()),
  ('203', '', 'yellow', auth.uid()),
  ('204', '', 'yellow', auth.uid()),
  ('205', '', 'yellow', auth.uid()),
  ('206', '', 'yellow', auth.uid()),
  ('207', '', 'yellow', auth.uid()),
  ('208', '', 'yellow', auth.uid()),
  ('209', '', 'yellow', auth.uid()),
  ('210', '', 'yellow', auth.uid()),
  ('211', '', 'yellow', auth.uid()),
  ('212', '', 'yellow', auth.uid()),
  
  -- Setor Azul (Estáveis) - 15 leitos
  ('301', '', 'blue', auth.uid()),
  ('302', '', 'blue', auth.uid()),
  ('303', '', 'blue', auth.uid()),
  ('304', '', 'blue', auth.uid()),
  ('305', '', 'blue', auth.uid()),
  ('306', '', 'blue', auth.uid()),
  ('307', '', 'blue', auth.uid()),
  ('308', '', 'blue', auth.uid()),
  ('309', '', 'blue', auth.uid()),
  ('310', '', 'blue', auth.uid()),
  ('311', '', 'blue', auth.uid()),
  ('312', '', 'blue', auth.uid()),
  ('313', '', 'blue', auth.uid()),
  ('314', '', 'blue', auth.uid()),
  ('315', '', 'blue', auth.uid()),
  
  -- Fora (Externos) - 3 leitos
  ('EXT-1', '', 'outside', auth.uid()),
  ('EXT-2', '', 'outside', auth.uid()),
  ('EXT-3', '', 'outside', auth.uid());
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251117234328_2a557190-0ff1-4c87-94d1-3cf3993dbc68.sql
-- ---------------------------------------------------------------
BEGIN;
-- Atualizar política de DELETE para permitir que médicos autenticados também possam deletar
DROP POLICY IF EXISTS "Admins podem deletar pacientes" ON patients;

CREATE POLICY "Usuários autenticados podem deletar pacientes" 
ON patients 
FOR DELETE 
USING (auth.uid() IS NOT NULL);
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251118000027_ae5239f2-9d65-4d05-9fe7-df448c2040d9.sql
-- ---------------------------------------------------------------
BEGIN;
-- Criar tabela para armazenar versões/snapshots dos pacientes
CREATE TABLE public.patient_versions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_by UUID NULL,
  description TEXT NOT NULL,
  snapshot_data JSONB NOT NULL
);

-- Habilitar RLS
ALTER TABLE public.patient_versions ENABLE ROW LEVEL SECURITY;

-- Políticas de acesso
CREATE POLICY "Usuários autenticados podem visualizar versões" 
ON public.patient_versions 
FOR SELECT 
USING (auth.uid() IS NOT NULL);

CREATE POLICY "Usuários autenticados podem criar versões" 
ON public.patient_versions 
FOR INSERT 
WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Admins podem deletar versões" 
ON public.patient_versions 
FOR DELETE 
USING (has_role(auth.uid(), 'admin'::app_role));

-- Trigger para atualizar updated_at
CREATE TRIGGER update_patient_versions_updated_at
BEFORE UPDATE ON public.patient_versions
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251118004521_4f160082-c27c-447e-bb28-54493633c289.sql
-- ---------------------------------------------------------------
BEGIN;
-- Tabela para armazenar protocolos de sepse preenchidos
CREATE TABLE public.sepsis_protocols (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_by UUID REFERENCES auth.users(id),
  
  -- Dados do paciente
  patient_id UUID REFERENCES public.patients(id),
  patient_name TEXT NOT NULL,
  birth_date DATE,
  attendance_number TEXT,
  hospital TEXT,
  
  -- Responsável pela abertura
  responsible_name TEXT,
  opening_date DATE,
  opening_time TIME,
  
  -- Critérios SIRS (boolean checkboxes)
  sirs_temp_high BOOLEAN DEFAULT false,
  sirs_temp_low BOOLEAN DEFAULT false,
  sirs_heart_rate BOOLEAN DEFAULT false,
  sirs_respiratory_rate BOOLEAN DEFAULT false,
  sirs_leukocytosis BOOLEAN DEFAULT false,
  sirs_leukopenia BOOLEAN DEFAULT false,
  sirs_young_cells BOOLEAN DEFAULT false,
  
  -- Critérios de disfunção orgânica (boolean checkboxes)
  dysfunction_hypotension BOOLEAN DEFAULT false,
  dysfunction_oliguria BOOLEAN DEFAULT false,
  dysfunction_pao2 BOOLEAN DEFAULT false,
  dysfunction_platelets BOOLEAN DEFAULT false,
  dysfunction_acidosis BOOLEAN DEFAULT false,
  dysfunction_consciousness BOOLEAN DEFAULT false,
  dysfunction_bilirubin BOOLEAN DEFAULT false,
  
  -- Infecção
  has_infection BOOLEAN,
  infection_excluded_date TIMESTAMP WITH TIME ZONE,
  
  -- Coletas
  blood_culture_date DATE,
  blood_culture_time TIME,
  lactate_date DATE,
  lactate_time TIME,
  antibiotic_prescription_date DATE,
  antibiotic_prescription_time TIME,
  
  -- Foco infeccioso
  focus_pulmonary BOOLEAN DEFAULT false,
  focus_urinary BOOLEAN DEFAULT false,
  focus_abdominal BOOLEAN DEFAULT false,
  focus_skin BOOLEAN DEFAULT false,
  focus_neurological BOOLEAN DEFAULT false,
  focus_other TEXT,
  
  -- Disfunção orgânica após pacote sepse
  has_organic_dysfunction BOOLEAN,
  dysfunction_excluded_date TIMESTAMP WITH TIME ZONE,
  
  -- Reposição volêmica
  patient_weight DECIMAL,
  volume_administered DECIMAL,
  
  -- Destino
  destination TEXT CHECK (destination IN ('UTI', 'Internação')),
  destination_date DATE,
  destination_time TIME,
  
  -- Desfecho
  outcome TEXT CHECK (outcome IN ('Alta', 'Óbito')),
  outcome_date DATE,
  outcome_time TIME,
  
  -- Observações adicionais
  notes TEXT
);

-- Trigger para atualizar updated_at
CREATE TRIGGER update_sepsis_protocols_updated_at
  BEFORE UPDATE ON public.sepsis_protocols
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- RLS Policies
ALTER TABLE public.sepsis_protocols ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Usuários autenticados podem visualizar protocolos"
  ON public.sepsis_protocols
  FOR SELECT
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Usuários autenticados podem criar protocolos"
  ON public.sepsis_protocols
  FOR INSERT
  WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Usuários podem atualizar próprios protocolos"
  ON public.sepsis_protocols
  FOR UPDATE
  USING (auth.uid() = created_by);

CREATE POLICY "Admins podem atualizar todos protocolos"
  ON public.sepsis_protocols
  FOR UPDATE
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins podem deletar protocolos"
  ON public.sepsis_protocols
  FOR DELETE
  USING (has_role(auth.uid(), 'admin'::app_role));
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251120010916_08544a4e-6827-4d5c-a2f7-98bd63547813.sql
-- ---------------------------------------------------------------
BEGIN;
-- Create table for patient movements tracking
CREATE TABLE public.patient_movements (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  patient_id UUID,
  patient_name TEXT NOT NULL,
  patient_bed TEXT,
  patient_sector TEXT,
  movement_type TEXT NOT NULL CHECK (movement_type IN ('ALTA', 'ÓBITO', 'TRANSFERÊNCIA')),
  destination TEXT,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_by UUID REFERENCES auth.users(id)
);

-- Enable RLS
ALTER TABLE public.patient_movements ENABLE ROW LEVEL SECURITY;

-- Authenticated users can view all movements
CREATE POLICY "Usuários autenticados podem visualizar movimentações"
ON public.patient_movements
FOR SELECT
USING (auth.uid() IS NOT NULL);

-- Authenticated users can create movements
CREATE POLICY "Usuários autenticados podem criar movimentações"
ON public.patient_movements
FOR INSERT
WITH CHECK (auth.uid() = created_by);

-- Admins can delete movements
CREATE POLICY "Admins podem deletar movimentações"
ON public.patient_movements
FOR DELETE
USING (has_role(auth.uid(), 'admin'::app_role));

-- Create index for better performance
CREATE INDEX idx_patient_movements_created_at ON public.patient_movements(created_at DESC);
CREATE INDEX idx_patient_movements_type ON public.patient_movements(movement_type);
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251120014407_34d42e05-a87a-41b9-badc-62fbbd38bc1e.sql
-- ---------------------------------------------------------------
BEGIN;
-- Add patient snapshot column to patient_movements table
ALTER TABLE patient_movements 
ADD COLUMN patient_snapshot JSONB DEFAULT NULL;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251120015228_315571e0-7982-484c-bc53-4146b7bb0d19.sql
-- ---------------------------------------------------------------
BEGIN;
-- Add responsible doctor field to patient_movements table
ALTER TABLE patient_movements 
ADD COLUMN responsible_doctor TEXT DEFAULT NULL;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251120022626_e691955a-a918-4ebe-9f51-f72c5384a6b7.sql
-- ---------------------------------------------------------------
BEGIN;
-- Permitir que usuários atualizem suas próprias roles
-- NOTA: Em produção, isso deveria ser mais restritivo
DROP POLICY IF EXISTS "Admins podem gerenciar roles" ON public.user_roles;

CREATE POLICY "Usuários podem atualizar própria role" 
ON public.user_roles 
FOR UPDATE 
USING (auth.uid() = user_id);

CREATE POLICY "Admins podem gerenciar todas as roles" 
ON public.user_roles 
FOR ALL 
USING (has_role(auth.uid(), 'admin'::app_role));
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251120023322_1d566736-9880-446b-bb99-7ef3d86e71eb.sql
-- ---------------------------------------------------------------
BEGIN;
-- Temporariamente, permitir que todos os usuários autenticados gerenciem códigos médicos
-- (em um ambiente de produção real, isso deveria ser mais restritivo)

DROP POLICY IF EXISTS "Only admins can create medical codes" ON public.medical_codes;
DROP POLICY IF EXISTS "Only admins can update medical codes" ON public.medical_codes;
DROP POLICY IF EXISTS "Only admins can delete medical codes" ON public.medical_codes;

CREATE POLICY "Authenticated users can create medical codes" 
ON public.medical_codes 
FOR INSERT 
TO authenticated
WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can update medical codes" 
ON public.medical_codes 
FOR UPDATE 
TO authenticated
USING (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can delete medical codes" 
ON public.medical_codes 
FOR DELETE 
TO authenticated
USING (auth.uid() IS NOT NULL);
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251120024655_ef73ddfb-2c26-4f73-a0f3-6128edca4035.sql
-- ---------------------------------------------------------------
BEGIN;
-- Remover o constraint conflitante que espera valores minúsculos
ALTER TABLE public.medical_codes DROP CONSTRAINT IF EXISTS category_valid;

-- O constraint medical_codes_category_check (que espera maiúsculas) permanece ativo
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251120032847_05d46d75-32e0-42b7-9610-5d6a57241d6d.sql
-- ---------------------------------------------------------------
BEGIN;
-- Adicionar coluna department à tabela patients
ALTER TABLE public.patients 
ADD COLUMN department text NOT NULL DEFAULT 'URGÊNCIA E EMERGÊNCIA ADULTO';

-- Criar índice para melhorar performance de queries por departamento
CREATE INDEX idx_patients_department ON public.patients(department);

-- Adicionar constraint para validar departamentos permitidos
ALTER TABLE public.patients
ADD CONSTRAINT valid_department CHECK (
  department IN (
    'URGÊNCIA E EMERGÊNCIA ADULTO',
    'URGÊNCIA E EMERGÊNCIA PEDIÁTRICA',
    'UTI',
    'POSTO INTERNAÇÃO'
  )
);

-- Adicionar coluna department às outras tabelas relacionadas
ALTER TABLE public.shift_handovers
ADD COLUMN department text NOT NULL DEFAULT 'URGÊNCIA E EMERGÊNCIA ADULTO';

ALTER TABLE public.patient_versions
ADD COLUMN department text NOT NULL DEFAULT 'URGÊNCIA E EMERGÊNCIA ADULTO';

-- Criar índices
CREATE INDEX idx_shift_handovers_department ON public.shift_handovers(department);
CREATE INDEX idx_patient_versions_department ON public.patient_versions(department);
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251120151951_33f7ed8a-36e2-4a6d-a844-9818096af002.sql
-- ---------------------------------------------------------------
BEGIN;
-- Add highlighted_pendencies column to store indices of highlighted pendency items
ALTER TABLE public.patients 
ADD COLUMN highlighted_pendencies integer[] DEFAULT ARRAY[]::integer[];
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251121210122_b8247d50-6b5a-439a-b16c-93bed2a042da.sql
-- ---------------------------------------------------------------
BEGIN;
-- Adicionar coluna department à tabela patient_movements para isolamento de dados
ALTER TABLE public.patient_movements
ADD COLUMN department text NOT NULL DEFAULT 'URGÊNCIA E EMERGÊNCIA ADULTO';

-- Criar índice para melhor performance nas queries filtradas por department
CREATE INDEX idx_patient_movements_department ON public.patient_movements(department);

-- Comentário explicativo
COMMENT ON COLUMN public.patient_movements.department IS 'Departamento hospitalar do paciente no momento da movimentação (isolamento de dados por setor)';
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251121211459_13501f80-792b-4f26-9b9a-6c527e859fbc.sql
-- ---------------------------------------------------------------
BEGIN;
-- Criar tabela para controle de acesso aos departamentos
CREATE TABLE public.user_departments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  department text NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  UNIQUE(user_id, department)
);

-- Habilitar RLS
ALTER TABLE public.user_departments ENABLE ROW LEVEL SECURITY;

-- Política: usuários podem ver seus próprios departamentos
CREATE POLICY "Usuários podem ver próprios departamentos"
ON public.user_departments
FOR SELECT
USING (auth.uid() = user_id);

-- Política: coordenador pode ver todos
CREATE POLICY "Coordenador pode ver todos departamentos"
ON public.user_departments
FOR SELECT
USING (has_role(auth.uid(), 'admin'));

-- Política: coordenador pode gerenciar
CREATE POLICY "Coordenador pode gerenciar departamentos"
ON public.user_departments
FOR ALL
USING (has_role(auth.uid(), 'admin'))
WITH CHECK (has_role(auth.uid(), 'admin'));

-- Criar índice para performance
CREATE INDEX idx_user_departments_user_id ON public.user_departments(user_id);

-- Comentários
COMMENT ON TABLE public.user_departments IS 'Controla quais departamentos cada usuário pode acessar';
COMMENT ON COLUMN public.user_departments.department IS 'Nome do departamento: URGÊNCIA E EMERGÊNCIA ADULTO, URGÊNCIA E EMERGÊNCIA PEDIÁTRICA, UTI, POSTO INTERNAÇÃO';
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251122134029_8b82ed85-4d77-4951-b6fe-5fd7313e92b2.sql
-- ---------------------------------------------------------------
BEGIN;
-- Alterar coluna age de integer para TEXT para suportar formatação pediátrica
ALTER TABLE public.patients 
ALTER COLUMN age TYPE TEXT USING age::TEXT;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251125033807_653f2326-7770-41fa-94d2-5482044643a5.sql
-- ---------------------------------------------------------------
BEGIN;
-- Add department column to internment_requests table
ALTER TABLE public.internment_requests 
ADD COLUMN department TEXT NOT NULL DEFAULT 'URGÊNCIA E EMERGÊNCIA ADULTO';

-- Create index for better query performance
CREATE INDEX idx_internment_requests_department ON public.internment_requests(department);

-- Create index for date filtering performance
CREATE INDEX idx_internment_requests_created_at ON public.internment_requests(created_at);
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251125172535_492f2e78-bd6c-4ee5-af68-0015d6a589d9.sql
-- ---------------------------------------------------------------
BEGIN;
-- Rename title column to destination in internment_requests table
ALTER TABLE public.internment_requests 
RENAME COLUMN title TO destination;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251126093831_e0fec766-bd79-4747-ae50-69b3164d461e.sql
-- ---------------------------------------------------------------
BEGIN;
-- Criar tabela para anotações e lembretes com sistema de notificações
CREATE TABLE IF NOT EXISTS public.notes_reminders (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id),
  department TEXT NOT NULL DEFAULT 'URGÊNCIA E EMERGÊNCIA ADULTO',
  content TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('free_text', 'checklist_item')),
  completed BOOLEAN DEFAULT false,
  scheduled_popup_time TIMESTAMPTZ,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by UUID REFERENCES auth.users(id)
);

-- Habilitar RLS
ALTER TABLE public.notes_reminders ENABLE ROW LEVEL SECURITY;

-- Políticas de acesso
CREATE POLICY "Usuários autenticados podem visualizar suas anotações"
ON public.notes_reminders FOR SELECT
USING (auth.uid() IS NOT NULL);

CREATE POLICY "Usuários autenticados podem criar anotações"
ON public.notes_reminders FOR INSERT
WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Usuários autenticados podem atualizar suas anotações"
ON public.notes_reminders FOR UPDATE
USING (auth.uid() IS NOT NULL);

CREATE POLICY "Usuários autenticados podem deletar suas anotações"
ON public.notes_reminders FOR DELETE
USING (auth.uid() IS NOT NULL);

-- Trigger para atualizar updated_at
CREATE TRIGGER update_notes_reminders_updated_at
BEFORE UPDATE ON public.notes_reminders
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Índices para performance
CREATE INDEX idx_notes_reminders_user_department ON public.notes_reminders(user_id, department);
CREATE INDEX idx_notes_reminders_scheduled_popup ON public.notes_reminders(scheduled_popup_time) WHERE scheduled_popup_time IS NOT NULL AND is_active = true;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251126095918_3f6a5317-a24d-43e9-a85e-4ab83e6be8d2.sql
-- ---------------------------------------------------------------
BEGIN;
-- Adicionar coluna 'read' à tabela notes_reminders
ALTER TABLE public.notes_reminders
ADD COLUMN read boolean DEFAULT false;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251128154121_fd560967-0481-4e88-8938-8cb780e9420a.sql
-- ---------------------------------------------------------------
BEGIN;
-- Create states table
CREATE TABLE public.states (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  abbreviation TEXT NOT NULL UNIQUE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on states
ALTER TABLE public.states ENABLE ROW LEVEL SECURITY;

-- States policies (readable by all authenticated users)
CREATE POLICY "Authenticated users can view states"
ON public.states
FOR SELECT
USING (auth.uid() IS NOT NULL);

CREATE POLICY "Admins can manage states"
ON public.states
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Create hospital_units table
CREATE TABLE public.hospital_units (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  state_id UUID NOT NULL REFERENCES public.states(id) ON DELETE CASCADE,
  address TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on hospital_units
ALTER TABLE public.hospital_units ENABLE ROW LEVEL SECURITY;

-- Hospital units policies (readable by all authenticated users)
CREATE POLICY "Authenticated users can view hospital units"
ON public.hospital_units
FOR SELECT
USING (auth.uid() IS NOT NULL);

CREATE POLICY "Admins can manage hospital units"
ON public.hospital_units
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Create user_hospital_assignments table
CREATE TABLE public.user_hospital_assignments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  hospital_unit_id UUID NOT NULL REFERENCES public.hospital_units(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id, hospital_unit_id)
);

-- Enable RLS on user_hospital_assignments
ALTER TABLE public.user_hospital_assignments ENABLE ROW LEVEL SECURITY;

-- User hospital assignments policies
CREATE POLICY "Users can view own hospital assignments"
ON public.user_hospital_assignments
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all hospital assignments"
ON public.user_hospital_assignments
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can manage all hospital assignments"
ON public.user_hospital_assignments
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Insert initial data: Maranhão state
INSERT INTO public.states (name, abbreviation)
VALUES ('Maranhão', 'MA');

-- Insert initial data: Hospital Guarás
INSERT INTO public.hospital_units (name, state_id, address)
SELECT 'Hospital Guarás', id, NULL
FROM public.states
WHERE abbreviation = 'MA';

-- Add state_id and hospital_unit_id columns to existing tables
ALTER TABLE public.patients 
ADD COLUMN state_id UUID,
ADD COLUMN hospital_unit_id UUID;

ALTER TABLE public.patient_movements 
ADD COLUMN state_id UUID,
ADD COLUMN hospital_unit_id UUID;

ALTER TABLE public.patient_versions 
ADD COLUMN state_id UUID,
ADD COLUMN hospital_unit_id UUID;

ALTER TABLE public.shift_handovers 
ADD COLUMN state_id UUID,
ADD COLUMN hospital_unit_id UUID;

ALTER TABLE public.notes_reminders 
ADD COLUMN state_id UUID,
ADD COLUMN hospital_unit_id UUID;

ALTER TABLE public.internment_requests 
ADD COLUMN state_id UUID,
ADD COLUMN hospital_unit_id UUID;

ALTER TABLE public.sepsis_protocols 
ADD COLUMN state_id UUID,
ADD COLUMN hospital_unit_id UUID;

-- Drop problematic triggers on tables without updated_at column
DROP TRIGGER IF EXISTS update_patient_movements_updated_at ON public.patient_movements;
DROP TRIGGER IF EXISTS update_patient_versions_updated_at ON public.patient_versions;
DROP TRIGGER IF EXISTS update_shift_handovers_updated_at ON public.shift_handovers;

-- Backfill all existing records with Hospital Guarás IDs
DO $$
DECLARE
  v_state_id UUID;
  v_hospital_id UUID;
BEGIN
  -- Get the IDs
  SELECT id INTO v_state_id FROM public.states WHERE abbreviation = 'MA';
  SELECT id INTO v_hospital_id FROM public.hospital_units WHERE name = 'Hospital Guarás';
  
  -- Update all existing records
  UPDATE public.patients SET state_id = v_state_id, hospital_unit_id = v_hospital_id WHERE state_id IS NULL;
  UPDATE public.patient_movements SET state_id = v_state_id, hospital_unit_id = v_hospital_id WHERE state_id IS NULL;
  UPDATE public.patient_versions SET state_id = v_state_id, hospital_unit_id = v_hospital_id WHERE state_id IS NULL;
  UPDATE public.shift_handovers SET state_id = v_state_id, hospital_unit_id = v_hospital_id WHERE state_id IS NULL;
  UPDATE public.notes_reminders SET state_id = v_state_id, hospital_unit_id = v_hospital_id WHERE state_id IS NULL;
  UPDATE public.internment_requests SET state_id = v_state_id, hospital_unit_id = v_hospital_id WHERE state_id IS NULL;
  UPDATE public.sepsis_protocols SET state_id = v_state_id, hospital_unit_id = v_hospital_id WHERE state_id IS NULL;
END $$;

-- Now make the columns NOT NULL and add foreign key constraints
ALTER TABLE public.patients 
ALTER COLUMN state_id SET NOT NULL,
ALTER COLUMN hospital_unit_id SET NOT NULL,
ADD CONSTRAINT patients_state_id_fkey FOREIGN KEY (state_id) REFERENCES public.states(id) ON DELETE CASCADE,
ADD CONSTRAINT patients_hospital_unit_id_fkey FOREIGN KEY (hospital_unit_id) REFERENCES public.hospital_units(id) ON DELETE CASCADE;

ALTER TABLE public.patient_movements 
ALTER COLUMN state_id SET NOT NULL,
ALTER COLUMN hospital_unit_id SET NOT NULL,
ADD CONSTRAINT patient_movements_state_id_fkey FOREIGN KEY (state_id) REFERENCES public.states(id) ON DELETE CASCADE,
ADD CONSTRAINT patient_movements_hospital_unit_id_fkey FOREIGN KEY (hospital_unit_id) REFERENCES public.hospital_units(id) ON DELETE CASCADE;

ALTER TABLE public.patient_versions 
ALTER COLUMN state_id SET NOT NULL,
ALTER COLUMN hospital_unit_id SET NOT NULL,
ADD CONSTRAINT patient_versions_state_id_fkey FOREIGN KEY (state_id) REFERENCES public.states(id) ON DELETE CASCADE,
ADD CONSTRAINT patient_versions_hospital_unit_id_fkey FOREIGN KEY (hospital_unit_id) REFERENCES public.hospital_units(id) ON DELETE CASCADE;

ALTER TABLE public.shift_handovers 
ALTER COLUMN state_id SET NOT NULL,
ALTER COLUMN hospital_unit_id SET NOT NULL,
ADD CONSTRAINT shift_handovers_state_id_fkey FOREIGN KEY (state_id) REFERENCES public.states(id) ON DELETE CASCADE,
ADD CONSTRAINT shift_handovers_hospital_unit_id_fkey FOREIGN KEY (hospital_unit_id) REFERENCES public.hospital_units(id) ON DELETE CASCADE;

ALTER TABLE public.notes_reminders 
ALTER COLUMN state_id SET NOT NULL,
ALTER COLUMN hospital_unit_id SET NOT NULL,
ADD CONSTRAINT notes_reminders_state_id_fkey FOREIGN KEY (state_id) REFERENCES public.states(id) ON DELETE CASCADE,
ADD CONSTRAINT notes_reminders_hospital_unit_id_fkey FOREIGN KEY (hospital_unit_id) REFERENCES public.hospital_units(id) ON DELETE CASCADE;

ALTER TABLE public.internment_requests 
ALTER COLUMN state_id SET NOT NULL,
ALTER COLUMN hospital_unit_id SET NOT NULL,
ADD CONSTRAINT internment_requests_state_id_fkey FOREIGN KEY (state_id) REFERENCES public.states(id) ON DELETE CASCADE,
ADD CONSTRAINT internment_requests_hospital_unit_id_fkey FOREIGN KEY (hospital_unit_id) REFERENCES public.hospital_units(id) ON DELETE CASCADE;

ALTER TABLE public.sepsis_protocols 
ALTER COLUMN state_id SET NOT NULL,
ALTER COLUMN hospital_unit_id SET NOT NULL,
ADD CONSTRAINT sepsis_protocols_state_id_fkey FOREIGN KEY (state_id) REFERENCES public.states(id) ON DELETE CASCADE,
ADD CONSTRAINT sepsis_protocols_hospital_unit_id_fkey FOREIGN KEY (hospital_unit_id) REFERENCES public.hospital_units(id) ON DELETE CASCADE;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251128164720_4ae412ee-9941-4538-9270-27617a818995.sql
-- ---------------------------------------------------------------
BEGIN;
-- Drop the existing restrictive policy that requires authentication
DROP POLICY IF EXISTS "Authenticated users can view states" ON public.states;

-- Create a new policy allowing public read access to states
CREATE POLICY "Public users can view states"
ON public.states
FOR SELECT
USING (true);

-- Drop the existing restrictive policy for hospital_units if it exists
DROP POLICY IF EXISTS "Authenticated users can view hospital units" ON public.hospital_units;

-- Create a new policy allowing public read access to hospital_units
CREATE POLICY "Public users can view hospital units"
ON public.hospital_units
FOR SELECT
USING (true);
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251128184805_25ecacaf-f6b5-4954-ac19-3f1888b9bdca.sql
-- ---------------------------------------------------------------
BEGIN;
-- Add medical_responsibility column to patients table
ALTER TABLE public.patients 
ADD COLUMN medical_responsibility JSONB NULL;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251128185539_700e67a8-8722-446b-9663-edd1b621f3cd.sql
-- ---------------------------------------------------------------
BEGIN;
-- Add UTI-specific columns to patients table
ALTER TABLE public.patients 
ADD COLUMN uti_admission_date TIMESTAMP WITH TIME ZONE NULL,
ADD COLUMN uti_discharge_prediction TEXT NULL,
ADD COLUMN uti_allergies TEXT NULL,
ADD COLUMN uti_admission_reason TEXT NULL,
ADD COLUMN uti_current_status TEXT NULL,
ADD COLUMN uti_devices TEXT NULL,
ADD COLUMN uti_cultures_antibiotics TEXT NULL,
ADD COLUMN uti_specialties TEXT NULL;

COMMENT ON COLUMN public.patients.uti_admission_date IS 'Data e hora de admissão na UTI';
COMMENT ON COLUMN public.patients.uti_discharge_prediction IS 'Previsão de alta da UTI';
COMMENT ON COLUMN public.patients.uti_allergies IS 'Alergias do paciente';
COMMENT ON COLUMN public.patients.uti_admission_reason IS 'Motivo da admissão na UTI';
COMMENT ON COLUMN public.patients.uti_current_status IS 'Quadro clínico atual do paciente';
COMMENT ON COLUMN public.patients.uti_devices IS 'Dispositivos em uso e datas de inserção';
COMMENT ON COLUMN public.patients.uti_cultures_antibiotics IS 'Culturas coletadas e antibióticos em curso';
COMMENT ON COLUMN public.patients.uti_specialties IS 'Especialidades médicas envolvidas no caso';
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251128203034_5379d3f2-04a0-41c6-afc7-7d97834d89ce.sql
-- ---------------------------------------------------------------
BEGIN;
-- Adicionar campo uti_origin_sector para armazenar setor de origem do paciente na UTI
ALTER TABLE public.patients 
ADD COLUMN uti_origin_sector text;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251129112913_eb53b405-110d-407e-ac2f-85dbe2357b20.sql
-- ---------------------------------------------------------------
BEGIN;
-- Add internment_status column to patients table
ALTER TABLE public.patients 
ADD COLUMN internment_status TEXT DEFAULT NULL 
CHECK (internment_status IS NULL OR internment_status IN ('SOLICITACAO_PENDENTE', 'PSM_FAVORAVEL', 'AGUARDANDO_VAGA'));

-- Add internment_notes column for additional observations
ALTER TABLE public.patients 
ADD COLUMN internment_notes TEXT DEFAULT NULL;

COMMENT ON COLUMN public.patients.internment_status IS 'Status da solicitação de internação: SOLICITACAO_PENDENTE, PSM_FAVORAVEL, AGUARDANDO_VAGA';
COMMENT ON COLUMN public.patients.internment_notes IS 'Observações adicionais sobre o status de internação';
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251129115944_aa3ed1c0-9443-4016-9537-9b1a614bab49.sql
-- ---------------------------------------------------------------
BEGIN;
-- Update internment_status constraint to match new status values
ALTER TABLE public.patients DROP CONSTRAINT IF EXISTS patients_internment_status_check;

ALTER TABLE public.patients ADD CONSTRAINT patients_internment_status_check 
CHECK (internment_status IN ('SOLICITACAO_PENDENTE', 'PSM_FAVORAVEL', 'AGUARDANDO_VAGA'));
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251201111342_e8c3edd1-db65-44a3-a317-5e933258bc52.sql
-- ---------------------------------------------------------------
BEGIN;
-- Create DHD (Desospitalização Hospitalar-Dia) patients table
CREATE TABLE public.dhd_patients (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_by UUID REFERENCES auth.users(id),
  state_id UUID NOT NULL REFERENCES public.states(id),
  hospital_unit_id UUID NOT NULL REFERENCES public.hospital_units(id),
  department TEXT NOT NULL DEFAULT 'URGÊNCIA E EMERGÊNCIA ADULTO',
  
  -- Patient data
  patient_name TEXT NOT NULL,
  patient_age TEXT,
  diagnosis TEXT,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  
  -- Medication tracking
  medication_days JSONB DEFAULT '[]'::jsonb,
  
  -- DHD report
  dhd_report TEXT,
  
  -- Status
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed'))
);

-- Enable RLS
ALTER TABLE public.dhd_patients ENABLE ROW LEVEL SECURITY;

-- RLS Policies for authenticated users
CREATE POLICY "Authenticated users can view DHD patients"
  ON public.dhd_patients FOR SELECT
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can create DHD patients"
  ON public.dhd_patients FOR INSERT
  WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Authenticated users can update DHD patients"
  ON public.dhd_patients FOR UPDATE
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can delete DHD patients"
  ON public.dhd_patients FOR DELETE
  USING (auth.uid() IS NOT NULL);

-- Trigger for updated_at
CREATE TRIGGER update_dhd_patients_updated_at
  BEFORE UPDATE ON public.dhd_patients
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Create index for performance
CREATE INDEX idx_dhd_patients_status ON public.dhd_patients(status);
CREATE INDEX idx_dhd_patients_state_hospital_dept ON public.dhd_patients(state_id, hospital_unit_id, department);
CREATE INDEX idx_dhd_patients_end_date ON public.dhd_patients(end_date);
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251201112308_fc30992b-0a78-4122-bd72-f17e782418fb.sql
-- ---------------------------------------------------------------
BEGIN;
-- Add medication_schedule field to dhd_patients table
ALTER TABLE public.dhd_patients 
ADD COLUMN medication_schedule TEXT;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251201113235_d5ce5981-ba03-4bbb-b9e7-5823c8f131d9.sql
-- ---------------------------------------------------------------
BEGIN;
-- Make end_date nullable in dhd_patients table
ALTER TABLE public.dhd_patients 
ALTER COLUMN end_date DROP NOT NULL;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251202173300_3e8e0c13-e24f-48b6-a748-b6c986f7e459.sql
-- ---------------------------------------------------------------
BEGIN;
-- Add display_order column to patients table for persisting drag-and-drop order
ALTER TABLE public.patients 
ADD COLUMN IF NOT EXISTS display_order integer DEFAULT 0;

-- Create index for efficient ordering queries
CREATE INDEX IF NOT EXISTS idx_patients_display_order 
ON public.patients (hospital_unit_id, department, sector, display_order);

-- Initialize display_order for existing records based on bed_number
UPDATE public.patients 
SET display_order = COALESCE(
  CASE 
    WHEN bed_number ~ '^[0-9]+$' THEN bed_number::integer
    ELSE 0
  END, 0
)
WHERE display_order = 0 OR display_order IS NULL;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251203103918_cdb1faea-87e3-453d-aa86-b3b0ecbc56ce.sql
-- ---------------------------------------------------------------
BEGIN;
-- Adicionar novo papel 'porta' ao enum existente
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'porta';

-- Criar tabela para solicitações de alocação de leito
CREATE TABLE public.bed_allocation_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID REFERENCES public.patients(id) ON DELETE CASCADE,
  requested_by UUID REFERENCES auth.users(id),
  requested_sector TEXT NOT NULL,
  requested_bed TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'discussing', 'rejected')),
  rejection_reason TEXT,
  reviewed_by UUID,
  reviewed_at TIMESTAMP WITH TIME ZONE,
  state_id UUID NOT NULL REFERENCES public.states(id),
  hospital_unit_id UUID NOT NULL REFERENCES public.hospital_units(id),
  department TEXT NOT NULL DEFAULT 'URGÊNCIA E EMERGÊNCIA ADULTO',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Adicionar campo is_door_patient na tabela patients para identificar pacientes da porta
ALTER TABLE public.patients ADD COLUMN IF NOT EXISTS is_door_patient BOOLEAN DEFAULT false;
ALTER TABLE public.patients ADD COLUMN IF NOT EXISTS allocation_status TEXT DEFAULT NULL CHECK (allocation_status IN ('pending', 'approved', 'discussing', 'rejected', NULL));

-- Habilitar RLS
ALTER TABLE public.bed_allocation_requests ENABLE ROW LEVEL SECURITY;

-- Políticas RLS para bed_allocation_requests
CREATE POLICY "Usuários autenticados podem criar solicitações"
ON public.bed_allocation_requests
FOR INSERT
WITH CHECK (auth.uid() = requested_by);

CREATE POLICY "Usuários autenticados podem visualizar solicitações do mesmo hospital"
ON public.bed_allocation_requests
FOR SELECT
USING (auth.uid() IS NOT NULL);

CREATE POLICY "Admins e médicos podem atualizar solicitações"
ON public.bed_allocation_requests
FOR UPDATE
USING (auth.uid() IS NOT NULL);

CREATE POLICY "Admins podem deletar solicitações"
ON public.bed_allocation_requests
FOR DELETE
USING (has_role(auth.uid(), 'admin'::app_role));

-- Trigger para updated_at
CREATE TRIGGER update_bed_allocation_requests_updated_at
BEFORE UPDATE ON public.bed_allocation_requests
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Habilitar realtime para notificações em tempo real
ALTER PUBLICATION supabase_realtime ADD TABLE public.bed_allocation_requests;

-- Índices para performance
CREATE INDEX idx_bed_allocation_requests_status ON public.bed_allocation_requests(status);
CREATE INDEX idx_bed_allocation_requests_hospital_department ON public.bed_allocation_requests(hospital_unit_id, department);
CREATE INDEX idx_patients_is_door_patient ON public.patients(is_door_patient) WHERE is_door_patient = true;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251203122622_cd74fb61-db97-41d1-bc78-2e17939acb40.sql
-- ---------------------------------------------------------------
BEGIN;
-- Update role for BIGDOOR user to 'porta'
-- This should be run after the user is created through signup

-- Create a function to set up BIGDOOR user (run after signup)
CREATE OR REPLACE FUNCTION public.setup_bigdoor_user()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
BEGIN
  -- Find user by email (internal email format)
  SELECT id INTO v_user_id
  FROM auth.users
  WHERE email = 'bigdoor@sistema.local';
  
  IF v_user_id IS NULL THEN
    RAISE NOTICE 'BIGDOOR user not found. Please create the user first through signup.';
    RETURN;
  END IF;
  
  -- Update or insert role to 'porta'
  INSERT INTO public.user_roles (user_id, role)
  VALUES (v_user_id, 'porta')
  ON CONFLICT (user_id, role) DO NOTHING;
  
  -- Remove any other roles if exists
  DELETE FROM public.user_roles 
  WHERE user_id = v_user_id AND role != 'porta';
  
  -- Add department access for URGÊNCIA E EMERGÊNCIA ADULTO
  INSERT INTO public.user_departments (user_id, department)
  VALUES (v_user_id, 'URGÊNCIA E EMERGÊNCIA ADULTO')
  ON CONFLICT DO NOTHING;
  
  RAISE NOTICE 'BIGDOOR user configured successfully with porta role';
END;
$$;

-- Run the setup function
SELECT public.setup_bigdoor_user();
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251204094409_eaf446f2-3195-4844-9b65-aa3d11983a64.sql
-- ---------------------------------------------------------------
BEGIN;
-- Add 'visitante' role to the app_role enum
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'visitante';

-- Create function to setup visitante user (will be called after signup)
CREATE OR REPLACE FUNCTION public.setup_visitante_user()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid;
BEGIN
  -- Find user by email (internal email format)
  SELECT id INTO v_user_id
  FROM auth.users
  WHERE email = 'visitante@sistema.local';
  
  IF v_user_id IS NULL THEN
    RAISE NOTICE 'VISITANTE user not found. Please create the user first through signup.';
    RETURN;
  END IF;
  
  -- Update or insert role to 'visitante'
  INSERT INTO public.user_roles (user_id, role)
  VALUES (v_user_id, 'visitante')
  ON CONFLICT (user_id, role) DO NOTHING;
  
  -- Remove any other roles if exists
  DELETE FROM public.user_roles 
  WHERE user_id = v_user_id AND role != 'visitante';
  
  RAISE NOTICE 'VISITANTE user configured successfully with visitante role';
END;
$function$;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251204095026_9ecb26fb-9bb8-433b-99c0-5d8eb1330ec2.sql
-- ---------------------------------------------------------------
BEGIN;
-- Update the handle_new_user function to support visitante role from metadata
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  user_role text;
BEGIN
  INSERT INTO public.profiles (id, full_name, email)
  VALUES (
    NEW.id,
    NEW.raw_user_meta_data->>'full_name',
    CASE 
      WHEN NEW.email LIKE '%@sistema.local' THEN NULL
      ELSE NEW.email
    END
  );
  
  -- Check if role is specified in metadata
  user_role := NEW.raw_user_meta_data->>'role';
  
  -- Assign role based on metadata or default to medico
  IF user_role = 'porta' THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'porta');
  ELSIF user_role = 'visitante' THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'visitante');
  ELSIF user_role = 'admin' THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'admin');
  ELSE
    -- Default to medico role
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'medico');
  END IF;
  
  RETURN NEW;
END;
$function$;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251204095631_ceefd16b-095d-43dd-bfa9-ea467e612044.sql
-- ---------------------------------------------------------------
BEGIN;
-- Update handle_new_user to automatically assign visitante role based on username
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  user_role text;
  username text;
BEGIN
  INSERT INTO public.profiles (id, full_name, email)
  VALUES (
    NEW.id,
    NEW.raw_user_meta_data->>'full_name',
    CASE 
      WHEN NEW.email LIKE '%@sistema.local' THEN NULL
      ELSE NEW.email
    END
  );
  
  -- Get username from metadata or extract from email
  username := COALESCE(NEW.raw_user_meta_data->>'username', SPLIT_PART(NEW.email, '@', 1));
  
  -- Check if role is specified in metadata
  user_role := NEW.raw_user_meta_data->>'role';
  
  -- Auto-assign roles based on username patterns
  IF UPPER(username) = 'VISITANTE' THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'visitante');
  ELSIF UPPER(username) = 'BIGDOOR' THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'porta');
  ELSIF UPPER(username) = 'COORDENADOR' THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'admin');
  ELSIF user_role = 'porta' THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'porta');
  ELSIF user_role = 'visitante' THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'visitante');
  ELSIF user_role = 'admin' THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'admin');
  ELSE
    -- Default to medico role
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'medico');
  END IF;
  
  RETURN NEW;
END;
$function$;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251204103308_4ed73e91-78dc-4078-938b-8dbc53792ddb.sql
-- ---------------------------------------------------------------
BEGIN;
-- Update handle_new_user function to recognize MEDICOPORTA instead of BIGDOOR
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  user_role text;
  username text;
BEGIN
  INSERT INTO public.profiles (id, full_name, email)
  VALUES (
    NEW.id,
    NEW.raw_user_meta_data->>'full_name',
    CASE 
      WHEN NEW.email LIKE '%@sistema.local' THEN NULL
      ELSE NEW.email
    END
  );
  
  -- Get username from metadata or extract from email
  username := COALESCE(NEW.raw_user_meta_data->>'username', SPLIT_PART(NEW.email, '@', 1));
  
  -- Check if role is specified in metadata
  user_role := NEW.raw_user_meta_data->>'role';
  
  -- Auto-assign roles based on username patterns
  IF UPPER(username) = 'VISITANTE' THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'visitante');
  ELSIF UPPER(username) = 'MEDICOPORTA' THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'porta');
  ELSIF UPPER(username) = 'COORDENADOR' THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'admin');
  ELSIF user_role = 'porta' THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'porta');
  ELSIF user_role = 'visitante' THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'visitante');
  ELSIF user_role = 'admin' THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'admin');
  ELSE
    -- Default to medico role
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'medico');
  END IF;
  
  RETURN NEW;
END;
$function$;

-- Update setup function to use new username
CREATE OR REPLACE FUNCTION public.setup_medicoporta_user()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid;
BEGIN
  -- Find user by email (internal email format)
  SELECT id INTO v_user_id
  FROM auth.users
  WHERE email = 'medicoporta@sistema.local';
  
  IF v_user_id IS NULL THEN
    RAISE NOTICE 'MEDICOPORTA user not found. Please create the user first through signup.';
    RETURN;
  END IF;
  
  -- Update or insert role to 'porta'
  INSERT INTO public.user_roles (user_id, role)
  VALUES (v_user_id, 'porta')
  ON CONFLICT (user_id, role) DO NOTHING;
  
  -- Remove any other roles if exists
  DELETE FROM public.user_roles 
  WHERE user_id = v_user_id AND role != 'porta';
  
  -- Add department access for URGÊNCIA E EMERGÊNCIA ADULTO
  INSERT INTO public.user_departments (user_id, department)
  VALUES (v_user_id, 'URGÊNCIA E EMERGÊNCIA ADULTO')
  ON CONFLICT DO NOTHING;
  
  RAISE NOTICE 'MEDICOPORTA user configured successfully with porta role';
END;
$function$;

-- Drop old function
DROP FUNCTION IF EXISTS public.setup_bigdoor_user();
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251204130325_a1b76ae1-0241-41ec-8966-1a2aadb43e80.sql
-- ---------------------------------------------------------------
BEGIN;
-- Update setup_medicoporta_user to also assign hospital unit
CREATE OR REPLACE FUNCTION public.setup_medicoporta_user()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid;
  v_hospital_id uuid;
BEGIN
  -- Find user by email (internal email format)
  SELECT id INTO v_user_id
  FROM auth.users
  WHERE email = 'medicoporta@sistema.local';
  
  IF v_user_id IS NULL THEN
    RAISE NOTICE 'MEDICOPORTA user not found. Please create the user first through signup.';
    RETURN;
  END IF;
  
  -- Update or insert role to 'porta'
  INSERT INTO public.user_roles (user_id, role)
  VALUES (v_user_id, 'porta')
  ON CONFLICT (user_id, role) DO NOTHING;
  
  -- Remove any other roles if exists
  DELETE FROM public.user_roles 
  WHERE user_id = v_user_id AND role != 'porta';
  
  -- Add department access for URGÊNCIA E EMERGÊNCIA ADULTO
  INSERT INTO public.user_departments (user_id, department)
  VALUES (v_user_id, 'URGÊNCIA E EMERGÊNCIA ADULTO')
  ON CONFLICT DO NOTHING;
  
  -- Get the first hospital unit (Hospital Guarás) for Maranhão
  SELECT hu.id INTO v_hospital_id
  FROM public.hospital_units hu
  JOIN public.states s ON hu.state_id = s.id
  WHERE s.name = 'Maranhão'
  LIMIT 1;
  
  -- Add hospital assignment
  IF v_hospital_id IS NOT NULL THEN
    INSERT INTO public.user_hospital_assignments (user_id, hospital_unit_id)
    VALUES (v_user_id, v_hospital_id)
    ON CONFLICT DO NOTHING;
  END IF;
  
  RAISE NOTICE 'MEDICOPORTA user configured successfully with porta role, department, and hospital assignment';
END;
$function$;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251204145533_72555510-5324-4e2b-8a39-952302c5a2f6.sql
-- ---------------------------------------------------------------
BEGIN;

-- Add doctor name and office number fields to bed_allocation_requests
ALTER TABLE public.bed_allocation_requests
ADD COLUMN IF NOT EXISTS requesting_doctor_name text,
ADD COLUMN IF NOT EXISTS requesting_office_number text;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251229120059_c4174798-aca4-4fa8-b438-adc8919f9e62.sql
-- ---------------------------------------------------------------
BEGIN;
-- Enable REPLICA IDENTITY FULL for the patients table to capture complete row data during updates
ALTER TABLE public.patients REPLICA IDENTITY FULL;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20251229215238_2e526ac8-fd1e-44b1-9a37-8dc8c7064cd3.sql
-- ---------------------------------------------------------------
BEGIN;
-- Add PSM status field to patients table
-- PSM (Parecer de Solicitação Médica) indicates if the admission request was approved
-- 'favoravel' = approved, 'desfavoravel' = not approved/pending clinical improvement
ALTER TABLE public.patients
ADD COLUMN psm_status text DEFAULT NULL;

COMMENT ON COLUMN public.patients.psm_status IS 'PSM status: favoravel (approved) or desfavoravel (not approved by audit)';
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260121202954_064d72fb-b94c-44ed-96cf-12b99af6c2ad.sql
-- ---------------------------------------------------------------
BEGIN;
-- Add new column for daily conducts in UTI
ALTER TABLE public.patients 
ADD COLUMN IF NOT EXISTS uti_daily_conducts text;

-- Add comment for documentation
COMMENT ON COLUMN public.patients.uti_daily_conducts IS 'Condutas instituídas do dia na UTI - armazenado como texto separado por delimitador';
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260126221250_7220d343-706e-4c7b-bc40-2ef1d7caf542.sql
-- ---------------------------------------------------------------
BEGIN;
-- Add highlighted indices columns for all clinical subsections
ALTER TABLE public.patients 
ADD COLUMN IF NOT EXISTS highlighted_diagnoses integer[] DEFAULT ARRAY[]::integer[],
ADD COLUMN IF NOT EXISTS highlighted_medical_history integer[] DEFAULT ARRAY[]::integer[],
ADD COLUMN IF NOT EXISTS highlighted_conducts integer[] DEFAULT ARRAY[]::integer[];
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260127222126_69bffa37-d5a1-49fe-b0f6-9b9114368b5e.sql
-- ---------------------------------------------------------------
BEGIN;
-- Create function to setup MEDICOUTI user (similar to MEDICOPORTA but for UTI)
CREATE OR REPLACE FUNCTION public.setup_medicouti_user()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
BEGIN
  -- Get user ID from metadata where username is MEDICOUTI
  SELECT id INTO v_user_id
  FROM auth.users
  WHERE raw_user_meta_data->>'username' = 'MEDICOUTI'
  ORDER BY created_at DESC
  LIMIT 1;

  IF v_user_id IS NOT NULL THEN
    -- Delete existing role if any
    DELETE FROM public.user_roles WHERE user_id = v_user_id;
    
    -- Insert medico role (UTI access)
    INSERT INTO public.user_roles (user_id, role)
    VALUES (v_user_id, 'medico')
    ON CONFLICT (user_id, role) DO NOTHING;

    -- Delete existing department assignments
    DELETE FROM public.user_departments WHERE user_id = v_user_id;

    -- Insert UTI department access only
    INSERT INTO public.user_departments (user_id, department)
    VALUES (v_user_id, 'UTI');
  END IF;
END;
$$;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260127222213_aca0e06b-dd15-48f3-8d54-d6f83b70244b.sql
-- ---------------------------------------------------------------
BEGIN;
-- Update handle_new_user trigger to recognize MEDICOUTI username
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  user_role text;
  username text;
BEGIN
  INSERT INTO public.profiles (id, full_name, email)
  VALUES (
    NEW.id,
    NEW.raw_user_meta_data->>'full_name',
    CASE 
      WHEN NEW.email LIKE '%@sistema.local' THEN NULL
      ELSE NEW.email
    END
  );
  
  -- Get username from metadata or extract from email
  username := COALESCE(NEW.raw_user_meta_data->>'username', SPLIT_PART(NEW.email, '@', 1));
  
  -- Check if role is specified in metadata
  user_role := NEW.raw_user_meta_data->>'role';
  
  -- Auto-assign roles based on username patterns
  IF UPPER(username) = 'VISITANTE' THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'visitante');
  ELSIF UPPER(username) = 'MEDICOPORTA' THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'porta');
  ELSIF UPPER(username) = 'MEDICOUTI' THEN
    -- MEDICOUTI gets medico role with UTI department access
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'medico');
    -- Add UTI department access
    INSERT INTO public.user_departments (user_id, department)
    VALUES (NEW.id, 'UTI');
  ELSIF UPPER(username) = 'COORDENADOR' THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'admin');
  ELSIF user_role = 'porta' THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'porta');
  ELSIF user_role = 'visitante' THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'visitante');
  ELSIF user_role = 'admin' THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'admin');
  ELSE
    -- Default to medico role
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'medico');
  END IF;
  
  RETURN NEW;
END;
$$;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260129183558_d305092a-5d8e-4492-baa0-5a9e95b1b52c.sql
-- ---------------------------------------------------------------
BEGIN;
-- =============================================================
-- TRILHA DE AUDITORIA PARA CONFORMIDADE LGPD E CFM 1.821/2007
-- =============================================================

-- Tipo enum para ações de auditoria
CREATE TYPE public.audit_action AS ENUM ('INSERT', 'UPDATE', 'DELETE', 'SELECT', 'LOGIN', 'LOGOUT');

-- Tabela principal de logs de auditoria
CREATE TABLE public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Informações do usuário
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  user_email TEXT,
  user_role TEXT,
  -- Informações da ação
  action audit_action NOT NULL,
  table_name TEXT NOT NULL,
  record_id UUID,
  -- Dados da mudança (para UPDATE mostra antes/depois)
  old_data JSONB,
  new_data JSONB,
  changed_fields TEXT[],
  -- Metadados da requisição
  ip_address INET,
  user_agent TEXT,
  session_id TEXT,
  -- Contexto hospitalar
  hospital_unit_id UUID REFERENCES public.hospital_units(id) ON DELETE SET NULL,
  state_id UUID REFERENCES public.states(id) ON DELETE SET NULL,
  department TEXT,
  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- Índices para busca rápida
  CONSTRAINT audit_logs_action_check CHECK (action IS NOT NULL)
);

-- Índices para performance em consultas de auditoria
CREATE INDEX idx_audit_logs_user_id ON public.audit_logs(user_id);
CREATE INDEX idx_audit_logs_table_name ON public.audit_logs(table_name);
CREATE INDEX idx_audit_logs_record_id ON public.audit_logs(record_id);
CREATE INDEX idx_audit_logs_created_at ON public.audit_logs(created_at DESC);
CREATE INDEX idx_audit_logs_action ON public.audit_logs(action);
CREATE INDEX idx_audit_logs_hospital_unit ON public.audit_logs(hospital_unit_id);

-- Habilitar RLS
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Apenas admins podem visualizar logs de auditoria
CREATE POLICY "Only admins can view audit logs"
  ON public.audit_logs
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- Sistema pode inserir logs (via triggers)
CREATE POLICY "System can insert audit logs"
  ON public.audit_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Ninguém pode atualizar ou deletar logs (imutabilidade)
-- Não criar policies para UPDATE/DELETE = negado por padrão

-- =============================================================
-- FUNÇÃO GENÉRICA DE AUDITORIA
-- =============================================================

CREATE OR REPLACE FUNCTION public.audit_trigger_function()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_old_data JSONB;
  v_new_data JSONB;
  v_changed_fields TEXT[];
  v_record_id UUID;
  v_user_id UUID;
  v_user_email TEXT;
  v_user_role TEXT;
  v_hospital_unit_id UUID;
  v_state_id UUID;
  v_department TEXT;
  key_name TEXT;
BEGIN
  -- Capturar informações do usuário atual
  v_user_id := auth.uid();
  
  -- Buscar email e role do usuário
  SELECT email INTO v_user_email FROM auth.users WHERE id = v_user_id;
  SELECT role INTO v_user_role FROM public.user_roles WHERE user_id = v_user_id LIMIT 1;
  
  -- Determinar dados baseado na operação
  IF TG_OP = 'DELETE' THEN
    v_old_data := to_jsonb(OLD);
    v_new_data := NULL;
    v_record_id := OLD.id;
    -- Tentar extrair contexto hospitalar do registro antigo
    v_hospital_unit_id := (OLD.hospital_unit_id)::UUID;
    v_state_id := (OLD.state_id)::UUID;
    v_department := OLD.department;
  ELSIF TG_OP = 'UPDATE' THEN
    v_old_data := to_jsonb(OLD);
    v_new_data := to_jsonb(NEW);
    v_record_id := NEW.id;
    v_hospital_unit_id := (NEW.hospital_unit_id)::UUID;
    v_state_id := (NEW.state_id)::UUID;
    v_department := NEW.department;
    
    -- Identificar campos alterados
    FOR key_name IN SELECT jsonb_object_keys(v_new_data)
    LOOP
      IF v_old_data->key_name IS DISTINCT FROM v_new_data->key_name THEN
        v_changed_fields := array_append(v_changed_fields, key_name);
      END IF;
    END LOOP;
  ELSIF TG_OP = 'INSERT' THEN
    v_old_data := NULL;
    v_new_data := to_jsonb(NEW);
    v_record_id := NEW.id;
    v_hospital_unit_id := (NEW.hospital_unit_id)::UUID;
    v_state_id := (NEW.state_id)::UUID;
    v_department := NEW.department;
  END IF;
  
  -- Inserir log de auditoria
  INSERT INTO public.audit_logs (
    user_id,
    user_email,
    user_role,
    action,
    table_name,
    record_id,
    old_data,
    new_data,
    changed_fields,
    hospital_unit_id,
    state_id,
    department
  ) VALUES (
    v_user_id,
    v_user_email,
    v_user_role,
    TG_OP::audit_action,
    TG_TABLE_NAME,
    v_record_id,
    v_old_data,
    v_new_data,
    v_changed_fields,
    v_hospital_unit_id,
    v_state_id,
    v_department
  );
  
  -- Retornar o registro apropriado
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  ELSE
    RETURN NEW;
  END IF;
END;
$$;

-- =============================================================
-- TRIGGERS NAS TABELAS DE PACIENTES E DADOS SENSÍVEIS
-- =============================================================

-- Trigger para tabela patients
CREATE TRIGGER audit_patients_trigger
  AFTER INSERT OR UPDATE OR DELETE ON public.patients
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_function();

-- Trigger para tabela patient_movements
CREATE TRIGGER audit_patient_movements_trigger
  AFTER INSERT OR UPDATE OR DELETE ON public.patient_movements
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_function();

-- Trigger para tabela patient_versions
CREATE TRIGGER audit_patient_versions_trigger
  AFTER INSERT OR UPDATE OR DELETE ON public.patient_versions
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_function();

-- Trigger para tabela sepsis_protocols
CREATE TRIGGER audit_sepsis_protocols_trigger
  AFTER INSERT OR UPDATE OR DELETE ON public.sepsis_protocols
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_function();

-- Trigger para tabela shift_handovers
CREATE TRIGGER audit_shift_handovers_trigger
  AFTER INSERT OR UPDATE OR DELETE ON public.shift_handovers
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_function();

-- Trigger para tabela dhd_patients
CREATE TRIGGER audit_dhd_patients_trigger
  AFTER INSERT OR UPDATE OR DELETE ON public.dhd_patients
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_function();

-- Trigger para tabela internment_requests
CREATE TRIGGER audit_internment_requests_trigger
  AFTER INSERT OR UPDATE OR DELETE ON public.internment_requests
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_function();

-- Trigger para tabela bed_allocation_requests
CREATE TRIGGER audit_bed_allocation_requests_trigger
  AFTER INSERT OR UPDATE OR DELETE ON public.bed_allocation_requests
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_function();

-- =============================================================
-- COMENTÁRIOS PARA DOCUMENTAÇÃO
-- =============================================================

COMMENT ON TABLE public.audit_logs IS 'Trilha de auditoria para conformidade LGPD e Resolução CFM 1.821/2007. Retenção mínima: 20 anos.';
COMMENT ON COLUMN public.audit_logs.old_data IS 'Estado anterior do registro (para UPDATE e DELETE)';
COMMENT ON COLUMN public.audit_logs.new_data IS 'Novo estado do registro (para INSERT e UPDATE)';
COMMENT ON COLUMN public.audit_logs.changed_fields IS 'Lista de campos que foram alterados (para UPDATE)';
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260129185302_03e970a2-0e69-47ee-bcbe-41842ea9dcb4.sql
-- ---------------------------------------------------------------
BEGIN;
-- Add new columns to profiles table for individual user registration
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS crm TEXT,
ADD COLUMN IF NOT EXISTS specialty TEXT,
ADD COLUMN IF NOT EXISTS phone TEXT,
ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'pending',
ADD COLUMN IF NOT EXISTS approved_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS approved_by UUID;

-- Create index for faster status lookups
CREATE INDEX IF NOT EXISTS idx_profiles_status ON public.profiles(status);

-- Add comment for documentation
COMMENT ON COLUMN public.profiles.status IS 'User status: pending, approved, rejected, suspended';
COMMENT ON COLUMN public.profiles.crm IS 'Medical registration number (Conselho Regional de Medicina)';

-- Update RLS policies for profiles to allow insert on signup
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile" 
ON public.profiles 
FOR INSERT 
WITH CHECK (auth.uid() = id);

-- Allow admins to update any profile (for approval)
DROP POLICY IF EXISTS "Admins can update all profiles" ON public.profiles;
CREATE POLICY "Admins can update all profiles" 
ON public.profiles 
FOR UPDATE 
USING (has_role(auth.uid(), 'admin'::app_role));

-- Allow admins to delete profiles
DROP POLICY IF EXISTS "Admins can delete profiles" ON public.profiles;
CREATE POLICY "Admins can delete profiles" 
ON public.profiles 
FOR DELETE 
USING (has_role(auth.uid(), 'admin'::app_role));
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260129203938_d82380d6-213e-444e-a076-68a8135697d2.sql
-- ---------------------------------------------------------------
BEGIN;
-- Tabela para registro de consentimentos LGPD
CREATE TABLE public.user_consents (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  consent_type TEXT NOT NULL, -- 'terms_of_use', 'privacy_policy', 'data_processing'
  consent_version TEXT NOT NULL, -- Versão do documento aceito
  accepted_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  ip_address INET,
  user_agent TEXT,
  revoked_at TIMESTAMP WITH TIME ZONE,
  revoked_reason TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id, consent_type, consent_version)
);

-- Índices para consultas frequentes
CREATE INDEX idx_user_consents_user_id ON public.user_consents(user_id);
CREATE INDEX idx_user_consents_type ON public.user_consents(consent_type);
CREATE INDEX idx_user_consents_accepted ON public.user_consents(accepted_at);

-- Enable RLS
ALTER TABLE public.user_consents ENABLE ROW LEVEL SECURITY;

-- Política: usuários podem ver apenas seus próprios consentimentos
CREATE POLICY "Users can view own consents"
ON public.user_consents
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- Política: usuários podem inserir seus próprios consentimentos
CREATE POLICY "Users can insert own consents"
ON public.user_consents
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- Política: admins podem ver todos os consentimentos (para auditoria)
CREATE POLICY "Admins can view all consents"
ON public.user_consents
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- Adicionar coluna de última aceitação de termos no perfil
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS terms_accepted_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS terms_version TEXT,
ADD COLUMN IF NOT EXISTS data_export_requested_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS data_deletion_requested_at TIMESTAMP WITH TIME ZONE;

-- Tabela para solicitações de portabilidade/exclusão de dados
CREATE TABLE public.data_requests (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  request_type TEXT NOT NULL CHECK (request_type IN ('export', 'deletion', 'rectification')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'rejected')),
  requested_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  processed_at TIMESTAMP WITH TIME ZONE,
  processed_by UUID,
  notes TEXT,
  export_url TEXT,
  export_expires_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Índices
CREATE INDEX idx_data_requests_user_id ON public.data_requests(user_id);
CREATE INDEX idx_data_requests_status ON public.data_requests(status);
CREATE INDEX idx_data_requests_type ON public.data_requests(request_type);

-- Enable RLS
ALTER TABLE public.data_requests ENABLE ROW LEVEL SECURITY;

-- Políticas para data_requests
CREATE POLICY "Users can view own data requests"
ON public.data_requests
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own data requests"
ON public.data_requests
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins can view all data requests"
ON public.data_requests
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update data requests"
ON public.data_requests
FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- Tabela para configuração de retenção de dados
CREATE TABLE public.data_retention_policies (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  table_name TEXT NOT NULL UNIQUE,
  retention_years INTEGER NOT NULL DEFAULT 20, -- CFM exige 20 anos para prontuários
  description TEXT,
  legal_basis TEXT, -- Lei que fundamenta a retenção
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Inserir políticas de retenção padrão (CFM 1.821/2007)
INSERT INTO public.data_retention_policies (table_name, retention_years, description, legal_basis) VALUES
('patients', 20, 'Dados de pacientes e prontuários', 'Resolução CFM 1.821/2007 - Art. 7º'),
('patient_movements', 20, 'Histórico de movimentações de pacientes', 'Resolução CFM 1.821/2007 - Art. 7º'),
('audit_logs', 20, 'Logs de auditoria do sistema', 'LGPD Art. 37 + CFM 1.821/2007'),
('shift_handovers', 20, 'Passagens de plantão', 'Resolução CFM 1.821/2007'),
('sepsis_protocols', 20, 'Protocolos de sepse', 'Resolução CFM 1.821/2007'),
('user_consents', 5, 'Registros de consentimento', 'LGPD Art. 8º'),
('profiles', 5, 'Perfis de usuários', 'LGPD Art. 16'),
('data_requests', 5, 'Solicitações de dados LGPD', 'LGPD Art. 18');

-- Enable RLS
ALTER TABLE public.data_retention_policies ENABLE ROW LEVEL SECURITY;

-- Apenas admins podem gerenciar políticas de retenção
CREATE POLICY "Admins can manage retention policies"
ON public.data_retention_policies
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- Usuários autenticados podem visualizar políticas
CREATE POLICY "Authenticated users can view retention policies"
ON public.data_retention_policies
FOR SELECT
TO authenticated
USING (true);
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260129203947_d47ef9ac-7ec6-480f-b57a-1153cd12d0e0.sql
-- ---------------------------------------------------------------
BEGIN;
-- Corrigir política de retenção para ser mais restritiva
DROP POLICY IF EXISTS "Authenticated users can view retention policies" ON public.data_retention_policies;

-- Apenas admins e médicos podem visualizar políticas de retenção
CREATE POLICY "Authorized users can view retention policies"
ON public.data_retention_policies
FOR SELECT
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin') OR 
  public.has_role(auth.uid(), 'medico')
);
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260129205019_77ae3390-a3bd-49c4-bc8a-a37e4c1934aa.sql
-- ---------------------------------------------------------------
BEGIN;
-- Tabela para solicitações de reset de senha
CREATE TABLE public.password_reset_requests (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT NOT NULL,
  crm TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'completed')),
  requested_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  reviewed_at TIMESTAMP WITH TIME ZONE,
  reviewed_by UUID,
  reviewer_notes TEXT,
  new_password_set_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Índices
CREATE INDEX idx_password_reset_status ON public.password_reset_requests(status);
CREATE INDEX idx_password_reset_username ON public.password_reset_requests(username);
CREATE INDEX idx_password_reset_crm ON public.password_reset_requests(crm);

-- Enable RLS
ALTER TABLE public.password_reset_requests ENABLE ROW LEVEL SECURITY;

-- Qualquer pessoa pode inserir solicitação (não autenticado)
CREATE POLICY "Anyone can request password reset"
ON public.password_reset_requests
FOR INSERT
TO anon, authenticated
WITH CHECK (true);

-- Admins podem ver todas as solicitações
CREATE POLICY "Admins can view all reset requests"
ON public.password_reset_requests
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- Admins podem atualizar solicitações
CREATE POLICY "Admins can update reset requests"
ON public.password_reset_requests
FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260129215015_967e9ad4-ce86-40b0-ae1c-612572161404.sql
-- ---------------------------------------------------------------
BEGIN;
-- Create a helper function to update user password
CREATE OR REPLACE FUNCTION public.admin_update_user_password(
  p_email TEXT,
  p_new_password TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID;
  v_result JSONB;
BEGIN
  -- Find user by email
  SELECT id INTO v_user_id
  FROM auth.users
  WHERE email = p_email;
  
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'User not found', 'email', p_email);
  END IF;
  
  -- Update password using encrypted_password
  UPDATE auth.users
  SET 
    encrypted_password = crypt(p_new_password, gen_salt('bf')),
    updated_at = now()
  WHERE id = v_user_id;
  
  RETURN jsonb_build_object('success', true, 'user_id', v_user_id, 'email', p_email);
END;
$$;

-- Create function to get auth user by email
CREATE OR REPLACE FUNCTION public.get_auth_user_id_by_email(p_email TEXT)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID;
BEGIN
  SELECT id INTO v_user_id
  FROM auth.users
  WHERE email = p_email;
  
  RETURN v_user_id;
END;
$$;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260129215104_274fd997-589b-4ff2-830b-53d30943f475.sql
-- ---------------------------------------------------------------
BEGIN;
-- Enable pgcrypto extension for password hashing
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- Recreate the function using the extensions schema
CREATE OR REPLACE FUNCTION public.admin_update_user_password(
  p_email TEXT,
  p_new_password TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user_id UUID;
BEGIN
  -- Find user by email
  SELECT id INTO v_user_id
  FROM auth.users
  WHERE email = p_email;
  
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'User not found', 'email', p_email);
  END IF;
  
  -- Update password using encrypted_password with pgcrypto
  UPDATE auth.users
  SET 
    encrypted_password = extensions.crypt(p_new_password, extensions.gen_salt('bf')),
    updated_at = now()
  WHERE id = v_user_id;
  
  RETURN jsonb_build_object('success', true, 'user_id', v_user_id, 'email', p_email);
END;
$$;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260201042555_ef576d47-420c-4c1a-b594-4ca6c56eab05.sql
-- ---------------------------------------------------------------
BEGIN;
-- Add is_vacant column to patients table for UTI bed vacancy tracking
ALTER TABLE public.patients 
ADD COLUMN IF NOT EXISTS is_vacant boolean DEFAULT false;

-- Add comment for documentation
COMMENT ON COLUMN public.patients.is_vacant IS 'Indicates if the bed is vacant (true) or occupied by a patient (false)';
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260210093134_7856fa19-45ee-477a-aedb-06603c3d8533.sql
-- ---------------------------------------------------------------
BEGIN;

-- Create conduct history table for tracking clinical decision changes
CREATE TABLE public.conduct_history (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  field_name TEXT NOT NULL, -- e.g. 'diagnoses', 'pendencies', 'relevant_exams', 'schedule', 'medical_history'
  old_value TEXT,
  new_value TEXT,
  changed_by UUID REFERENCES auth.users(id),
  changed_by_email TEXT,
  hospital_unit_id UUID NOT NULL REFERENCES public.hospital_units(id),
  state_id UUID NOT NULL REFERENCES public.states(id),
  department TEXT NOT NULL DEFAULT 'URGÊNCIA E EMERGÊNCIA ADULTO',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.conduct_history ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Authenticated users can view conduct history"
ON public.conduct_history FOR SELECT
USING (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can insert conduct history"
ON public.conduct_history FOR INSERT
WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Admins can delete conduct history"
ON public.conduct_history FOR DELETE
USING (has_role(auth.uid(), 'admin'::app_role));

-- Index for fast patient lookups
CREATE INDEX idx_conduct_history_patient_id ON public.conduct_history(patient_id);
CREATE INDEX idx_conduct_history_created_at ON public.conduct_history(created_at DESC);
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260210094409_4af5f0d6-78d3-45b1-9261-921147cf2363.sql
-- ---------------------------------------------------------------
BEGIN;

-- Create therapeutic_templates table
CREATE TABLE public.therapeutic_templates (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  protocol_type TEXT NOT NULL, -- e.g., 'SEPSE', 'AVC', 'DOR TORÁCICA'
  description TEXT,
  items JSONB NOT NULL DEFAULT '[]'::jsonb, -- array of template items (strings for pendencies)
  hospital_unit_id UUID REFERENCES public.hospital_units(id),
  state_id UUID REFERENCES public.states(id),
  is_global BOOLEAN NOT NULL DEFAULT false, -- true = available to all units
  created_by UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.therapeutic_templates ENABLE ROW LEVEL SECURITY;

-- All authenticated users can view templates
CREATE POLICY "Authenticated users can view templates"
  ON public.therapeutic_templates
  FOR SELECT
  TO authenticated
  USING (true);

-- Only admins can create templates
CREATE POLICY "Admins can create templates"
  ON public.therapeutic_templates
  FOR INSERT
  TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Only admins can update templates
CREATE POLICY "Admins can update templates"
  ON public.therapeutic_templates
  FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- Only admins can delete templates
CREATE POLICY "Admins can delete templates"
  ON public.therapeutic_templates
  FOR DELETE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- Create trigger for updated_at
CREATE TRIGGER update_therapeutic_templates_updated_at
  BEFORE UPDATE ON public.therapeutic_templates
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260210110116_aa607a70-3c5e-438f-a9d1-e1e6060c8a00.sql
-- ---------------------------------------------------------------
BEGIN;

-- Enable unaccent extension for accent-insensitive search
CREATE EXTENSION IF NOT EXISTS unaccent SCHEMA extensions;

-- Function for accent-insensitive patient search
CREATE OR REPLACE FUNCTION public.search_patients_global(
  p_search_term text,
  p_hospital_unit_id uuid,
  p_state_id uuid,
  p_limit int DEFAULT 8
)
RETURNS TABLE (
  id uuid,
  name text,
  bed_number text,
  sector text,
  department text,
  diagnoses text
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, extensions
AS $$
  SELECT p.id, p.name, p.bed_number, p.sector, p.department, p.diagnoses
  FROM public.patients p
  WHERE p.hospital_unit_id = p_hospital_unit_id
    AND p.state_id = p_state_id
    AND p.name IS NOT NULL
    AND trim(p.name) != ''
    AND (
      unaccent(lower(p.name)) LIKE '%' || unaccent(lower(p_search_term)) || '%'
      OR unaccent(lower(p.bed_number)) LIKE '%' || unaccent(lower(p_search_term)) || '%'
      OR unaccent(lower(COALESCE(p.diagnoses, ''))) LIKE '%' || unaccent(lower(p_search_term)) || '%'
    )
  LIMIT p_limit;
$$;

-- Function for accent-insensitive movement search
CREATE OR REPLACE FUNCTION public.search_movements_global(
  p_search_term text,
  p_hospital_unit_id uuid,
  p_state_id uuid,
  p_limit int DEFAULT 6
)
RETURNS TABLE (
  id uuid,
  patient_name text,
  movement_type text,
  destination text,
  patient_sector text,
  patient_bed text,
  created_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, extensions
AS $$
  SELECT pm.id, pm.patient_name, pm.movement_type, pm.destination, pm.patient_sector, pm.patient_bed, pm.created_at
  FROM public.patient_movements pm
  WHERE pm.hospital_unit_id = p_hospital_unit_id
    AND pm.state_id = p_state_id
    AND (
      unaccent(lower(pm.patient_name)) LIKE '%' || unaccent(lower(p_search_term)) || '%'
      OR unaccent(lower(COALESCE(pm.destination, ''))) LIKE '%' || unaccent(lower(p_search_term)) || '%'
      OR unaccent(lower(COALESCE(pm.patient_bed, ''))) LIKE '%' || unaccent(lower(p_search_term)) || '%'
    )
  ORDER BY pm.created_at DESC
  LIMIT p_limit;
$$;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260219222916_33b2a4cc-dd54-48a2-a8f6-bd2651a01895.sql
-- ---------------------------------------------------------------
BEGIN;

-- Add patient_category column to patients table
ALTER TABLE public.patients 
ADD COLUMN patient_category text DEFAULT NULL;

-- Add comment for documentation
COMMENT ON COLUMN public.patients.patient_category IS 'Patient category: clinico, cirurgico, obstetrico, trauma';
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260312131514_4ae58a28-f384-4574-a9e8-34740a75a98a.sql
-- ---------------------------------------------------------------
BEGIN;

CREATE TABLE public.medical_reports (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  patient_id UUID REFERENCES public.patients(id) ON DELETE SET NULL,
  patient_name TEXT NOT NULL,
  patient_age TEXT,
  patient_bed TEXT,
  patient_sector TEXT,
  report_content TEXT NOT NULL,
  created_by UUID,
  created_by_email TEXT,
  hospital_unit_id UUID NOT NULL REFERENCES public.hospital_units(id),
  state_id UUID NOT NULL REFERENCES public.states(id),
  department TEXT NOT NULL DEFAULT 'URGÊNCIA E EMERGÊNCIA ADULTO',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.medical_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view medical reports"
  ON public.medical_reports FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can create medical reports"
  ON public.medical_reports FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Admins can delete medical reports"
  ON public.medical_reports FOR DELETE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260312134212_a4b97f4e-7e54-41f4-bb70-ba285755bc7a.sql
-- ---------------------------------------------------------------
BEGIN;

CREATE TABLE public.patient_evolutions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  created_by UUID,
  created_by_email TEXT,
  hospital_unit_id UUID NOT NULL REFERENCES public.hospital_units(id),
  state_id UUID NOT NULL REFERENCES public.states(id),
  department TEXT NOT NULL DEFAULT 'URGÊNCIA E EMERGÊNCIA ADULTO',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.patient_evolutions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view evolutions"
  ON public.patient_evolutions FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can create evolutions"
  ON public.patient_evolutions FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Admins can delete evolutions"
  ON public.patient_evolutions FOR DELETE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260312140045_20bd143f-3391-4137-8586-71112fa6b123.sql
-- ---------------------------------------------------------------
BEGIN;
ALTER TABLE public.patient_evolutions ADD COLUMN IF NOT EXISTS suspended boolean NOT NULL DEFAULT false;
ALTER TABLE public.patient_evolutions ADD COLUMN IF NOT EXISTS suspended_at timestamp with time zone;
ALTER TABLE public.patient_evolutions ADD COLUMN IF NOT EXISTS suspended_by text;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260316120947_9964b6ab-3385-4f3e-a47f-920f37ceaaee.sql
-- ---------------------------------------------------------------
BEGIN;
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'prescritor';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'uti';
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260316185515_f5b3ed58-6b95-4390-8971-60023c65153f.sql
-- ---------------------------------------------------------------
BEGIN;
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'recepcao';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'enfermagem';
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260316185627_3b223dd7-5303-4529-a4a6-838ba7619604.sql
-- ---------------------------------------------------------------
BEGIN;
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  user_role text;
  username text;
BEGIN
  INSERT INTO public.profiles (id, full_name, email)
  VALUES (
    NEW.id,
    NEW.raw_user_meta_data->>'full_name',
    CASE 
      WHEN NEW.email LIKE '%@sistema.local' THEN NULL
      ELSE NEW.email
    END
  );
  
  username := COALESCE(NEW.raw_user_meta_data->>'username', SPLIT_PART(NEW.email, '@', 1));
  user_role := NEW.raw_user_meta_data->>'role';
  
  IF UPPER(username) = 'VISITANTE' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'visitante');
  ELSIF UPPER(username) = 'MEDICOPORTA' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'porta');
  ELSIF UPPER(username) = 'MEDICOUTI' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'medico');
    INSERT INTO public.user_departments (user_id, department) VALUES (NEW.id, 'UTI');
  ELSIF UPPER(username) = 'COORDENADOR' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin');
  ELSIF user_role = 'porta' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'porta');
  ELSIF user_role = 'visitante' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'visitante');
  ELSIF user_role = 'admin' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin');
  ELSIF user_role = 'prescritor' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'prescritor');
  ELSIF user_role = 'uti' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'uti');
  ELSIF user_role = 'recepcao' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'recepcao');
  ELSIF user_role = 'enfermagem' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'enfermagem');
  ELSE
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'medico');
  END IF;
  
  RETURN NEW;
END;
$function$;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260316191732_c3b077dc-dc6d-46eb-b907-62e5eba7a005.sql
-- ---------------------------------------------------------------
BEGIN;
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'fisioterapia';
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260316191934_b23c6fae-48bc-4774-81da-7882f7401527.sql
-- ---------------------------------------------------------------
BEGIN;
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  user_role text;
  username text;
BEGIN
  INSERT INTO public.profiles (id, full_name, email)
  VALUES (
    NEW.id,
    NEW.raw_user_meta_data->>'full_name',
    CASE 
      WHEN NEW.email LIKE '%@sistema.local' THEN NULL
      ELSE NEW.email
    END
  );
  
  username := COALESCE(NEW.raw_user_meta_data->>'username', SPLIT_PART(NEW.email, '@', 1));
  user_role := NEW.raw_user_meta_data->>'role';
  
  IF UPPER(username) = 'VISITANTE' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'visitante');
  ELSIF UPPER(username) = 'MEDICOPORTA' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'porta');
  ELSIF UPPER(username) = 'MEDICOUTI' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'medico');
    INSERT INTO public.user_departments (user_id, department) VALUES (NEW.id, 'UTI');
  ELSIF UPPER(username) = 'COORDENADOR' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin');
  ELSIF user_role = 'porta' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'porta');
  ELSIF user_role = 'visitante' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'visitante');
  ELSIF user_role = 'admin' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin');
  ELSIF user_role = 'prescritor' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'prescritor');
  ELSIF user_role = 'uti' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'uti');
  ELSIF user_role = 'recepcao' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'recepcao');
  ELSIF user_role = 'enfermagem' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'enfermagem');
  ELSIF user_role = 'fisioterapia' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'fisioterapia');
  ELSE
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'medico');
  END IF;
  
  RETURN NEW;
END;
$function$;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260326005308_86887efb-c62d-4874-aab4-95fc6298eee1.sql
-- ---------------------------------------------------------------
BEGIN;
DROP TRIGGER IF EXISTS audit_sepsis_protocols_trigger ON public.sepsis_protocols;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260326014106_1b15af55-e54a-40fe-ba57-263cc8e65266.sql
-- ---------------------------------------------------------------
BEGIN;
ALTER TABLE public.sepsis_protocols 
  ADD COLUMN IF NOT EXISTS antibiotic_administration_date date,
  ADD COLUMN IF NOT EXISTS antibiotic_administration_time time without time zone,
  ADD COLUMN IF NOT EXISTS antibiotic_names text;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260326014948_e5f4945f-c638-47ed-901e-94b8d0c5646c.sql
-- ---------------------------------------------------------------
BEGIN;

-- Remove old test protocols that were linked to wrong department patients
DELETE FROM sepsis_protocols WHERE patient_id IN (
  'cae1e145-ad4b-4bfd-9642-52d6d8c0193c',
  '5739128e-d8fd-4d76-9723-139ced224811',
  'aaaaaaaa-bbbb-cccc-dddd-eeeeeeee0001'
);

-- Remove fictional test patient
DELETE FROM patients WHERE id = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeee0001';

-- Insert sepsis protocol for JOSE AUGUSTO MONTEIRO (yellow A01 - ADULTO)
INSERT INTO sepsis_protocols (
  patient_id, patient_name, hospital_unit_id, state_id,
  opening_date, opening_time,
  sirs_temp_high, sirs_heart_rate,
  has_infection, has_organic_dysfunction,
  created_by
) VALUES (
  '9e0200b5-bdd8-408b-9369-d4995b36ea57',
  'JOSE AUGUSTO MONTEIRO',
  'c6363372-65c0-4dd2-955c-7cd3bfa23dd3',
  'c286ecc8-c509-4f90-b3cd-0cf68efd3733',
  CURRENT_DATE, CURRENT_TIME,
  true, true,
  true, true,
  'e6fc50f9-4e4a-4586-82bc-d414fb2ec98a'
);

-- Insert sepsis protocol for LIVIA MARIA REGO SANTOS (blue F07 - ADULTO) with HC+ATB
INSERT INTO sepsis_protocols (
  patient_id, patient_name, hospital_unit_id, state_id,
  opening_date, opening_time,
  sirs_temp_high, sirs_respiratory_rate,
  has_infection, has_organic_dysfunction,
  focus_urinary,
  blood_culture_date, blood_culture_time,
  antibiotic_prescription_date, antibiotic_prescription_time,
  created_by
) VALUES (
  '8d033576-fcdc-4f61-9a80-03df79a2d193',
  'LIVIA MARIA REGO SANTOS',
  'c6363372-65c0-4dd2-955c-7cd3bfa23dd3',
  'c286ecc8-c509-4f90-b3cd-0cf68efd3733',
  CURRENT_DATE, CURRENT_TIME,
  true, true,
  true, true,
  true,
  CURRENT_DATE, CURRENT_TIME,
  CURRENT_DATE, CURRENT_TIME,
  'e6fc50f9-4e4a-4586-82bc-d414fb2ec98a'
);
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260326020611_fa2392c9-c21e-4bd8-94fc-ff868ba54e2c.sql
-- ---------------------------------------------------------------
BEGIN;

CREATE POLICY "Criador pode deletar próprio protocolo"
ON public.sepsis_protocols
FOR DELETE
TO public
USING (auth.uid() = created_by);
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260326064039_e8bebc7d-bfb7-4fa0-a7c7-4e09468eae57.sql
-- ---------------------------------------------------------------
BEGIN;
ALTER PUBLICATION supabase_realtime ADD TABLE public.sepsis_protocols;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260326180031_d6b2edac-21c6-48bd-9d3d-a98b3a73bdb0.sql
-- ---------------------------------------------------------------
BEGIN;
CREATE POLICY "Usuários autenticados podem atualizar protocolos de sepse"
ON public.sepsis_protocols
FOR UPDATE
TO authenticated
USING (auth.uid() IS NOT NULL)
WITH CHECK (auth.uid() IS NOT NULL);
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260326180100_af4ba516-0d52-45aa-8051-00a8800d6a5e.sql
-- ---------------------------------------------------------------
BEGIN;
DROP POLICY IF EXISTS "Usuários autenticados podem atualizar protocolos de sepse" ON public.sepsis_protocols;

CREATE POLICY "Profissionais podem atualizar protocolos de sepse"
ON public.sepsis_protocols
FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.user_roles ur
    WHERE ur.user_id = auth.uid()
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.user_roles ur
    WHERE ur.user_id = auth.uid()
  )
);
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260406181526_18c76dc6-6cd0-4a4b-8bf5-cf119883df30.sql
-- ---------------------------------------------------------------
BEGIN;

CREATE TABLE public.clinicus_access (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL UNIQUE,
  enabled boolean NOT NULL DEFAULT false,
  enabled_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.clinicus_access ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage clinicus access"
ON public.clinicus_access
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users can view own clinicus access"
ON public.clinicus_access
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

CREATE TRIGGER update_clinicus_access_updated_at
BEFORE UPDATE ON public.clinicus_access
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260424213844_b2bd2e3b-7da2-4130-a54a-cbb0aca305b5.sql
-- ---------------------------------------------------------------
BEGIN;
-- Adicionar papel 'operacional' ao enum app_role
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'operacional';

-- Tabela de chamados de transporte/condutores
CREATE TABLE public.transport_requests (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  hospital_unit_id UUID NOT NULL,
  state_id UUID NOT NULL,
  department TEXT,
  request_type TEXT NOT NULL DEFAULT 'patient', -- 'patient' | 'general'
  patient_id UUID,
  patient_name TEXT,
  patient_bed TEXT,
  origin TEXT NOT NULL,
  destination TEXT NOT NULL,
  description TEXT,
  priority TEXT NOT NULL DEFAULT 'normal', -- 'low' | 'normal' | 'high' | 'urgent'
  status TEXT NOT NULL DEFAULT 'pending', -- 'pending' | 'accepted' | 'in_progress' | 'completed' | 'cancelled'
  requested_by UUID,
  requested_by_name TEXT,
  assigned_to UUID,
  assigned_to_name TEXT,
  accepted_at TIMESTAMP WITH TIME ZONE,
  started_at TIMESTAMP WITH TIME ZONE,
  completed_at TIMESTAMP WITH TIME ZONE,
  cancelled_at TIMESTAMP WITH TIME ZONE,
  cancellation_reason TEXT,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.transport_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Auth users can view transport requests"
  ON public.transport_requests FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Auth users can create transport requests"
  ON public.transport_requests FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = requested_by);

CREATE POLICY "Auth users can update transport requests"
  ON public.transport_requests FOR UPDATE
  TO authenticated
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Admins can delete transport requests"
  ON public.transport_requests FOR DELETE
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER update_transport_requests_updated_at
  BEFORE UPDATE ON public.transport_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX idx_transport_requests_status ON public.transport_requests(status);
CREATE INDEX idx_transport_requests_hospital ON public.transport_requests(hospital_unit_id, state_id);
CREATE INDEX idx_transport_requests_assigned ON public.transport_requests(assigned_to);

-- Tabela de eventos do ciclo de vida do leito
CREATE TABLE public.bed_lifecycle_events (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  hospital_unit_id UUID NOT NULL,
  state_id UUID NOT NULL,
  department TEXT,
  bed_number TEXT NOT NULL,
  sector TEXT,
  patient_id UUID,
  patient_name TEXT,
  event_type TEXT NOT NULL, -- 'medical_discharge' | 'administrative_discharge' | 'bed_vacated' | 'cleaning_started' | 'cleaning_finished' | 'bed_released' | 'bed_occupied'
  event_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  registered_by UUID,
  registered_by_name TEXT,
  notes TEXT,
  cycle_id UUID, -- agrupa todos os eventos de um mesmo ciclo de giro do leito
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.bed_lifecycle_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Auth users can view bed lifecycle events"
  ON public.bed_lifecycle_events FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Auth users can create bed lifecycle events"
  ON public.bed_lifecycle_events FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = registered_by);

CREATE POLICY "Admins can delete bed lifecycle events"
  ON public.bed_lifecycle_events FOR DELETE
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE INDEX idx_bed_lifecycle_bed ON public.bed_lifecycle_events(hospital_unit_id, state_id, bed_number);
CREATE INDEX idx_bed_lifecycle_cycle ON public.bed_lifecycle_events(cycle_id);
CREATE INDEX idx_bed_lifecycle_event_at ON public.bed_lifecycle_events(event_at DESC);

-- Habilitar realtime
ALTER TABLE public.transport_requests REPLICA IDENTITY FULL;
ALTER TABLE public.bed_lifecycle_events REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.transport_requests;
ALTER PUBLICATION supabase_realtime ADD TABLE public.bed_lifecycle_events;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260427051129_d844c083-de9a-4d9b-a605-86d8b2dc3020.sql
-- ---------------------------------------------------------------
BEGIN;
-- Substituir todos os pacientes da UTI 2 (sector='yellow') no Hospital Guarás/Maranhão
-- Com base em planilha clínica fornecida pelo usuário (28/04/2026)

DO $$
DECLARE
  v_state_id uuid := 'c286ecc8-c509-4f90-b3cd-0cf68efd3733';
  v_unit_id  uuid := 'c6363372-65c0-4dd2-955c-7cd3bfa23dd3';
BEGIN
  -- 1) Limpar UTI 2 atual
  DELETE FROM public.patients
  WHERE sector = 'yellow'
    AND department = 'UTI'
    AND state_id = v_state_id
    AND hospital_unit_id = v_unit_id;

  -- 2) Inserir os 8 pacientes (U09 fica vago)
  INSERT INTO public.patients (
    bed_number, name, age, sector, department,
    state_id, hospital_unit_id,
    uti_admission_date, uti_discharge_prediction,
    uti_allergies, medical_history, diagnoses,
    uti_admission_reason, uti_current_status,
    uti_devices, uti_specialties,
    uti_daily_conducts, pendencies,
    display_order, is_vacant
  ) VALUES
  -- LEITO U02
  ('U02', 'JEANDERSON LUCAS DA CRUZ LOBATO', '31 ANOS (15.03.1995)', 'yellow', 'UTI',
   v_state_id, v_unit_id,
   '2026-04-20'::timestamptz, '23.04.2026',
   'NEGA', 'HIPERTENSO', 'EAP HIPERTENSIVO',
   'EAP HIPERTENSIVO', 'HIPERTENSO',
   'AVP', 'UTI + NEFROLOGIA',
   'OTIMIZADA TERAPIA ANTI-HAS | DESMAMADO NIPRIDE | EM INVESTIGAÇÃO PARA HIPERALDOSTERONISMO',
   'AVALIAR ALTA COM SEGUIMENTO EM ENFERMARIA',
   2, false),

  -- LEITO U03
  ('U03', 'JOSÉ MOUSINHO SILVA', '84 ANOS (20.07.1941)', 'yellow', 'UTI',
   v_state_id, v_unit_id,
   '2026-04-10'::timestamptz, '16.04.2026',
   'NEGA', 'DRC DIALÍTICO + HAS + DM2 + DISSECÇÃO DE AORTA + AVCi PRÉVIO',
   'DRC AGUDIZADA + DERRAME PLEURAL DE GRANDE VOLUME',
   'DRC AGUDIZADA + DERRAME PLEURAL DE GRANDE VOLUME', 'DESMAME DE NIPRIDE',
   'AVP + SHILLEY', 'UTI + NEFROLOGIA',
   'DESMAME DE NIPRIDE, REINTRODUÇÃO MINOXIDIL | COBRADA REALIZAÇÃO DE COMPRESSA FRIA E CURATIVO COMPRESSIVO EM MSE | SOLICITADO RX NA ROTINA',
   'AVALIAR ALTA COM SEGUIMENTO EM ENFERMARIA',
   3, false),

  -- LEITO U04
  ('U04', 'MARILZE NASCIMENTO FRANÇA', '80 ANOS (19.08.1945)', 'yellow', 'UTI',
   v_state_id, v_unit_id,
   '2026-03-22'::timestamptz, 'SEM PREVISÃO',
   'ESCOPOLAMINA', 'HAS + DM2 + OBESIDADE',
   'ASMA GRAVE + IRPA + DEPENDÊNCIA DA VM',
   'ASMA GRAVE + IRPA + DEPENDÊNCIA DA VM', 'ESTÁVEL',
   'CVC VJID (07/04)', 'UTI',
   'SOB MACRONEB | AUMENTO DE SECREÇÃO TRAQUEAL E MARCADORES INFLAMATÓRIOS > SOLICITO NOVO SET DE CULTURAS',
   'ACOMPANHAMENTO COM A FONOAUDIOLOGIA » EM PROGRESSÃO NUTRICIONAL | TENTA NOVO DESMAME DA VM',
   4, false),

  -- LEITO U05
  ('U05', 'MARIA DO SOCORRO DOURADO DA SILVA', '77 ANOS (10.07.1948)', 'yellow', 'UTI',
   v_state_id, v_unit_id,
   '2026-04-24'::timestamptz, '28.04.2026',
   'NEGA', 'HAS; DM; AVC 2019',
   'AVCi EXTENSO (OCLUSÃO CARÓTIDA INTERNA ESQUERDA E M1 DA ACM)',
   'AVCi EXTENSO (OCLUSÃO CARÓTIDA INTERNA ESQUERDA E M1 DA ACM)', 'AFASIA',
   'AVP', 'UTI',
   'SUSPENSO AAS E HEPARINA | MANTIDA ESTATINA DE ALTA POTÊNCIA | NCR MANTÉM CD CONSERVADORA',
   'PARECER NEUROCIRURGIA E TELENEUROLOGIA | NCR ORIENTA NOVA TC DE CONTROLE AMANHÃ (27/04)',
   5, false),

  -- LEITO U06
  ('U06', 'RUTH MENEZES DE SOUSA', '78 ANOS (08.05.1948)', 'yellow', 'UTI',
   v_state_id, v_unit_id,
   '2026-04-26'::timestamptz, 'SEM PREVISÃO',
   'NEGA', 'HAS | IC | FA CRÔNICA',
   'AVCi (OCLUSÃO PROXIMAL DE SEG M1 DA ACM)',
   'AVCi (OCLUSÃO PROXIMAL DE SEG M1 DA ACM)', 'SOB DVA',
   'CVC VSD', 'UTI',
   'MANTIDA SOB SEDOANALGESIA CONTÍNUA | ANGIOTC DE CRÂNIO REALIZADA > AUMENTO DA ÁREA ISQUÊMICA',
   'AGUARDANDO: ECOTT | DOPPLER DE CARÓTIDAS | RM DE CRÂNIO > AVALIAR NOVO TELENEURO',
   6, false),

  -- LEITO U07
  ('U07', 'ANALIA CAPPELLI DE ALBUQUERQUE', '91 ANOS (02.05.1934)', 'yellow', 'UTI',
   v_state_id, v_unit_id,
   '2026-04-26'::timestamptz, '27.04.2026',
   'NEGA', 'SEPSE DE FOCO URINÁRIO + MASSA ANEXIAL CÍSTICA EM INVESTIGAÇÃO',
   'HIPOTIREOIDISMO PÓS-CIRÚRGICO',
   'HIPOTIREOIDISMO PÓS-CIRÚRGICO', 'ESTÁVEL',
   'AVP', 'UTI',
   'RECEBIDA JÁ EM FASE DE RECUPERAÇÃO INFECTO-METABÓLICA',
   'AVALIAR ALTA COM SEGUIMENTO EM ENFERMARIA',
   7, false),

  -- LEITO U08
  ('U08', 'OTACÍLIO DOS SANTOS RODRIGUES', '38 ANOS (09.08.1987)', 'yellow', 'UTI',
   v_state_id, v_unit_id,
   '2026-04-15'::timestamptz, 'SEM PREVISÃO',
   'NEGA', 'HISTÓRIA DE TB PULMONAR / USUÁRIO DE DROGAS ILÍCITAS / FUMANTE E ETILISTA',
   '8º DPO DE LAPE POR ABDOME AGUDO (PERITONITE) + APENDICECTOMIA',
   '8º DPO DE LAPE POR ABDOME AGUDO (PERITONITE) + APENDICECTOMIA', 'EM USO DE NIPRIDE P/ CONTROLE PRESSÓRICO',
   'AVP', 'UTI + CIRURGIA GERAL',
   'ATB: PIPERACILINA + TAZOBACTAM (D1: 21.04) | ANALGESIA OTIMIZADA + PROCINÉTICOS + NEUROLÉPTICOS / MANTIDA EXPANSÃO VOLÊMICA + REPOSIÇÃO DE ELETRÓLITOS / FÓSFORO ELEVADO: CARBONATO DE CÁLCIO??',
   'KLEBSIELLA PNEUMONIAE > INFECTO ORIENTA MANTER | AGUARDANDO NPT (JÁ SOLICITADA > EM AUTORIZAÇÃO) | ENDOSCOPIA CONTRAINDICA SPP',
   8, false),

  -- LEITO U10 (U09 fica vago)
  ('U10', 'SHIGUEKO NIRASAWA DOS SANTOS', '86 ANOS (10.05.1939)', 'yellow', 'UTI',
   v_state_id, v_unit_id,
   '2026-04-23'::timestamptz, '25.04.2026',
   'NEGA', 'ALZHEIMER, HAS, USUÁRIA DE MARCAPASSO',
   'PNEUMONIA + ENCEFALOPATIA SÉPTICA',
   'PNEUMONIA + ENCEFALOPATIA SÉPTICA', 'ESTÁVEL',
   'AVP', 'UTI',
   'MANTIDA ATBTERAPIA | DESMAMADO NIPRIDE | REALIZADAS RECONCILIAÇÕES',
   'AVALIAR ALTA COM SEGUIMENTO EM ENFERMARIA',
   10, false);
END $$;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260427185637_f524ae01-9350-49b4-b679-b8579f1cbc5c.sql
-- ---------------------------------------------------------------
BEGIN;
ALTER TABLE public.patients ADD COLUMN IF NOT EXISTS birth_date date;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260430015343_54056119-0a8e-4ddf-ac13-4798fe5903d6.sql
-- ---------------------------------------------------------------
BEGIN;
-- 1. Add deletion_reason column for soft tracking via audit logs
ALTER TABLE public.sepsis_protocols
  ADD COLUMN IF NOT EXISTS deletion_reason text;

-- 2. Replace DELETE policies: admin always, creator only if still open
DROP POLICY IF EXISTS "Admins podem deletar protocolos" ON public.sepsis_protocols;
DROP POLICY IF EXISTS "Criador pode deletar próprio protocolo" ON public.sepsis_protocols;

CREATE POLICY "Admins can delete any sepsis protocol"
ON public.sepsis_protocols
FOR DELETE
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Creators can delete only open sepsis protocols"
ON public.sepsis_protocols
FOR DELETE
TO authenticated
USING (auth.uid() = created_by AND outcome IS NULL);

-- 3. Attach audit trigger to sepsis_protocols (immutable trail per LGPD/CFM)
DROP TRIGGER IF EXISTS audit_sepsis_protocols ON public.sepsis_protocols;
CREATE TRIGGER audit_sepsis_protocols
AFTER INSERT OR UPDATE OR DELETE ON public.sepsis_protocols
FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_function();
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260430015844_39e6ce99-c9b0-4d1c-9191-0cd22e7da776.sql
-- ---------------------------------------------------------------
BEGIN;
ALTER TABLE public.sepsis_protocols DROP CONSTRAINT IF EXISTS sepsis_protocols_outcome_check;
ALTER TABLE public.sepsis_protocols DROP CONSTRAINT IF EXISTS sepsis_protocols_destination_check;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260430021536_cadd3a56-1a27-44f1-937a-6905b5362b3f.sql
-- ---------------------------------------------------------------
BEGIN;
CREATE OR REPLACE FUNCTION public.audit_trigger_function()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_old_data JSONB;
  v_new_data JSONB;
  v_changed_fields TEXT[];
  v_record_id UUID;
  v_user_id UUID;
  v_user_email TEXT;
  v_user_role TEXT;
  v_hospital_unit_id UUID;
  v_state_id UUID;
  v_department TEXT;
  v_row_data JSONB;
  key_name TEXT;
BEGIN
  v_user_id := auth.uid();

  SELECT email INTO v_user_email FROM auth.users WHERE id = v_user_id;
  SELECT role::text INTO v_user_role FROM public.user_roles WHERE user_id = v_user_id LIMIT 1;

  IF TG_OP = 'DELETE' THEN
    v_old_data := to_jsonb(OLD);
    v_new_data := NULL;
    v_row_data := v_old_data;
  ELSIF TG_OP = 'UPDATE' THEN
    v_old_data := to_jsonb(OLD);
    v_new_data := to_jsonb(NEW);
    v_row_data := v_new_data;

    FOR key_name IN SELECT jsonb_object_keys(v_new_data)
    LOOP
      IF v_old_data->key_name IS DISTINCT FROM v_new_data->key_name THEN
        v_changed_fields := array_append(v_changed_fields, key_name);
      END IF;
    END LOOP;
  ELSIF TG_OP = 'INSERT' THEN
    v_old_data := NULL;
    v_new_data := to_jsonb(NEW);
    v_row_data := v_new_data;
  END IF;

  v_record_id := NULLIF(v_row_data->>'id', '')::UUID;
  v_hospital_unit_id := NULLIF(v_row_data->>'hospital_unit_id', '')::UUID;
  v_state_id := NULLIF(v_row_data->>'state_id', '')::UUID;
  v_department := v_row_data->>'department';

  INSERT INTO public.audit_logs (
    user_id,
    user_email,
    user_role,
    action,
    table_name,
    record_id,
    old_data,
    new_data,
    changed_fields,
    hospital_unit_id,
    state_id,
    department
  ) VALUES (
    v_user_id,
    v_user_email,
    v_user_role,
    TG_OP::audit_action,
    TG_TABLE_NAME,
    v_record_id,
    v_old_data,
    v_new_data,
    v_changed_fields,
    v_hospital_unit_id,
    v_state_id,
    v_department
  );

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  ELSE
    RETURN NEW;
  END IF;
END;
$$;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260430030318_dfe43f15-a8bd-4c54-8b71-70a7321e1f48.sql
-- ---------------------------------------------------------------
BEGIN;
-- Death review tracking table
CREATE TABLE public.death_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_movement_id UUID,
  patient_name TEXT NOT NULL,
  patient_bed TEXT NOT NULL,
  patient_sector TEXT,
  department TEXT NOT NULL DEFAULT 'URGÊNCIA E EMERGÊNCIA ADULTO',
  state_id UUID NOT NULL,
  hospital_unit_id UUID NOT NULL,

  death_certificate_done BOOLEAN NOT NULL DEFAULT false,
  death_certificate_at TIMESTAMP WITH TIME ZONE,
  death_certificate_by TEXT,

  family_notified_done BOOLEAN NOT NULL DEFAULT false,
  family_notified_at TIMESTAMP WITH TIME ZONE,
  family_notified_by TEXT,

  belongings_removal_done BOOLEAN NOT NULL DEFAULT false,
  belongings_removal_at TIMESTAMP WITH TIME ZONE,
  belongings_removal_by TEXT,

  chart_finalized_done BOOLEAN NOT NULL DEFAULT false,
  chart_finalized_at TIMESTAMP WITH TIME ZONE,
  chart_finalized_by TEXT,

  completed_at TIMESTAMP WITH TIME ZONE,
  notes TEXT,

  created_by UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX idx_death_reviews_pending
  ON public.death_reviews (hospital_unit_id, state_id, department, completed_at)
  WHERE completed_at IS NULL;

CREATE INDEX idx_death_reviews_bed
  ON public.death_reviews (hospital_unit_id, state_id, department, patient_bed);

ALTER TABLE public.death_reviews ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Auth users can view death reviews"
  ON public.death_reviews FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Auth users can create death reviews"
  ON public.death_reviews FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Auth users can update death reviews"
  ON public.death_reviews FOR UPDATE
  TO authenticated
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Admins can delete death reviews"
  ON public.death_reviews FOR DELETE
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER trg_death_reviews_updated_at
  BEFORE UPDATE ON public.death_reviews
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_death_reviews_audit
  AFTER INSERT OR UPDATE OR DELETE ON public.death_reviews
  FOR EACH ROW EXECUTE FUNCTION public.audit_trigger_function();

ALTER PUBLICATION supabase_realtime ADD TABLE public.death_reviews;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260430032029_9c4ab291-71c8-4861-94f3-92bc901657a8.sql
-- ---------------------------------------------------------------
BEGIN;
CREATE UNIQUE INDEX IF NOT EXISTS idx_death_reviews_one_pending_per_bed
ON public.death_reviews (hospital_unit_id, state_id, department, patient_bed)
WHERE completed_at IS NULL;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260430192855_d0c9986f-efa6-486f-944c-8ee3218e8fc1.sql
-- ---------------------------------------------------------------
BEGIN;
ALTER TABLE public.sepsis_protocols
  DROP CONSTRAINT sepsis_protocols_patient_id_fkey;

ALTER TABLE public.sepsis_protocols
  ADD CONSTRAINT sepsis_protocols_patient_id_fkey
  FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE SET NULL;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260502050439_50fab536-d9ff-43e0-9d52-fe339c821405.sql
-- ---------------------------------------------------------------
BEGIN;

-- Backfill missing fixed-bed placeholders for Urgência observation sectors.
-- Sectors: red (V01-V07), yellow (A01-A06), blue (Z01-Z06)
DO $$
DECLARE
  r RECORD;
  i INTEGER;
  bed_label TEXT;
  prefix TEXT;
  max_n INTEGER;
  sector_key TEXT;
BEGIN
  -- For each (hospital_unit_id, state_id) that already has at least one patient row in the dept,
  -- ensure all fixed slots exist (insert missing as is_vacant=true).
  FOR r IN
    SELECT DISTINCT hospital_unit_id, state_id
    FROM public.patients
    WHERE department = 'URGÊNCIA E EMERGÊNCIA ADULTO'
      AND hospital_unit_id IS NOT NULL
      AND state_id IS NOT NULL
  LOOP
    FOREACH sector_key IN ARRAY ARRAY['red','yellow','blue']
    LOOP
      IF sector_key = 'red' THEN prefix := 'V'; max_n := 7;
      ELSIF sector_key = 'yellow' THEN prefix := 'A'; max_n := 6;
      ELSE prefix := 'Z'; max_n := 6;
      END IF;

      FOR i IN 1..max_n LOOP
        bed_label := prefix || LPAD(i::text, 2, '0');
        IF NOT EXISTS (
          SELECT 1 FROM public.patients
          WHERE hospital_unit_id = r.hospital_unit_id
            AND state_id = r.state_id
            AND department = 'URGÊNCIA E EMERGÊNCIA ADULTO'
            AND sector = sector_key
            AND bed_number = bed_label
        ) THEN
          INSERT INTO public.patients (
            hospital_unit_id, state_id, department,
            sector, bed_number, name, is_vacant
          ) VALUES (
            r.hospital_unit_id, r.state_id, 'URGÊNCIA E EMERGÊNCIA ADULTO',
            sector_key, bed_label, '', true
          );
        END IF;
      END LOOP;
    END LOOP;
  END LOOP;
END$$;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260502055028_2782f080-3c51-44ee-a0c6-49bc329a686d.sql
-- ---------------------------------------------------------------
BEGIN;
-- ============================================
-- PROTOCOLO AVC (Acidente Vascular Cerebral)
-- ============================================
CREATE TABLE public.stroke_protocols (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  
  -- Identificação
  patient_id UUID,
  patient_name TEXT NOT NULL,
  attendance_number TEXT,
  birth_date DATE,
  patient_weight NUMERIC,
  hospital TEXT,
  responsible_name TEXT,
  
  -- Tempos críticos
  last_seen_well_date DATE,
  last_seen_well_time TIME,
  arrival_date DATE,
  arrival_time TIME,
  opening_date DATE,
  opening_time TIME,
  
  -- Cincinnati (FAST)
  cincinnati_facial_droop BOOLEAN DEFAULT false,
  cincinnati_arm_weakness BOOLEAN DEFAULT false,
  cincinnati_speech_abnormal BOOLEAN DEFAULT false,
  
  -- NIHSS (15 itens, 0-42)
  nihss_1a_consciousness INTEGER,
  nihss_1b_questions INTEGER,
  nihss_1c_commands INTEGER,
  nihss_2_gaze INTEGER,
  nihss_3_visual_fields INTEGER,
  nihss_4_facial_palsy INTEGER,
  nihss_5a_left_arm INTEGER,
  nihss_5b_right_arm INTEGER,
  nihss_6a_left_leg INTEGER,
  nihss_6b_right_leg INTEGER,
  nihss_7_ataxia INTEGER,
  nihss_8_sensory INTEGER,
  nihss_9_language INTEGER,
  nihss_10_dysarthria INTEGER,
  nihss_11_extinction INTEGER,
  nihss_total INTEGER,
  
  -- Elegibilidade trombólise
  thrombolysis_eligible BOOLEAN,
  exclusion_age BOOLEAN DEFAULT false,
  exclusion_window BOOLEAN DEFAULT false,
  exclusion_previous_stroke BOOLEAN DEFAULT false,
  exclusion_anticoagulation BOOLEAN DEFAULT false,
  exclusion_bp_high BOOLEAN DEFAULT false,
  exclusion_glucose BOOLEAN DEFAULT false,
  exclusion_platelets_low BOOLEAN DEFAULT false,
  exclusion_inr_high BOOLEAN DEFAULT false,
  exclusion_recent_surgery BOOLEAN DEFAULT false,
  exclusion_active_bleeding BOOLEAN DEFAULT false,
  exclusion_other TEXT,
  
  bp_systolic NUMERIC,
  bp_diastolic NUMERIC,
  glucose NUMERIC,
  platelets NUMERIC,
  inr NUMERIC,
  
  -- Neuroimagem
  ct_date DATE,
  ct_time TIME,
  ct_aspects INTEGER,
  ct_hemorrhage BOOLEAN,
  ct_findings TEXT,
  
  -- Conduta
  conduct TEXT, -- 'trombolise' | 'trombectomia' | 'conservador' | 'contraindicado'
  thrombolysis_drug TEXT, -- 'alteplase' | 'tenecteplase'
  thrombolysis_date DATE,
  thrombolysis_time TIME,
  thrombolysis_dose NUMERIC,
  
  -- Desfecho
  outcome TEXT,
  outcome_date DATE,
  outcome_time TIME,
  destination TEXT,
  destination_date DATE,
  destination_time TIME,
  
  notes TEXT,
  deletion_reason TEXT,
  
  -- Hierarquia
  state_id UUID NOT NULL,
  hospital_unit_id UUID NOT NULL,
  
  created_by UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.stroke_protocols ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Auth users can view stroke protocols"
  ON public.stroke_protocols FOR SELECT
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Auth users can create stroke protocols"
  ON public.stroke_protocols FOR INSERT
  WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Auth users can update stroke protocols"
  ON public.stroke_protocols FOR UPDATE
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Admins can update any stroke protocol"
  ON public.stroke_protocols FOR UPDATE
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Creators can delete only open stroke protocols"
  ON public.stroke_protocols FOR DELETE
  USING ((auth.uid() = created_by) AND (outcome IS NULL));

CREATE POLICY "Admins can delete any stroke protocol"
  ON public.stroke_protocols FOR DELETE
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER update_stroke_protocols_updated_at
  BEFORE UPDATE ON public.stroke_protocols
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX idx_stroke_protocols_patient ON public.stroke_protocols(patient_id);
CREATE INDEX idx_stroke_protocols_unit ON public.stroke_protocols(hospital_unit_id, state_id);
CREATE INDEX idx_stroke_protocols_active ON public.stroke_protocols(patient_id) WHERE outcome IS NULL;

-- ============================================
-- PROTOCOLO DOR TORÁCICA
-- ============================================
CREATE TABLE public.chest_pain_protocols (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  
  -- Identificação
  patient_id UUID,
  patient_name TEXT NOT NULL,
  attendance_number TEXT,
  birth_date DATE,
  patient_weight NUMERIC,
  hospital TEXT,
  responsible_name TEXT,
  
  -- Tempos críticos
  pain_onset_date DATE,
  pain_onset_time TIME,
  arrival_date DATE,
  arrival_time TIME,
  opening_date DATE,
  opening_time TIME,
  
  -- Caracterização da dor
  pain_classification TEXT, -- 'A' | 'B' | 'C' | 'D'
  pain_location TEXT,
  pain_irradiation TEXT,
  pain_duration TEXT,
  pain_triggering_factors TEXT,
  pain_relieving_factors TEXT,
  associated_symptoms TEXT,
  
  -- ECG
  ecg_date DATE,
  ecg_time TIME,
  ecg_st_elevation BOOLEAN DEFAULT false,
  ecg_st_depression BOOLEAN DEFAULT false,
  ecg_new_lbbb BOOLEAN DEFAULT false,
  ecg_t_inversion BOOLEAN DEFAULT false,
  ecg_normal BOOLEAN DEFAULT false,
  ecg_findings TEXT,
  
  -- HEART Score
  heart_history INTEGER,        -- 0-2
  heart_ecg INTEGER,            -- 0-2
  heart_age INTEGER,            -- 0-2
  heart_risk_factors INTEGER,   -- 0-2
  heart_troponin INTEGER,       -- 0-2
  heart_total INTEGER,
  heart_risk_level TEXT,        -- 'baixo' | 'moderado' | 'alto'
  
  -- Troponinas seriadas
  troponin_0h_value NUMERIC,
  troponin_0h_date DATE,
  troponin_0h_time TIME,
  troponin_3h_value NUMERIC,
  troponin_3h_date DATE,
  troponin_3h_time TIME,
  
  -- STEMI
  is_stemi BOOLEAN DEFAULT false,
  killip_class TEXT,            -- 'I' | 'II' | 'III' | 'IV'
  reperfusion_strategy TEXT,    -- 'angioplastia' | 'fibrinolise' | 'conservador'
  fibrinolytic_drug TEXT,
  fibrinolytic_date DATE,
  fibrinolytic_time TIME,
  balloon_date DATE,
  balloon_time TIME,
  
  -- MONABCH (terapia)
  therapy_morphine BOOLEAN DEFAULT false,
  therapy_oxygen BOOLEAN DEFAULT false,
  therapy_nitrate BOOLEAN DEFAULT false,
  therapy_aas BOOLEAN DEFAULT false,
  therapy_betablocker BOOLEAN DEFAULT false,
  therapy_clopidogrel BOOLEAN DEFAULT false,
  therapy_heparin BOOLEAN DEFAULT false,
  therapy_statin BOOLEAN DEFAULT false,
  
  -- Desfecho
  outcome TEXT,
  outcome_date DATE,
  outcome_time TIME,
  destination TEXT,             -- 'hemodinamica' | 'uti' | 'unidade_dor' | 'alta' | 'obito'
  destination_date DATE,
  destination_time TIME,
  
  notes TEXT,
  deletion_reason TEXT,
  
  -- Hierarquia
  state_id UUID NOT NULL,
  hospital_unit_id UUID NOT NULL,
  
  created_by UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.chest_pain_protocols ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Auth users can view chest pain protocols"
  ON public.chest_pain_protocols FOR SELECT
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Auth users can create chest pain protocols"
  ON public.chest_pain_protocols FOR INSERT
  WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Auth users can update chest pain protocols"
  ON public.chest_pain_protocols FOR UPDATE
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Admins can update any chest pain protocol"
  ON public.chest_pain_protocols FOR UPDATE
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Creators can delete only open chest pain protocols"
  ON public.chest_pain_protocols FOR DELETE
  USING ((auth.uid() = created_by) AND (outcome IS NULL));

CREATE POLICY "Admins can delete any chest pain protocol"
  ON public.chest_pain_protocols FOR DELETE
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER update_chest_pain_protocols_updated_at
  BEFORE UPDATE ON public.chest_pain_protocols
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX idx_chest_pain_protocols_patient ON public.chest_pain_protocols(patient_id);
CREATE INDEX idx_chest_pain_protocols_unit ON public.chest_pain_protocols(hospital_unit_id, state_id);
CREATE INDEX idx_chest_pain_protocols_active ON public.chest_pain_protocols(patient_id) WHERE outcome IS NULL;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260505191841_7923b1b3-4915-4aec-bb96-a85c4d40ae6f.sql
-- ---------------------------------------------------------------
BEGIN;
ALTER TABLE public.patients
ADD COLUMN IF NOT EXISTS bed_status text NOT NULL DEFAULT 'available',
ADD COLUMN IF NOT EXISTS bed_maintenance_reason text,
ADD COLUMN IF NOT EXISTS bed_maintenance_started_at timestamp with time zone,
ADD COLUMN IF NOT EXISTS bed_maintenance_started_by uuid;

CREATE INDEX IF NOT EXISTS idx_patients_bed_status
ON public.patients (hospital_unit_id, state_id, department, sector, bed_status);

COMMENT ON COLUMN public.patients.bed_status IS 'Operational status for the bed slot: available or maintenance.';
COMMENT ON COLUMN public.patients.bed_maintenance_reason IS 'Reason registered when a bed is blocked for maintenance.';
COMMENT ON COLUMN public.patients.bed_maintenance_started_at IS 'Timestamp when bed maintenance block started.';
COMMENT ON COLUMN public.patients.bed_maintenance_started_by IS 'User who registered the bed maintenance block.';
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260507064027_70bcb612-4512-4231-a4b8-f9a9aa68c1e8.sql
-- ---------------------------------------------------------------
BEGIN;
ALTER TABLE public.patients
  ADD COLUMN IF NOT EXISTS medical_record_number text,
  ADD COLUMN IF NOT EXISTS attendance_number text,
  ADD COLUMN IF NOT EXISTS cpf text,
  ADD COLUMN IF NOT EXISTS mother_name text,
  ADD COLUMN IF NOT EXISTS insurance_company text,
  ADD COLUMN IF NOT EXISTS insurance_plan text,
  ADD COLUMN IF NOT EXISTS insurance_plan_type text,
  ADD COLUMN IF NOT EXISTS insurance_card_number text,
  ADD COLUMN IF NOT EXISTS insurance_duration text;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260510195354_da319763-56a5-43a8-a43e-27f0a92fc71f.sql
-- ---------------------------------------------------------------
BEGIN;

-- 1) Novas categorias de usuário
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'hotelaria';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'condutor';

-- 2) managed_beds
CREATE TABLE public.managed_beds (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  hospital_unit_id uuid NOT NULL,
  state_id uuid NOT NULL,
  sector text NOT NULL,
  bed_number text NOT NULL,
  bed_type text NOT NULL DEFAULT 'enfermaria',
  current_status text NOT NULL DEFAULT 'available',
  current_patient_name text,
  current_patient_id uuid,
  current_cycle_id uuid,
  status_changed_at timestamptz NOT NULL DEFAULT now(),
  is_blocked boolean NOT NULL DEFAULT false,
  block_reason text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  UNIQUE (hospital_unit_id, sector, bed_number)
);

ALTER TABLE public.managed_beds ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Auth can view managed beds"
  ON public.managed_beds FOR SELECT
  TO authenticated USING (auth.uid() IS NOT NULL);

CREATE POLICY "Admins/gestao manage beds"
  ON public.managed_beds FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Auth can update bed status"
  ON public.managed_beds FOR UPDATE
  TO authenticated USING (auth.uid() IS NOT NULL);

CREATE TRIGGER update_managed_beds_updated_at
  BEFORE UPDATE ON public.managed_beds
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 3) bed_sla_configs
CREATE TABLE public.bed_sla_configs (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  hospital_unit_id uuid NOT NULL,
  state_id uuid NOT NULL,
  sector text NOT NULL,
  stage text NOT NULL,
  sla_minutes integer NOT NULL DEFAULT 60,
  warning_pct integer NOT NULL DEFAULT 80,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (hospital_unit_id, sector, stage)
);

ALTER TABLE public.bed_sla_configs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Auth can view sla"
  ON public.bed_sla_configs FOR SELECT
  TO authenticated USING (auth.uid() IS NOT NULL);

CREATE POLICY "Admins manage sla"
  ON public.bed_sla_configs FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER update_bed_sla_configs_updated_at
  BEFORE UPDATE ON public.bed_sla_configs
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 4) bed_requests
CREATE TABLE public.bed_requests (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  hospital_unit_id uuid NOT NULL,
  state_id uuid NOT NULL,
  request_type text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  priority text NOT NULL DEFAULT 'normal',
  patient_name text NOT NULL,
  patient_age text,
  patient_id uuid,
  origin_sector text,
  origin_bed text,
  destination_sector text,
  destination_bed text,
  target_bed_id uuid REFERENCES public.managed_beds(id) ON DELETE SET NULL,
  clinical_summary text,
  notes text,
  requested_by uuid,
  requested_by_name text,
  accepted_by uuid,
  accepted_by_name text,
  accepted_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz,
  cancellation_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.bed_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Auth can view bed requests"
  ON public.bed_requests FOR SELECT
  TO authenticated USING (auth.uid() IS NOT NULL);

CREATE POLICY "Auth can create bed requests"
  ON public.bed_requests FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = requested_by);

CREATE POLICY "Auth can update bed requests"
  ON public.bed_requests FOR UPDATE
  TO authenticated USING (auth.uid() IS NOT NULL);

CREATE POLICY "Admins delete bed requests"
  ON public.bed_requests FOR DELETE
  TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER update_bed_requests_updated_at
  BEFORE UPDATE ON public.bed_requests
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 5) transport_assignments
CREATE TABLE public.transport_assignments (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  request_id uuid NOT NULL REFERENCES public.bed_requests(id) ON DELETE CASCADE,
  conductor_user_id uuid,
  conductor_name text,
  status text NOT NULL DEFAULT 'pending',
  acknowledged_at timestamptz,
  started_at timestamptz,
  finished_at timestamptz,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.transport_assignments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Auth view transport"
  ON public.transport_assignments FOR SELECT
  TO authenticated USING (auth.uid() IS NOT NULL);

CREATE POLICY "Auth create transport"
  ON public.transport_assignments FOR INSERT
  TO authenticated WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Auth update transport"
  ON public.transport_assignments FOR UPDATE
  TO authenticated USING (auth.uid() IS NOT NULL);

CREATE POLICY "Admins delete transport"
  ON public.transport_assignments FOR DELETE
  TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER update_transport_assignments_updated_at
  BEFORE UPDATE ON public.transport_assignments
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 6) Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.managed_beds;
ALTER PUBLICATION supabase_realtime ADD TABLE public.bed_requests;
ALTER PUBLICATION supabase_realtime ADD TABLE public.transport_assignments;
ALTER TABLE public.managed_beds REPLICA IDENTITY FULL;
ALTER TABLE public.bed_requests REPLICA IDENTITY FULL;
ALTER TABLE public.transport_assignments REPLICA IDENTITY FULL;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260510210346_0cb3cc0d-53ef-426d-b34e-e9cb5dcdc647.sql
-- ---------------------------------------------------------------
BEGIN;

ALTER TABLE public.bed_allocation_requests
  ADD COLUMN IF NOT EXISTS sequence_number BIGSERIAL,
  ADD COLUMN IF NOT EXISTS patient_name TEXT,
  ADD COLUMN IF NOT EXISTS requesting_sector TEXT,
  ADD COLUMN IF NOT EXISTS diagnosis TEXT,
  ADD COLUMN IF NOT EXISTS is_isolation BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS accommodation_type TEXT,
  ADD COLUMN IF NOT EXISTS hotelaria_requested_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS hotelaria_released_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS hotelaria_released_by TEXT,
  ADD COLUMN IF NOT EXISTS bed_released_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS bed_released_by TEXT,
  ADD COLUMN IF NOT EXISTS transfer_started_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS transfer_completed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS non_compliance_reason TEXT;

CREATE INDEX IF NOT EXISTS idx_bed_alloc_req_unit_date ON public.bed_allocation_requests (hospital_unit_id, created_at DESC);
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260517154223_2f185c54-6725-4cee-a065-f1bb2c4f5340.sql
-- ---------------------------------------------------------------
BEGIN;
UPDATE public.patients
SET display_order = CAST(SUBSTRING(bed_number FROM 2) AS INTEGER)
WHERE department = 'UTI'
  AND bed_number ~ '^U(0[1-9]|10)$';
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260518150328_2438a232-edca-4b91-b080-0d17168a95cb.sql
-- ---------------------------------------------------------------
BEGIN;
CREATE OR REPLACE FUNCTION public.protect_fixed_uti_beds()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF OLD.department = 'UTI'
     AND OLD.sector IN ('blue', 'yellow')
     AND OLD.bed_number ~ '^U(0[1-9]|10)$' THEN
    IF TG_OP = 'DELETE' THEN
      RAISE EXCEPTION 'Leitos fixos da UTI (U01-U10) não podem ser excluídos; libere o leito como vago.';
    END IF;

    IF TG_OP = 'UPDATE' THEN
      IF NEW.department IS DISTINCT FROM OLD.department
         OR NEW.sector IS DISTINCT FROM OLD.sector
         OR NEW.bed_number IS DISTINCT FROM OLD.bed_number THEN
        RAISE EXCEPTION 'Número/setor de leitos fixos da UTI (U01-U10) não podem ser alterados; use realocação por leito vago.';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_fixed_uti_beds_trigger ON public.patients;

CREATE TRIGGER protect_fixed_uti_beds_trigger
BEFORE UPDATE OR DELETE ON public.patients
FOR EACH ROW
EXECUTE FUNCTION public.protect_fixed_uti_beds();
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260518150347_b60312d4-3a92-4f39-9d02-1db2099f9fea.sql
-- ---------------------------------------------------------------
BEGIN;
CREATE OR REPLACE FUNCTION public.protect_fixed_uti_beds()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public'
AS $$
BEGIN
  IF OLD.department = 'UTI'
     AND OLD.sector IN ('blue', 'yellow')
     AND OLD.bed_number ~ '^U(0[1-9]|10)$' THEN
    IF TG_OP = 'DELETE' THEN
      RAISE EXCEPTION 'Leitos fixos da UTI (U01-U10) não podem ser excluídos; libere o leito como vago.';
    END IF;

    IF TG_OP = 'UPDATE' THEN
      IF NEW.department IS DISTINCT FROM OLD.department
         OR NEW.sector IS DISTINCT FROM OLD.sector
         OR NEW.bed_number IS DISTINCT FROM OLD.bed_number THEN
        RAISE EXCEPTION 'Número/setor de leitos fixos da UTI (U01-U10) não podem ser alterados; use realocação por leito vago.';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.protect_fixed_uti_beds() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.protect_fixed_uti_beds() FROM anon;
REVOKE ALL ON FUNCTION public.protect_fixed_uti_beds() FROM authenticated;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260518161046_44412ac1-3f90-4127-aeee-21c7a5ba2b6c.sql
-- ---------------------------------------------------------------
BEGIN;

DELETE FROM public.patients
WHERE department = 'UTI'
  AND bed_number !~ '^U(0[1-9]|10)$';

UPDATE public.patients
SET is_vacant = true, bed_status = 'available', name = ''
WHERE department = 'UTI'
  AND bed_number ~ '^U(0[1-9]|10)$'
  AND (name IS NULL OR trim(name) = '')
  AND is_vacant = false;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260518161110_d72d696c-c728-4de7-95ef-6b89a3ff0ccf.sql
-- ---------------------------------------------------------------
BEGIN;
DELETE FROM public.patients WHERE department = 'UTI' AND bed_number IN ('U11','Z01','A01');
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260518223754_19422dd7-22ad-4f85-9088-896924e0f744.sql
-- ---------------------------------------------------------------
BEGIN;
-- Protect fixed Urgência observation beds (V01-V07 / A01-A06 / Z01-Z06) from DELETE
-- and from bed_number/sector mutation. Mirror of protect_fixed_uti_beds.
CREATE OR REPLACE FUNCTION public.protect_fixed_urgencia_beds()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
BEGIN
  IF OLD.department <> 'UTI'
     AND (
       (OLD.sector = 'red'    AND OLD.bed_number ~ '^V0[1-7]$') OR
       (OLD.sector = 'yellow' AND OLD.bed_number ~ '^A0[1-6]$') OR
       (OLD.sector = 'blue'   AND OLD.bed_number ~ '^Z0[1-6]$')
     ) THEN
    IF TG_OP = 'DELETE' THEN
      RAISE EXCEPTION 'Leitos fixos da Urgência (V01-V07/A01-A06/Z01-Z06) não podem ser excluídos; libere como vago.';
    END IF;

    IF TG_OP = 'UPDATE' THEN
      IF NEW.department IS DISTINCT FROM OLD.department
         OR NEW.sector IS DISTINCT FROM OLD.sector
         OR NEW.bed_number IS DISTINCT FROM OLD.bed_number THEN
        RAISE EXCEPTION 'Número/setor de leitos fixos da Urgência não podem ser alterados; use realocação por leito vago.';
      END IF;
    END IF;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$function$;

DROP TRIGGER IF EXISTS trg_protect_fixed_urgencia_beds ON public.patients;
CREATE TRIGGER trg_protect_fixed_urgencia_beds
BEFORE DELETE OR UPDATE ON public.patients
FOR EACH ROW
EXECUTE FUNCTION public.protect_fixed_urgencia_beds();

-- Also ensure UTI trigger is attached (defensive, in case it was dropped)
DROP TRIGGER IF EXISTS trg_protect_fixed_uti_beds ON public.patients;
CREATE TRIGGER trg_protect_fixed_uti_beds
BEFORE DELETE OR UPDATE ON public.patients
FOR EACH ROW
EXECUTE FUNCTION public.protect_fixed_uti_beds();
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260518234723_be026588-ba27-437d-a144-9fbebc6c705c.sql
-- ---------------------------------------------------------------
BEGIN;
CREATE OR REPLACE FUNCTION public.protect_fixed_uti_beds()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $function$
BEGIN
  IF OLD.department = 'UTI'
     AND OLD.sector IN ('blue', 'yellow')
     AND OLD.bed_number ~ '^U(0[1-9]|10)$' THEN
    IF TG_OP = 'DELETE' THEN
      IF COALESCE(OLD.is_vacant, false) = true THEN
        RETURN OLD; -- permite reciclar slot vago
      END IF;
      RAISE EXCEPTION 'Leitos fixos da UTI (U01-U10) ocupados não podem ser excluídos; libere como vago.';
    END IF;
    IF TG_OP = 'UPDATE' THEN
      IF NEW.department IS DISTINCT FROM OLD.department
         OR NEW.sector IS DISTINCT FROM OLD.sector
         OR NEW.bed_number IS DISTINCT FROM OLD.bed_number THEN
        RAISE EXCEPTION 'Número/setor de leitos fixos da UTI (U01-U10) não podem ser alterados; use realocação por leito vago.';
      END IF;
    END IF;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$function$;

CREATE OR REPLACE FUNCTION public.protect_fixed_urgencia_beds()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $function$
BEGIN
  IF OLD.department <> 'UTI'
     AND (
       (OLD.sector = 'red'    AND OLD.bed_number ~ '^V0[1-7]$') OR
       (OLD.sector = 'yellow' AND OLD.bed_number ~ '^A0[1-6]$') OR
       (OLD.sector = 'blue'   AND OLD.bed_number ~ '^Z0[1-6]$')
     ) THEN
    IF TG_OP = 'DELETE' THEN
      IF COALESCE(OLD.is_vacant, false) = true THEN
        RETURN OLD; -- permite reciclar slot vago durante aprovação/realocação
      END IF;
      RAISE EXCEPTION 'Leitos fixos da Urgência (V/A/Z) ocupados não podem ser excluídos; libere como vago.';
    END IF;
    IF TG_OP = 'UPDATE' THEN
      IF NEW.department IS DISTINCT FROM OLD.department
         OR NEW.sector IS DISTINCT FROM OLD.sector
         OR NEW.bed_number IS DISTINCT FROM OLD.bed_number THEN
        RAISE EXCEPTION 'Número/setor de leitos fixos da Urgência não podem ser alterados; use realocação por leito vago.';
      END IF;
    END IF;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$function$;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260520211936_846a9f04-8257-42ca-a727-e8fa65b94c38.sql
-- ---------------------------------------------------------------
BEGIN;
ALTER TABLE public.patients
DROP CONSTRAINT IF EXISTS patients_internment_status_check;

ALTER TABLE public.patients
ADD CONSTRAINT patients_internment_status_check
CHECK (
  internment_status IS NULL OR internment_status = ANY (ARRAY[
    'SOLICITACAO_PENDENTE'::text,
    'PSM_FAVORAVEL'::text,
    'AGUARDANDO_VAGA'::text,
    'IR_PARA_UTI'::text,
    'IR_PARA_ENFERMARIA'::text
  ])
);
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260527180713_2c6be891-c06d-4f15-adbf-0d7ef5f2c95e.sql
-- ---------------------------------------------------------------
BEGIN;

-- Tabela de metadados dos arquivos do repositório
CREATE TABLE public.hospital_files (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  hospital_unit_id UUID NOT NULL,
  state_id UUID NOT NULL,
  uploaded_by UUID NOT NULL,
  uploaded_by_name TEXT,
  storage_path TEXT NOT NULL UNIQUE,
  file_name TEXT NOT NULL,
  mime_type TEXT,
  size_bytes BIGINT NOT NULL DEFAULT 0,
  description TEXT,
  tags TEXT[] DEFAULT ARRAY[]::TEXT[],
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_hospital_files_hospital ON public.hospital_files(hospital_unit_id, state_id, created_at DESC);
CREATE INDEX idx_hospital_files_uploader ON public.hospital_files(uploaded_by);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.hospital_files TO authenticated;
GRANT ALL ON public.hospital_files TO service_role;

ALTER TABLE public.hospital_files ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Auth can view hospital files"
ON public.hospital_files FOR SELECT
TO authenticated
USING (auth.uid() IS NOT NULL);

CREATE POLICY "Auth can insert hospital files"
ON public.hospital_files FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = uploaded_by);

CREATE POLICY "Owner or admin can update hospital files"
ON public.hospital_files FOR UPDATE
TO authenticated
USING (auth.uid() = uploaded_by OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Owner or admin can delete hospital files"
ON public.hospital_files FOR DELETE
TO authenticated
USING (auth.uid() = uploaded_by OR has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER update_hospital_files_updated_at
BEFORE UPDATE ON public.hospital_files
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Bucket privado
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('hospital-files', 'hospital-files', false, 26214400)
ON CONFLICT (id) DO NOTHING;

-- Policies de storage: qualquer autenticado lê/envia; só dono/admin altera/remove via metadado
CREATE POLICY "Auth read hospital-files"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'hospital-files');

CREATE POLICY "Auth upload hospital-files"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'hospital-files' AND auth.uid() = owner);

CREATE POLICY "Owner update hospital-files"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'hospital-files' AND (auth.uid() = owner OR has_role(auth.uid(), 'admin'::app_role)));

CREATE POLICY "Owner delete hospital-files"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'hospital-files' AND (auth.uid() = owner OR has_role(auth.uid(), 'admin'::app_role)));
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260617201752_07e36777-9131-4237-ac2a-cc9900318d95.sql
-- ---------------------------------------------------------------
BEGIN;

INSERT INTO public.patients (bed_number, sector, name, is_vacant, bed_status, display_order, department, state_id, hospital_unit_id)
SELECT bed, sector, '', true, 'available', ord, 'UTI',
       'c286ecc8-c509-4f90-b3cd-0cf68efd3733'::uuid,
       'c6363372-65c0-4dd2-955c-7cd3bfa23dd3'::uuid
FROM (
  SELECT bed, sector, ord FROM (
    VALUES
      ('U01',1),('U02',2),('U03',3),('U04',4),('U05',5),
      ('U06',6),('U07',7),('U08',8),('U09',9),('U10',10)
  ) AS b(bed, ord)
  CROSS JOIN (VALUES ('blue'),('yellow')) AS s(sector)
) src
WHERE NOT EXISTS (
  SELECT 1 FROM public.patients p
  WHERE p.hospital_unit_id = 'c6363372-65c0-4dd2-955c-7cd3bfa23dd3'::uuid
    AND p.state_id = 'c286ecc8-c509-4f90-b3cd-0cf68efd3733'::uuid
    AND p.department = 'UTI'
    AND p.sector = src.sector
    AND p.bed_number = src.bed
);
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260617203212_981e7614-4f34-49a6-8a78-605d6b8c0b10.sql
-- ---------------------------------------------------------------
BEGIN;

-- 1) password_reset_requests: drop wide-open insert, replace with restricted (no user_id allowed)
DROP POLICY IF EXISTS "Anyone can request password reset" ON public.password_reset_requests;
CREATE POLICY "Anon can request password reset without user_id"
  ON public.password_reset_requests
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (user_id IS NULL);

-- 2) user_roles: drop self-update privilege escalation
DROP POLICY IF EXISTS "Usuários podem atualizar própria role" ON public.user_roles;

-- 3) medical_codes: admin-only writes
DROP POLICY IF EXISTS "Authenticated users can create medical codes" ON public.medical_codes;
DROP POLICY IF EXISTS "Authenticated users can update medical codes" ON public.medical_codes;
DROP POLICY IF EXISTS "Authenticated users can delete medical codes" ON public.medical_codes;

CREATE POLICY "Only admins can create medical codes"
  ON public.medical_codes FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Only admins can update medical codes"
  ON public.medical_codes FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Only admins can delete medical codes"
  ON public.medical_codes FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

-- 4) notes_reminders: scope by owner user_id
DROP POLICY IF EXISTS "Usuários autenticados podem visualizar suas anotações" ON public.notes_reminders;
DROP POLICY IF EXISTS "Usuários autenticados podem criar anotações" ON public.notes_reminders;
DROP POLICY IF EXISTS "Usuários autenticados podem atualizar suas anotações" ON public.notes_reminders;
DROP POLICY IF EXISTS "Usuários autenticados podem deletar suas anotações" ON public.notes_reminders;

CREATE POLICY "Users view own notes"
  ON public.notes_reminders FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Users create own notes"
  ON public.notes_reminders FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users update own notes"
  ON public.notes_reminders FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users delete own notes"
  ON public.notes_reminders FOR DELETE TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'::app_role));

-- 5) internment_requests: enforce hospital scoping on writes
DROP POLICY IF EXISTS "Users can create own internment requests" ON public.internment_requests;
DROP POLICY IF EXISTS "Users can update own internment requests" ON public.internment_requests;

CREATE POLICY "Users can create own internment requests"
  ON public.internment_requests FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = created_by
    AND (
      hospital_unit_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.user_hospital_assignments uha
        WHERE uha.user_id = auth.uid()
          AND uha.hospital_unit_id = internment_requests.hospital_unit_id
      )
      OR public.has_role(auth.uid(), 'admin'::app_role)
    )
  );

CREATE POLICY "Users can update own internment requests"
  ON public.internment_requests FOR UPDATE TO authenticated
  USING (auth.uid() = created_by)
  WITH CHECK (
    auth.uid() = created_by
    AND (
      hospital_unit_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.user_hospital_assignments uha
        WHERE uha.user_id = auth.uid()
          AND uha.hospital_unit_id = internment_requests.hospital_unit_id
      )
      OR public.has_role(auth.uid(), 'admin'::app_role)
    )
  );

-- 6) storage.objects: scope hospital-files SELECT to users of the same hospital
DROP POLICY IF EXISTS "Auth read hospital-files" ON storage.objects;
CREATE POLICY "Hospital members read hospital-files"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'hospital-files'
    AND (
      public.has_role(auth.uid(), 'admin'::app_role)
      OR auth.uid() = owner
      OR EXISTS (
        SELECT 1
        FROM public.hospital_files hf
        JOIN public.user_hospital_assignments uha
          ON uha.hospital_unit_id = hf.hospital_unit_id
        WHERE hf.storage_path = storage.objects.name
          AND uha.user_id = auth.uid()
      )
    )
  );

-- 7) Revoke EXECUTE on privileged SECURITY DEFINER functions from anon/authenticated
REVOKE EXECUTE ON FUNCTION public.admin_update_user_password(text, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.get_auth_user_id_by_email(text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.setup_visitante_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.setup_medicouti_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.setup_medicoporta_user() FROM PUBLIC, anon, authenticated;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260617203245_9e86f7d3-6cbe-4ce9-bca0-a7b049326a3f.sql
-- ---------------------------------------------------------------
BEGIN;

-- audit_logs: replace permissive insert policy
DROP POLICY IF EXISTS "System can insert audit logs" ON public.audit_logs;
CREATE POLICY "Authenticated sessions can insert audit logs"
  ON public.audit_logs FOR INSERT TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL);

-- Revoke execute on internal trigger functions (they are invoked by triggers, not via API)
REVOKE EXECUTE ON FUNCTION public.audit_trigger_function() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260617203256_d92b7750-9c0f-44ae-a866-984086063427.sql
-- ---------------------------------------------------------------
BEGIN;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, app_role) FROM PUBLIC, anon;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260617203412_887ed7e6-8a9f-4631-9c35-1c63d4f23a7f.sql
-- ---------------------------------------------------------------
BEGIN;

-- audit_logs: only allow inserting rows attributed to the acting user
DROP POLICY IF EXISTS "Authenticated sessions can insert audit logs" ON public.audit_logs;
CREATE POLICY "Users can only insert own audit logs"
  ON public.audit_logs FOR INSERT TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL AND (user_id IS NULL OR user_id = auth.uid()));

-- hospital_files: scope SELECT to admin, uploader, or same hospital members
DROP POLICY IF EXISTS "Auth can view hospital files" ON public.hospital_files;
CREATE POLICY "Hospital members can view hospital files"
  ON public.hospital_files FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::app_role)
    OR auth.uid() = uploaded_by
    OR EXISTS (
      SELECT 1 FROM public.user_hospital_assignments uha
      WHERE uha.user_id = auth.uid()
        AND uha.hospital_unit_id = hospital_files.hospital_unit_id
    )
  );

-- patient_evolutions: enforce creator and hospital scope on INSERT
DROP POLICY IF EXISTS "Authenticated users can create evolutions" ON public.patient_evolutions;
CREATE POLICY "Users create evolutions in own hospital"
  ON public.patient_evolutions FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = created_by
    AND (
      hospital_unit_id IS NULL
      OR public.has_role(auth.uid(), 'admin'::app_role)
      OR EXISTS (
        SELECT 1 FROM public.user_hospital_assignments uha
        WHERE uha.user_id = auth.uid()
          AND uha.hospital_unit_id = patient_evolutions.hospital_unit_id
      )
    )
  );
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260617204211_f1038b2b-c839-401a-90c2-06041b26c607.sql
-- ---------------------------------------------------------------
BEGIN;
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  user_role text;
  username text;
BEGIN
  INSERT INTO public.profiles (id, full_name, email)
  VALUES (
    NEW.id,
    NEW.raw_user_meta_data->>'full_name',
    CASE 
      WHEN NEW.email LIKE '%@sistema.local' THEN NULL
      ELSE NEW.email
    END
  );
  
  username := COALESCE(NEW.raw_user_meta_data->>'username', SPLIT_PART(NEW.email, '@', 1));
  user_role := NEW.raw_user_meta_data->>'role';
  
  -- Legacy system usernames (internal @sistema.local accounts) keep their fixed roles
  IF UPPER(username) = 'VISITANTE' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'visitante');
  ELSIF UPPER(username) = 'MEDICOPORTA' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'porta');
  ELSIF UPPER(username) = 'MEDICOUTI' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'medico');
    INSERT INTO public.user_departments (user_id, department) VALUES (NEW.id, 'UTI');
  ELSIF UPPER(username) = 'COORDENADOR' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin');
  -- Non-privileged self-selectable roles only. Admin is NEVER granted via metadata.
  ELSIF user_role = 'visitante' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'visitante');
  ELSIF user_role = 'prescritor' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'prescritor');
  ELSIF user_role = 'uti' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'uti');
  ELSIF user_role = 'recepcao' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'recepcao');
  ELSIF user_role = 'enfermagem' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'enfermagem');
  ELSIF user_role = 'fisioterapia' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'fisioterapia');
  ELSIF user_role = 'porta' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'porta');
  ELSE
    -- Default safe role for any unknown/privileged requested role (including 'admin')
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'medico');
  END IF;
  
  RETURN NEW;
END;
$function$;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260617204220_d7322346-d98a-4c4b-8f53-7877c4354f9e.sql
-- ---------------------------------------------------------------
BEGIN;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260617210211_22373bef-2b1c-48a6-8095-14b62dffa91e.sql
-- ---------------------------------------------------------------
BEGIN;
-- ============================================================================
-- PassoMed: Wipe completo de dados operacionais e usuários (preserva schema)
-- ============================================================================
-- Schema é mantido para que a plataforma esteja pronta para uso.
-- Apenas DADOS são removidos para começar do zero.

-- 1. Dados clínicos e operacionais
TRUNCATE TABLE
  public.patients,
  public.patient_movements,
  public.patient_evolutions,
  public.patient_versions,
  public.conduct_history,
  public.sepsis_protocols,
  public.stroke_protocols,
  public.chest_pain_protocols,
  public.death_reviews,
  public.shift_handovers,
  public.notes_reminders,
  public.transport_requests,
  public.transport_assignments,
  public.dhd_patients,
  public.medical_reports,
  public.therapeutic_templates,
  public.hospital_files,
  public.bed_allocation_requests,
  public.bed_requests,
  public.managed_beds,
  public.bed_lifecycle_events,
  public.bed_sla_configs,
  public.internment_requests,
  public.medical_codes,
  public.audit_logs,
  public.data_requests,
  public.user_consents,
  public.password_reset_requests,
  public.clinicus_access,
  public.institution_branding,
  public.data_retention_policies
RESTART IDENTITY CASCADE;

-- 2. Estados e Unidades (cascade limpa user_hospital_assignments / user_departments)
TRUNCATE TABLE public.hospital_units RESTART IDENTITY CASCADE;
TRUNCATE TABLE public.states RESTART IDENTITY CASCADE;

-- 3. Usuários: deletar todos de auth.users (cascade limpa profiles/user_roles/etc.)
DELETE FROM auth.users;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260617210755_f7d58ef8-9570-4a8d-abfb-70d186ee0402.sql
-- ---------------------------------------------------------------
BEGIN;

-- Seed fictional state, hospital unit, and an admin (COORDENADOR) user for exploring PassoMed

DO $$
DECLARE
  v_state_id uuid;
  v_unit_id uuid;
  v_user_id uuid := gen_random_uuid();
  v_email text := 'coordenador@sistema.local';
  v_password text := 'ADMIN1';
BEGIN
  -- State
  INSERT INTO public.states (name, abbreviation)
  VALUES ('Estado Demonstração', 'DM')
  RETURNING id INTO v_state_id;

  -- Hospital unit
  INSERT INTO public.hospital_units (name, state_id, address)
  VALUES ('Hospital PassoMed Demo', v_state_id, 'Av. Demonstração, 100 - Centro')
  RETURNING id INTO v_unit_id;

  -- Create admin auth user only if it doesn't already exist
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE email = v_email) THEN
    INSERT INTO auth.users (
      id, instance_id, aud, role, email,
      encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data,
      created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token
    ) VALUES (
      v_user_id,
      '00000000-0000-0000-0000-000000000000',
      'authenticated', 'authenticated', v_email,
      extensions.crypt(v_password, extensions.gen_salt('bf')),
      now(),
      jsonb_build_object('provider','email','providers', jsonb_build_array('email')),
      jsonb_build_object('username','COORDENADOR','full_name','Administrador Demo'),
      now(), now(), '', '', '', ''
    );

    INSERT INTO auth.identities (
      id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
    ) VALUES (
      gen_random_uuid(), v_user_id, v_user_id::text,
      jsonb_build_object('sub', v_user_id::text, 'email', v_email),
      'email', now(), now(), now()
    );

    -- Assign admin to the demo unit
    INSERT INTO public.user_hospital_assignments (user_id, hospital_unit_id)
    VALUES (v_user_id, v_unit_id)
    ON CONFLICT DO NOTHING;
  END IF;
END $$;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260617225908_b8305fb6-5dd3-4ef4-9d4d-276179674dc4.sql
-- ---------------------------------------------------------------
BEGIN;

-- Helper: checa se o usuário tem acesso à unidade hospitalar (admins sempre)
CREATE OR REPLACE FUNCTION public.user_can_access_hospital_unit(_user_id uuid, _hospital_unit_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    _user_id IS NOT NULL
    AND (
      _hospital_unit_id IS NULL
      OR public.has_role(_user_id, 'admin'::app_role)
      OR EXISTS (
        SELECT 1 FROM public.user_hospital_assignments uha
        WHERE uha.user_id = _user_id
          AND uha.hospital_unit_id = _hospital_unit_id
      )
    )
$$;

REVOKE EXECUTE ON FUNCTION public.user_can_access_hospital_unit(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.user_can_access_hospital_unit(uuid, uuid) TO authenticated, service_role;

-- ============================================================
-- patients: SELECT restrito por unidade
-- ============================================================
DROP POLICY IF EXISTS "Médicos podem visualizar todos os pacientes" ON public.patients;
CREATE POLICY "Usuários veem pacientes da própria unidade"
  ON public.patients
  FOR SELECT
  TO authenticated
  USING (public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id));

-- ============================================================
-- chest_pain_protocols: SELECT/UPDATE restritos por unidade
-- ============================================================
DROP POLICY IF EXISTS "Auth users can view chest pain protocols" ON public.chest_pain_protocols;
CREATE POLICY "Usuários veem protocolos de dor torácica da própria unidade"
  ON public.chest_pain_protocols
  FOR SELECT
  TO authenticated
  USING (public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id));

DROP POLICY IF EXISTS "Auth users can update chest pain protocols" ON public.chest_pain_protocols;
CREATE POLICY "Usuários atualizam protocolos de dor torácica da própria unidade"
  ON public.chest_pain_protocols
  FOR UPDATE
  TO authenticated
  USING (public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id))
  WITH CHECK (public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id));

-- ============================================================
-- sepsis_protocols: SELECT restrito por unidade
-- ============================================================
DROP POLICY IF EXISTS "Usuários autenticados podem visualizar protocolos" ON public.sepsis_protocols;
CREATE POLICY "Usuários veem protocolos de sepse da própria unidade"
  ON public.sepsis_protocols
  FOR SELECT
  TO authenticated
  USING (public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id));

-- ============================================================
-- stroke_protocols: SELECT/UPDATE restritos por unidade
-- ============================================================
DROP POLICY IF EXISTS "Auth users can view stroke protocols" ON public.stroke_protocols;
CREATE POLICY "Usuários veem protocolos de AVC da própria unidade"
  ON public.stroke_protocols
  FOR SELECT
  TO authenticated
  USING (public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id));

DROP POLICY IF EXISTS "Auth users can update stroke protocols" ON public.stroke_protocols;
CREATE POLICY "Usuários atualizam protocolos de AVC da própria unidade"
  ON public.stroke_protocols
  FOR UPDATE
  TO authenticated
  USING (public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id))
  WITH CHECK (public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id));

-- ============================================================
-- password_reset_requests: remove INSERT anônimo
-- ============================================================
DROP POLICY IF EXISTS "Anon can request password reset without user_id" ON public.password_reset_requests;
CREATE POLICY "Usuários autenticados podem solicitar reset"
  ON public.password_reset_requests
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL);

-- Garante que anon não consiga mais inserir/ler nesta tabela
REVOKE INSERT, SELECT, UPDATE, DELETE ON public.password_reset_requests FROM anon;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260618080930_8fca9232-23ea-4027-9377-f04e223796f7.sql
-- ---------------------------------------------------------------
BEGIN;
-- Harden audit_logs: audit trail is generated only by trusted triggers/functions, not direct client inserts.
DROP POLICY IF EXISTS "System can insert audit logs" ON public.audit_logs;
DROP POLICY IF EXISTS "Authenticated sessions can insert audit logs" ON public.audit_logs;
DROP POLICY IF EXISTS "Users can only insert own audit logs" ON public.audit_logs;
REVOKE INSERT, UPDATE, DELETE ON public.audit_logs FROM authenticated;
GRANT SELECT ON public.audit_logs TO authenticated;
GRANT ALL ON public.audit_logs TO service_role;

-- Scope conduct history to the authenticated user's assigned hospital unit.
DROP POLICY IF EXISTS "Authenticated users can view conduct history" ON public.conduct_history;
DROP POLICY IF EXISTS "Authenticated users can insert conduct history" ON public.conduct_history;

CREATE POLICY "Hospital members can view conduct history"
  ON public.conduct_history
  FOR SELECT
  TO authenticated
  USING (public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id));

CREATE POLICY "Hospital members can insert conduct history"
  ON public.conduct_history
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id)
    AND (changed_by IS NULL OR changed_by = auth.uid())
  );

-- Scope death review records to the authenticated user's assigned hospital unit.
DROP POLICY IF EXISTS "Auth users can view death reviews" ON public.death_reviews;
DROP POLICY IF EXISTS "Auth users can update death reviews" ON public.death_reviews;
DROP POLICY IF EXISTS "Auth users can create death reviews" ON public.death_reviews;

CREATE POLICY "Hospital members can view death reviews"
  ON public.death_reviews
  FOR SELECT
  TO authenticated
  USING (public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id));

CREATE POLICY "Hospital members can create death reviews"
  ON public.death_reviews
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id)
    AND (created_by IS NULL OR created_by = auth.uid())
  );

CREATE POLICY "Hospital members can update death reviews"
  ON public.death_reviews
  FOR UPDATE
  TO authenticated
  USING (public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id))
  WITH CHECK (public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id));
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260621013059_2f8e9dc5-c214-4322-8013-a0315db3469e.sql
-- ---------------------------------------------------------------
BEGIN;

-- bed_allocation_requests
DROP POLICY IF EXISTS "Usuários autenticados podem visualizar solicitações do mesmo" ON public.bed_allocation_requests;
DROP POLICY IF EXISTS "Admins e médicos podem atualizar solicitações" ON public.bed_allocation_requests;
CREATE POLICY "Membros da unidade veem solicitações de alocação"
  ON public.bed_allocation_requests FOR SELECT
  USING (public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id));
CREATE POLICY "Membros da unidade atualizam solicitações de alocação"
  ON public.bed_allocation_requests FOR UPDATE
  USING (public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id))
  WITH CHECK (public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id));

-- bed_lifecycle_events
DROP POLICY IF EXISTS "Auth users can view bed lifecycle events" ON public.bed_lifecycle_events;
CREATE POLICY "Members view bed lifecycle events"
  ON public.bed_lifecycle_events FOR SELECT
  USING (public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id));

-- bed_requests
DROP POLICY IF EXISTS "Auth can view bed requests" ON public.bed_requests;
DROP POLICY IF EXISTS "Auth can update bed requests" ON public.bed_requests;
CREATE POLICY "Members view bed requests" ON public.bed_requests FOR SELECT
  USING (public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id));
CREATE POLICY "Members update bed requests" ON public.bed_requests FOR UPDATE
  USING (public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id))
  WITH CHECK (public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id));

-- dhd_patients
DROP POLICY IF EXISTS "Authenticated users can view DHD patients" ON public.dhd_patients;
DROP POLICY IF EXISTS "Authenticated users can update DHD patients" ON public.dhd_patients;
DROP POLICY IF EXISTS "Authenticated users can delete DHD patients" ON public.dhd_patients;
CREATE POLICY "Members view DHD patients" ON public.dhd_patients FOR SELECT
  USING (public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id));
CREATE POLICY "Members update DHD patients" ON public.dhd_patients FOR UPDATE
  USING (public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id))
  WITH CHECK (public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id));
CREATE POLICY "Members delete DHD patients" ON public.dhd_patients FOR DELETE
  USING (public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id));

-- managed_beds
DROP POLICY IF EXISTS "Auth can view managed beds" ON public.managed_beds;
DROP POLICY IF EXISTS "Auth can update bed status" ON public.managed_beds;
CREATE POLICY "Members view managed beds" ON public.managed_beds FOR SELECT
  USING (public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id));
CREATE POLICY "Members update managed beds" ON public.managed_beds FOR UPDATE
  USING (public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id))
  WITH CHECK (public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id));

-- medical_reports
DROP POLICY IF EXISTS "Authenticated users can view medical reports" ON public.medical_reports;
CREATE POLICY "Members view medical reports" ON public.medical_reports FOR SELECT
  USING (public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id));

-- password_reset_requests
DROP POLICY IF EXISTS "Usuários autenticados podem solicitar reset" ON public.password_reset_requests;
CREATE POLICY "Usuários solicitam reset apenas para si"
  ON public.password_reset_requests FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- patient_evolutions
DROP POLICY IF EXISTS "Authenticated users can view evolutions" ON public.patient_evolutions;
CREATE POLICY "Members view evolutions" ON public.patient_evolutions FOR SELECT
  USING (public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id));

-- patient_movements
DROP POLICY IF EXISTS "Usuários autenticados podem visualizar movimentações" ON public.patient_movements;
CREATE POLICY "Membros veem movimentações da unidade" ON public.patient_movements FOR SELECT
  USING (public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id));

-- patient_versions
DROP POLICY IF EXISTS "Usuários autenticados podem visualizar versões" ON public.patient_versions;
CREATE POLICY "Membros veem versões de pacientes da unidade" ON public.patient_versions FOR SELECT
  USING (public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id));

-- patients
DROP POLICY IF EXISTS "Médicos podem criar pacientes" ON public.patients;
DROP POLICY IF EXISTS "Médicos podem atualizar pacientes" ON public.patients;
DROP POLICY IF EXISTS "Usuários autenticados podem deletar pacientes" ON public.patients;
CREATE POLICY "Membros criam pacientes na própria unidade"
  ON public.patients FOR INSERT
  WITH CHECK (public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id));
CREATE POLICY "Membros atualizam pacientes da própria unidade"
  ON public.patients FOR UPDATE
  USING (public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id))
  WITH CHECK (public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id));
CREATE POLICY "Membros deletam pacientes da própria unidade"
  ON public.patients FOR DELETE
  USING (public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id));

-- shift_handovers
DROP POLICY IF EXISTS "Usuários autenticados podem visualizar passagens" ON public.shift_handovers;
CREATE POLICY "Membros veem passagens da unidade" ON public.shift_handovers FOR SELECT
  USING (public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id));

-- transport_requests
DROP POLICY IF EXISTS "Auth users can view transport requests" ON public.transport_requests;
DROP POLICY IF EXISTS "Auth users can update transport requests" ON public.transport_requests;
CREATE POLICY "Members view transport requests" ON public.transport_requests FOR SELECT
  USING (public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id));
CREATE POLICY "Members update transport requests" ON public.transport_requests FOR UPDATE
  USING (public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id))
  WITH CHECK (public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id));

-- transport_assignments (scope via parent request)
DROP POLICY IF EXISTS "Auth view transport" ON public.transport_assignments;
DROP POLICY IF EXISTS "Auth update transport" ON public.transport_assignments;
DROP POLICY IF EXISTS "Auth create transport" ON public.transport_assignments;
CREATE POLICY "Members view transport assignments" ON public.transport_assignments FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.transport_requests tr
    WHERE tr.id = transport_assignments.request_id
      AND public.user_can_access_hospital_unit(auth.uid(), tr.hospital_unit_id)
  ));
CREATE POLICY "Members create transport assignments" ON public.transport_assignments FOR INSERT
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.transport_requests tr
    WHERE tr.id = request_id
      AND public.user_can_access_hospital_unit(auth.uid(), tr.hospital_unit_id)
  ));
CREATE POLICY "Members update transport assignments" ON public.transport_assignments FOR UPDATE
  USING (EXISTS (
    SELECT 1 FROM public.transport_requests tr
    WHERE tr.id = transport_assignments.request_id
      AND public.user_can_access_hospital_unit(auth.uid(), tr.hospital_unit_id)
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.transport_requests tr
    WHERE tr.id = request_id
      AND public.user_can_access_hospital_unit(auth.uid(), tr.hospital_unit_id)
  ));
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260621175645_0eb682a5-b8ac-4786-b60d-6cfa266095aa.sql
-- ---------------------------------------------------------------
BEGIN;

-- Reforça INSERT em 3 tabelas para exigir que o usuário pertença à unidade hospitalar de destino.

-- dhd_patients
DROP POLICY IF EXISTS "Authenticated users can create DHD patients" ON public.dhd_patients;
CREATE POLICY "Authenticated users can create DHD patients"
  ON public.dhd_patients FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = created_by
    AND public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id)
  );

-- medical_reports
DROP POLICY IF EXISTS "Authenticated users can create medical reports" ON public.medical_reports;
CREATE POLICY "Authenticated users can create medical reports"
  ON public.medical_reports FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = created_by
    AND public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id)
  );

-- patient_movements
DROP POLICY IF EXISTS "Usuários autenticados podem criar movimentações" ON public.patient_movements;
CREATE POLICY "Usuários autenticados podem criar movimentações"
  ON public.patient_movements FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = created_by
    AND public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id)
  );
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260621180412_e919b9fc-3d15-4710-a64e-ae9c2a0561c5.sql
-- ---------------------------------------------------------------
BEGIN;

-- patient_versions: exigir pertencimento à unidade ao inserir snapshot clínico.
DROP POLICY IF EXISTS "Usuários autenticados podem criar versões" ON public.patient_versions;
CREATE POLICY "Usuários autenticados podem criar versões"
  ON public.patient_versions FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = created_by
    AND public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id)
  );

-- sepsis_protocols: remover policy ampla; manter as policies específicas já existentes
-- ("Usuários podem atualizar próprios protocolos" e a policy de visão por unidade).
DROP POLICY IF EXISTS "Profissionais podem atualizar protocolos de sepse" ON public.sepsis_protocols;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260621181647_9a956fea-39ee-48e5-ab7d-00281091f67c.sql
-- ---------------------------------------------------------------
BEGIN;

-- Fix: restrict INSERT on bed_lifecycle_events and shift_handovers to user's hospital unit
DROP POLICY IF EXISTS "Auth users can create bed lifecycle events" ON public.bed_lifecycle_events;
CREATE POLICY "Auth users can create bed lifecycle events"
ON public.bed_lifecycle_events
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = registered_by
  AND hospital_unit_id IS NOT NULL
  AND public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id)
);

DROP POLICY IF EXISTS "Usuários autenticados podem criar passagens" ON public.shift_handovers;
CREATE POLICY "Usuários autenticados podem criar passagens"
ON public.shift_handovers
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = created_by
  AND hospital_unit_id IS NOT NULL
  AND public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id)
);
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260621193058_dbc034c5-88b4-4767-8668-f72c504a90a3.sql
-- ---------------------------------------------------------------
BEGIN;

-- 1) Remove NULL bypass in hospital unit access check
CREATE OR REPLACE FUNCTION public.user_can_access_hospital_unit(_user_id uuid, _hospital_unit_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT
    _user_id IS NOT NULL
    AND _hospital_unit_id IS NOT NULL
    AND (
      public.has_role(_user_id, 'admin'::app_role)
      OR EXISTS (
        SELECT 1 FROM public.user_hospital_assignments uha
        WHERE uha.user_id = _user_id
          AND uha.hospital_unit_id = _hospital_unit_id
      )
    )
$$;

-- 2) Tighten INSERT policies that lacked hospital_unit_id scope
DROP POLICY IF EXISTS "Auth can create bed requests" ON public.bed_requests;
CREATE POLICY "Auth can create bed requests"
ON public.bed_requests
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = requested_by
  AND hospital_unit_id IS NOT NULL
  AND public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id)
);

DROP POLICY IF EXISTS "Usuários autenticados podem criar solicitações" ON public.bed_allocation_requests;
CREATE POLICY "Usuários autenticados podem criar solicitações"
ON public.bed_allocation_requests
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = requested_by
  AND hospital_unit_id IS NOT NULL
  AND public.user_can_access_hospital_unit(auth.uid(), hospital_unit_id)
);

-- 3) Move sensitive policies from {public} to {authenticated}
DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND 'public' = ANY(roles)
      AND tablename IN (
        'profiles','user_roles','user_departments','user_hospital_assignments',
        'managed_beds','bed_lifecycle_events','patient_movements','patient_versions',
        'dhd_patients','bed_requests','transport_requests','shift_handovers',
        'bed_allocation_requests','patients','notes_reminders','conduct_history',
        'chest_pain_protocols','sepsis_protocols','stroke_protocols',
        'internment_requests','death_reviews','patient_evolutions','medical_reports',
        'medical_codes','therapeutic_templates','transport_assignments',
        'user_consents','data_requests','password_reset_requests','audit_logs',
        'hospital_files','bed_sla_configs','clinicus_access','data_retention_policies'
      )
  LOOP
    EXECUTE format('ALTER POLICY %I ON public.%I TO authenticated', r.policyname, r.tablename);
  END LOOP;
END $$;

-- 4) Revoke EXECUTE on internal/admin SECURITY DEFINER functions
REVOKE EXECUTE ON FUNCTION public.setup_medicouti_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.setup_medicoporta_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.setup_visitante_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.admin_update_user_password(text, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.get_auth_user_id_by_email(text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.audit_trigger_function() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.protect_fixed_urgencia_beds() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.protect_fixed_uti_beds() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.update_updated_at_column() FROM PUBLIC, anon, authenticated;

-- Keep RLS helper functions executable by authenticated (used inside policies)
-- has_role and user_can_access_hospital_unit must remain callable by authenticated
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, app_role) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.user_can_access_hospital_unit(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, app_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.user_can_access_hospital_unit(uuid, uuid) TO authenticated;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20260621210537_a2aaedbf-64bc-4750-8fa4-aecdf1d62ae7.sql
-- ---------------------------------------------------------------
BEGIN;

DO $$
DECLARE
  v_uti_id uuid;
  v_urg_id uuid;
  v_hospital RECORD;
BEGIN
  -- ============ DEMO.UTI ============
  SELECT id INTO v_uti_id FROM auth.users WHERE email = 'demo.uti@sistema.local';
  IF v_uti_id IS NULL THEN
    v_uti_id := gen_random_uuid();
    INSERT INTO auth.users (
      id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_user_meta_data, raw_app_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) VALUES (
      v_uti_id,
      '00000000-0000-0000-0000-000000000000',
      'authenticated', 'authenticated',
      'demo.uti@sistema.local',
      extensions.crypt('UTI001', extensions.gen_salt('bf')),
      now(),
      jsonb_build_object('username','DEMO.UTI','full_name','Demonstração UTI'),
      '{"provider":"email","providers":["email"]}'::jsonb,
      now(), now(), '', '', '', ''
    );
  ELSE
    UPDATE auth.users
       SET encrypted_password = extensions.crypt('UTI001', extensions.gen_salt('bf')),
           email_confirmed_at = COALESCE(email_confirmed_at, now()),
           updated_at = now()
     WHERE id = v_uti_id;
  END IF;

  INSERT INTO public.profiles (id, full_name, email, status)
  VALUES (v_uti_id, 'Demonstração UTI', NULL, 'approved')
  ON CONFLICT (id) DO UPDATE SET status = 'approved', full_name = 'Demonstração UTI';

  DELETE FROM public.user_roles WHERE user_id = v_uti_id;
  INSERT INTO public.user_roles (user_id, role) VALUES (v_uti_id, 'medico');

  DELETE FROM public.user_departments WHERE user_id = v_uti_id;
  INSERT INTO public.user_departments (user_id, department) VALUES (v_uti_id, 'UTI');

  -- ============ DEMO.URG ============
  SELECT id INTO v_urg_id FROM auth.users WHERE email = 'demo.urg@sistema.local';
  IF v_urg_id IS NULL THEN
    v_urg_id := gen_random_uuid();
    INSERT INTO auth.users (
      id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_user_meta_data, raw_app_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) VALUES (
      v_urg_id,
      '00000000-0000-0000-0000-000000000000',
      'authenticated', 'authenticated',
      'demo.urg@sistema.local',
      extensions.crypt('URG001', extensions.gen_salt('bf')),
      now(),
      jsonb_build_object('username','DEMO.URG','full_name','Demonstração Urgência'),
      '{"provider":"email","providers":["email"]}'::jsonb,
      now(), now(), '', '', '', ''
    );
  ELSE
    UPDATE auth.users
       SET encrypted_password = extensions.crypt('URG001', extensions.gen_salt('bf')),
           email_confirmed_at = COALESCE(email_confirmed_at, now()),
           updated_at = now()
     WHERE id = v_urg_id;
  END IF;

  INSERT INTO public.profiles (id, full_name, email, status)
  VALUES (v_urg_id, 'Demonstração Urgência', NULL, 'approved')
  ON CONFLICT (id) DO UPDATE SET status = 'approved', full_name = 'Demonstração Urgência';

  DELETE FROM public.user_roles WHERE user_id = v_urg_id;
  INSERT INTO public.user_roles (user_id, role) VALUES (v_urg_id, 'medico');

  DELETE FROM public.user_departments WHERE user_id = v_urg_id;
  INSERT INTO public.user_departments (user_id, department) VALUES (v_urg_id, 'URGÊNCIA E EMERGÊNCIA ADULTO');

  -- ============ Hospital assignments (todas as unidades existentes) ============
  FOR v_hospital IN SELECT id FROM public.hospital_units LOOP
    INSERT INTO public.user_hospital_assignments (user_id, hospital_unit_id)
    VALUES (v_uti_id, v_hospital.id)
    ON CONFLICT DO NOTHING;
    INSERT INTO public.user_hospital_assignments (user_id, hospital_unit_id)
    VALUES (v_urg_id, v_hospital.id)
    ON CONFLICT DO NOTHING;
  END LOOP;
END $$;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20261111000100_tenant_isolation.sql
-- ---------------------------------------------------------------
BEGIN;
-- ============================================================================
-- PassoMed white label — isolamento por instituição (multi-tenant)
-- ----------------------------------------------------------------------------
-- Antes: o papel "admin" enxergava e gerenciava TODAS as unidades e usuários.
-- Depois: "admin" passa a ser o coordenador da(s) unidade(s) a que está
-- vinculado; só o operador da plataforma (platform_admins) atravessa unidades.
-- Compatibilidade: todo admin já existente vira operador da plataforma, então
-- nada muda para quem já usa o sistema.
-- ============================================================================

-- 1. Operadores da plataforma ------------------------------------------------
CREATE TABLE IF NOT EXISTS public.platform_admins (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.platform_admins ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Usuário vê o próprio registro de operador" ON public.platform_admins;
CREATE POLICY "Usuário vê o próprio registro de operador"
  ON public.platform_admins FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- Backfill: preserva o comportamento atual dos admins já cadastrados.
INSERT INTO public.platform_admins (user_id)
SELECT ur.user_id FROM public.user_roles ur WHERE ur.role = 'admin'
ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION public.is_platform_admin(_user_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT _user_id IS NOT NULL
     AND EXISTS (SELECT 1 FROM public.platform_admins pa WHERE pa.user_id = _user_id);
$$;

-- 2. Acesso à unidade: vínculo + cadastro aprovado ---------------------------
CREATE OR REPLACE FUNCTION public.user_can_access_hospital_unit(_user_id uuid, _hospital_unit_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT
    _user_id IS NOT NULL
    AND _hospital_unit_id IS NOT NULL
    AND (
      public.is_platform_admin(_user_id)
      OR (
        EXISTS (
          SELECT 1 FROM public.user_hospital_assignments uha
          WHERE uha.user_id = _user_id
            AND uha.hospital_unit_id = _hospital_unit_id
        )
        AND EXISTS (
          SELECT 1 FROM public.profiles p
          WHERE p.id = _user_id AND p.status = 'approved'
        )
      )
    );
$$;

-- Linha "de unidade": operador da plataforma vê tudo (inclusive linhas sem
-- unidade); os demais só o que pertence a uma unidade sua.
CREATE OR REPLACE FUNCTION public.can_access_unit_row(_hospital_unit_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT public.is_platform_admin(auth.uid())
      OR public.user_can_access_hospital_unit(auth.uid(), _hospital_unit_id);
$$;

-- Coordenador da unidade (admin vinculado) ou operador da plataforma.
CREATE OR REPLACE FUNCTION public.is_unit_admin(_user_id uuid, _hospital_unit_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT public.is_platform_admin(_user_id)
      OR (
        public.has_role(_user_id, 'admin'::public.app_role)
        AND public.user_can_access_hospital_unit(_user_id, _hospital_unit_id)
      );
$$;

-- Dois usuários compartilham ao menos uma unidade (ou quem olha é operador).
CREATE OR REPLACE FUNCTION public.shares_unit_with(_viewer uuid, _target uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT _viewer IS NOT NULL AND _viewer = auth.uid() AND (
    _viewer = _target
    OR public.is_platform_admin(_viewer)
    OR EXISTS (
      SELECT 1
      FROM public.user_hospital_assignments a
      JOIN public.user_hospital_assignments b ON b.hospital_unit_id = a.hospital_unit_id
      WHERE a.user_id = _viewer AND b.user_id = _target
    )
  );
$$;

-- Estas funções aparecem dentro de políticas avaliadas também para visitantes
-- (ex.: lista pública de unidades no cadastro), então anon precisa poder
-- executá-las; para auth.uid() nulo todas retornam falso.
GRANT EXECUTE ON FUNCTION public.is_platform_admin(uuid) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.can_access_unit_row(uuid) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_unit_admin(uuid, uuid) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.shares_unit_with(uuid, uuid) TO anon, authenticated, service_role;

-- 3. Tabelas com hospital_unit_id: toda regra de admin e toda inserção passam
--    a exigir que a linha pertença a uma unidade do usuário. -----------------
DO $$
DECLARE
  pol record;
  cond constant text := 'public.can_access_unit_row(hospital_unit_id)';
  full_expr text;
  stmt text;
BEGIN
  FOR pol IN
    SELECT p.tablename, p.policyname, p.cmd, p.qual, p.with_check
    FROM pg_policies p
    WHERE p.schemaname = 'public'
      AND EXISTS (
        SELECT 1 FROM information_schema.columns c
        WHERE c.table_schema = 'public'
          AND c.table_name = p.tablename
          AND c.column_name = 'hospital_unit_id'
      )
  LOOP
    full_expr := coalesce(pol.qual, '') || ' ' || coalesce(pol.with_check, '');
    -- Já escopadas por unidade: não mexe.
    CONTINUE WHEN full_expr LIKE '%user_can_access_hospital_unit%'
               OR full_expr LIKE '%can_access_unit_row%'
               OR full_expr LIKE '%user_hospital_assignments%';
    -- Só interessa: regra que cita admin, ou qualquer INSERT.
    CONTINUE WHEN full_expr NOT LIKE '%has_role(auth.uid(), ''admin''%'
              AND pol.cmd <> 'INSERT';

    stmt := format('ALTER POLICY %I ON public.%I', pol.policyname, pol.tablename);
    IF pol.qual IS NOT NULL THEN
      stmt := stmt || format(' USING ((%s) AND %s)', pol.qual, cond);
    END IF;
    IF pol.with_check IS NOT NULL THEN
      stmt := stmt || format(' WITH CHECK ((%s) AND %s)', pol.with_check, cond);
    END IF;
    EXECUTE stmt;
  END LOOP;
END $$;

-- 4. Tabelas de usuário: coordenador só alcança quem divide unidade com ele --
DO $$
DECLARE
  pol record;
  target_col text;
  stmt text;
BEGIN
  FOR pol IN
    SELECT p.tablename, p.policyname, p.qual, p.with_check
    FROM pg_policies p
    WHERE p.schemaname = 'public'
      AND p.tablename IN ('profiles','user_roles','user_departments','data_requests',
                          'user_consents','password_reset_requests','clinicus_access')
      AND (coalesce(p.qual,'') || coalesce(p.with_check,'')) LIKE '%has_role(auth.uid(), ''admin''%'
      AND (coalesce(p.qual,'') || coalesce(p.with_check,'')) NOT LIKE '%shares_unit_with%'
  LOOP
    target_col := CASE WHEN pol.tablename = 'profiles' THEN 'id' ELSE 'user_id' END;
    stmt := format('ALTER POLICY %I ON public.%I', pol.policyname, pol.tablename);
    IF pol.qual IS NOT NULL THEN
      stmt := stmt || format(' USING ((%s) AND public.shares_unit_with(auth.uid(), %I))', pol.qual, target_col);
    END IF;
    IF pol.with_check IS NOT NULL THEN
      stmt := stmt || format(' WITH CHECK ((%s) AND public.shares_unit_with(auth.uid(), %I))', pol.with_check, target_col);
    END IF;
    EXECUTE stmt;
  END LOOP;
END $$;

-- Coordenador não pode promover ninguém a operador nem tocar em papel de
-- usuário de outra instituição; papel "admin" só para quem já é da unidade.

-- 5. Estrutura e catálogos globais: só o operador da plataforma altera -------
DO $$
DECLARE
  pol record;
  stmt text;
BEGIN
  FOR pol IN
    SELECT p.tablename, p.policyname, p.qual, p.with_check
    FROM pg_policies p
    WHERE p.schemaname = 'public'
      AND p.tablename IN ('hospital_units','states','medical_codes','data_retention_policies')
      AND p.cmd <> 'SELECT'
      AND (coalesce(p.qual,'') || coalesce(p.with_check,'')) LIKE '%has_role(auth.uid(), ''admin''%'
      AND (coalesce(p.qual,'') || coalesce(p.with_check,'')) NOT LIKE '%is_platform_admin%'
  LOOP
    stmt := format('ALTER POLICY %I ON public.%I', pol.policyname, pol.tablename);
    IF pol.qual IS NOT NULL THEN
      stmt := stmt || format(' USING ((%s) AND public.is_platform_admin(auth.uid()))', pol.qual);
    END IF;
    IF pol.with_check IS NOT NULL THEN
      stmt := stmt || format(' WITH CHECK ((%s) AND public.is_platform_admin(auth.uid()))', pol.with_check);
    END IF;
    EXECUTE stmt;
  END LOOP;
END $$;

-- 6. Arquivos da unidade no Storage: sem leitura global para admin ----------
DROP POLICY IF EXISTS "Hospital members read hospital-files" ON storage.objects;
CREATE POLICY "Hospital members read hospital-files"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'hospital-files'
    AND (
      auth.uid() = owner
      OR EXISTS (
        SELECT 1 FROM public.hospital_files hf
        WHERE hf.storage_path = storage.objects.name
          AND public.can_access_unit_row(hf.hospital_unit_id)
      )
    )
  );

-- 7. Cadastro: a unidade escolhida no formulário vira vínculo (o acesso só
--    abre depois da aprovação, porque user_can_access exige status aprovado).
CREATE OR REPLACE FUNCTION public.link_new_user_to_unit()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_unit uuid;
BEGIN
  BEGIN
    v_unit := nullif(NEW.raw_user_meta_data->>'hospital_unit_id', '')::uuid;
  EXCEPTION WHEN others THEN
    v_unit := NULL;
  END;

  IF v_unit IS NOT NULL AND EXISTS (SELECT 1 FROM public.hospital_units hu WHERE hu.id = v_unit) THEN
    INSERT INTO public.user_hospital_assignments (user_id, hospital_unit_id)
    VALUES (NEW.id, v_unit)
    ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.link_new_user_to_unit() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created_link_unit ON auth.users;
CREATE TRIGGER on_auth_user_created_link_unit
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.link_new_user_to_unit();

-- 8. RPC para o front saber o que o usuário alcança -------------------------
CREATE OR REPLACE FUNCTION public.my_access()
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT jsonb_build_object(
    'is_platform_admin', public.is_platform_admin(auth.uid()),
    'unit_ids', coalesce((
      SELECT jsonb_agg(uha.hospital_unit_id)
      FROM public.user_hospital_assignments uha
      WHERE uha.user_id = auth.uid()
    ), '[]'::jsonb)
  );
$$;
REVOKE ALL ON FUNCTION public.my_access() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_access() TO authenticated;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20261111000200_institution_branding.sql
-- ---------------------------------------------------------------
BEGIN;
-- ============================================================================
-- PassoMed white label — marca por instituição em tempo de execução
-- ----------------------------------------------------------------------------
-- A tabela institution_branding já existia no banco de produção, mas nunca
-- teve migração no git. Aqui ela passa a existir de forma idempotente e ganha
-- os campos que o front precisa para vestir a marca de cada instituição.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.institution_branding (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hospital_unit_id uuid NOT NULL REFERENCES public.hospital_units(id) ON DELETE CASCADE,
  abbreviation text NOT NULL,
  tagline text,
  logo_url text,
  primary_color text,
  secondary_color text,
  accent_color text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.institution_branding
  ADD COLUMN IF NOT EXISTS slug text,
  ADD COLUMN IF NOT EXISTS display_name text,
  ADD COLUMN IF NOT EXISTS network_name text,
  ADD COLUMN IF NOT EXISTS platform_name text,
  ADD COLUMN IF NOT EXISTS logo_compact_url text,
  ADD COLUMN IF NOT EXISTS logo_print_url text,
  ADD COLUMN IF NOT EXISTS footer_text text;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'institution_branding_hospital_unit_id_key') THEN
    ALTER TABLE public.institution_branding
      ADD CONSTRAINT institution_branding_hospital_unit_id_key UNIQUE (hospital_unit_id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'institution_branding_slug_format') THEN
    ALTER TABLE public.institution_branding
      ADD CONSTRAINT institution_branding_slug_format
      CHECK (slug IS NULL OR slug ~ '^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'institution_branding_colors_hex') THEN
    ALTER TABLE public.institution_branding
      ADD CONSTRAINT institution_branding_colors_hex CHECK (
        (primary_color   IS NULL OR primary_color   ~* '^#[0-9a-f]{6}$') AND
        (secondary_color IS NULL OR secondary_color ~* '^#[0-9a-f]{6}$') AND
        (accent_color    IS NULL OR accent_color    ~* '^#[0-9a-f]{6}$')
      );
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS institution_branding_slug_key
  ON public.institution_branding (slug) WHERE slug IS NOT NULL;

DROP TRIGGER IF EXISTS update_institution_branding_updated_at ON public.institution_branding;
CREATE TRIGGER update_institution_branding_updated_at
  BEFORE UPDATE ON public.institution_branding
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.institution_branding ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Membros veem a marca da própria unidade" ON public.institution_branding;
CREATE POLICY "Membros veem a marca da própria unidade"
  ON public.institution_branding FOR SELECT TO authenticated
  USING (public.can_access_unit_row(hospital_unit_id));

DROP POLICY IF EXISTS "Coordenador cria a marca da própria unidade" ON public.institution_branding;
CREATE POLICY "Coordenador cria a marca da própria unidade"
  ON public.institution_branding FOR INSERT TO authenticated
  WITH CHECK (public.is_unit_admin(auth.uid(), hospital_unit_id));

DROP POLICY IF EXISTS "Coordenador atualiza a marca da própria unidade" ON public.institution_branding;
CREATE POLICY "Coordenador atualiza a marca da própria unidade"
  ON public.institution_branding FOR UPDATE TO authenticated
  USING (public.is_unit_admin(auth.uid(), hospital_unit_id))
  WITH CHECK (public.is_unit_admin(auth.uid(), hospital_unit_id));

DROP POLICY IF EXISTS "Operador remove marca" ON public.institution_branding;
CREATE POLICY "Operador remove marca"
  ON public.institution_branding FOR DELETE TO authenticated
  USING (public.is_platform_admin(auth.uid()));

-- Marca pública para a tela de login (antes de autenticar): só o que é
-- visual, localizado pelo endereço da instituição (slug).
CREATE OR REPLACE FUNCTION public.get_public_branding(p_slug text)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT jsonb_build_object(
    'hospital_unit_id', b.hospital_unit_id,
    'slug', b.slug,
    'display_name', coalesce(b.display_name, hu.name),
    'network_name', b.network_name,
    'platform_name', b.platform_name,
    'abbreviation', b.abbreviation,
    'tagline', b.tagline,
    'logo_url', b.logo_url,
    'logo_compact_url', b.logo_compact_url,
    'logo_print_url', b.logo_print_url,
    'primary_color', b.primary_color,
    'secondary_color', b.secondary_color,
    'accent_color', b.accent_color,
    'footer_text', b.footer_text
  )
  FROM public.institution_branding b
  JOIN public.hospital_units hu ON hu.id = b.hospital_unit_id
  WHERE b.slug = lower(trim(p_slug))
  LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.get_public_branding(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_branding(text) TO anon, authenticated, service_role;

-- Logos: bucket público de leitura; cada unidade escreve só na própria pasta
-- (<hospital_unit_id>/arquivo).
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('branding', 'branding', true, 2097152, ARRAY['image/png','image/jpeg','image/webp'])
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Coordenador envia logo da própria unidade" ON storage.objects;
CREATE POLICY "Coordenador envia logo da própria unidade"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'branding'
    AND (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
    AND public.is_unit_admin(auth.uid(), ((storage.foldername(name))[1])::uuid)
  );

DROP POLICY IF EXISTS "Coordenador troca logo da própria unidade" ON storage.objects;
CREATE POLICY "Coordenador troca logo da própria unidade"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'branding'
    AND (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
    AND public.is_unit_admin(auth.uid(), ((storage.foldername(name))[1])::uuid)
  );

DROP POLICY IF EXISTS "Coordenador remove logo da própria unidade" ON storage.objects;
CREATE POLICY "Coordenador remove logo da própria unidade"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'branding'
    AND (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
    AND public.is_unit_admin(auth.uid(), ((storage.foldername(name))[1])::uuid)
  );
;
COMMIT;

-- ---------------------------------------------------------------
-- 20261111000300_bed_capacity_and_billing.sql
-- ---------------------------------------------------------------
BEGIN;
-- ============================================================================
-- PassoMed white label — quantitativo de leitos por setor e cobrança por leito
-- ----------------------------------------------------------------------------
-- 1) sector_bed_capacities: quantos leitos FIXOS cada setor tem (antes era
--    fixo no código: V01–V07, A01–A06, Z01–Z06, U01–U10).
-- 2) bed_contracts: quantos leitos a instituição contratou e a que preço.
--    O quantitativo configurado nunca pode passar do contratado.
-- 3) billing_invoices: fotografia mensal (leitos × preço) para faturar.
-- ============================================================================

-- 1. Quantitativo de leitos fixos ---------------------------------------------
CREATE TABLE IF NOT EXISTS public.sector_bed_capacities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hospital_unit_id uuid NOT NULL REFERENCES public.hospital_units(id) ON DELETE CASCADE,
  state_id uuid NOT NULL REFERENCES public.states(id) ON DELETE CASCADE,
  department text NOT NULL,
  sector text NOT NULL,
  bed_prefix text NOT NULL,
  fixed_bed_count integer NOT NULL DEFAULT 0 CHECK (fixed_bed_count >= 0 AND fixed_bed_count <= 60),
  updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (hospital_unit_id, state_id, department, sector)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.sector_bed_capacities TO authenticated;
GRANT ALL ON public.sector_bed_capacities TO service_role;
ALTER TABLE public.sector_bed_capacities ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Membros veem o quantitativo da própria unidade" ON public.sector_bed_capacities;
CREATE POLICY "Membros veem o quantitativo da própria unidade"
  ON public.sector_bed_capacities FOR SELECT TO authenticated
  USING (public.can_access_unit_row(hospital_unit_id));

DROP POLICY IF EXISTS "Coordenador define o quantitativo da própria unidade" ON public.sector_bed_capacities;
CREATE POLICY "Coordenador define o quantitativo da própria unidade"
  ON public.sector_bed_capacities FOR INSERT TO authenticated
  WITH CHECK (public.is_unit_admin(auth.uid(), hospital_unit_id));

DROP POLICY IF EXISTS "Coordenador ajusta o quantitativo da própria unidade" ON public.sector_bed_capacities;
CREATE POLICY "Coordenador ajusta o quantitativo da própria unidade"
  ON public.sector_bed_capacities FOR UPDATE TO authenticated
  USING (public.is_unit_admin(auth.uid(), hospital_unit_id))
  WITH CHECK (public.is_unit_admin(auth.uid(), hospital_unit_id));

DROP POLICY IF EXISTS "Operador remove quantitativo" ON public.sector_bed_capacities;
CREATE POLICY "Operador remove quantitativo"
  ON public.sector_bed_capacities FOR DELETE TO authenticated
  USING (public.is_platform_admin(auth.uid()));

DROP TRIGGER IF EXISTS trg_sector_bed_capacities_updated_at ON public.sector_bed_capacities;
CREATE TRIGGER trg_sector_bed_capacities_updated_at
  BEFORE UPDATE ON public.sector_bed_capacities
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Setores configuráveis e os padrões históricos (usados quando a unidade ainda
-- não tem linha própria). Fonte única para banco e relatórios.
CREATE OR REPLACE FUNCTION public.default_bed_layout()
RETURNS TABLE (department text, sector text, bed_prefix text, fixed_bed_count integer, sector_label text, kind text)
LANGUAGE sql IMMUTABLE
AS $$
  VALUES
    ('URGÊNCIA E EMERGÊNCIA ADULTO',     'red',    'V', 7,  'Sala Vermelha',       'emergencia'),
    ('URGÊNCIA E EMERGÊNCIA ADULTO',     'yellow', 'A', 6,  'Observação Amarela',  'emergencia'),
    ('URGÊNCIA E EMERGÊNCIA ADULTO',     'blue',   'Z', 6,  'Observação Azul',     'emergencia'),
    ('URGÊNCIA E EMERGÊNCIA PEDIÁTRICA', 'red',    'V', 7,  'Sala Vermelha',       'emergencia'),
    ('URGÊNCIA E EMERGÊNCIA PEDIÁTRICA', 'yellow', 'A', 6,  'Observação Amarela',  'emergencia'),
    ('URGÊNCIA E EMERGÊNCIA PEDIÁTRICA', 'blue',   'Z', 6,  'Observação Azul',     'emergencia'),
    ('UTI',                              'blue',   'U', 10, 'UTI 1',               'uti'),
    ('UTI',                              'yellow', 'U', 10, 'UTI 2',               'uti');
$$;

-- Quantitativo efetivo de uma unidade: linha própria ou, na falta, o padrão.
CREATE OR REPLACE FUNCTION public.unit_bed_layout(_hospital_unit_id uuid)
RETURNS TABLE (department text, sector text, bed_prefix text, fixed_bed_count integer, sector_label text, kind text, is_default boolean)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT d.department, d.sector,
         coalesce(c.bed_prefix, d.bed_prefix),
         coalesce(c.fixed_bed_count, d.fixed_bed_count),
         d.sector_label, d.kind,
         c.id IS NULL
  FROM public.default_bed_layout() d
  LEFT JOIN public.sector_bed_capacities c
    ON c.hospital_unit_id = _hospital_unit_id
   AND c.department = d.department
   AND c.sector = d.sector
  WHERE public.can_access_unit_row(_hospital_unit_id)
     OR auth.uid() IS NULL; -- chamadas internas (gatilhos, service role)
$$;
REVOKE ALL ON FUNCTION public.unit_bed_layout(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.unit_bed_layout(uuid) TO authenticated, service_role;

-- Um leito é "fixo" quando está dentro do quantitativo configurado do setor.
CREATE OR REPLACE FUNCTION public.is_fixed_bed(_hospital_unit_id uuid, _department text, _sector text, _bed_number text)
RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_prefix text;
  v_count integer;
  v_n integer;
BEGIN
  IF _bed_number IS NULL OR _sector IS NULL THEN RETURN false; END IF;

  SELECT coalesce(c.bed_prefix, d.bed_prefix), coalesce(c.fixed_bed_count, d.fixed_bed_count)
    INTO v_prefix, v_count
  FROM public.default_bed_layout() d
  LEFT JOIN public.sector_bed_capacities c
    ON c.hospital_unit_id = _hospital_unit_id
   AND c.department = d.department
   AND c.sector = d.sector
  WHERE d.sector = _sector
    AND d.department = CASE
          WHEN _department = 'UTI' THEN 'UTI'
          WHEN _department = 'URGÊNCIA E EMERGÊNCIA PEDIÁTRICA' THEN _department
          ELSE 'URGÊNCIA E EMERGÊNCIA ADULTO'
        END
  LIMIT 1;

  IF v_prefix IS NULL OR _bed_number !~ ('^' || v_prefix || '[0-9]{2}$') THEN
    RETURN false;
  END IF;
  v_n := substring(_bed_number from length(v_prefix) + 1)::integer;
  RETURN v_n >= 1 AND v_n <= v_count;
END;
$$;
REVOKE ALL ON FUNCTION public.is_fixed_bed(uuid, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_fixed_bed(uuid, text, text, text) TO authenticated, service_role;

-- Proteção dos leitos fixos passa a seguir o quantitativo configurado.
CREATE OR REPLACE FUNCTION public.protect_fixed_uti_beds()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF OLD.department = 'UTI'
     AND OLD.sector IN ('blue', 'yellow')
     AND public.is_fixed_bed(OLD.hospital_unit_id, OLD.department, OLD.sector, OLD.bed_number) THEN
    IF TG_OP = 'DELETE' THEN
      IF COALESCE(OLD.is_vacant, false) = true THEN
        RETURN OLD; -- permite reciclar slot vago
      END IF;
      RAISE EXCEPTION 'Leitos fixos da UTI ocupados não podem ser excluídos; libere como vago.';
    END IF;
    IF TG_OP = 'UPDATE' THEN
      IF NEW.department IS DISTINCT FROM OLD.department
         OR NEW.sector IS DISTINCT FROM OLD.sector
         OR NEW.bed_number IS DISTINCT FROM OLD.bed_number THEN
        RAISE EXCEPTION 'Número/setor de leitos fixos da UTI não podem ser alterados; use realocação por leito vago.';
      END IF;
    END IF;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE OR REPLACE FUNCTION public.protect_fixed_urgencia_beds()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF OLD.department <> 'UTI'
     AND OLD.sector IN ('red', 'yellow', 'blue')
     AND public.is_fixed_bed(OLD.hospital_unit_id, OLD.department, OLD.sector, OLD.bed_number) THEN
    IF TG_OP = 'DELETE' THEN
      IF COALESCE(OLD.is_vacant, false) = true THEN
        RETURN OLD; -- permite reciclar slot vago durante aprovação/realocação
      END IF;
      RAISE EXCEPTION 'Leitos fixos da Urgência (V/A/Z) ocupados não podem ser excluídos; libere como vago.';
    END IF;
    IF TG_OP = 'UPDATE' THEN
      IF NEW.department IS DISTINCT FROM OLD.department
         OR NEW.sector IS DISTINCT FROM OLD.sector
         OR NEW.bed_number IS DISTINCT FROM OLD.bed_number THEN
        RAISE EXCEPTION 'Número/setor de leitos fixos da Urgência não podem ser alterados; use realocação por leito vago.';
      END IF;
    END IF;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

-- 2. Contrato por leito ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.bed_contracts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hospital_unit_id uuid NOT NULL UNIQUE REFERENCES public.hospital_units(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'trial'
    CHECK (status IN ('demo', 'trial', 'active', 'suspended', 'cancelled')),
  contracted_beds integer NOT NULL CHECK (contracted_beds >= 0 AND contracted_beds <= 2000),
  price_per_bed_cents integer NOT NULL DEFAULT 2500 CHECK (price_per_bed_cents >= 0),
  setup_fee_cents integer NOT NULL DEFAULT 0 CHECK (setup_fee_cents >= 0),
  billing_day smallint NOT NULL DEFAULT 10 CHECK (billing_day BETWEEN 1 AND 28),
  min_term_months smallint NOT NULL DEFAULT 12 CHECK (min_term_months >= 0),
  started_on date,
  legal_name text,
  tax_id text,
  billing_email text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.bed_contracts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Coordenador vê o contrato da própria unidade" ON public.bed_contracts;
CREATE POLICY "Coordenador vê o contrato da própria unidade"
  ON public.bed_contracts FOR SELECT TO authenticated
  USING (public.is_unit_admin(auth.uid(), hospital_unit_id));

DROP POLICY IF EXISTS "Operador gerencia contratos" ON public.bed_contracts;
CREATE POLICY "Operador gerencia contratos"
  ON public.bed_contracts FOR ALL TO authenticated
  USING (public.is_platform_admin(auth.uid()))
  WITH CHECK (public.is_platform_admin(auth.uid()));

DROP TRIGGER IF EXISTS trg_bed_contracts_updated_at ON public.bed_contracts;
CREATE TRIGGER trg_bed_contracts_updated_at
  BEFORE UPDATE ON public.bed_contracts
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Total de leitos fixos configurados na unidade (com os padrões onde não há linha).
CREATE OR REPLACE FUNCTION public.unit_configured_beds(_hospital_unit_id uuid)
RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT coalesce(sum(coalesce(c.fixed_bed_count, d.fixed_bed_count)), 0)::integer
  FROM public.default_bed_layout() d
  LEFT JOIN public.sector_bed_capacities c
    ON c.hospital_unit_id = _hospital_unit_id
   AND c.department = d.department
   AND c.sector = d.sector;
$$;
REVOKE ALL ON FUNCTION public.unit_configured_beds(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.unit_configured_beds(uuid) TO service_role;

-- Trava: o quantitativo configurado nunca passa do contratado.
CREATE OR REPLACE FUNCTION public.enforce_contracted_beds()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_contracted integer;
  v_total integer;
BEGIN
  SELECT bc.contracted_beds INTO v_contracted
  FROM public.bed_contracts bc
  WHERE bc.hospital_unit_id = NEW.hospital_unit_id
    AND bc.status IN ('demo', 'trial', 'active');

  IF v_contracted IS NULL THEN
    RETURN NEW; -- sem contrato vigente: sem trava (compatibilidade)
  END IF;

  v_total := public.unit_configured_beds(NEW.hospital_unit_id);
  IF v_total > v_contracted THEN
    RAISE EXCEPTION 'Limite de leitos contratados atingido: % configurados para % contratados. Solicite a ampliação do contrato.',
      v_total, v_contracted
      USING ERRCODE = 'P0001', HINT = 'BED_CONTRACT_LIMIT';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.enforce_contracted_beds() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_enforce_contracted_beds ON public.sector_bed_capacities;
CREATE CONSTRAINT TRIGGER trg_enforce_contracted_beds
  AFTER INSERT OR UPDATE ON public.sector_bed_capacities
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.enforce_contracted_beds();

-- Resumo de cobrança da unidade (coordenador da unidade ou operador).
CREATE OR REPLACE FUNCTION public.unit_billing_summary(_hospital_unit_id uuid)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_contract public.bed_contracts%ROWTYPE;
  v_items jsonb;
  v_total integer;
  v_price integer;
BEGIN
  IF NOT public.is_unit_admin(auth.uid(), _hospital_unit_id) THEN
    RAISE EXCEPTION 'Acesso negado' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_contract FROM public.bed_contracts WHERE hospital_unit_id = _hospital_unit_id;
  v_price := coalesce(v_contract.price_per_bed_cents, 2500);

  SELECT coalesce(jsonb_agg(jsonb_build_object(
           'department', l.department, 'sector', l.sector, 'label', l.sector_label,
           'kind', l.kind, 'beds', l.fixed_bed_count,
           'amount_cents', l.fixed_bed_count * v_price
         ) ORDER BY l.department, l.sector), '[]'::jsonb),
         coalesce(sum(l.fixed_bed_count), 0)::integer
    INTO v_items, v_total
  FROM (
    SELECT d.department, d.sector, d.sector_label, d.kind,
           coalesce(c.fixed_bed_count, d.fixed_bed_count) AS fixed_bed_count
    FROM public.default_bed_layout() d
    LEFT JOIN public.sector_bed_capacities c
      ON c.hospital_unit_id = _hospital_unit_id
     AND c.department = d.department AND c.sector = d.sector
  ) l;

  RETURN jsonb_build_object(
    'hospital_unit_id', _hospital_unit_id,
    'has_contract', v_contract.id IS NOT NULL,
    'status', v_contract.status,
    'contracted_beds', v_contract.contracted_beds,
    'configured_beds', v_total,
    'price_per_bed_cents', v_price,
    'monthly_cents', v_total * v_price,
    'contracted_monthly_cents', coalesce(v_contract.contracted_beds, v_total) * v_price,
    'billing_day', v_contract.billing_day,
    'started_on', v_contract.started_on,
    'items', v_items
  );
END;
$$;
REVOKE ALL ON FUNCTION public.unit_billing_summary(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.unit_billing_summary(uuid) TO authenticated, service_role;

-- 3. Fatura mensal (fotografia) ---------------------------------------------------
CREATE TABLE IF NOT EXISTS public.billing_invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hospital_unit_id uuid NOT NULL REFERENCES public.hospital_units(id) ON DELETE CASCADE,
  reference_month date NOT NULL CHECK (extract(day from reference_month) = 1),
  beds integer NOT NULL,
  price_per_bed_cents integer NOT NULL,
  amount_cents integer NOT NULL,
  breakdown jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'sent', 'paid', 'void')),
  due_date date,
  external_provider text,
  external_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (hospital_unit_id, reference_month)
);
ALTER TABLE public.billing_invoices ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Coordenador vê as faturas da própria unidade" ON public.billing_invoices;
CREATE POLICY "Coordenador vê as faturas da própria unidade"
  ON public.billing_invoices FOR SELECT TO authenticated
  USING (public.is_unit_admin(auth.uid(), hospital_unit_id));

DROP POLICY IF EXISTS "Operador gerencia faturas" ON public.billing_invoices;
CREATE POLICY "Operador gerencia faturas"
  ON public.billing_invoices FOR ALL TO authenticated
  USING (public.is_platform_admin(auth.uid()))
  WITH CHECK (public.is_platform_admin(auth.uid()));

DROP TRIGGER IF EXISTS trg_billing_invoices_updated_at ON public.billing_invoices;
CREATE TRIGGER trg_billing_invoices_updated_at
  BEFORE UPDATE ON public.billing_invoices
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Gera (ou atualiza, se ainda aberta) a fatura do mês para todo contrato ativo.
-- Cobra o que foi CONTRATADO; o configurado nunca passa disso por causa da trava.
CREATE OR REPLACE FUNCTION public.generate_monthly_invoices(p_month date DEFAULT date_trunc('month', now())::date)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_month date := date_trunc('month', p_month)::date;
  v_count integer := 0;
  c record;
  v_breakdown jsonb;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_platform_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Acesso negado' USING ERRCODE = '42501';
  END IF;

  FOR c IN
    SELECT * FROM public.bed_contracts WHERE status = 'active'
  LOOP
    SELECT coalesce(jsonb_agg(jsonb_build_object(
             'department', d.department, 'sector', d.sector, 'label', d.sector_label,
             'beds', coalesce(s.fixed_bed_count, d.fixed_bed_count)
           ) ORDER BY d.department, d.sector), '[]'::jsonb)
      INTO v_breakdown
    FROM public.default_bed_layout() d
    LEFT JOIN public.sector_bed_capacities s
      ON s.hospital_unit_id = c.hospital_unit_id
     AND s.department = d.department AND s.sector = d.sector;

    INSERT INTO public.billing_invoices
      (hospital_unit_id, reference_month, beds, price_per_bed_cents, amount_cents, breakdown, due_date)
    VALUES
      (c.hospital_unit_id, v_month, c.contracted_beds, c.price_per_bed_cents,
       c.contracted_beds * c.price_per_bed_cents, v_breakdown,
       (v_month + (c.billing_day - 1))::date)
    ON CONFLICT (hospital_unit_id, reference_month) DO UPDATE
      SET beds = EXCLUDED.beds,
          price_per_bed_cents = EXCLUDED.price_per_bed_cents,
          amount_cents = EXCLUDED.amount_cents,
          breakdown = EXCLUDED.breakdown,
          due_date = EXCLUDED.due_date
      WHERE public.billing_invoices.status = 'open';
    v_count := v_count + 1;
  END LOOP;
  RETURN v_count;
END;
$$;
REVOKE ALL ON FUNCTION public.generate_monthly_invoices(date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.generate_monthly_invoices(date) TO authenticated, service_role;

-- Painel do operador: todas as instituições, leitos e receita mensal.
CREATE OR REPLACE FUNCTION public.platform_billing_overview()
RETURNS TABLE (
  hospital_unit_id uuid, hospital_name text, state_abbreviation text, slug text,
  status text, contracted_beds integer, configured_beds integer,
  price_per_bed_cents integer, monthly_cents integer, started_on date
)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NOT public.is_platform_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Acesso negado' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT hu.id, hu.name, st.abbreviation, b.slug,
         bc.status, bc.contracted_beds, public.unit_configured_beds(hu.id),
         coalesce(bc.price_per_bed_cents, 2500),
         coalesce(bc.contracted_beds, 0) * coalesce(bc.price_per_bed_cents, 2500),
         bc.started_on
  FROM public.hospital_units hu
  LEFT JOIN public.states st ON st.id = hu.state_id
  LEFT JOIN public.bed_contracts bc ON bc.hospital_unit_id = hu.id
  LEFT JOIN public.institution_branding b ON b.hospital_unit_id = hu.id
  ORDER BY hu.name;
END;
$$;
REVOKE ALL ON FUNCTION public.platform_billing_overview() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.platform_billing_overview() TO authenticated, service_role;

-- Implantação de uma instituição em uma chamada: quantitativo por setor +
-- contrato. p_beds: [{"department":"UTI","sector":"blue","beds":10}, ...];
-- setores não citados ficam com 0 leitos.
CREATE OR REPLACE FUNCTION public.provision_unit_beds(
  p_hospital_unit_id uuid,
  p_beds jsonb,
  p_status text DEFAULT 'trial',
  p_price_per_bed_cents integer DEFAULT 2500
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_state uuid;
  v_total integer;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_platform_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Acesso negado' USING ERRCODE = '42501';
  END IF;

  SELECT state_id INTO v_state FROM public.hospital_units WHERE id = p_hospital_unit_id;
  IF v_state IS NULL THEN
    RAISE EXCEPTION 'Unidade não encontrada';
  END IF;

  SELECT coalesce(sum(greatest(coalesce((e->>'beds')::integer, 0), 0)), 0)::integer
    INTO v_total
  FROM jsonb_array_elements(coalesce(p_beds, '[]'::jsonb)) e;

  -- Contrato primeiro (ampliando), para a trava aceitar o novo quantitativo.
  INSERT INTO public.bed_contracts (hospital_unit_id, status, contracted_beds, price_per_bed_cents, started_on)
  VALUES (p_hospital_unit_id, p_status, v_total, p_price_per_bed_cents, current_date)
  ON CONFLICT (hospital_unit_id) DO UPDATE
    SET status = EXCLUDED.status,
        contracted_beds = EXCLUDED.contracted_beds,
        price_per_bed_cents = EXCLUDED.price_per_bed_cents;

  INSERT INTO public.sector_bed_capacities (hospital_unit_id, state_id, department, sector, bed_prefix, fixed_bed_count, updated_by)
  SELECT p_hospital_unit_id, v_state, d.department, d.sector, d.bed_prefix,
         coalesce((
           SELECT greatest((e->>'beds')::integer, 0)
           FROM jsonb_array_elements(coalesce(p_beds, '[]'::jsonb)) e
           WHERE e->>'department' = d.department AND e->>'sector' = d.sector
           LIMIT 1
         ), 0),
         auth.uid()
  FROM public.default_bed_layout() d
  ON CONFLICT (hospital_unit_id, state_id, department, sector) DO UPDATE
    SET fixed_bed_count = EXCLUDED.fixed_bed_count,
        updated_by = EXCLUDED.updated_by;

  RETURN jsonb_build_object('contracted_beds', v_total, 'monthly_cents', v_total * p_price_per_bed_cents);
END;
$$;
REVOKE ALL ON FUNCTION public.provision_unit_beds(uuid, jsonb, text, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.provision_unit_beds(uuid, jsonb, text, integer) TO authenticated, service_role;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20261111000400_bed_number_not_global.sql
-- ---------------------------------------------------------------
BEGIN;
-- O número do leito (U01, V01…) se repete entre setores e entre instituições.
-- A restrição UNIQUE global em patients.bed_number vinha da primeira migração
-- e já não existe no banco de produção (foi removida fora do git); aqui a
-- remoção passa a constar no histórico, de forma idempotente.
ALTER TABLE public.patients DROP CONSTRAINT IF EXISTS patients_bed_number_key;

CREATE INDEX IF NOT EXISTS patients_unit_department_sector_idx
  ON public.patients (hospital_unit_id, department, sector);
;
COMMIT;

-- ---------------------------------------------------------------
-- 20261111000500_patients_clinical_status.sql
-- ---------------------------------------------------------------
BEGIN;
-- patients.clinical_status existe no banco de produção e é lido/gravado pelo
-- front (usePatients), mas nunca teve migração no git. Idempotente.
ALTER TABLE public.patients ADD COLUMN IF NOT EXISTS clinical_status text;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20261111000600_pricing_plans.sql
-- ---------------------------------------------------------------
BEGIN;
-- ============================================================================
-- PassoMed — tabela de preços (11/11/2026)
-- ----------------------------------------------------------------------------
--   • R$ 29,90 por leito/mês (antes R$ 25,00 como padrão)
--   • Plano anual à vista: paga 10 meses, usa 12
--   • Mínimo de 10 leitos faturados por contrato
--   • Implantação de R$ 990,00 por unidade, isenta no plano anual
-- Contratos já existentes NÃO mudam de preço: só os padrões para novos.
-- ============================================================================

ALTER TABLE public.bed_contracts
  ADD COLUMN IF NOT EXISTS billing_cycle text NOT NULL DEFAULT 'monthly',
  ADD COLUMN IF NOT EXISTS min_billable_beds integer NOT NULL DEFAULT 10,
  ADD COLUMN IF NOT EXISTS annual_paid_months smallint NOT NULL DEFAULT 10;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bed_contracts_billing_cycle_check') THEN
    ALTER TABLE public.bed_contracts
      ADD CONSTRAINT bed_contracts_billing_cycle_check CHECK (billing_cycle IN ('monthly', 'annual'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bed_contracts_min_billable_check') THEN
    ALTER TABLE public.bed_contracts
      ADD CONSTRAINT bed_contracts_min_billable_check CHECK (min_billable_beds >= 0 AND annual_paid_months BETWEEN 1 AND 12);
  END IF;
END $$;

ALTER TABLE public.bed_contracts ALTER COLUMN price_per_bed_cents SET DEFAULT 2990;
ALTER TABLE public.bed_contracts ALTER COLUMN setup_fee_cents SET DEFAULT 99000;

ALTER TABLE public.billing_invoices
  ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'subscription';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'billing_invoices_kind_check') THEN
    ALTER TABLE public.billing_invoices
      ADD CONSTRAINT billing_invoices_kind_check CHECK (kind IN ('subscription', 'setup'));
  END IF;
END $$;

-- Uma fatura de assinatura e, no máximo, uma de implantação por unidade/mês.
ALTER TABLE public.billing_invoices
  DROP CONSTRAINT IF EXISTS billing_invoices_hospital_unit_id_reference_month_key;
CREATE UNIQUE INDEX IF NOT EXISTS billing_invoices_unit_month_kind_key
  ON public.billing_invoices (hospital_unit_id, reference_month, kind);

-- Leitos faturados: o contratado, respeitando o mínimo (0 leitos = nada a faturar).
CREATE OR REPLACE FUNCTION public.contract_billable_beds(_contracted integer, _min integer)
RETURNS integer
LANGUAGE sql IMMUTABLE
AS $$
  SELECT CASE WHEN coalesce(_contracted, 0) <= 0 THEN 0
              ELSE greatest(_contracted, coalesce(_min, 0)) END;
$$;

-- Resumo de cobrança da unidade --------------------------------------------------
CREATE OR REPLACE FUNCTION public.unit_billing_summary(_hospital_unit_id uuid)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_contract public.bed_contracts%ROWTYPE;
  v_items jsonb;
  v_total integer;
  v_price integer;
  v_billable integer;
  v_cycle text;
  v_setup integer;
BEGIN
  IF NOT public.is_unit_admin(auth.uid(), _hospital_unit_id) THEN
    RAISE EXCEPTION 'Acesso negado' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_contract FROM public.bed_contracts WHERE hospital_unit_id = _hospital_unit_id;
  v_price := coalesce(v_contract.price_per_bed_cents, 2990);
  v_cycle := coalesce(v_contract.billing_cycle, 'monthly');

  SELECT coalesce(jsonb_agg(jsonb_build_object(
           'department', l.department, 'sector', l.sector, 'label', l.sector_label,
           'kind', l.kind, 'beds', l.fixed_bed_count,
           'amount_cents', l.fixed_bed_count * v_price
         ) ORDER BY l.department, l.sector), '[]'::jsonb),
         coalesce(sum(l.fixed_bed_count), 0)::integer
    INTO v_items, v_total
  FROM (
    SELECT d.department, d.sector, d.sector_label, d.kind,
           coalesce(c.fixed_bed_count, d.fixed_bed_count) AS fixed_bed_count
    FROM public.default_bed_layout() d
    LEFT JOIN public.sector_bed_capacities c
      ON c.hospital_unit_id = _hospital_unit_id
     AND c.department = d.department AND c.sector = d.sector
  ) l;

  v_billable := public.contract_billable_beds(
    coalesce(v_contract.contracted_beds, v_total),
    coalesce(v_contract.min_billable_beds, 10));
  -- Implantação: isenta no plano anual.
  v_setup := CASE WHEN v_cycle = 'annual' THEN 0 ELSE coalesce(v_contract.setup_fee_cents, 99000) END;

  RETURN jsonb_build_object(
    'hospital_unit_id', _hospital_unit_id,
    'has_contract', v_contract.id IS NOT NULL,
    'status', v_contract.status,
    'contracted_beds', v_contract.contracted_beds,
    'configured_beds', v_total,
    'billable_beds', v_billable,
    'min_billable_beds', coalesce(v_contract.min_billable_beds, 10),
    'price_per_bed_cents', v_price,
    'billing_cycle', v_cycle,
    'monthly_cents', v_total * v_price,
    'contracted_monthly_cents', v_billable * v_price,
    'annual_cents', v_billable * v_price * coalesce(v_contract.annual_paid_months, 10),
    'setup_fee_cents', v_setup,
    'billing_day', v_contract.billing_day,
    'started_on', v_contract.started_on,
    'items', v_items
  );
END;
$$;

-- Faturas: mensal todo mês; anual só no mês de aniversário do contrato;
-- implantação uma vez, no mês de início (planos mensais).
CREATE OR REPLACE FUNCTION public.generate_monthly_invoices(p_month date DEFAULT date_trunc('month', now())::date)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_month date := date_trunc('month', p_month)::date;
  v_count integer := 0;
  c record;
  v_breakdown jsonb;
  v_billable integer;
  v_amount integer;
  v_start_month date;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_platform_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Acesso negado' USING ERRCODE = '42501';
  END IF;

  FOR c IN
    SELECT * FROM public.bed_contracts WHERE status = 'active'
  LOOP
    v_billable := public.contract_billable_beds(c.contracted_beds, c.min_billable_beds);
    CONTINUE WHEN v_billable = 0;
    v_start_month := date_trunc('month', coalesce(c.started_on, v_month))::date;
    CONTINUE WHEN v_month < v_start_month;

    SELECT coalesce(jsonb_agg(jsonb_build_object(
             'department', d.department, 'sector', d.sector, 'label', d.sector_label,
             'beds', coalesce(s.fixed_bed_count, d.fixed_bed_count)
           ) ORDER BY d.department, d.sector), '[]'::jsonb)
      INTO v_breakdown
    FROM public.default_bed_layout() d
    LEFT JOIN public.sector_bed_capacities s
      ON s.hospital_unit_id = c.hospital_unit_id
     AND s.department = d.department AND s.sector = d.sector;

    IF c.billing_cycle = 'annual' THEN
      -- Só no mês de aniversário.
      CONTINUE WHEN extract(month FROM v_month) <> extract(month FROM v_start_month);
      v_amount := v_billable * c.price_per_bed_cents * c.annual_paid_months;
    ELSE
      v_amount := v_billable * c.price_per_bed_cents;
    END IF;

    INSERT INTO public.billing_invoices
      (hospital_unit_id, reference_month, kind, beds, price_per_bed_cents, amount_cents, breakdown, due_date)
    VALUES
      (c.hospital_unit_id, v_month, 'subscription', v_billable, c.price_per_bed_cents, v_amount,
       v_breakdown || jsonb_build_array(jsonb_build_object('billing_cycle', c.billing_cycle)),
       (v_month + (c.billing_day - 1))::date)
    ON CONFLICT (hospital_unit_id, reference_month, kind) DO UPDATE
      SET beds = EXCLUDED.beds,
          price_per_bed_cents = EXCLUDED.price_per_bed_cents,
          amount_cents = EXCLUDED.amount_cents,
          breakdown = EXCLUDED.breakdown,
          due_date = EXCLUDED.due_date
      WHERE public.billing_invoices.status = 'open';
    v_count := v_count + 1;

    -- Implantação: uma vez, no mês de início, e só no plano mensal.
    IF c.billing_cycle = 'monthly' AND c.setup_fee_cents > 0 AND v_month = v_start_month THEN
      INSERT INTO public.billing_invoices
        (hospital_unit_id, reference_month, kind, beds, price_per_bed_cents, amount_cents, breakdown, due_date)
      VALUES
        (c.hospital_unit_id, v_month, 'setup', 0, 0, c.setup_fee_cents,
         jsonb_build_array(jsonb_build_object('label', 'Implantação')),
         (v_month + (c.billing_day - 1))::date)
      ON CONFLICT (hospital_unit_id, reference_month, kind) DO NOTHING;
    END IF;
  END LOOP;
  RETURN v_count;
END;
$$;

-- Painel do operador: receita mensal recorrente (anual entra como 1/12).
DROP FUNCTION IF EXISTS public.platform_billing_overview();
CREATE FUNCTION public.platform_billing_overview()
RETURNS TABLE (
  hospital_unit_id uuid, hospital_name text, state_abbreviation text, slug text,
  status text, contracted_beds integer, configured_beds integer,
  price_per_bed_cents integer, monthly_cents integer, started_on date,
  billing_cycle text, billable_beds integer, setup_fee_cents integer
)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NOT public.is_platform_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Acesso negado' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT hu.id, hu.name, st.abbreviation, b.slug,
         bc.status, bc.contracted_beds, public.unit_configured_beds(hu.id),
         coalesce(bc.price_per_bed_cents, 2990),
         CASE
           WHEN bc.id IS NULL THEN 0
           WHEN bc.billing_cycle = 'annual' THEN
             (public.contract_billable_beds(bc.contracted_beds, bc.min_billable_beds)
               * bc.price_per_bed_cents * bc.annual_paid_months) / 12
           ELSE public.contract_billable_beds(bc.contracted_beds, bc.min_billable_beds) * bc.price_per_bed_cents
         END,
         bc.started_on,
         coalesce(bc.billing_cycle, 'monthly'),
         public.contract_billable_beds(bc.contracted_beds, bc.min_billable_beds),
         CASE WHEN bc.billing_cycle = 'annual' THEN 0 ELSE coalesce(bc.setup_fee_cents, 99000) END
  FROM public.hospital_units hu
  LEFT JOIN public.states st ON st.id = hu.state_id
  LEFT JOIN public.bed_contracts bc ON bc.hospital_unit_id = hu.id
  LEFT JOIN public.institution_branding b ON b.hospital_unit_id = hu.id
  ORDER BY hu.name;
END;
$$;
REVOKE ALL ON FUNCTION public.platform_billing_overview() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.platform_billing_overview() TO authenticated, service_role;

-- Implantação de contrato: agora com ciclo de cobrança; preço padrão R$ 29,90.
DROP FUNCTION IF EXISTS public.provision_unit_beds(uuid, jsonb, text, integer);
CREATE FUNCTION public.provision_unit_beds(
  p_hospital_unit_id uuid,
  p_beds jsonb,
  p_status text DEFAULT 'trial',
  p_price_per_bed_cents integer DEFAULT 2990,
  p_billing_cycle text DEFAULT 'monthly'
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_state uuid;
  v_total integer;
  v_billable integer;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_platform_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Acesso negado' USING ERRCODE = '42501';
  END IF;
  IF p_billing_cycle NOT IN ('monthly', 'annual') THEN
    RAISE EXCEPTION 'Ciclo de cobrança inválido';
  END IF;

  SELECT state_id INTO v_state FROM public.hospital_units WHERE id = p_hospital_unit_id;
  IF v_state IS NULL THEN
    RAISE EXCEPTION 'Unidade não encontrada';
  END IF;

  SELECT coalesce(sum(greatest(coalesce((e->>'beds')::integer, 0), 0)), 0)::integer
    INTO v_total
  FROM jsonb_array_elements(coalesce(p_beds, '[]'::jsonb)) e;

  -- Contrato primeiro (ampliando), para a trava aceitar o novo quantitativo.
  INSERT INTO public.bed_contracts (hospital_unit_id, status, contracted_beds, price_per_bed_cents, billing_cycle, started_on)
  VALUES (p_hospital_unit_id, p_status, v_total, p_price_per_bed_cents, p_billing_cycle, current_date)
  ON CONFLICT (hospital_unit_id) DO UPDATE
    SET status = EXCLUDED.status,
        contracted_beds = EXCLUDED.contracted_beds,
        price_per_bed_cents = EXCLUDED.price_per_bed_cents,
        billing_cycle = EXCLUDED.billing_cycle;

  INSERT INTO public.sector_bed_capacities (hospital_unit_id, state_id, department, sector, bed_prefix, fixed_bed_count, updated_by)
  SELECT p_hospital_unit_id, v_state, d.department, d.sector, d.bed_prefix,
         coalesce((
           SELECT greatest((e->>'beds')::integer, 0)
           FROM jsonb_array_elements(coalesce(p_beds, '[]'::jsonb)) e
           WHERE e->>'department' = d.department AND e->>'sector' = d.sector
           LIMIT 1
         ), 0),
         auth.uid()
  FROM public.default_bed_layout() d
  ON CONFLICT (hospital_unit_id, state_id, department, sector) DO UPDATE
    SET fixed_bed_count = EXCLUDED.fixed_bed_count,
        updated_by = EXCLUDED.updated_by;

  SELECT public.contract_billable_beds(v_total, bc.min_billable_beds) INTO v_billable
  FROM public.bed_contracts bc WHERE bc.hospital_unit_id = p_hospital_unit_id;

  RETURN jsonb_build_object(
    'contracted_beds', v_total,
    'billable_beds', v_billable,
    'monthly_cents', v_billable * p_price_per_bed_cents,
    'billing_cycle', p_billing_cycle);
END;
$$;
REVOKE ALL ON FUNCTION public.provision_unit_beds(uuid, jsonb, text, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.provision_unit_beds(uuid, jsonb, text, integer, text) TO authenticated, service_role;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20261111000700_ward_and_field_settings.sql
-- ---------------------------------------------------------------
BEGIN;
-- Enfermaria como setor de internação + campos do leito configuráveis por unidade.

-- 1. Enfermaria ------------------------------------------------------------------
ALTER TABLE public.patients DROP CONSTRAINT IF EXISTS valid_department;
ALTER TABLE public.patients ADD CONSTRAINT valid_department CHECK (
  department IN (
    'URGÊNCIA E EMERGÊNCIA ADULTO',
    'URGÊNCIA E EMERGÊNCIA PEDIÁTRICA',
    'UTI',
    'ENFERMARIA',
    'POSTO INTERNAÇÃO'
  )
);

ALTER TABLE public.patients ADD COLUMN IF NOT EXISTS uti_diet text;

-- Layout padrão: a enfermaria nasce com zero leitos (não altera a contagem nem a
-- cobrança de quem não contratou); a unidade define o quantitativo.
CREATE OR REPLACE FUNCTION public.default_bed_layout()
RETURNS TABLE (department text, sector text, bed_prefix text, fixed_bed_count integer, sector_label text, kind text)
LANGUAGE sql IMMUTABLE
AS $$
  VALUES
    ('URGÊNCIA E EMERGÊNCIA ADULTO',     'red',    'V', 7,  'Sala Vermelha',       'emergencia'),
    ('URGÊNCIA E EMERGÊNCIA ADULTO',     'yellow', 'A', 6,  'Observação Amarela',  'emergencia'),
    ('URGÊNCIA E EMERGÊNCIA ADULTO',     'blue',   'Z', 6,  'Observação Azul',     'emergencia'),
    ('URGÊNCIA E EMERGÊNCIA PEDIÁTRICA', 'red',    'V', 7,  'Sala Vermelha',       'emergencia'),
    ('URGÊNCIA E EMERGÊNCIA PEDIÁTRICA', 'yellow', 'A', 6,  'Observação Amarela',  'emergencia'),
    ('URGÊNCIA E EMERGÊNCIA PEDIÁTRICA', 'blue',   'Z', 6,  'Observação Azul',     'emergencia'),
    ('UTI',                              'blue',   'U', 10, 'UTI 1',               'uti'),
    ('UTI',                              'yellow', 'U', 10, 'UTI 2',               'uti'),
    ('ENFERMARIA',                       'blue',   'E', 0,  'Enfermaria 1',        'enfermaria'),
    ('ENFERMARIA',                       'yellow', 'E', 0,  'Enfermaria 2',        'enfermaria');
$$;

CREATE OR REPLACE FUNCTION public.is_fixed_bed(_hospital_unit_id uuid, _department text, _sector text, _bed_number text)
RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_prefix text;
  v_count integer;
  v_n integer;
BEGIN
  IF _bed_number IS NULL OR _sector IS NULL THEN RETURN false; END IF;

  SELECT coalesce(c.bed_prefix, d.bed_prefix), coalesce(c.fixed_bed_count, d.fixed_bed_count)
    INTO v_prefix, v_count
  FROM public.default_bed_layout() d
  LEFT JOIN public.sector_bed_capacities c
    ON c.hospital_unit_id = _hospital_unit_id
   AND c.department = d.department
   AND c.sector = d.sector
  WHERE d.sector = _sector
    AND d.department = CASE
          WHEN _department IN ('UTI', 'ENFERMARIA') THEN _department
          WHEN _department = 'URGÊNCIA E EMERGÊNCIA PEDIÁTRICA' THEN _department
          ELSE 'URGÊNCIA E EMERGÊNCIA ADULTO'
        END
  LIMIT 1;

  IF v_prefix IS NULL OR _bed_number !~ ('^' || v_prefix || '[0-9]{2}$') THEN
    RETURN false;
  END IF;
  v_n := substring(_bed_number from length(v_prefix) + 1)::integer;
  RETURN v_n >= 1 AND v_n <= v_count;
END;
$$;

-- Proteção dos leitos fixos: UTI e enfermaria seguem a mesma regra.
CREATE OR REPLACE FUNCTION public.protect_fixed_uti_beds()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF OLD.department IN ('UTI', 'ENFERMARIA')
     AND OLD.sector IN ('blue', 'yellow')
     AND public.is_fixed_bed(OLD.hospital_unit_id, OLD.department, OLD.sector, OLD.bed_number) THEN
    IF TG_OP = 'DELETE' THEN
      IF COALESCE(OLD.is_vacant, false) = true THEN
        RETURN OLD; -- permite reciclar slot vago
      END IF;
      RAISE EXCEPTION 'Leitos fixos ocupados não podem ser excluídos; libere como vago.';
    END IF;
    IF TG_OP = 'UPDATE' THEN
      IF NEW.department IS DISTINCT FROM OLD.department
         OR NEW.sector IS DISTINCT FROM OLD.sector
         OR NEW.bed_number IS DISTINCT FROM OLD.bed_number THEN
        RAISE EXCEPTION 'Número/setor de leitos fixos não podem ser alterados; use realocação por leito vago.';
      END IF;
    END IF;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE OR REPLACE FUNCTION public.protect_fixed_urgencia_beds()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF OLD.department NOT IN ('UTI', 'ENFERMARIA')
     AND OLD.sector IN ('red', 'yellow', 'blue')
     AND public.is_fixed_bed(OLD.hospital_unit_id, OLD.department, OLD.sector, OLD.bed_number) THEN
    IF TG_OP = 'DELETE' THEN
      IF COALESCE(OLD.is_vacant, false) = true THEN
        RETURN OLD; -- permite reciclar slot vago durante aprovação/realocação
      END IF;
      RAISE EXCEPTION 'Leitos fixos da Urgência (V/A/Z) ocupados não podem ser excluídos; libere como vago.';
    END IF;
    IF TG_OP = 'UPDATE' THEN
      IF NEW.department IS DISTINCT FROM OLD.department
         OR NEW.sector IS DISTINCT FROM OLD.sector
         OR NEW.bed_number IS DISTINCT FROM OLD.bed_number THEN
        RAISE EXCEPTION 'Número/setor de leitos fixos da Urgência não podem ser alterados; use realocação por leito vago.';
      END IF;
    END IF;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

-- 2. Campos do leito por unidade ---------------------------------------------------
-- Guarda só o que a gestão DESLIGOU em cada departamento. Desligar esconde o
-- campo do mapa; o conteúdo já registrado permanece no banco.
CREATE TABLE IF NOT EXISTS public.unit_field_settings (
  hospital_unit_id uuid NOT NULL REFERENCES public.hospital_units(id) ON DELETE CASCADE,
  department text NOT NULL,
  hidden_fields text[] NOT NULL DEFAULT '{}',
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (hospital_unit_id, department)
);

ALTER TABLE public.unit_field_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Equipe lê os campos da própria unidade" ON public.unit_field_settings;
CREATE POLICY "Equipe lê os campos da própria unidade"
  ON public.unit_field_settings FOR SELECT TO authenticated
  USING (public.can_access_unit_row(hospital_unit_id));

DROP POLICY IF EXISTS "Gestão define os campos da própria unidade" ON public.unit_field_settings;
CREATE POLICY "Gestão define os campos da própria unidade"
  ON public.unit_field_settings FOR INSERT TO authenticated
  WITH CHECK (public.is_unit_admin(auth.uid(), hospital_unit_id));

DROP POLICY IF EXISTS "Gestão altera os campos da própria unidade" ON public.unit_field_settings;
CREATE POLICY "Gestão altera os campos da própria unidade"
  ON public.unit_field_settings FOR UPDATE TO authenticated
  USING (public.is_unit_admin(auth.uid(), hospital_unit_id))
  WITH CHECK (public.is_unit_admin(auth.uid(), hospital_unit_id));

DROP POLICY IF EXISTS "Operador remove configuração de campos" ON public.unit_field_settings;
CREATE POLICY "Operador remove configuração de campos"
  ON public.unit_field_settings FOR DELETE TO authenticated
  USING (public.is_platform_admin(auth.uid()));

DROP TRIGGER IF EXISTS trg_unit_field_settings_updated_at ON public.unit_field_settings;
CREATE TRIGGER trg_unit_field_settings_updated_at
  BEFORE UPDATE ON public.unit_field_settings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

GRANT SELECT, INSERT, UPDATE, DELETE ON public.unit_field_settings TO authenticated;
;
COMMIT;

-- ---------------------------------------------------------------
-- 20261111000800_sales_leads.sql
-- ---------------------------------------------------------------
BEGIN;
-- Cadastros de interesse vindos da landing (funil comercial do operador da plataforma).
-- O visitante NÃO lê nem escreve na tabela: envia por uma função que valida e limita.

CREATE TABLE IF NOT EXISTS public.sales_leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  institution_name text NOT NULL,
  contact_name text NOT NULL,
  contact_role text,
  email text NOT NULL,
  whatsapp text NOT NULL,
  city_state text,
  sectors text[] NOT NULL DEFAULT '{}',
  beds_estimate integer,
  billing_cycle text NOT NULL DEFAULT 'undecided' CHECK (billing_cycle IN ('annual', 'monthly', 'undecided')),
  message text,
  consent_at timestamptz NOT NULL DEFAULT now(),
  source text,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'demo_scheduled', 'proposal', 'won', 'lost')),
  notes text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);
CREATE INDEX IF NOT EXISTS idx_sales_leads_created_at ON public.sales_leads (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sales_leads_status ON public.sales_leads (status);

ALTER TABLE public.sales_leads ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Operador lê os cadastros" ON public.sales_leads;
CREATE POLICY "Operador lê os cadastros" ON public.sales_leads
  FOR SELECT TO authenticated USING (public.is_platform_admin(auth.uid()));

DROP POLICY IF EXISTS "Operador atualiza os cadastros" ON public.sales_leads;
CREATE POLICY "Operador atualiza os cadastros" ON public.sales_leads
  FOR UPDATE TO authenticated
  USING (public.is_platform_admin(auth.uid()))
  WITH CHECK (public.is_platform_admin(auth.uid()));

DROP POLICY IF EXISTS "Operador exclui os cadastros" ON public.sales_leads;
CREATE POLICY "Operador exclui os cadastros" ON public.sales_leads
  FOR DELETE TO authenticated USING (public.is_platform_admin(auth.uid()));

REVOKE ALL ON public.sales_leads FROM anon;
GRANT SELECT, UPDATE, DELETE ON public.sales_leads TO authenticated;

DROP TRIGGER IF EXISTS trg_sales_leads_updated_at ON public.sales_leads;
CREATE TRIGGER trg_sales_leads_updated_at
  BEFORE UPDATE ON public.sales_leads
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Envio público do formulário. Valida, normaliza e limita abuso:
-- no máximo 3 cadastros por e-mail ou WhatsApp em 24h e 200 no total por hora.
CREATE OR REPLACE FUNCTION public.submit_sales_lead(
  p_institution_name text,
  p_contact_name text,
  p_email text,
  p_whatsapp text,
  p_sectors text[] DEFAULT '{}',
  p_beds_estimate integer DEFAULT NULL,
  p_billing_cycle text DEFAULT 'undecided',
  p_contact_role text DEFAULT NULL,
  p_city_state text DEFAULT NULL,
  p_message text DEFAULT NULL,
  p_source text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_institution text := btrim(coalesce(p_institution_name, ''));
  v_contact text := btrim(coalesce(p_contact_name, ''));
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_phone text := regexp_replace(coalesce(p_whatsapp, ''), '\D', '', 'g');
  v_sectors text[];
  v_cycle text := coalesce(p_billing_cycle, 'undecided');
BEGIN
  IF length(v_institution) < 2 OR length(v_institution) > 160 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'institution');
  END IF;
  IF length(v_contact) < 2 OR length(v_contact) > 120 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'contact');
  END IF;
  IF length(v_email) > 200 OR v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'email');
  END IF;
  IF length(v_phone) < 10 OR length(v_phone) > 13 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'whatsapp');
  END IF;
  IF v_cycle NOT IN ('annual', 'monthly', 'undecided') THEN v_cycle := 'undecided'; END IF;

  SELECT coalesce(array_agg(DISTINCT s), '{}') INTO v_sectors
  FROM unnest(coalesce(p_sectors, '{}')) s
  WHERE s IN ('emergencia', 'uti', 'enfermaria');

  IF (SELECT count(*) FROM public.sales_leads
      WHERE created_at > now() - interval '24 hours' AND (email = v_email OR whatsapp = v_phone)) >= 3 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'rate_limit');
  END IF;
  IF (SELECT count(*) FROM public.sales_leads WHERE created_at > now() - interval '1 hour') >= 200 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'busy');
  END IF;

  INSERT INTO public.sales_leads (institution_name, contact_name, contact_role, email, whatsapp, city_state,
                                  sectors, beds_estimate, billing_cycle, message, source)
  VALUES (v_institution, v_contact, nullif(left(btrim(coalesce(p_contact_role, '')), 80), ''), v_email, v_phone,
          nullif(left(btrim(coalesce(p_city_state, '')), 80), ''), v_sectors,
          CASE WHEN p_beds_estimate BETWEEN 1 AND 2000 THEN p_beds_estimate END,
          v_cycle, nullif(left(btrim(coalesce(p_message, '')), 1000), ''),
          nullif(left(btrim(coalesce(p_source, '')), 60), ''));

  RETURN jsonb_build_object('ok', true);
END;
$$;
REVOKE ALL ON FUNCTION public.submit_sales_lead(text, text, text, text, text[], integer, text, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_sales_lead(text, text, text, text, text[], integer, text, text, text, text, text) TO anon, authenticated;

-- Resumo para o painel e para consultas rápidas ("quantos cadastros hoje?").
-- Dia contado no fuso de Brasília.
CREATE OR REPLACE FUNCTION public.sales_leads_summary()
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT CASE WHEN auth.uid() IS NOT NULL AND NOT public.is_platform_admin(auth.uid()) THEN NULL ELSE
    jsonb_build_object(
      'total', count(*),
      'new', count(*) FILTER (WHERE status = 'new'),
      'today', count(*) FILTER (WHERE (created_at AT TIME ZONE 'America/Sao_Paulo')::date = (now() AT TIME ZONE 'America/Sao_Paulo')::date),
      'last_7_days', count(*) FILTER (WHERE created_at > now() - interval '7 days'),
      'beds_in_pipeline', coalesce(sum(beds_estimate) FILTER (WHERE status NOT IN ('won', 'lost')), 0)
    ) END
  FROM public.sales_leads;
$$;
REVOKE ALL ON FUNCTION public.sales_leads_summary() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sales_leads_summary() TO authenticated, service_role;
;
COMMIT;

SELECT 'Estrutura aplicada.' AS resultado;
