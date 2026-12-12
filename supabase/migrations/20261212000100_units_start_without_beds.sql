-- Toda unidade nasce sem leitos fixos: o quantitativo de cada setor/ala é definido na implantação,
-- conforme o contrato (sector_bed_capacities). Antes, quem não tinha quantitativo salvo herdava o
-- padrão do HapMap (7/6/6 na emergência e 10/10 na UTI) e o mapa criava esses leitos sozinho.
-- Manter igual a DEFAULT_FIXED_COUNTS em src/utils/bedCapacityStore.ts.

-- 1) Quem já usa leitos com o padrão antigo, sem quantitativo salvo, ganha o quantitativo explícito,
--    para nada mudar nessas unidades (a autocorreção do mapa apagaria os leitos vagos).
INSERT INTO public.sector_bed_capacities (hospital_unit_id, state_id, department, sector, bed_prefix, fixed_bed_count)
SELECT DISTINCT p.hospital_unit_id, p.state_id, d.department, d.sector, d.bed_prefix, d.fixed_bed_count
FROM public.patients p
JOIN public.default_bed_layout() d
  ON d.sector = p.sector
 AND d.department = CASE WHEN p.department IN ('UTI', 'ENFERMARIA', 'URGÊNCIA E EMERGÊNCIA PEDIÁTRICA') THEN p.department ELSE 'URGÊNCIA E EMERGÊNCIA ADULTO' END
WHERE d.fixed_bed_count > 0
  AND p.hospital_unit_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM public.sector_bed_capacities c
    WHERE c.hospital_unit_id = p.hospital_unit_id AND c.department = d.department AND c.sector = d.sector
  );

-- 2) Padrão zerado.
CREATE OR REPLACE FUNCTION public.default_bed_layout()
RETURNS TABLE (department text, sector text, bed_prefix text, fixed_bed_count integer, sector_label text, kind text)
LANGUAGE sql IMMUTABLE
AS $$
  VALUES
    ('URGÊNCIA E EMERGÊNCIA ADULTO',     'red',    'V', 0, 'Sala Vermelha',       'emergencia'),
    ('URGÊNCIA E EMERGÊNCIA ADULTO',     'yellow', 'A', 0, 'Observação Amarela',  'emergencia'),
    ('URGÊNCIA E EMERGÊNCIA ADULTO',     'blue',   'Z', 0, 'Observação Azul',     'emergencia'),
    ('URGÊNCIA E EMERGÊNCIA PEDIÁTRICA', 'red',    'V', 0, 'Sala Vermelha',       'emergencia'),
    ('URGÊNCIA E EMERGÊNCIA PEDIÁTRICA', 'yellow', 'A', 0, 'Observação Amarela',  'emergencia'),
    ('URGÊNCIA E EMERGÊNCIA PEDIÁTRICA', 'blue',   'Z', 0, 'Observação Azul',     'emergencia'),
    ('UTI',                              'blue',   'U', 0, 'UTI 1',               'uti'),
    ('UTI',                              'yellow', 'U', 0, 'UTI 2',               'uti'),
    ('UTI',                              'green',  'U', 0, 'UTI 3',               'uti'),
    ('UTI',                              'purple', 'U', 0, 'UTI 4',               'uti'),
    ('ENFERMARIA',                       'blue',   'E', 0, 'Enfermaria 1',        'enfermaria'),
    ('ENFERMARIA',                       'yellow', 'E', 0, 'Enfermaria 2',        'enfermaria'),
    ('ENFERMARIA',                       'green',  'E', 0, 'Enfermaria 3',        'enfermaria'),
    ('ENFERMARIA',                       'purple', 'E', 0, 'Enfermaria 4',        'enfermaria');
$$;
