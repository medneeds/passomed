-- PassoMed — continuação da estrutura (a partir da migração 79 de 133).
-- Pode ser rodado de novo com segurança: cada migração já aplicada é pulada.
-- Três migrações que só carregavam dados do banco de origem não são aplicadas.

DO $guard$
BEGIN
  IF to_regclass('public.patients') IS NULL THEN
    RAISE EXCEPTION 'A primeira parte da estrutura ainda não foi aplicada neste banco.';
  END IF;
  IF to_regclass('public.platform_admins') IS NOT NULL AND to_regclass('public._migracoes_aplicadas') IS NULL THEN
    RAISE EXCEPTION 'A estrutura já está completa neste banco. Nada foi alterado.';
  END IF;
END
$guard$;

CREATE TABLE IF NOT EXISTS public._migracoes_aplicadas (arquivo text PRIMARY KEY, aplicada_em timestamptz NOT NULL DEFAULT now());
ALTER TABLE public._migracoes_aplicadas ENABLE ROW LEVEL SECURITY;

-- 20260326020611_fa2392c9-c21e-4bd8-94fc-ff868ba54e2c.sql
BEGIN;
DO $outer_20260326020611$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20260326020611_fa2392c9-c21e-4bd8-94fc-ff868ba54e2c.sql') THEN
    EXECUTE $mig_20260326020611$

CREATE POLICY "Criador pode deletar próprio protocolo"
ON public.sepsis_protocols
FOR DELETE
TO public
USING (auth.uid() = created_by);
;
$mig_20260326020611$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20260326020611_fa2392c9-c21e-4bd8-94fc-ff868ba54e2c.sql');
  END IF;
END
$outer_20260326020611$;
COMMIT;

-- 20260326064039_e8bebc7d-bfb7-4fa0-a7c7-4e09468eae57.sql
BEGIN;
DO $outer_20260326064039$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20260326064039_e8bebc7d-bfb7-4fa0-a7c7-4e09468eae57.sql') THEN
    EXECUTE $mig_20260326064039$
ALTER PUBLICATION supabase_realtime ADD TABLE public.sepsis_protocols;
;
$mig_20260326064039$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20260326064039_e8bebc7d-bfb7-4fa0-a7c7-4e09468eae57.sql');
  END IF;
END
$outer_20260326064039$;
COMMIT;

-- 20260326180031_d6b2edac-21c6-48bd-9d3d-a98b3a73bdb0.sql
BEGIN;
DO $outer_20260326180031$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20260326180031_d6b2edac-21c6-48bd-9d3d-a98b3a73bdb0.sql') THEN
    EXECUTE $mig_20260326180031$
CREATE POLICY "Usuários autenticados podem atualizar protocolos de sepse"
ON public.sepsis_protocols
FOR UPDATE
TO authenticated
USING (auth.uid() IS NOT NULL)
WITH CHECK (auth.uid() IS NOT NULL);
;
$mig_20260326180031$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20260326180031_d6b2edac-21c6-48bd-9d3d-a98b3a73bdb0.sql');
  END IF;
END
$outer_20260326180031$;
COMMIT;

-- 20260326180100_af4ba516-0d52-45aa-8051-00a8800d6a5e.sql
BEGIN;
DO $outer_20260326180100$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20260326180100_af4ba516-0d52-45aa-8051-00a8800d6a5e.sql') THEN
    EXECUTE $mig_20260326180100$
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
$mig_20260326180100$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20260326180100_af4ba516-0d52-45aa-8051-00a8800d6a5e.sql');
  END IF;
END
$outer_20260326180100$;
COMMIT;

-- 20260406181526_18c76dc6-6cd0-4a4b-8bf5-cf119883df30.sql
BEGIN;
DO $outer_20260406181526$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20260406181526_18c76dc6-6cd0-4a4b-8bf5-cf119883df30.sql') THEN
    EXECUTE $mig_20260406181526$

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
$mig_20260406181526$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20260406181526_18c76dc6-6cd0-4a4b-8bf5-cf119883df30.sql');
  END IF;
END
$outer_20260406181526$;
COMMIT;

