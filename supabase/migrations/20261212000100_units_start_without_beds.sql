-- Unidade nova nasce sem leitos.
-- Antes, quem não tinha linha em sector_bed_capacities herdava um layout presumido
-- (7/6/6 na emergência, 10/10 na UTI), e a etapa "Setores e leitos" aparecia como feita
-- sem ninguém ter configurado nada.

-- 1) Quem já está em uso mantém exatamente o que vê hoje: grava o layout antigo
--    nas alas ainda sem linha, só para unidades com paciente ou com alguma ala já salva.
INSERT INTO public.sector_bed_capacities (hospital_unit_id, state_id, department, sector, bed_prefix, fixed_bed_count)
SELECT hu.id, hu.state_id, d.department, d.sector, d.bed_prefix, d.fixed_bed_count
FROM public.hospital_units hu
CROSS JOIN public.default_bed_layout() d
WHERE (EXISTS (SELECT 1 FROM public.patients p WHERE p.hospital_unit_id = hu.id)
    OR EXISTS (SELECT 1 FROM public.sector_bed_capacities c WHERE c.hospital_unit_id = hu.id))
ON CONFLICT (hospital_unit_id, state_id, department, sector) DO NOTHING;

-- 2) Daqui em diante, o layout padrão só lista setores e alas; a quantidade é sempre zero.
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

-- Conferência: unidades e total de leitos configurados
SELECT hu.name AS unidade, coalesce(sum(c.fixed_bed_count), 0) AS leitos_configurados
FROM public.hospital_units hu
LEFT JOIN public.sector_bed_capacities c ON c.hospital_unit_id = hu.id
GROUP BY hu.name ORDER BY hu.name;
