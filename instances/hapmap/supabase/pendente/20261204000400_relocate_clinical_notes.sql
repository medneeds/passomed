-- PENDENTE DE APLICAÇÃO no banco da PassoMed (jbyincgtjnmzrzuloyks). Ainda não foi aplicada nem testada.
-- Leva as notas clínicas junto quando o paciente muda de leito (p_swap = false) ou quando dois
-- pacientes trocam de leito (p_swap = true). Enquanto ela não existir, a tela bloqueia a troca de
-- leito de quem tem notas clínicas (src/lib/bedDrag.ts).
CREATE OR REPLACE FUNCTION public.relocate_clinical_notes(p_from uuid, p_to uuid, p_swap boolean DEFAULT false)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  v_from public.patients%ROWTYPE;
  v_to public.patients%ROWTYPE;
  v_role text;
  v_other uuid[];
  v_n integer := 0;
  v_m integer := 0;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sessão não identificada.'; END IF;
  SELECT * INTO v_from FROM public.patients WHERE id = p_from;
  SELECT * INTO v_to FROM public.patients WHERE id = p_to;
  IF v_from.id IS NULL OR v_to.id IS NULL THEN RAISE EXCEPTION 'Leito não encontrado.'; END IF;
  IF v_from.hospital_unit_id IS DISTINCT FROM v_to.hospital_unit_id THEN RAISE EXCEPTION 'Os leitos são de unidades diferentes.'; END IF;
  IF NOT public.can_access_unit_row(v_from.hospital_unit_id) THEN RAISE EXCEPTION 'Sem acesso a esta unidade.'; END IF;
  SELECT role::text INTO v_role FROM public.user_roles WHERE user_id = auth.uid() LIMIT 1;
  IF v_role IS NULL OR v_role IN ('visitante','recepcao','operacional','hotelaria','condutor') THEN
    RAISE EXCEPTION 'Seu perfil não move notas clínicas.';
  END IF;
  IF p_swap THEN
    SELECT array_agg(id) INTO v_other FROM public.clinical_notes WHERE patient_id = p_to AND archived_at IS NULL;
    UPDATE public.clinical_notes SET patient_id = p_to WHERE patient_id = p_from AND archived_at IS NULL;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    UPDATE public.clinical_notes SET patient_id = p_from WHERE id = ANY(coalesce(v_other, '{}'::uuid[]));
    GET DIAGNOSTICS v_m = ROW_COUNT;
  ELSE
    IF EXISTS (SELECT 1 FROM public.clinical_notes WHERE patient_id = p_to AND archived_at IS NULL) THEN
      RAISE EXCEPTION 'O leito de destino já tem notas clínicas ativas.';
    END IF;
    UPDATE public.clinical_notes SET patient_id = p_to WHERE patient_id = p_from AND archived_at IS NULL;
    GET DIAGNOSTICS v_n = ROW_COUNT;
  END IF;
  RETURN v_n + v_m;
END;
$fn$;
REVOKE ALL ON FUNCTION public.relocate_clinical_notes(uuid, uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.relocate_clinical_notes(uuid, uuid, boolean) TO authenticated;
