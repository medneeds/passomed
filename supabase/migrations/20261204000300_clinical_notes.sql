-- Notas clínicas do paciente: admissão, avaliação, evolução, intercorrência e
-- complementar. Substituem o campo único "história admissional" do cartão.
--
-- Regras:
--  * data, hora, autor e unidade são gravados pelo banco, nunca pelo navegador;
--  * nota não é alterada nem apagada: a correção é uma nova nota que aponta
--    para a original (rectifies_id);
--  * quando o leito é desocupado, as notas saem da tela (archived_at) e ficam
--    guardadas; nas transferências para a UTI elas acompanham o paciente.

CREATE TABLE IF NOT EXISTS public.clinical_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid REFERENCES public.patients(id) ON DELETE SET NULL,
  hospital_unit_id uuid NOT NULL REFERENCES public.hospital_units(id) ON DELETE CASCADE,
  state_id uuid,
  department text,
  patient_name text,
  note_type text NOT NULL CHECK (note_type IN ('admissao', 'avaliacao', 'evolucao', 'intercorrencia', 'complementar')),
  content text NOT NULL CHECK (length(btrim(content)) > 0 AND length(content) <= 20000),
  rectifies_id uuid REFERENCES public.clinical_notes(id) ON DELETE SET NULL,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  author_name text,
  author_role text,
  created_at timestamptz NOT NULL DEFAULT now(),
  archived_at timestamptz,
  archive_reason text
);

CREATE INDEX IF NOT EXISTS clinical_notes_patient_idx ON public.clinical_notes (patient_id, created_at DESC) WHERE archived_at IS NULL;
CREATE INDEX IF NOT EXISTS clinical_notes_unit_idx ON public.clinical_notes (hospital_unit_id, created_at DESC);

-- Quem escreve nota: profissionais da assistência.
CREATE OR REPLACE FUNCTION public.clinical_notes_before_insert()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  p public.patients%ROWTYPE;
  v_role text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Acesso negado' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO p FROM public.patients WHERE id = NEW.patient_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Paciente não encontrado.'; END IF;
  IF coalesce(p.is_vacant, false) OR btrim(coalesce(p.name, '')) = '' THEN
    RAISE EXCEPTION 'O leito está vago: não há paciente para receber a nota.';
  END IF;
  IF NOT public.can_access_unit_row(p.hospital_unit_id) THEN
    RAISE EXCEPTION 'Acesso negado a esta unidade.' USING ERRCODE = '42501';
  END IF;
  SELECT role::text INTO v_role FROM public.user_roles WHERE user_id = auth.uid() LIMIT 1;
  IF v_role IS NULL OR v_role IN ('visitante', 'recepcao', 'operacional', 'hotelaria', 'condutor') THEN
    RAISE EXCEPTION 'Seu perfil não registra notas clínicas.' USING ERRCODE = '42501';
  END IF;
  IF NEW.rectifies_id IS NOT NULL AND NOT EXISTS (
       SELECT 1 FROM public.clinical_notes n WHERE n.id = NEW.rectifies_id AND n.patient_id = NEW.patient_id) THEN
    RAISE EXCEPTION 'A nota a retificar não pertence a este paciente.';
  END IF;

  NEW.id := gen_random_uuid();
  NEW.hospital_unit_id := p.hospital_unit_id;
  NEW.state_id := p.state_id;
  NEW.department := p.department;
  NEW.patient_name := p.name;
  NEW.content := btrim(NEW.content);
  NEW.created_by := auth.uid();
  NEW.author_role := v_role;
  NEW.author_name := coalesce(
    (SELECT nullif(btrim(full_name), '') FROM public.profiles WHERE id = auth.uid()),
    (SELECT upper(split_part(email, '@', 1)) FROM auth.users WHERE id = auth.uid()));
  NEW.created_at := now();
  NEW.archived_at := NULL;
  NEW.archive_reason := NULL;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_clinical_notes_before_insert ON public.clinical_notes;
CREATE TRIGGER trg_clinical_notes_before_insert
  BEFORE INSERT ON public.clinical_notes
  FOR EACH ROW EXECUTE FUNCTION public.clinical_notes_before_insert();

-- Leito desocupado ou apagado: as notas saem da tela e ficam guardadas.
CREATE OR REPLACE FUNCTION public.archive_clinical_notes_on_vacate()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    UPDATE public.clinical_notes SET archived_at = now(), archive_reason = 'leito removido'
     WHERE patient_id = OLD.id AND archived_at IS NULL;
    RETURN OLD;
  END IF;
  IF (coalesce(OLD.is_vacant, false) = false AND coalesce(NEW.is_vacant, false) = true)
     OR (btrim(coalesce(OLD.name, '')) <> '' AND btrim(coalesce(NEW.name, '')) = '') THEN
    UPDATE public.clinical_notes SET archived_at = now(), archive_reason = 'leito desocupado'
     WHERE patient_id = OLD.id AND archived_at IS NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_archive_clinical_notes_update ON public.patients;
CREATE TRIGGER trg_archive_clinical_notes_update
  AFTER UPDATE OF is_vacant, name ON public.patients
  FOR EACH ROW EXECUTE FUNCTION public.archive_clinical_notes_on_vacate();
DROP TRIGGER IF EXISTS trg_archive_clinical_notes_delete ON public.patients;
CREATE TRIGGER trg_archive_clinical_notes_delete
  BEFORE DELETE ON public.patients
  FOR EACH ROW EXECUTE FUNCTION public.archive_clinical_notes_on_vacate();

ALTER TABLE public.clinical_notes ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON public.clinical_notes TO authenticated;
GRANT ALL ON public.clinical_notes TO service_role;

DROP POLICY IF EXISTS "Equipe da unidade lê as notas" ON public.clinical_notes;
CREATE POLICY "Equipe da unidade lê as notas" ON public.clinical_notes FOR SELECT TO authenticated
  USING (public.can_access_unit_row(hospital_unit_id));
DROP POLICY IF EXISTS "Equipe da unidade registra notas" ON public.clinical_notes;
CREATE POLICY "Equipe da unidade registra notas" ON public.clinical_notes FOR INSERT TO authenticated
  WITH CHECK (public.can_access_unit_row(hospital_unit_id) AND created_by = auth.uid());
-- Sem políticas de UPDATE e DELETE: nota clínica não é alterada nem apagada.

-- Transferências para a UTI: as notas acompanham o paciente.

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

  -- As notas clínicas acompanham o paciente para o novo leito.
  UPDATE public.clinical_notes SET patient_id = tgt.id WHERE patient_id = src.id AND archived_at IS NULL;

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