-- 20260424213844_b2bd2e3b-7da2-4130-a54a-cbb0aca305b5.sql
BEGIN;
DO $outer_20260424213844$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20260424213844_b2bd2e3b-7da2-4130-a54a-cbb0aca305b5.sql') THEN
    EXECUTE $mig_20260424213844$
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
$mig_20260424213844$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20260424213844_b2bd2e3b-7da2-4130-a54a-cbb0aca305b5.sql');
  END IF;
END
$outer_20260424213844$;
COMMIT;

-- 20260427185637_f524ae01-9350-49b4-b679-b8579f1cbc5c.sql
BEGIN;
DO $outer_20260427185637$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20260427185637_f524ae01-9350-49b4-b679-b8579f1cbc5c.sql') THEN
    EXECUTE $mig_20260427185637$
ALTER TABLE public.patients ADD COLUMN IF NOT EXISTS birth_date date;
;
$mig_20260427185637$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20260427185637_f524ae01-9350-49b4-b679-b8579f1cbc5c.sql');
  END IF;
END
$outer_20260427185637$;
COMMIT;

-- 20260430015343_54056119-0a8e-4ddf-ac13-4798fe5903d6.sql
BEGIN;
DO $outer_20260430015343$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20260430015343_54056119-0a8e-4ddf-ac13-4798fe5903d6.sql') THEN
    EXECUTE $mig_20260430015343$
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
$mig_20260430015343$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20260430015343_54056119-0a8e-4ddf-ac13-4798fe5903d6.sql');
  END IF;
END
$outer_20260430015343$;
COMMIT;

-- 20260430015844_39e6ce99-c9b0-4d1c-9191-0cd22e7da776.sql
BEGIN;
DO $outer_20260430015844$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20260430015844_39e6ce99-c9b0-4d1c-9191-0cd22e7da776.sql') THEN
    EXECUTE $mig_20260430015844$
ALTER TABLE public.sepsis_protocols DROP CONSTRAINT IF EXISTS sepsis_protocols_outcome_check;
ALTER TABLE public.sepsis_protocols DROP CONSTRAINT IF EXISTS sepsis_protocols_destination_check;
;
$mig_20260430015844$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20260430015844_39e6ce99-c9b0-4d1c-9191-0cd22e7da776.sql');
  END IF;
END
$outer_20260430015844$;
COMMIT;

-- 20260430021536_cadd3a56-1a27-44f1-937a-6905b5362b3f.sql
BEGIN;
DO $outer_20260430021536$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20260430021536_cadd3a56-1a27-44f1-937a-6905b5362b3f.sql') THEN
    EXECUTE $mig_20260430021536$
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
$mig_20260430021536$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20260430021536_cadd3a56-1a27-44f1-937a-6905b5362b3f.sql');
  END IF;
END
$outer_20260430021536$;
COMMIT;

-- 20260430030318_dfe43f15-a8bd-4c54-8b71-70a7321e1f48.sql
BEGIN;
DO $outer_20260430030318$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20260430030318_dfe43f15-a8bd-4c54-8b71-70a7321e1f48.sql') THEN
    EXECUTE $mig_20260430030318$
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
$mig_20260430030318$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20260430030318_dfe43f15-a8bd-4c54-8b71-70a7321e1f48.sql');
  END IF;
END
$outer_20260430030318$;
COMMIT;

-- 20260430032029_9c4ab291-71c8-4861-94f3-92bc901657a8.sql
BEGIN;
DO $outer_20260430032029$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20260430032029_9c4ab291-71c8-4861-94f3-92bc901657a8.sql') THEN
    EXECUTE $mig_20260430032029$
CREATE UNIQUE INDEX IF NOT EXISTS idx_death_reviews_one_pending_per_bed
ON public.death_reviews (hospital_unit_id, state_id, department, patient_bed)
WHERE completed_at IS NULL;
;
$mig_20260430032029$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20260430032029_9c4ab291-71c8-4861-94f3-92bc901657a8.sql');
  END IF;
END
$outer_20260430032029$;
COMMIT;

-- 20260430192855_d0c9986f-efa6-486f-944c-8ee3218e8fc1.sql
BEGIN;
DO $outer_20260430192855$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20260430192855_d0c9986f-efa6-486f-944c-8ee3218e8fc1.sql') THEN
    EXECUTE $mig_20260430192855$
ALTER TABLE public.sepsis_protocols
  DROP CONSTRAINT sepsis_protocols_patient_id_fkey;

