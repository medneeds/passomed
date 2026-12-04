/**
 * Modelos de pedido com lista de OPME, extraídos dos modelos do hospital (só o procedimento e os materiais;
 * nenhum dado de paciente). O médico confere e ajusta a lista antes de imprimir.
 */
export interface OpmePreset { id: string; title: string; items: string[] }

export const OPME_PRESETS: OpmePreset[] = [
  {
    "id": "angiografia-cerebral",
    "title": "ANGIOGRAFIA CEREBRAL",
    "items": [
      "   AGULHA DE PUNÇÃO",
      "   INTRODUTOR 5F FEMORAL",
      "   CATETER SIMMONS E VERTEBRAL",
      "   FIO GUIA 0,035",
      "   CONTRASTE"
    ]
  },
  {
    "id": "angiografia",
    "title": "ANGIOGRAFIA DE MEMBRO INFERIOR",
    "items": [
      "   INTRODUTOR 5F",
      "   FIO GUIA HIDROFÍLICO 0,035",
      "   CATETER PIG 5F",
      "   CATETER IM 5F"
    ]
  },
  {
    "id": "atc-cate",
    "title": "CATETERISMO CORONARIANO + ATC",
    "items": [
      "   INTRODUTOR RADIAL 6F",
      "   INTRODUTOR FEMORAL 6F",
      "   FIO GUIA HIDROFÍLICO 0,35CM",
      "   FIO GUIA TEFLONADO 0,35CM",
      "   CATETER JL 3.5",
      "   CATETER JL 4.0",
      "   CATETER JR 3.5",
      "   CATETER JR 4.0",
      "   CATETER PIGTAIL 5F",
      "   CATETER ARI 5F",
      "   CATETER ALI 5F",
      "   GUIA 0,014",
      "   02 SERINGAS MANOMETRO",
      "   01 MANIFOLD",
      "   02 BALÕES",
      "   01 STENT",
      "   EXTENSOR DE PRESSÃO"
    ]
  },
  {
    "id": "bucomaxilo",
    "title": "OSTEOPLASTIA DE MANDÍBULA",
    "items": [
      "   5 PLACAS RETAS SISTEMA 2.0 PARA FIXAÇÃO DE CORPO E CONDILO",
      "OBSERVAÇÃO: TAMANHOS, FORMATOS E FUROS VARIADOS",
      "   01 BARRA DE ERICH",
      "   24 PARAFUSOS 2.0"
    ]
  },
  {
    "id": "cateterismo",
    "title": "CATETERISMO CORONARIANO",
    "items": [
      "   INTRODUTOR RADIAL 6F",
      "   INTRODUTOR FEMORAL 6F",
      "   FIO GUIA HIDROFÍLICO 0,35CM",
      "   FIO GUIA TEFLONADO 0,35CM",
      "   CATETER JL 3.5",
      "   CATETER JL 4.0",
      "   CATETER JR 3.5",
      "   CATETER JR 4.0",
      "   CATETER PIGTAIL 5F",
      "   CATETER ARI 5F",
      "   CATETER ALI 5F",
      "   02 SERINGAS MANOMETRO",
      "   01 MANIFOLD"
    ]
  },
  {
    "id": "cpre",
    "title": "CPRE",
    "items": [
      "   01 PAPILOTOMO TRIPLO LUMEN SCITECH",
      "   01 BAKET CPRE DIAMOND 200 CM SCITECH",
      "   01 CATETER – BALÃO EXTRATOR 13-15-18 SCITECH",
      "   01 FIO – GUIA HIDROFILICO 0,03X450CM"
    ]
  },
  {
    "id": "gastrostomia-endoscopica",
    "title": "GASTROSTOMIA ENDOSCOPICA",
    "items": [
      "   KIT PARA GASTROSTOMIA DENDOSCOPICA Nº20 (REF 173447)"
    ]
  },
  {
    "id": "hsd",
    "title": "TRATAMENTO CIRÚRGICO DE HSD",
    "items": [
      "   01 BROCA DE DRILL"
    ]
  },
  {
    "id": "implante-duplo-j",
    "title": "IMPLANTE DE CATÉTER DUPLO-J",
    "items": [
      "   FIO GUIA HIDROFÍLICO",
      "   DUPLO-J (TAMANHO ÚNICO)",
      "   ARCO CIRÚRGICO"
    ]
  },
  {
    "id": "implante-permcath",
    "title": "IMPLANTE DE PERMCATH",
    "items": [
      "   CATÉTER PERMANENTE DE HEMODIÁLISE 14,5 X 28 CM PERMCATH"
    ]
  },
  {
    "id": "osteotomias-alveolo-palatinas",
    "title": "OSTEOTOMIAS ALVEOLO PALATINAS",
    "items": [
      "   01 MICRODISSECTOR",
      "   01 HEMOSTÁTICO"
    ]
  },
  {
    "id": "puncao-guiada-tc",
    "title": "PUNÇÃO GUIADA POR TC",
    "items": [
      "   AGULHA DE BIÓPSIA SEMI-AUTOMÁTICA 18G"
    ]
  },
  {
    "id": "puncao-liquor",
    "title": "PUNÇÃO LOMBAR",
    "items": [
      "   02 AGULHAS DE RAQUIANESTESIA NÚMERO 22",
      "   01 AGULHA 13 X 4,5 (DE INSULINA)",
      "   01 AGULHA 40 X 12",
      "   01 SERINGA DE 5 ML",
      "   LIDOCAÍNA COM OU SEM VASOCONSTRITOR",
      "   GAZE",
      "   ÁLCOOL OU CLOREXIDINA ALCOOLICA",
      "   CAMPOS ESTÉREIS - 2 UNIDADES E UM FENESTRADO",
      "   02 FRASCOS PARA LÍQUOR (LABORATÓRIO)"
    ]
  },
  {
    "id": "revisao-dvp",
    "title": "REVISÃO DE DVP",
    "items": [
      "   1 BROCA DE DRILL",
      "   1 DVP MÉDIA PRESSÃO"
    ]
  },
  {
    "id": "trombectomia-mecanica",
    "title": "TROMBECTOMIA MECÂNICA PARA AVEi",
    "items": [
      "   INTRODUTOR 8F FEMORAL",
      "   FIO GUIA 0,035 260 CM",
      "   CATETER ANGIOGRÁFICO DE ACESSO DISTAL",
      "   BAINHA LONGA 6F 6X90",
      "   CATETER DE ASPIRAÇÃO REACT",
      "   CATETER SIMMONS 5F -NEURON SELECT – 125CM",
      "   SISTEMA DE ACESSO DISTAL PHENOM PLUS OU NAVIEN",
      "   STENT RETRIEVER SOLITAIRE X",
      "   ANGIOSEAL 8F",
      "   MICROCATETER PARA STENT PHENOM 27",
      "   MICROGUIA 0,14 2UNIDADE",
      "   BALÃO INTRACRANIANO 3X7"
    ]
  }
];

