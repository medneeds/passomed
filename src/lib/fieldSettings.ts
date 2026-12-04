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
  /** Onde o campo aparece no cartão do paciente. */
  area?: "coluna" | "cabeçalho" | "expandido";
}

// Urgência e emergência: as cinco colunas do cartão, o selo do PSM e as notas clínicas.
const EMERGENCY_FIELDS: FieldOption[] = [
  { key: "diagnoses", label: "Hipóteses | Diagnósticos", locked: true, area: "coluna" },
  { key: "medicalHistory", label: "Antecedentes | Comorbidades", hint: "Com atalhos das comorbidades mais comuns", area: "coluna" },
  { key: "relevantExams", label: "Exames", hint: "Solicitado e realizado por item", area: "coluna" },
  { key: "dailyConducts", label: "Plano Terapêutico", hint: "Pendente e feito por item", area: "coluna" },
  { key: "pendencies", label: "Programações | Pendências", hint: "Pendente e concluído, com tempos na linha do tempo", area: "coluna" },
  { key: "psm", label: "Status do PSM", hint: "Aguardando, favorável, desfavorável e ir para, com solicitação de leito", area: "cabeçalho" },
  { key: "clinicalNotes", label: "Notas clínicas", hint: "Admissão, avaliação, evolução, intercorrência e complementar", area: "expandido" },
];

const INPATIENT_FIELDS: FieldOption[] = [
  { key: "diagnoses", label: "Hipóteses | Diagnósticos", locked: true, area: "coluna" },
  { key: "medicalHistory", label: "Antecedentes | Comorbidades", area: "coluna" },
  { key: "dailyConducts", label: "Plano Terapêutico", area: "coluna" },
  { key: "pendencies", label: "Programações | Pendências", area: "coluna" },
  { key: "relevantExams", label: "Exames", area: "coluna" },
  { key: "dischargePrediction", label: "Previsão de alta", area: "cabeçalho" },
  { key: "devices", label: "Dispositivos", hint: "Tubo, cateteres, sondas", area: "expandido" },
  { key: "allergies", label: "Alergias", area: "expandido" },
  { key: "cultures", label: "Culturas | ATB", area: "expandido" },
  { key: "diet", label: "Dieta", area: "expandido" },
  { key: "originSector", label: "Setor de origem", area: "expandido" },
  { key: "specialties", label: "Especialidades envolvidas", area: "expandido" },
];

/** "Departamento" reservado: quais categorias de documentos a equipe da unidade enxerga. */
export const DOCUMENTS_SCOPE = "DOCUMENTOS";
export const DOCUMENT_CATALOG: FieldOption[] = [
  { key: "sepse", label: "Protocolo Sepse", hint: "Triagem e pacote da primeira hora" },
  { key: "protocolo-us", label: "Protocolo US" },
  { key: "controle-glicemico", label: "Controle glicêmico" },
  { key: "cuidados-paliativos", label: "Cuidados paliativos" },
  { key: "fluxo-paliativacao", label: "Fluxo de paliativação" },
  { key: "tomografias", label: "Tomografias", hint: "Questionários, termo e ficha" },
  { key: "opme", label: "Listas OPME" },
  { key: "hemoderivados", label: "Hemoderivados" },
  { key: "regulacoes", label: "Regulações SUS" },
  { key: "alto-custo", label: "Alto custo" },
  { key: "sadt", label: "SADT" },
  { key: "priorizacao-cirurgica", label: "Priorização cirúrgica" },
];

export function fieldCatalog(department: string | null | undefined): FieldOption[] {
  if (department === DOCUMENTS_SCOPE) return DOCUMENT_CATALOG;
  return isInpatientDepartment(department) ? INPATIENT_FIELDS : EMERGENCY_FIELDS;
}

export type HiddenFieldsByDepartment = Record<string, string[]>;

/** Remove chaves desconhecidas ou travadas antes de salvar. */
export function sanitizeHiddenFields(department: string, hidden: string[]): string[] {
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
  if (!option || option.locked) return true;
  return !(settings[department] ?? []).includes(key);
}