ALTER TABLE public.sepsis_protocols
  ADD CONSTRAINT sepsis_protocols_patient_id_fkey
  FOREIGN KEY (patient_id) REFERENCES public.patients(id) ON DELETE SET NULL;
;
$mig_20260430192855$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20260430192855_d0c9986f-efa6-486f-944c-8ee3218e8fc1.sql');
  END IF;
END
$outer_20260430192855$;
COMMIT;

-- 20260502050439_50fab536-d9ff-43e0-9d52-fe339c821405.sql
BEGIN;
DO $outer_20260502050439$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20260502050439_50fab536-d9ff-43e0-9d52-fe339c821405.sql') THEN
    EXECUTE $mig_20260502050439$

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
$mig_20260502050439$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20260502050439_50fab536-d9ff-43e0-9d52-fe339c821405.sql');
  END IF;
END
$outer_20260502050439$;
COMMIT;

-- 20260502055028_2782f080-3c51-44ee-a0c6-49bc329a686d.sql
BEGIN;
DO $outer_20260502055028$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20260502055028_2782f080-3c51-44ee-a0c6-49bc329a686d.sql') THEN
    EXECUTE $mig_20260502055028$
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
$mig_20260502055028$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20260502055028_2782f080-3c51-44ee-a0c6-49bc329a686d.sql');
  END IF;
END
$outer_20260502055028$;
COMMIT;

-- 20260505191841_7923b1b3-4915-4aec-bb96-a85c4d40ae6f.sql
BEGIN;
DO $outer_20260505191841$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20260505191841_7923b1b3-4915-4aec-bb96-a85c4d40ae6f.sql') THEN
    EXECUTE $mig_20260505191841$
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
$mig_20260505191841$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20260505191841_7923b1b3-4915-4aec-bb96-a85c4d40ae6f.sql');
  END IF;
END
$outer_20260505191841$;
COMMIT;

-- 20260507064027_70bcb612-4512-4231-a4b8-f9a9aa68c1e8.sql
BEGIN;
DO $outer_20260507064027$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20260507064027_70bcb612-4512-4231-a4b8-f9a9aa68c1e8.sql') THEN
    EXECUTE $mig_20260507064027$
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
$mig_20260507064027$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20260507064027_70bcb612-4512-4231-a4b8-f9a9aa68c1e8.sql');
  END IF;
END
$outer_20260507064027$;
COMMIT;

-- 20260510195354_da319763-56a5-43a8-a43e-27f0a92fc71f.sql
BEGIN;
DO $outer_20260510195354$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20260510195354_da319763-56a5-43a8-a43e-27f0a92fc71f.sql') THEN
    EXECUTE $mig_20260510195354$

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
$mig_20260510195354$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20260510195354_da319763-56a5-43a8-a43e-27f0a92fc71f.sql');
  END IF;
END
$outer_20260510195354$;
COMMIT;

-- 20260510210346_0cb3cc0d-53ef-426d-b34e-e9cb5dcdc647.sql
BEGIN;
DO $outer_20260510210346$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20260510210346_0cb3cc0d-53ef-426d-b34e-e9cb5dcdc647.sql') THEN
    EXECUTE $mig_20260510210346$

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
$mig_20260510210346$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20260510210346_0cb3cc0d-53ef-426d-b34e-e9cb5dcdc647.sql');
  END IF;
END
$outer_20260510210346$;
COMMIT;

-- 20260517154223_2f185c54-6725-4cee-a065-f1bb2c4f5340.sql
BEGIN;
DO $outer_20260517154223$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20260517154223_2f185c54-6725-4cee-a065-f1bb2c4f5340.sql') THEN
    EXECUTE $mig_20260517154223$
UPDATE public.patients
SET display_order = CAST(SUBSTRING(bed_number FROM 2) AS INTEGER)
WHERE department = 'UTI'
  AND bed_number ~ '^U(0[1-9]|10)$';
;
$mig_20260517154223$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20260517154223_2f185c54-6725-4cee-a065-f1bb2c4f5340.sql');
  END IF;
END
$outer_20260517154223$;
COMMIT;

