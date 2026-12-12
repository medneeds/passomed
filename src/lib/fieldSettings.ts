/**
 * Campos do leito que a gestão de cada unidade pode ligar ou desligar.
 *
 * A configuração é por unidade e por departamento (UE Adulto, UE Pediátrica,
 * UTI, Enfermaria) e guarda só o que foi DESLIGADO: campo novo nasce visível.
 * Desligar um campo só o esconde do mapa; o que já foi registrado continua
 * guardado e volta a aparecer se o campo for religado.
 */
import { isInpatientDepartment } from "@/utils/departments";


export interface FieldOption {
  key: string;
  label: string;
  hint?: string;
  /** Campo essencial: sempre visível. */
  locked?: boolean;
  /** Ainda não pode ser atribuído (fica oculto para todas as instituições). */
  unavailable?: string;
  /** Bloco em que a opção aparece na tela de configuração. */
  group?: string;
  /** Onde o campo aparece no cartão do paciente. */
  area?: "coluna" | "cabeçalho" | "expandido";
}

/** Funções comuns a todos os setores: registro e ações do cartão. */
const RECORD_FEATURES: FieldOption[] = [
  { key: "clinicalNotes", label: "Notas clínicas", hint: "Admissão, avaliação, evolução, intercorrência e complementar", group: "Registro clínico" },
  { key: "timeline", label: "Linha do tempo", hint: "Histórico do paciente e tempos de cada pendência", group: "Registro clínico" },
  { key: "itemStatus", label: "Pendente e concluído por item", hint: "Sinalização em pendências, plano e exames", group: "Registro clínico" },
  { key: "quickTemplates", label: "Atalhos de preenchimento", hint: "Hipóteses, comorbidades, exames e condutas frequentes", group: "Registro clínico" },
];
const ADMIN_FEATURES: FieldOption[] = [
  { key: "medicalRecord", label: "Número de prontuário", group: "Dados administrativos" },
  { key: "attendance", label: "Número de atendimento", group: "Dados administrativos" },
  { key: "insurance", label: "Convênio e plano", group: "Dados administrativos" },
];
const ACTION_FEATURES: FieldOption[] = [
  { key: "printCase", label: "Imprimir caso", group: "Ações do paciente" },
  { key: "reallocation", label: "Realocação e permuta de leito", group: "Ações do paciente" },
  { key: "movement", label: "Movimentação", hint: "Transferência interna, alta, transferência externa, evasão e óbito", group: "Ações do paciente" },
  { key: "documents", label: "Documentos e solicitações", hint: "Relatório, dieta, hemocomponentes, tomografias", group: "Ações do paciente" },
  { key: "sepsis", label: "Protocolo Sepse", group: "Ações do paciente" },
  { key: "emptyBed", label: "Esvaziar leito", group: "Ações do paciente" },
];
const COLUMNS = "Colunas do cartão";
const HEADER = "Cabeçalho do leito";

// Urgência e emergência (adulto e pediátrica): cinco colunas, PSM e permanência na emergência.
const EMERGENCY_FIELDS: FieldOption[] = [
  { key: "diagnoses", label: "Hipóteses | Diagnósticos", locked: true, area: "coluna", group: COLUMNS },
  { key: "medicalHistory", label: "Antecedentes | Comorbidades", area: "coluna", group: COLUMNS },
  { key: "relevantExams", label: "Exames Complementares", area: "coluna", group: COLUMNS },
  { key: "dailyConducts", label: "Plano Terapêutico", area: "coluna", group: COLUMNS },
  { key: "pendencies", label: "Programações | Pendências", area: "coluna", group: COLUMNS },
  { key: "stayTime", label: "Tempo de permanência na emergência", hint: "Contador desde a entrada (TPS)", area: "cabeçalho", group: HEADER },
  { key: "admissionDate", label: "Data de admissão na emergência", area: "cabeçalho", group: HEADER },
  { key: "psm", label: "Status do PSM", hint: "Aguardando, favorável, desfavorável e ir para, com solicitação de leito", area: "cabeçalho", group: HEADER },
  { key: "responsibility", label: "Responsabilidade médica", hint: "Quem responde pelo leito no plantão", area: "cabeçalho", group: HEADER },
  ...RECORD_FEATURES, ...ADMIN_FEATURES, ...ACTION_FEATURES,
];

