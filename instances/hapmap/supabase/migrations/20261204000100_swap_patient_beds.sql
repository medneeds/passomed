-- Permuta de leitos: o registro é o paciente (notas clínicas, protocolos e histórico apontam para ele).
-- Na troca, só o leito muda de dono: número do leito, setor e posição na lista. Nenhum dado clínico é copiado.
-- Os gatilhos de leito fixo continuam valendo para qualquer outra alteração; só esta função, dentro da
-- própria transação, pode trocar o leito entre dois registros.

CREATE OR REPLACE FUNCTION public.protect_fixed_uti_beds()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND current_setting('app.bed_swap', true) = 'on' THEN
    RETURN NEW; -- permuta feita por swap_patient_beds
  END IF;
  IF OLD.department IN ('UTI', 'ENFERMARIA')
     AND OLD.sector IN ('blue', 'yellow')
     AND public.is_fixed_bed(OLD.hospital_unit_id, OLD.department, OLD.sector, OLD.bed_number) THEN
    IF TG_OP = 'DELETE' THEN
      IF COALESCE(OLD.is_vacant, false) = true THEN
        RETURN OLD;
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
  IF TG_OP = 'UPDATE' AND current_setting('app.bed_swap', true) = 'on' THEN
    RETURN NEW; -- permuta feita por swap_patient_beds
  END IF;
  IF OLD.department NOT IN ('UTI', 'ENFERMARIA')
     AND OLD.sector IN ('red', 'yellow', 'blue')
     AND public.is_fixed_bed(OLD.hospital_unit_id, OLD.department, OLD.sector, OLD.bed_number) THEN
    IF TG_OP = 'DELETE' THEN
      IF COALESCE(OLD.is_vacant, false) = true THEN
        RETURN OLD;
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

-- Roda com as permissões de quem chama (as regras de acesso da tabela continuam valendo).
CREATE OR REPLACE FUNCTION public.swap_patient_beds(_a uuid, _b uuid)
RETURNS void
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
DECLARE
  a public.patients%ROWTYPE;
  b public.patients%ROWTYPE;
BEGIN
  IF _a IS NULL OR _b IS NULL OR _a = _b THEN
    RAISE EXCEPTION 'Informe dois leitos diferentes para a permuta.';
  END IF;
  SELECT * INTO a FROM public.patients WHERE id = _a FOR UPDATE;
  SELECT * INTO b FROM public.patients WHERE id = _b FOR UPDATE;
  IF a.id IS NULL OR b.id IS NULL THEN
    RAISE EXCEPTION 'Leito não encontrado ou sem acesso.';
  END IF;
  IF a.hospital_unit_id IS DISTINCT FROM b.hospital_unit_id OR a.department IS DISTINCT FROM b.department THEN
    RAISE EXCEPTION 'A permuta só vale entre leitos do mesmo departamento.';
  END IF;

  PERFORM set_config('app.bed_swap', 'on', true);
  UPDATE public.patients SET bed_number = '__TMP_' || left(a.id::text, 8) WHERE id = a.id;
  UPDATE public.patients SET bed_number = a.bed_number, sector = a.sector, display_order = a.display_order WHERE id = b.id;
  UPDATE public.patients SET bed_number = b.bed_number, sector = b.sector, display_order = b.display_order WHERE id = a.id;
  PERFORM set_config('app.bed_swap', 'off', true);
END;
$$;

REVOKE ALL ON FUNCTION public.swap_patient_beds(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.swap_patient_beds(uuid, uuid) TO authenticated;