-- 20260518150328_2438a232-edca-4b91-b080-0d17168a95cb.sql
BEGIN;
DO $outer_20260518150328$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20260518150328_2438a232-edca-4b91-b080-0d17168a95cb.sql') THEN
    EXECUTE $mig_20260518150328$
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
$mig_20260518150328$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20260518150328_2438a232-edca-4b91-b080-0d17168a95cb.sql');
  END IF;
END
$outer_20260518150328$;
COMMIT;

-- 20260518150347_b60312d4-3a92-4f39-9d02-1db2099f9fea.sql
BEGIN;
DO $outer_20260518150347$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20260518150347_b60312d4-3a92-4f39-9d02-1db2099f9fea.sql') THEN
    EXECUTE $mig_20260518150347$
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
$mig_20260518150347$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20260518150347_b60312d4-3a92-4f39-9d02-1db2099f9fea.sql');
  END IF;
END
$outer_20260518150347$;
COMMIT;

-- 20260518161046_44412ac1-3f90-4127-aeee-21c7a5ba2b6c.sql
BEGIN;
DO $outer_20260518161046$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20260518161046_44412ac1-3f90-4127-aeee-21c7a5ba2b6c.sql') THEN
    EXECUTE $mig_20260518161046$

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
$mig_20260518161046$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20260518161046_44412ac1-3f90-4127-aeee-21c7a5ba2b6c.sql');
  END IF;
END
$outer_20260518161046$;
COMMIT;

-- 20260518161110_d72d696c-c728-4de7-95ef-6b89a3ff0ccf.sql
BEGIN;
DO $outer_20260518161110$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20260518161110_d72d696c-c728-4de7-95ef-6b89a3ff0ccf.sql') THEN
    EXECUTE $mig_20260518161110$
DELETE FROM public.patients WHERE department = 'UTI' AND bed_number IN ('U11','Z01','A01');
;
$mig_20260518161110$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20260518161110_d72d696c-c728-4de7-95ef-6b89a3ff0ccf.sql');
  END IF;
END
$outer_20260518161110$;
COMMIT;

-- 20260518223754_19422dd7-22ad-4f85-9088-896924e0f744.sql
BEGIN;
DO $outer_20260518223754$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20260518223754_19422dd7-22ad-4f85-9088-896924e0f744.sql') THEN
    EXECUTE $mig_20260518223754$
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
$mig_20260518223754$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20260518223754_19422dd7-22ad-4f85-9088-896924e0f744.sql');
  END IF;
END
$outer_20260518223754$;
COMMIT;

-- 20260518234723_be026588-ba27-437d-a144-9fbebc6c705c.sql
BEGIN;
DO $outer_20260518234723$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20260518234723_be026588-ba27-437d-a144-9fbebc6c705c.sql') THEN
    EXECUTE $mig_20260518234723$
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
$mig_20260518234723$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20260518234723_be026588-ba27-437d-a144-9fbebc6c705c.sql');
  END IF;
END
$outer_20260518234723$;
COMMIT;

-- 20260520211936_846a9f04-8257-42ca-a727-e8fa65b94c38.sql
BEGIN;
DO $outer_20260520211936$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20260520211936_846a9f04-8257-42ca-a727-e8fa65b94c38.sql') THEN
    EXECUTE $mig_20260520211936$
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
$mig_20260520211936$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20260520211936_846a9f04-8257-42ca-a727-e8fa65b94c38.sql');
  END IF;
END
$outer_20260520211936$;
COMMIT;

-- 20260527180713_2c6be891-c06d-4f15-adbf-0d7ef5f2c95e.sql
BEGIN;
DO $outer_20260527180713$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20260527180713_2c6be891-c06d-4f15-adbf-0d7ef5f2c95e.sql') THEN
    EXECUTE $mig_20260527180713$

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
$mig_20260527180713$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20260527180713_2c6be891-c06d-4f15-adbf-0d7ef5f2c95e.sql');
  END IF;
END
$outer_20260527180713$;
COMMIT;

-- 20260617203212_981e7614-4f34-49a6-8a78-605d6b8c0b10.sql
BEGIN;
DO $outer_20260617203212$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20260617203212_981e7614-4f34-49a6-8a78-605d6b8c0b10.sql') THEN
    EXECUTE $mig_20260617203212$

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
$mig_20260617203212$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20260617203212_981e7614-4f34-49a6-8a78-605d6b8c0b10.sql');
  END IF;