const inpatientFields = (ward: boolean): FieldOption[] => [
  { key: "diagnoses", label: "Hipóteses | Diagnósticos", locked: true, area: "coluna", group: COLUMNS },
  { key: "medicalHistory", label: "Antecedentes | Comorbidades", area: "coluna", group: COLUMNS },
  { key: "relevantExams", label: "Exames Complementares", area: "coluna", group: COLUMNS },
  { key: "dailyConducts", label: "Plano Terapêutico", area: "coluna", group: COLUMNS },
  { key: "pendencies", label: "Programações | Pendências", area: "coluna", group: COLUMNS },
  { key: "stayTime", label: ward ? "Dias de internação" : "Dias de internação na UTI", hint: "Contador DIH", area: "cabeçalho", group: HEADER },
  { key: "admissionDate", label: ward ? "Data de admissão na enfermaria" : "Data de admissão na UTI", area: "cabeçalho", group: HEADER },
  { key: "dischargePrediction", label: "Previsão de alta", area: "cabeçalho", group: HEADER },
  { key: "devices", label: "Dispositivos", hint: "Tubo, cateteres, sondas", area: "expandido", group: "Cuidados da internação" },
  { key: "allergies", label: "Alergias", area: "expandido", group: "Cuidados da internação" },
  { key: "cultures", label: "Culturas | ATB", area: "expandido", group: "Cuidados da internação" },
  { key: "diet", label: "Dieta", area: "expandido", group: "Cuidados da internação" },
  { key: "originSector", label: "Setor de origem", area: "expandido", group: "Cuidados da internação" },
  { key: "specialties", label: "Especialidades envolvidas", area: "expandido", group: "Cuidados da internação" },
  ...RECORD_FEATURES, ...ACTION_FEATURES,
];
const UTI_FIELDS = inpatientFields(false);
const WARD_FIELDS = inpatientFields(true);

/** "Departamento" reservado: quais categorias de documentos a equipe da unidade enxerga. */
export const DOCUMENTS_SCOPE = "DOCUMENTOS";
export const DOCUMENT_CATALOG: FieldOption[] = [
  { key: "sepse", label: "Protocolo Sepse", hint: "Triagem e pacote da primeira hora" },
  { key: "protocolo-us", label: "Protocolo US" },
  { key: "controle-glicemico", label: "Controle glicêmico" },
  { key: "cuidados-paliativos", label: "Cuidados paliativos" },
  { key: "fluxo-paliativacao", label: "Fluxo de paliativação" },
  { key: "tomografias", label: "Tomografias", hint: "Questionários, termo e ficha" },
  { key: "opme", label: "Listas OPME", unavailable: "Os modelos atuais trazem dados de pacientes reais; aguardam versão em branco." },
  { key: "hemoderivados", label: "Hemoderivados" },
  { key: "regulacoes", label: "Regulações SUS" },
  { key: "alto-custo", label: "Alto custo", unavailable: "Os modelos atuais trazem dados de pacientes reais; aguardam versão em branco." },
  { key: "sadt", label: "SADT", unavailable: "A guia atual traz dados de paciente real; aguarda guia em branco." },
  { key: "priorizacao-cirurgica", label: "Priorização cirúrgica" },
];

/**
 * Setores da instituição. Existem quatro formatos de mapa; cada instituição liga os que tem,
 * dá o nome que usa e define os leitos. Guardado na mesma configuração da unidade:
 * SETORES = formatos desligados; SETORES_NOMES = "FORMATO=Nome usado na instituição".
 */
