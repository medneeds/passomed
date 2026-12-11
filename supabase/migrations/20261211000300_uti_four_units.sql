-- Formato UTI/enfermaria com até quatro unidades por instituição (ex.: UTI 1, UTI 2, UCI 1, UCI 2).
-- As unidades 3 e 4 usam os setores 'green' e 'purple' e nascem com zero leitos: quem não as
-- contrata não muda de contagem nem de cobrança.

-- 1) A tabela de pacientes passa a aceitar os dois setores novos.
DO $$
DECLARE c record;
BEGIN
  FOR c IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'public.patients'::regclass AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%sector%' AND pg_get_constraintdef(oid) ILIKE '%outside%'
  LOOP
    EXECUTE format('ALTER TABLE public.patients DROP CONSTRAINT %I', c.conname);
  END LOOP;
END $$;
ALTER TABLE public.patients
  ADD CONSTRAINT patients_sector_check CHECK (sector IN ('red', 'yellow', 'blue', 'outside', 'green', 'purple'));

-- 2) Layout padrão: quatro unidades em UTI e em enfermaria (as novas, sem leitos).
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
    ('UTI',                              'green',  'U', 0,  'UTI 3',               'uti'),
    ('UTI',                              'purple', 'U', 0,  'UTI 4',               'uti'),
    ('ENFERMARIA',                       'blue',   'E', 0,  'Enfermaria 1',        'enfermaria'),
    ('ENFERMARIA',                       'yellow', 'E', 0,  'Enfermaria 2',        'enfermaria'),
    ('ENFERMARIA',                       'green',  'E', 0,  'Enfermaria 3',        'enfermaria'),
    ('ENFERMARIA',                       'purple', 'E', 0,  'Enfermaria 4',        'enfermaria');
$$;

-- 3) Proteção dos leitos fixos vale para as quatro unidades.
CREATE OR REPLACE FUNCTION public.protect_fixed_uti_beds()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF OLD.department IN ('UTI', 'ENFERMARIA')
     AND OLD.sector IN ('blue', 'yellow', 'green', 'purple')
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

-- 4) Trânsito emergência → UTI aceita as quatro unidades (mesmas funções, só as listas mudam).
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
  IF p_target_unit NOT IN ('UTI 1', 'UTI 2', 'UTI 3', 'UTI 4') THEN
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

  -- As notas clínicas acompanham o paciente para o novo leito.
  UPDATE public.clinical_notes SET patient_id = v_new_id WHERE patient_id = src.id AND archived_at IS NULL;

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
  IF NOT FOUND OR tgt.department <> 'UTI' OR tgt.sector NOT IN ('blue', 'red', 'yellow', 'green', 'purple') THEN
    RAISE EXCEPTION 'Leito de UTI não encontrado.';
  END IF;
  IF tgt.hospital_unit_id <> src.hospital_unit_id OR tgt.state_id <> src.state_id THEN
    RAISE EXCEPTION 'O leito de UTI pertence a outra unidade.';
  END IF;
  IF NOT COALESCE(tgt.is_vacant, false) OR COALESCE(tgt.bed_status, 'available') = 'maintenance' THEN
    RAISE EXCEPTION 'O leito % não está mais vago. Escolha outro leito.', tgt.bed_number;
  END IF;

  v_unit := CASE tgt.sector WHEN 'yellow' THEN 'UTI 2' WHEN 'green' THEN 'UTI 3' WHEN 'purple' THEN 'UTI 4' ELSE 'UTI 1' END;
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

  -- As notas clínicas acompanham o paciente para o novo leito.
  UPDATE public.clinical_notes SET patient_id = tgt.id WHERE patient_id = src.id AND archived_at IS NULL;

  IF src.transit_movement_id IS NOT NULL THEN
    UPDATE public.patient_movements
      SET destination = v_unit || ' – ' || tgt.bed_number
      WHERE id = src.transit_movement_id;
  END IF;

  DELETE FROM public.patients WHERE id = src.id;

  RETURN jsonb_build_object('target_id', tgt.id, 'target_bed', tgt.bed_number, 'unit', v_unit);
END;
$$;