END
$outer_20260617203212$;
COMMIT;

-- 20260617203245_9e86f7d3-6cbe-4ce9-bca0-a7b049326a3f.sql
BEGIN;
DO $outer_20260617203245$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20260617203245_9e86f7d3-6cbe-4ce9-bca0-a7b049326a3f.sql') THEN
    EXECUTE $mig_20260617203245$

-- audit_logs: replace permissive insert policy
DROP POLICY IF EXISTS "System can insert audit logs" ON public.audit_logs;
CREATE POLICY "Authenticated sessions can insert audit logs"
  ON public.audit_logs FOR INSERT TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL);

-- Revoke execute on internal trigger functions (they are invoked by triggers, not via API)
REVOKE EXECUTE ON FUNCTION public.audit_trigger_function() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
;
$mig_20260617203245$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20260617203245_9e86f7d3-6cbe-4ce9-bca0-a7b049326a3f.sql');
  END IF;
END
$outer_20260617203245$;
COMMIT;

-- 20260617203256_d92b7750-9c0f-44ae-a866-984086063427.sql
BEGIN;
DO $outer_20260617203256$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20260617203256_d92b7750-9c0f-44ae-a866-984086063427.sql') THEN
    EXECUTE $mig_20260617203256$
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, app_role) FROM PUBLIC, anon;
;
$mig_20260617203256$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20260617203256_d92b7750-9c0f-44ae-a866-984086063427.sql');
  END IF;
END
$outer_20260617203256$;
COMMIT;

-- 20260617203412_887ed7e6-8a9f-4631-9c35-1c63d4f23a7f.sql
BEGIN;
DO $outer_20260617203412$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20260617203412_887ed7e6-8a9f-4631-9c35-1c63d4f23a7f.sql') THEN
    EXECUTE $mig_20260617203412$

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
$mig_20260617203412$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20260617203412_887ed7e6-8a9f-4631-9c35-1c63d4f23a7f.sql');
  END IF;
END
$outer_20260617203412$;
COMMIT;

-- 20260617204211_f1038b2b-c839-401a-90c2-06041b26c607.sql
BEGIN;
DO $outer_20260617204211$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20260617204211_f1038b2b-c839-401a-90c2-06041b26c607.sql') THEN
    EXECUTE $mig_20260617204211$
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
$mig_20260617204211$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20260617204211_f1038b2b-c839-401a-90c2-06041b26c607.sql');
  END IF;
END
$outer_20260617204211$;
COMMIT;

-- 20260617204220_d7322346-d98a-4c4b-8f53-7877c4354f9e.sql
BEGIN;
DO $outer_20260617204220$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20260617204220_d7322346-d98a-4c4b-8f53-7877c4354f9e.sql') THEN
    EXECUTE $mig_20260617204220$
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
;
$mig_20260617204220$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20260617204220_d7322346-d98a-4c4b-8f53-7877c4354f9e.sql');
  END IF;
END
$outer_20260617204220$;
COMMIT;

-- 20260617210211_22373bef-2b1c-48a6-8095-14b62dffa91e.sql
BEGIN;
DO $outer_20260617210211$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20260617210211_22373bef-2b1c-48a6-8095-14b62dffa91e.sql') THEN
    EXECUTE $mig_20260617210211$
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
$mig_20260617210211$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20260617210211_22373bef-2b1c-48a6-8095-14b62dffa91e.sql');
  END IF;
END
$outer_20260617210211$;
COMMIT;

-- 20260617210755_f7d58ef8-9570-4a8d-abfb-70d186ee0402.sql
BEGIN;
DO $outer_20260617210755$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20260617210755_f7d58ef8-9570-4a8d-abfb-70d186ee0402.sql') THEN
    EXECUTE $mig_20260617210755$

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
$mig_20260617210755$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20260617210755_f7d58ef8-9570-4a8d-abfb-70d186ee0402.sql');
  END IF;
END
$outer_20260617210755$;
COMMIT;

-- 20260617225908_b8305fb6-5dd3-4ef4-9d4d-276179674dc4.sql
BEGIN;
DO $outer_20260617225908$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20260617225908_b8305fb6-5dd3-4ef4-9d4d-276179674dc4.sql') THEN
    EXECUTE $mig_20260617225908$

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
$mig_20260617225908$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20260617225908_b8305fb6-5dd3-4ef4-9d4d-276179674dc4.sql');
  END IF;