export const SECTORS_SCOPE = "SETORES";
export const SECTOR_NAMES_SCOPE = "SETORES_NOMES";
export const SECTOR_FORMATS: (FieldOption & { format: string; defaultName: string })[] = [
  { key: "URGÊNCIA E EMERGÊNCIA ADULTO", label: "Emergência adulto", defaultName: "UE ADULTO", format: "Cartão em cinco colunas, PSM e notas clínicas, em três áreas por gravidade." },
  { key: "URGÊNCIA E EMERGÊNCIA PEDIÁTRICA", label: "Emergência pediátrica", defaultName: "UE PEDIÁTRICA", format: "Mesmo formato da emergência adulto, com mapa e equipe próprios." },
  { key: "UTI", label: "UTI", defaultName: "UTI", format: "Leitos fixos em até quatro unidades, cartão completo de terapia intensiva." },
  { key: "ENFERMARIA", label: "Enfermaria", defaultName: "ENFERMARIA", format: "Leitos fixos em até quatro unidades, no formato de internação." },
];

/**
 * Subsetores (áreas) de cada setor: a emergência tem até três, UTI e enfermaria até quatro.
 * SUBSETORES = "FORMATO|área" desligadas; SUBSETORES_NOMES = "FORMATO|área=Nome".
 * As unidades 3 e 4 de UTI/enfermaria são opcionais: nascem desligadas e só valem quando a
 * instituição as liga, o que fica gravado como "+FORMATO|área" na mesma lista.
 */
export const SUBSECTORS_SCOPE = "SUBSETORES";
export const SUBSECTOR_NAMES_SCOPE = "SUBSETORES_NOMES";
// "outside" é a área sem leito fixo: pacientes em vigilância, aguardando alocação.
const UE_AREAS = { red: "Sala Vermelha", yellow: "Observação Amarela", blue: "Observação Azul", outside: "Fora das Alas" };
export const SUBSECTOR_DEFAULTS: Record<string, Record<string, string>> = {
  "URGÊNCIA E EMERGÊNCIA ADULTO": UE_AREAS,
  "URGÊNCIA E EMERGÊNCIA PEDIÁTRICA": UE_AREAS,
  UTI: { blue: "UTI 1", yellow: "UTI 2", green: "UTI 3", purple: "UTI 4", orange: "UTI 5" },
  ENFERMARIA: { blue: "Enfermaria 1", yellow: "Enfermaria 2", green: "Enfermaria 3", purple: "Enfermaria 4", orange: "Enfermaria 5" },
};
const OPTIONAL_SUBSECTORS = new Set(["UTI|green", "UTI|purple", "UTI|orange", "ENFERMARIA|green", "ENFERMARIA|purple", "ENFERMARIA|orange"]);
export const isOptionalSubsector = (department: string, sector: string) => OPTIONAL_SUBSECTORS.has(`${department}|${sector}`);
const subsectorKey = (department: string, sector: string) => `${department}|${sector}`;
const isKnownSubsector = (key: string) => {
  const [department, sector] = key.split("|");
  return !!SUBSECTOR_DEFAULTS[department]?.[sector];
};

/** Nome que a instituição deu à área, ou null quando usa o padrão. */
export function subsectorCustomName(settings: HiddenFieldsByDepartment, department: string | null | undefined, sector: string): string | null {
  if (!department) return null;
  const prefix = `${subsectorKey(department, sector)}=`;
  const entry = (settings[SUBSECTOR_NAMES_SCOPE] ?? []).find((item) => item.startsWith(prefix));
  return entry?.slice(prefix.length).trim() || null;
}
export function subsectorDisplayName(settings: HiddenFieldsByDepartment, department: string | null | undefined, sector: string): string {
  return subsectorCustomName(settings, department, sector) ?? SUBSECTOR_DEFAULTS[department ?? ""]?.[sector] ?? sector;
}
export function isSubsectorEnabled(settings: HiddenFieldsByDepartment, department: string | null | undefined, sector: string): boolean {
  const key = subsectorKey(department ?? "", sector);
  const list = settings[SUBSECTORS_SCOPE] ?? [];
  return OPTIONAL_SUBSECTORS.has(key) ? list.includes(`+${key}`) : !list.includes(key);
}
/** Lista de SUBSETORES depois de ligar ou desligar uma área. */
export function subsectorToggleList(current: string[], department: string, sector: string, on: boolean): string[] {
  const key = subsectorKey(department, sector);
  const entry = OPTIONAL_SUBSECTORS.has(key) ? `+${key}` : key;
  const without = current.filter((item) => item !== entry);
  // Área comum: fica na lista quando desligada. Área opcional: fica na lista quando ligada.
  return OPTIONAL_SUBSECTORS.has(key) === on ? [...without, entry] : without;
}
export function subsectorNameEntry(department: string, sector: string, name: string): string { return `${subsectorKey(department, sector)}=${name}`; }

