-- Estrutura que o HapMap ganhou entre julho e dezembro/2026, trazida para o
-- PassoMed com isolamento por instituição: prioridades da UTI, checklist e
-- anotações da unidade, códigos médicos próprios, trânsito da emergência para
-- a UTI e campos extras da ficha de sepse.
--
-- Diferenças em relação ao original (supabase/referencia-hapmap): toda política
-- de acesso passa por can_access_unit_row (vínculo com a unidade + cadastro
-- aprovado), e as funções de transferência recusam paciente de outra unidade.
-- Não foram trazidas as migrações que reescreviam o acesso em modo de
-- instituição única, nem a que removia leitos específicos do Hospital Guarás.


-- 1. Prioridades da UTI


CREATE TABLE public.uti_priorities (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  hospital_unit_id UUID NOT NULL,
  state_id UUID NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  notes TEXT,
  added_by UUID,
  added_by_email TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  CONSTRAINT uti_priorities_unique_patient UNIQUE (hospital_unit_id, state_id, patient_id)
);

CREATE INDEX idx_uti_priorities_scope ON public.uti_priorities (hospital_unit_id, state_id, position);
CREATE INDEX idx_uti_priorities_patient ON public.uti_priorities (patient_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.uti_priorities TO authenticated;
GRANT ALL ON public.uti_priorities TO service_role;

ALTER TABLE public.uti_priorities ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER trg_uti_priorities_updated_at
  BEFORE UPDATE ON public.uti_priorities
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Auto-remove from queue when the patient becomes vacant or loses internment status
CREATE OR REPLACE FUNCTION public.cleanup_uti_priorities_on_patient_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF (COALESCE(NEW.is_vacant, false) = true AND COALESCE(OLD.is_vacant, false) = false)
     OR (NEW.internment_status IS NULL AND OLD.internment_status IS NOT NULL) THEN
    DELETE FROM public.uti_priorities WHERE patient_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_cleanup_uti_priorities
  AFTER UPDATE ON public.patients
  FOR EACH ROW EXECUTE FUNCTION public.cleanup_uti_priorities_on_patient_change();


-- 2. Checklist, anotações e códigos da unidade


-- ============ CHECKLIST COMPARTILHADO POR UNIDADE ============
CREATE TABLE public.unit_checklist_items (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  hospital_unit_id UUID NOT NULL,
  state_id UUID NOT NULL,
  department TEXT NOT NULL,
  text TEXT NOT NULL,
  completed BOOLEAN NOT NULL DEFAULT false,
  position INTEGER NOT NULL DEFAULT 0,
  created_by UUID,
  created_by_email TEXT,
  completed_by UUID,
  completed_by_email TEXT,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.unit_checklist_items TO authenticated;
GRANT ALL ON public.unit_checklist_items TO service_role;
ALTER TABLE public.unit_checklist_items ENABLE ROW LEVEL SECURITY;

CREATE INDEX idx_unit_checklist_scope
  ON public.unit_checklist_items(hospital_unit_id, state_id, department, position);

CREATE TRIGGER trg_unit_checklist_updated_at
  BEFORE UPDATE ON public.unit_checklist_items
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============ ANOTAÇÕES COMPARTILHADAS POR UNIDADE ============
CREATE TABLE public.unit_shared_notes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  hospital_unit_id UUID NOT NULL,
  state_id UUID NOT NULL,
  department TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  updated_by UUID,
  updated_by_email TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (hospital_unit_id, state_id, department)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.unit_shared_notes TO authenticated;
GRANT ALL ON public.unit_shared_notes TO service_role;
ALTER TABLE public.unit_shared_notes ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER trg_unit_shared_notes_updated_at
  BEFORE UPDATE ON public.unit_shared_notes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============ CÓDIGOS PERSONALIZADOS POR UNIDADE ============
CREATE TABLE public.custom_medical_codes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  hospital_unit_id UUID NOT NULL,
  state_id UUID NOT NULL,
  category TEXT NOT NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  system_description TEXT,
  created_by UUID,
  created_by_email TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.custom_medical_codes TO authenticated;
GRANT ALL ON public.custom_medical_codes TO service_role;
ALTER TABLE public.custom_medical_codes ENABLE ROW LEVEL SECURITY;

CREATE INDEX idx_custom_medical_codes_scope
  ON public.custom_medical_codes(hospital_unit_id, state_id, category);

CREATE TRIGGER trg_custom_medical_codes_updated_at
  BEFORE UPDATE ON public.custom_medical_codes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


-- 3. Acesso por unidade


DROP POLICY IF EXISTS "Equipe da unidade lê" ON public.uti_priorities;
CREATE POLICY "Equipe da unidade lê" ON public.uti_priorities FOR SELECT TO authenticated
  USING (public.can_access_unit_row(hospital_unit_id));
DROP POLICY IF EXISTS "Equipe da unidade cria" ON public.uti_priorities;
CREATE POLICY "Equipe da unidade cria" ON public.uti_priorities FOR INSERT TO authenticated
  WITH CHECK (public.can_access_unit_row(hospital_unit_id));
DROP POLICY IF EXISTS "Equipe da unidade altera" ON public.uti_priorities;
CREATE POLICY "Equipe da unidade altera" ON public.uti_priorities FOR UPDATE TO authenticated
  USING (public.can_access_unit_row(hospital_unit_id)) WITH CHECK (public.can_access_unit_row(hospital_unit_id));
DROP POLICY IF EXISTS "Equipe da unidade remove" ON public.uti_priorities;
CREATE POLICY "Equipe da unidade remove" ON public.uti_priorities FOR DELETE TO authenticated
  USING (public.can_access_unit_row(hospital_unit_id));


DROP POLICY IF EXISTS "Equipe da unidade lê" ON public.unit_checklist_items;
CREATE POLICY "Equipe da unidade lê" ON public.unit_checklist_items FOR SELECT TO authenticated
  USING (public.can_access_unit_row(hospital_unit_id));
DROP POLICY IF EXISTS "Equipe da unidade cria" ON public.unit_checklist_items;
CREATE POLICY "Equipe da unidade cria" ON public.unit_checklist_items FOR INSERT TO authenticated
  WITH CHECK (public.can_access_unit_row(hospital_unit_id));
DROP POLICY IF EXISTS "Equipe da unidade altera" ON public.unit_checklist_items;
CREATE POLICY "Equipe da unidade altera" ON public.unit_checklist_items FOR UPDATE TO authenticated
  USING (public.can_access_unit_row(hospital_unit_id)) WITH CHECK (public.can_access_unit_row(hospital_unit_id));
DROP POLICY IF EXISTS "Equipe da unidade remove" ON public.unit_checklist_items;
CREATE POLICY "Equipe da unidade remove" ON public.unit_checklist_items FOR DELETE TO authenticated
  USING (public.can_access_unit_row(hospital_unit_id));


DROP POLICY IF EXISTS "Equipe da unidade lê" ON public.unit_shared_notes;
CREATE POLICY "Equipe da unidade lê" ON public.unit_shared_notes FOR SELECT TO authenticated
  USING (public.can_access_unit_row(hospital_unit_id));
DROP POLICY IF EXISTS "Equipe da unidade cria" ON public.unit_shared_notes;
CREATE POLICY "Equipe da unidade cria" ON public.unit_shared_notes FOR INSERT TO authenticated
  WITH CHECK (public.can_access_unit_row(hospital_unit_id));
DROP POLICY IF EXISTS "Equipe da unidade altera" ON public.unit_shared_notes;
CREATE POLICY "Equipe da unidade altera" ON public.unit_shared_notes FOR UPDATE TO authenticated
  USING (public.can_access_unit_row(hospital_unit_id)) WITH CHECK (public.can_access_unit_row(hospital_unit_id));
DROP POLICY IF EXISTS "Equipe da unidade remove" ON public.unit_shared_notes;
CREATE POLICY "Equipe da unidade remove" ON public.unit_shared_notes FOR DELETE TO authenticated
  USING (public.can_access_unit_row(hospital_unit_id));


DROP POLICY IF EXISTS "Equipe da unidade lê" ON public.custom_medical_codes;
CREATE POLICY "Equipe da unidade lê" ON public.custom_medical_codes FOR SELECT TO authenticated
  USING (public.can_access_unit_row(hospital_unit_id));
DROP POLICY IF EXISTS "Equipe da unidade cria" ON public.custom_medical_codes;
CREATE POLICY "Equipe da unidade cria" ON public.custom_medical_codes FOR INSERT TO authenticated
  WITH CHECK (public.can_access_unit_row(hospital_unit_id));
DROP POLICY IF EXISTS "Equipe da unidade altera" ON public.custom_medical_codes;
CREATE POLICY "Equipe da unidade altera" ON public.custom_medical_codes FOR UPDATE TO authenticated
  USING (public.can_access_unit_row(hospital_unit_id)) WITH CHECK (public.can_access_unit_row(hospital_unit_id));
DROP POLICY IF EXISTS "Equipe da unidade remove" ON public.custom_medical_codes;
CREATE POLICY "Equipe da unidade remove" ON public.custom_medical_codes FOR DELETE TO authenticated
  USING (public.can_access_unit_row(hospital_unit_id));


-- 4. Ficha de sepse: campos do verso

ALTER TABLE public.sepsis_protocols
  ADD COLUMN IF NOT EXISTS medical_evaluation_date date,
  ADD COLUMN IF NOT EXISTS medical_evaluation_time time,
  ADD COLUMN IF NOT EXISTS lactate_result text,
  ADD COLUMN IF NOT EXISTS lactate_result_date date,
  ADD COLUMN IF NOT EXISTS lactate_result_time time,
  ADD COLUMN IF NOT EXISTS second_lactate_date date,
  ADD COLUMN IF NOT EXISTS second_lactate_time time,
  ADD COLUMN IF NOT EXISTS second_lactate_result text,
  ADD COLUMN IF NOT EXISTS second_lactate_result_date date,
  ADD COLUMN IF NOT EXISTS second_lactate_result_time time,
  ADD COLUMN IF NOT EXISTS fluid_date date,
  ADD COLUMN IF NOT EXISTS fluid_time time,
  ADD COLUMN IF NOT EXISTS fluid_solution text,
  ADD COLUMN IF NOT EXISTS destination_hospital text;

COMMENT ON COLUMN public.sepsis_protocols.medical_evaluation_date IS 'Ficha de sepse (verso): avaliação médica.';
COMMENT ON COLUMN public.sepsis_protocols.second_lactate_date IS 'Ficha de sepse (verso): coleta do segundo lactato.';
COMMENT ON COLUMN public.sepsis_protocols.fluid_solution IS 'Ficha de sepse (verso): solução da reposição volêmica.';

-- 5. Transferência direta para leito de UTI

-- Atomic transfer of an Emergency (UE) patient into a vacant UTI bed.
-- Copies the clinical record, frees the UE bed and logs the movement in one transaction.
CREATE OR REPLACE FUNCTION public.transfer_patient_to_uti(
  p_source_id uuid,
  p_target_id uuid,
  p_origin_label text,
  p_destination_label text,
  p_delete_source boolean DEFAULT false,
  p_snapshot jsonb DEFAULT NULL,
  p_notes text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  src public.patients%ROWTYPE;
  tgt public.patients%ROWTYPE;
  v_uti_admission timestamptz;
BEGIN
  IF v_uid IS NULL OR NOT (public.has_role(v_uid, 'medico') OR public.has_role(v_uid, 'admin')) THEN
    RAISE EXCEPTION 'Apenas médicos ou administradores podem transferir pacientes para a UTI.';
  END IF;

  SELECT * INTO src FROM public.patients WHERE id = p_source_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Paciente de origem não encontrado.';
  END IF;
  IF NOT public.can_access_unit_row(src.hospital_unit_id) THEN
    RAISE EXCEPTION 'Acesso negado a esta unidade.' USING ERRCODE = '42501';
  END IF;
  IF src.department = 'UTI' THEN
    RAISE EXCEPTION 'O paciente já está na UTI.';
  END IF;
  IF COALESCE(src.is_vacant, false) OR COALESCE(trim(src.name), '') = '' THEN
    RAISE EXCEPTION 'O leito de origem não tem paciente para transferir.';
  END IF;

  SELECT * INTO tgt FROM public.patients WHERE id = p_target_id FOR UPDATE;
  IF NOT FOUND OR tgt.department <> 'UTI' THEN
    RAISE EXCEPTION 'Leito de UTI não encontrado.';
  END IF;
  IF tgt.hospital_unit_id <> src.hospital_unit_id OR tgt.state_id <> src.state_id THEN
    RAISE EXCEPTION 'O leito de UTI pertence a outra unidade.';
  END IF;
  IF NOT COALESCE(tgt.is_vacant, false) OR COALESCE(tgt.bed_status, 'available') = 'maintenance' THEN
    RAISE EXCEPTION 'O leito % não está mais vago. Escolha outro leito.', tgt.bed_number;
  END IF;

  -- UTI admission = today (Brazil), stored at noon UTC like the rest of the app
  v_uti_admission := (((now() AT TIME ZONE 'America/Sao_Paulo')::date)::timestamp + interval '12 hours') AT TIME ZONE 'UTC';

  UPDATE public.patients SET
    name = src.name,
    age = src.age,
    birth_date = src.birth_date,
    diagnoses = src.diagnoses,
    medical_history = src.medical_history,
    relevant_exams = src.relevant_exams,
    pendencies = src.pendencies,
    uti_daily_conducts = src.uti_daily_conducts,
    highlighted_diagnoses = COALESCE(src.highlighted_diagnoses, '{}'),
    highlighted_medical_history = COALESCE(src.highlighted_medical_history, '{}'),
    highlighted_pendencies = COALESCE(src.highlighted_pendencies, '{}'),
    highlighted_conducts = COALESCE(src.highlighted_conducts, '{}'),
    admission_history = src.admission_history,
    medical_record_number = src.medical_record_number,
    attendance_number = src.attendance_number,
    cpf = src.cpf,
    mother_name = src.mother_name,
    insurance_company = src.insurance_company,
    insurance_plan = src.insurance_plan,
    insurance_plan_type = src.insurance_plan_type,
    insurance_card_number = src.insurance_card_number,
    insurance_duration = src.insurance_duration,
    uti_admission_date = v_uti_admission,
    uti_origin_sector = NULLIF(trim(p_origin_label), ''),
    uti_discharge_prediction = NULL,
    uti_allergies = NULL,
    uti_admission_reason = NULL,
    uti_current_status = NULL,
    uti_devices = NULL,
    uti_cultures_antibiotics = NULL,
    uti_specialties = NULL,
    schedule = NULL,
    admission_date = NULL,
    medical_responsibility = NULL,
    internment_status = NULL,
    internment_notes = NULL,
    allocation_status = NULL,
    psm_status = NULL,
    clinical_status = NULL,
    patient_category = NULL,
    is_door_patient = false,
    is_vacant = false,
    bed_status = 'available',
    bed_maintenance_reason = NULL,
    bed_maintenance_started_at = NULL,
    bed_maintenance_started_by = NULL
  WHERE id = tgt.id;

  INSERT INTO public.patient_movements (
    patient_id, patient_name, patient_bed, patient_sector, movement_type,
    destination, notes, created_by, patient_snapshot, department, state_id, hospital_unit_id
  ) VALUES (
    src.id, src.name, src.bed_number, src.sector, 'TRANSFERÊNCIA',
    p_destination_label, NULLIF(trim(p_notes), ''), v_uid, COALESCE(p_snapshot, to_jsonb(src)),
    src.department, src.state_id, src.hospital_unit_id
  );

  IF p_delete_source THEN
    DELETE FROM public.patients WHERE id = src.id;
  ELSE
    UPDATE public.patients SET
      name = '', age = NULL, birth_date = NULL,
      diagnoses = NULL, medical_history = NULL, relevant_exams = NULL, pendencies = NULL,
      schedule = NULL, admission_history = NULL, admission_date = NULL,
      medical_responsibility = NULL, internment_status = NULL, internment_notes = NULL,
      is_door_patient = false, allocation_status = NULL, psm_status = NULL, clinical_status = NULL,
      patient_category = NULL, medical_record_number = NULL, attendance_number = NULL, cpf = NULL,
      mother_name = NULL, insurance_company = NULL, insurance_plan = NULL, insurance_plan_type = NULL,
      insurance_card_number = NULL, insurance_duration = NULL,
      highlighted_pendencies = '{}', highlighted_diagnoses = '{}', highlighted_medical_history = '{}', highlighted_conducts = '{}',
      uti_admission_date = NULL, uti_discharge_prediction = NULL, uti_allergies = NULL, uti_admission_reason = NULL,
      uti_current_status = NULL, uti_devices = NULL, uti_cultures_antibiotics = NULL, uti_specialties = NULL,
      uti_origin_sector = NULL, uti_daily_conducts = NULL,
      is_vacant = true, bed_status = 'available',
      bed_maintenance_reason = NULL, bed_maintenance_started_at = NULL, bed_maintenance_started_by = NULL
    WHERE id = src.id;
  END IF;

  RETURN jsonb_build_object('target_id', tgt.id, 'target_bed', tgt.bed_number);
END;
$function$;

REVOKE ALL ON FUNCTION public.transfer_patient_to_uti(uuid, uuid, text, text, boolean, jsonb, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.transfer_patient_to_uti(uuid, uuid, text, text, boolean, jsonb, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.transfer_patient_to_uti(uuid, uuid, text, text, boolean, jsonb, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.transfer_patient_to_uti(uuid, uuid, text, text, boolean, jsonb, text) TO service_role;

-- 6. Trânsito para a UTI (aguardando leito)

ALTER TABLE public.patients
  ADD COLUMN IF NOT EXISTS transit_target_unit text,
  ADD COLUMN IF NOT EXISTS transit_started_at timestamptz,
  ADD COLUMN IF NOT EXISTS transit_movement_id uuid;

COMMENT ON COLUMN public.patients.transit_target_unit IS 'UTI unit (UTI 1 / UTI 2) indicated by the emergency while the patient waits in the UTI transit area (department UTI, sector outside).';

CREATE INDEX IF NOT EXISTS idx_patients_uti_transit
  ON public.patients (hospital_unit_id, state_id)
  WHERE department = 'UTI' AND sector = 'outside';

-- Step 1: emergency sends the patient to the UTI transit area (UE bed is freed at once).
CREATE OR REPLACE FUNCTION public.send_patient_to_uti_transit(
  p_source_id uuid,
  p_target_unit text,
  p_origin_label text,
  p_delete_source boolean DEFAULT false,
  p_snapshot jsonb DEFAULT NULL,
  p_notes text DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_uid uuid := auth.uid();
  src public.patients%ROWTYPE;
  v_next int;
  v_bed text;
  v_new_id uuid;
  v_movement_id uuid;
BEGIN
  IF v_uid IS NULL OR NOT (public.has_role(v_uid, 'medico') OR public.has_role(v_uid, 'admin')) THEN
    RAISE EXCEPTION 'Apenas médicos ou administradores podem transferir pacientes para a UTI.';
  END IF;
  IF p_target_unit NOT IN ('UTI 1', 'UTI 2') THEN
    RAISE EXCEPTION 'Unidade de UTI inválida.';
  END IF;

  SELECT * INTO src FROM public.patients WHERE id = p_source_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Paciente de origem não encontrado.';
  END IF;
  IF NOT public.can_access_unit_row(src.hospital_unit_id) THEN
    RAISE EXCEPTION 'Acesso negado a esta unidade.' USING ERRCODE = '42501';
  END IF;
  IF src.department = 'UTI' THEN
    RAISE EXCEPTION 'O paciente já está na UTI.';
  END IF;
  IF COALESCE(src.is_vacant, false) OR COALESCE(trim(src.name), '') = '' THEN
    RAISE EXCEPTION 'O leito de origem não tem paciente para transferir.';
  END IF;

  SELECT COALESCE(MAX((substring(bed_number from '^T(\d+)$'))::int), 0) + 1 INTO v_next
  FROM public.patients
  WHERE department = 'UTI' AND sector = 'outside'
    AND hospital_unit_id = src.hospital_unit_id AND state_id = src.state_id;
  v_bed := 'T' || lpad(v_next::text, 2, '0');

  INSERT INTO public.patients (
    bed_number, sector, department, state_id, hospital_unit_id, display_order,
    name, age, birth_date, diagnoses, medical_history, relevant_exams, pendencies, uti_daily_conducts,
    highlighted_diagnoses, highlighted_medical_history, highlighted_pendencies, highlighted_conducts,
    admission_history, medical_record_number, attendance_number, cpf, mother_name,
    insurance_company, insurance_plan, insurance_plan_type, insurance_card_number, insurance_duration,
    uti_origin_sector, allocation_status, is_door_patient, is_vacant, bed_status,
    transit_target_unit, transit_started_at, created_by
  ) VALUES (
    v_bed, 'outside', 'UTI', src.state_id, src.hospital_unit_id, v_next,
    src.name, src.age, src.birth_date, src.diagnoses, src.medical_history, src.relevant_exams, src.pendencies, src.uti_daily_conducts,
    COALESCE(src.highlighted_diagnoses, '{}'), COALESCE(src.highlighted_medical_history, '{}'),
    COALESCE(src.highlighted_pendencies, '{}'), COALESCE(src.highlighted_conducts, '{}'),
    src.admission_history, src.medical_record_number, src.attendance_number, src.cpf, src.mother_name,
    src.insurance_company, src.insurance_plan, src.insurance_plan_type, src.insurance_card_number, src.insurance_duration,
    NULLIF(trim(p_origin_label), ''), 'pending', false, false, 'available',
    p_target_unit, now(), v_uid
  ) RETURNING id INTO v_new_id;

  INSERT INTO public.patient_movements (
    patient_id, patient_name, patient_bed, patient_sector, movement_type,
    destination, notes, created_by, patient_snapshot, department, state_id, hospital_unit_id
  ) VALUES (
    src.id, src.name, src.bed_number, src.sector, 'TRANSFERÊNCIA',
    p_target_unit || ' – EM TRÂNSITO', NULLIF(trim(p_notes), ''), v_uid, COALESCE(p_snapshot, to_jsonb(src)),
    src.department, src.state_id, src.hospital_unit_id
  ) RETURNING id INTO v_movement_id;

  UPDATE public.patients SET transit_movement_id = v_movement_id WHERE id = v_new_id;

  IF p_delete_source THEN
    DELETE FROM public.patients WHERE id = src.id;
  ELSE
    UPDATE public.patients SET
      name = '', age = NULL, birth_date = NULL,
      diagnoses = NULL, medical_history = NULL, relevant_exams = NULL, pendencies = NULL,
      schedule = NULL, admission_history = NULL, admission_date = NULL,
      medical_responsibility = NULL, internment_status = NULL, internment_notes = NULL,
      is_door_patient = false, allocation_status = NULL, psm_status = NULL, clinical_status = NULL,
      patient_category = NULL, medical_record_number = NULL, attendance_number = NULL, cpf = NULL,
      mother_name = NULL, insurance_company = NULL, insurance_plan = NULL, insurance_plan_type = NULL,
      insurance_card_number = NULL, insurance_duration = NULL,
      highlighted_pendencies = '{}', highlighted_diagnoses = '{}', highlighted_medical_history = '{}', highlighted_conducts = '{}',
      uti_admission_date = NULL, uti_discharge_prediction = NULL, uti_allergies = NULL, uti_admission_reason = NULL,
      uti_current_status = NULL, uti_devices = NULL, uti_cultures_antibiotics = NULL, uti_specialties = NULL,
      uti_origin_sector = NULL, uti_daily_conducts = NULL,
      is_vacant = true, bed_status = 'available',
      bed_maintenance_reason = NULL, bed_maintenance_started_at = NULL, bed_maintenance_started_by = NULL
    WHERE id = src.id;
  END IF;

  RETURN jsonb_build_object('transit_id', v_new_id, 'transit_bed', v_bed, 'target_unit', p_target_unit);
END;
$$;

-- Step 2: the UTI places the waiting patient in a specific vacant bed.
CREATE OR REPLACE FUNCTION public.allocate_uti_transit_patient(
  p_transit_id uuid,
  p_target_bed_id uuid
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_uid uuid := auth.uid();
  src public.patients%ROWTYPE;
  tgt public.patients%ROWTYPE;
  v_unit text;
  v_uti_admission timestamptz;
BEGIN
  IF v_uid IS NULL OR NOT (public.has_role(v_uid, 'medico') OR public.has_role(v_uid, 'admin')) THEN
    RAISE EXCEPTION 'Apenas médicos ou administradores podem alocar pacientes na UTI.';
  END IF;

  SELECT * INTO src FROM public.patients WHERE id = p_transit_id FOR UPDATE;
  IF NOT FOUND OR src.department <> 'UTI' OR src.sector <> 'outside' OR src.transit_target_unit IS NULL THEN
    RAISE EXCEPTION 'Paciente em trânsito não encontrado (talvez já tenha sido alocado).';
  END IF;
  IF NOT public.can_access_unit_row(src.hospital_unit_id) THEN
    RAISE EXCEPTION 'Acesso negado a esta unidade.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO tgt FROM public.patients WHERE id = p_target_bed_id FOR UPDATE;
  IF NOT FOUND OR tgt.department <> 'UTI' OR tgt.sector NOT IN ('blue', 'red', 'yellow') THEN
    RAISE EXCEPTION 'Leito de UTI não encontrado.';
  END IF;
  IF tgt.hospital_unit_id <> src.hospital_unit_id OR tgt.state_id <> src.state_id THEN
    RAISE EXCEPTION 'O leito de UTI pertence a outra unidade.';
  END IF;
  IF NOT COALESCE(tgt.is_vacant, false) OR COALESCE(tgt.bed_status, 'available') = 'maintenance' THEN
    RAISE EXCEPTION 'O leito % não está mais vago. Escolha outro leito.', tgt.bed_number;
  END IF;

  v_unit := CASE WHEN tgt.sector = 'yellow' THEN 'UTI 2' ELSE 'UTI 1' END;
  v_uti_admission := (((now() AT TIME ZONE 'America/Sao_Paulo')::date)::timestamp + interval '12 hours') AT TIME ZONE 'UTC';

  UPDATE public.patients SET
    name = src.name,
    age = src.age,
    birth_date = src.birth_date,
    diagnoses = src.diagnoses,
    medical_history = src.medical_history,
    relevant_exams = src.relevant_exams,
    pendencies = src.pendencies,
    uti_daily_conducts = src.uti_daily_conducts,
    highlighted_diagnoses = COALESCE(src.highlighted_diagnoses, '{}'),
    highlighted_medical_history = COALESCE(src.highlighted_medical_history, '{}'),
    highlighted_pendencies = COALESCE(src.highlighted_pendencies, '{}'),
    highlighted_conducts = COALESCE(src.highlighted_conducts, '{}'),
    admission_history = src.admission_history,
    medical_record_number = src.medical_record_number,
    attendance_number = src.attendance_number,
    cpf = src.cpf,
    mother_name = src.mother_name,
    insurance_company = src.insurance_company,
    insurance_plan = src.insurance_plan,
    insurance_plan_type = src.insurance_plan_type,
    insurance_card_number = src.insurance_card_number,
    insurance_duration = src.insurance_duration,
    uti_admission_date = v_uti_admission,
    uti_origin_sector = src.uti_origin_sector,
    uti_discharge_prediction = NULL,
    uti_allergies = NULL,
    uti_admission_reason = NULL,
    uti_current_status = NULL,
    uti_devices = NULL,
    uti_cultures_antibiotics = NULL,
    uti_specialties = NULL,
    schedule = NULL,
    admission_date = NULL,
    medical_responsibility = NULL,
    internment_status = NULL,
    internment_notes = NULL,
    allocation_status = NULL,
    psm_status = NULL,
    clinical_status = NULL,
    patient_category = NULL,
    is_door_patient = false,
    is_vacant = false,
    bed_status = 'available',
    bed_maintenance_reason = NULL,
    bed_maintenance_started_at = NULL,
    bed_maintenance_started_by = NULL,
    transit_target_unit = NULL,
    transit_started_at = NULL,
    transit_movement_id = NULL
  WHERE id = tgt.id;

  IF src.transit_movement_id IS NOT NULL THEN
    UPDATE public.patient_movements
      SET destination = v_unit || ' – ' || tgt.bed_number
      WHERE id = src.transit_movement_id;
  END IF;

  DELETE FROM public.patients WHERE id = src.id;

  RETURN jsonb_build_object('target_id', tgt.id, 'target_bed', tgt.bed_number, 'unit', v_unit);
END;
$$;

REVOKE ALL ON FUNCTION public.send_patient_to_uti_transit(uuid, text, text, boolean, jsonb, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.allocate_uti_transit_patient(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.send_patient_to_uti_transit(uuid, text, text, boolean, jsonb, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.allocate_uti_transit_patient(uuid, uuid) TO authenticated;

-- 7. Encerrar pedido de transferência

-- Closes a UTI transfer request that is waiting for allocation (sent by mistake or filled in wrong).
-- The waiting row leaves the list and the original movement is kept, marked as cancelled, for the audit trail.
CREATE OR REPLACE FUNCTION public.cancel_uti_transit_patient(
  p_transit_id uuid,
  p_reason text DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_uid uuid := auth.uid();
  src public.patients%ROWTYPE;
  v_reason text := NULLIF(upper(trim(COALESCE(p_reason, ''))), '');
BEGIN
  IF v_uid IS NULL OR NOT (public.has_role(v_uid, 'medico') OR public.has_role(v_uid, 'admin')) THEN
    RAISE EXCEPTION 'Apenas médicos ou administradores podem encerrar pedidos de transferência.';
  END IF;

  SELECT * INTO src FROM public.patients WHERE id = p_transit_id FOR UPDATE;
  IF NOT FOUND OR src.department <> 'UTI' OR src.sector <> 'outside' OR src.transit_target_unit IS NULL THEN
    RAISE EXCEPTION 'Paciente em trânsito não encontrado (talvez já tenha sido alocado ou encerrado).';
  END IF;
  IF NOT public.can_access_unit_row(src.hospital_unit_id) THEN
    RAISE EXCEPTION 'Acesso negado a esta unidade.' USING ERRCODE = '42501';
  END IF;

  IF src.transit_movement_id IS NOT NULL THEN
    UPDATE public.patient_movements
      SET destination = src.transit_target_unit || ' – TRANSFERÊNCIA CANCELADA',
          notes = concat_ws(' | ', NULLIF(trim(COALESCE(notes, '')), ''), 'ENCERRADO NA ESPERA DA UTI' || COALESCE(': ' || v_reason, ''))
      WHERE id = src.transit_movement_id;
  END IF;

  DELETE FROM public.patients WHERE id = src.id;

  RETURN jsonb_build_object('cancelled_id', src.id, 'name', src.name, 'target_unit', src.transit_target_unit);
END;
$$;

REVOKE ALL ON FUNCTION public.cancel_uti_transit_patient(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_uti_transit_patient(uuid, text) TO authenticated;