END
$outer_20260617225908$;
COMMIT;

-- 20260618080930_8fca9232-23ea-4027-9377-f04e223796f7.sql
BEGIN;
DO $outer_20260618080930$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20260618080930_8fca9232-23ea-4027-9377-f04e223796f7.sql') THEN
    EXECUTE $mig_20260618080930$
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
$mig_20260618080930$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20260618080930_8fca9232-23ea-4027-9377-f04e223796f7.sql');
  END IF;
END
$outer_20260618080930$;
COMMIT;

-- 20260621013059_2f8e9dc5-c214-4322-8013-a0315db3469e.sql
BEGIN;
DO $outer_20260621013059$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20260621013059_2f8e9dc5-c214-4322-8013-a0315db3469e.sql') THEN
    EXECUTE $mig_20260621013059$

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
$mig_20260621013059$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20260621013059_2f8e9dc5-c214-4322-8013-a0315db3469e.sql');
  END IF;
END
$outer_20260621013059$;
COMMIT;

-- 20260621175645_0eb682a5-b8ac-4786-b60d-6cfa266095aa.sql
BEGIN;
DO $outer_20260621175645$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20260621175645_0eb682a5-b8ac-4786-b60d-6cfa266095aa.sql') THEN
    EXECUTE $mig_20260621175645$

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
$mig_20260621175645$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20260621175645_0eb682a5-b8ac-4786-b60d-6cfa266095aa.sql');
  END IF;
END
$outer_20260621175645$;
COMMIT;

-- 20260621180412_e919b9fc-3d15-4710-a64e-ae9c2a0561c5.sql
BEGIN;
DO $outer_20260621180412$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20260621180412_e919b9fc-3d15-4710-a64e-ae9c2a0561c5.sql') THEN
    EXECUTE $mig_20260621180412$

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
$mig_20260621180412$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20260621180412_e919b9fc-3d15-4710-a64e-ae9c2a0561c5.sql');
  END IF;
END
$outer_20260621180412$;
COMMIT;

-- 20260621181647_9a956fea-39ee-48e5-ab7d-00281091f67c.sql
BEGIN;
DO $outer_20260621181647$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20260621181647_9a956fea-39ee-48e5-ab7d-00281091f67c.sql') THEN
    EXECUTE $mig_20260621181647$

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
$mig_20260621181647$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20260621181647_9a956fea-39ee-48e5-ab7d-00281091f67c.sql');
  END IF;
END
$outer_20260621181647$;
COMMIT;

-- 20260621193058_dbc034c5-88b4-4767-8668-f72c504a90a3.sql
BEGIN;
DO $outer_20260621193058$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20260621193058_dbc034c5-88b4-4767-8668-f72c504a90a3.sql') THEN
    EXECUTE $mig_20260621193058$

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
$mig_20260621193058$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20260621193058_dbc034c5-88b4-4767-8668-f72c504a90a3.sql');
  END IF;
END
$outer_20260621193058$;
COMMIT;

-- 20260621210537_a2aaedbf-64bc-4750-8fa4-aecdf1d62ae7.sql
BEGIN;
DO $outer_20260621210537$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20260621210537_a2aaedbf-64bc-4750-8fa4-aecdf1d62ae7.sql') THEN
    EXECUTE $mig_20260621210537$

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
$mig_20260621210537$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20260621210537_a2aaedbf-64bc-4750-8fa4-aecdf1d62ae7.sql');
  END IF;
END
$outer_20260621210537$;
COMMIT;

-- 20261111000100_tenant_isolation.sql
BEGIN;
DO $outer_20261111000100$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20261111000100_tenant_isolation.sql') THEN
    EXECUTE $mig_20261111000100$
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
$mig_20261111000100$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20261111000100_tenant_isolation.sql');
  END IF;
END
$outer_20261111000100$;
COMMIT;

-- 20261111000200_institution_branding.sql
BEGIN;
DO $outer_20261111000200$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20261111000200_institution_branding.sql') THEN
    EXECUTE $mig_20261111000200$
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
$mig_20261111000200$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20261111000200_institution_branding.sql');
  END IF;
END
$outer_20261111000200$;
COMMIT;