/**
 * Medicações de alto custo mais pedidas: só o nome, a apresentação e o tipo de tratamento.
 * Dose, fração, dose total e tempo ficam em branco de propósito — quem define é o médico, caso a caso.
 */
export type TreatmentKind = "quimioterapia" | "pulsoterapia" | "antibioticoterapia" | "neutropenia" | "anticoagulante" | "enteral" | "parenteral" | "outros";

export const TREATMENT_KINDS: { key: TreatmentKind; label: string }[] = [
  { key: "quimioterapia", label: "QUIMIOTERAPIA" },
  { key: "pulsoterapia", label: "PULSOTERAPIA" },
  { key: "antibioticoterapia", label: "ANTIBIOTICOTERAPIA" },
  { key: "neutropenia", label: "NEUTROPENIA FEBRIL" },
  { key: "anticoagulante", label: "ANTI-COAGULANTE" },
  { key: "enteral", label: "NUTRIÇÃO ENTERAL" },
  { key: "parenteral", label: "NUTRIÇÃO PARENTERAL" },
  { key: "outros", label: "OUTROS" },
];

export interface HighCostPreset { id: string; label: string; drug: string; presentation: string; kind: TreatmentKind }

export const HIGH_COST_PRESETS: HighCostPreset[] = [
  { id: "alteplase", label: "Alteplase", drug: "ALTEPLASE", presentation: "50 MG/50 ML", kind: "outros" },
  { id: "ciclofosfamida", label: "Ciclofosfamida", drug: "CICLOFOSFAMIDA", presentation: "1000 MG/AMP", kind: "pulsoterapia" },
  { id: "ertapenem", label: "Ertapenem", drug: "ERTAPENEM", presentation: "1 G/FR", kind: "antibioticoterapia" },
  { id: "filgrastim", label: "Filgrastim", drug: "FILGRASTIM", presentation: "300 MCG/ML", kind: "neutropenia" },
  { id: "imunoglobulina", label: "Imunoglobulina humana", drug: "IMUNOGLOBULINA HUMANA", presentation: "5 G/100 ML", kind: "outros" },
  { id: "micafungina", label: "Micafungina", drug: "MICAFUNGINA", presentation: "", kind: "antibioticoterapia" },
  { id: "eltrombopague", label: "Eltrombopague", drug: "ELTROMBOPAGUE OLAMINA", presentation: "25 MG/CP", kind: "outros" },
  { id: "teicoplanina", label: "Teicoplanina", drug: "TEICOPLANINA", presentation: "200 MG/FR", kind: "antibioticoterapia" },
  { id: "terlipressina", label: "Terlipressina", drug: "TERLIPRESSINA", presentation: "1 MG/5 ML", kind: "outros" },
];