/** Lê "FORMATO=Nome" e devolve o nome usado na instituição (ou o padrão). */
export function sectorDisplayName(settings: HiddenFieldsByDepartment, department: string | null | undefined): string {
  if (!department) return "";
  const entry = (settings[SECTOR_NAMES_SCOPE] ?? []).find((item) => item.startsWith(`${department}=`));
  const custom = entry?.slice(department.length + 1).trim();
  return custom || SECTOR_FORMATS.find((format) => format.key === department)?.defaultName || department;
}

export function isSectorEnabled(settings: HiddenFieldsByDepartment, department: string | null | undefined): boolean {
  return !!department && !(settings[SECTORS_SCOPE] ?? []).includes(department);
}

export function fieldCatalog(department: string | null | undefined): FieldOption[] {
  if (department === DOCUMENTS_SCOPE) return DOCUMENT_CATALOG;
  if (department === SECTORS_SCOPE) return SECTOR_FORMATS;
  if (department === "ENFERMARIA") return WARD_FIELDS;
  return isInpatientDepartment(department) ? UTI_FIELDS : EMERGENCY_FIELDS;
}

export type HiddenFieldsByDepartment = Record<string, string[]>;

/** Remove chaves desconhecidas ou travadas antes de salvar. */
export function sanitizeHiddenFields(department: string, hidden: string[]): string[] {
  if (department === SUBSECTORS_SCOPE) {
    const valid = (item: string) => item.startsWith("+") ? OPTIONAL_SUBSECTORS.has(item.slice(1)) : isKnownSubsector(item) && !OPTIONAL_SUBSECTORS.has(item);
    return Array.from(new Set(hidden.filter(valid))).sort();
  }
  if (department === SUBSECTOR_NAMES_SCOPE) {
    const byArea = new Map<string, string>();
    for (const item of hidden) {
      const cut = item.indexOf("=");
      const key = cut > 0 ? item.slice(0, cut) : "";
      const name = item.slice(cut + 1).trim().replace(/\s+/g, " ").slice(0, 40);
      const [dept, sector] = key.split("|");
      if (isKnownSubsector(key) && name && name.toLowerCase() !== SUBSECTOR_DEFAULTS[dept][sector].toLowerCase()) byArea.set(key, name);
    }
    return Array.from(byArea, ([key, name]) => `${key}=${name}`).sort();
  }
  if (department === SECTOR_NAMES_SCOPE) {
    const byFormat = new Map<string, string>();
    for (const item of hidden) {
      const format = SECTOR_FORMATS.find((option) => item.startsWith(`${option.key}=`));
      const name = format ? item.slice(format.key.length + 1).trim().replace(/\s+/g, " ").slice(0, 40) : "";
      if (format && name && name.toUpperCase() !== format.defaultName) byFormat.set(format.key, name);
    }
    return Array.from(byFormat, ([format, name]) => `${format}=${name}`).sort();
  }
  const allowed = new Set(fieldCatalog(department).filter((f) => !f.locked).map((f) => f.key));
  return Array.from(new Set(hidden.filter((key) => allowed.has(key)))).sort();
}

export function isFieldVisible(
  settings: HiddenFieldsByDepartment,
  department: string | null | undefined,
  key: string,
): boolean {
  if (!department) return true;
  const option = fieldCatalog(department).find((f) => f.key === key);
  if (option?.unavailable) return false;
  if (!option || option.locked) return true;
  return !(settings[department] ?? []).includes(key);
}