-- 20261111000300_bed_capacity_and_billing.sql
BEGIN;
DO $outer_20261111000300$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20261111000300_bed_capacity_and_billing.sql') THEN
    EXECUTE $mig_20261111000300$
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
$mig_20261111000300$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20261111000300_bed_capacity_and_billing.sql');
  END IF;
END
$outer_20261111000300$;
COMMIT;

-- 20261111000400_bed_number_not_global.sql
BEGIN;
DO $outer_20261111000400$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20261111000400_bed_number_not_global.sql') THEN
    EXECUTE $mig_20261111000400$
-- O número do leito (U01, V01…) se repete entre setores e entre instituições.
-- A restrição UNIQUE global em patients.bed_number vinha da primeira migração
-- e já não existe no banco de produção (foi removida fora do git); aqui a
-- remoção passa a constar no histórico, de forma idempotente.
ALTER TABLE public.patients DROP CONSTRAINT IF EXISTS patients_bed_number_key;

CREATE INDEX IF NOT EXISTS patients_unit_department_sector_idx
  ON public.patients (hospital_unit_id, department, sector);
;
$mig_20261111000400$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20261111000400_bed_number_not_global.sql');
  END IF;
END
$outer_20261111000400$;
COMMIT;

-- 20261111000500_patients_clinical_status.sql
BEGIN;
DO $outer_20261111000500$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20261111000500_patients_clinical_status.sql') THEN
    EXECUTE $mig_20261111000500$
-- patients.clinical_status existe no banco de produção e é lido/gravado pelo
-- front (usePatients), mas nunca teve migração no git. Idempotente.
ALTER TABLE public.patients ADD COLUMN IF NOT EXISTS clinical_status text;
;
$mig_20261111000500$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20261111000500_patients_clinical_status.sql');
  END IF;
END
$outer_20261111000500$;
COMMIT;

-- 20261111000600_pricing_plans.sql
BEGIN;
DO $outer_20261111000600$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20261111000600_pricing_plans.sql') THEN
    EXECUTE $mig_20261111000600$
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
$mig_20261111000600$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20261111000600_pricing_plans.sql');
  END IF;
END
$outer_20261111000600$;
COMMIT;

-- 20261111000700_ward_and_field_settings.sql
BEGIN;
DO $outer_20261111000700$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20261111000700_ward_and_field_settings.sql') THEN
    EXECUTE $mig_20261111000700$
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
$mig_20261111000700$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20261111000700_ward_and_field_settings.sql');
  END IF;
END
$outer_20261111000700$;
COMMIT;

-- 20261111000800_sales_leads.sql
BEGIN;
DO $outer_20261111000800$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public._migracoes_aplicadas WHERE arquivo = '20261111000800_sales_leads.sql') THEN
    EXECUTE $mig_20261111000800$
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
$mig_20261111000800$;
    INSERT INTO public._migracoes_aplicadas (arquivo) VALUES ('20261111000800_sales_leads.sql');
  END IF;
END
$outer_20261111000800$;
COMMIT;

-- Contas de exemplo criadas pelas migrações antigas têm senha conhecida:
-- ficam sem acesso e sem papel de operador neste banco.
BEGIN;
DO $seed_cleanup$
DECLARE v_ids uuid[];
BEGIN
  SELECT array_agg(id) INTO v_ids FROM auth.users
   WHERE email IN ('coordenador@sistema.local','demo.uti@sistema.local','demo.urg@sistema.local',
                   'medicoporta@sistema.local','visitante@sistema.local','bigdoor@sistema.local');
  IF v_ids IS NOT NULL THEN
    DELETE FROM public.platform_admins WHERE user_id = ANY(v_ids);
    DELETE FROM public.user_roles WHERE user_id = ANY(v_ids);
    UPDATE public.profiles SET status = 'pending' WHERE id = ANY(v_ids);
    UPDATE auth.users
       SET encrypted_password = extensions.crypt(gen_random_uuid()::text, extensions.gen_salt('bf')),
           banned_until = 'infinity'
     WHERE id = ANY(v_ids);
  END IF;
END
$seed_cleanup$;
COMMIT;

SELECT 'Estrutura completa: ' || count(*) || ' migrações aplicadas nesta etapa.' AS resultado FROM public._migracoes_aplicadas;
