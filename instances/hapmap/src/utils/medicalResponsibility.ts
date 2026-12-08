import type { MedicalResponsibility, PatientCategory } from "@/types/patient";

/** Atribuições que podem acompanhar o paciente na emergência; mais de uma pode valer ao mesmo tempo. */
export const RESPONSIBILITY_ROLES = [
  { id: "porta", label: "Porta", hint: "Consultório", short: "PRT" },
  { id: "lider", label: "Líder", hint: "Caso inteiro", short: "LDR" },
  { id: "cirurgiao_geral", label: "Cirurgia geral", hint: "Cirurgião", short: "CIR" },
  { id: "traumatologista", label: "Ortopedia", hint: "Traumatologista", short: "ORTOP" },
  { id: "obstetra", label: "Obstetrícia", hint: "Obstetra", short: "OBS" },
] as const;
export type ResponsibilityRole = (typeof RESPONSIBILITY_ROLES)[number]["id"];

const ROLE_IDS = RESPONSIBILITY_ROLES.map((r) => r.id) as readonly string[];
const SHORT: Record<string, string> = Object.fromEntries(RESPONSIBILITY_ROLES.map((r) => [r.id, r.short]));

export interface ResponsibilityDraft {
  roles: ResponsibilityRole[];
  /** Outras especialidades em acompanhamento, em texto livre (ex.: "Nefro, Cardio"). */
  other: string;
  office: string;
  doctors: string;
  leaders: string;
}

/** Lê o registro salvo (um tipo único ou "conjunto") como lista de atribuições marcadas. */
export function readResponsibility(value?: MedicalResponsibility | null): ResponsibilityDraft {
  const raw = value?.type === "conjunto" ? value.conjuntoWith ?? [] : value?.type ? [value.type] : [];
  return {
    roles: RESPONSIBILITY_ROLES.map((r) => r.id).filter((id) => raw.includes(id)),
    other: value?.conjuntoFreeText ?? "",
    office: value?.officeNumber ?? "",
    doctors: value?.portaNames ?? "",
    leaders: value?.leaderNames ?? "",
  };
}

const others = (text: string) => text.split(/[,;+/]/).map((t) => t.trim()).filter(Boolean);

/**
 * Monta o registro no formato já usado pelo banco: nenhuma atribuição → sem tipo; uma só → o próprio
 * tipo; duas ou mais (ou especialidade em texto livre) → "conjunto" com a lista.
 */
export function buildResponsibility(draft: ResponsibilityDraft): MedicalResponsibility {
  const roles = RESPONSIBILITY_ROLES.map((r) => r.id).filter((id) => draft.roles.includes(id));
  const other = others(draft.other).join(", ");
  if (roles.length === 0 && !other) return { type: null };
  const hasLeader = roles.includes("lider");
  const hasDesk = roles.some((r) => r !== "lider") || !!other;
  const shared = {
    officeNumber: hasDesk && draft.office.trim() ? draft.office.trim() : undefined,
    portaNames: hasDesk && draft.doctors.trim() ? draft.doctors.trim() : undefined,
    leaderNames: hasLeader && draft.leaders.trim() ? draft.leaders.trim() : undefined,
  };
  if (roles.length === 1 && !other) return { type: roles[0], ...shared };
  return { type: "conjunto", conjuntoWith: roles, conjuntoFreeText: other || undefined, ...shared };
}

/** Siglas mostradas ao lado do leito (ex.: ["PRT", "CIR", "NEFRO"]). */
export function responsibilityLabels(value?: MedicalResponsibility | null): string[] {
  if (!value?.type) return [];
  const draft = readResponsibility(value);
  const labels = [
    ...draft.roles.map((r) => SHORT[r]),
    ...others(draft.other).map((t) => t.toUpperCase().slice(0, 6)),
  ];
  // Registro antigo com tipo fora da lista: mostra o que estiver gravado.
  if (labels.length === 0) return [value.type === "conjunto" ? "CONJUNTO" : ROLE_IDS.includes(value.type) ? SHORT[value.type] : value.type.toUpperCase()];
  return labels;
}

/** Categoria sugerida pelo tipo de acompanhamento, só quando o paciente ainda não tem uma. */
export function suggestedCategory(value: MedicalResponsibility): PatientCategory {
  const roles = readResponsibility(value).roles;
  if (roles.includes("obstetra")) return "clinica_medica";
  if (roles.includes("traumatologista") || roles.includes("cirurgiao_geral")) return "cirurgico";
  return null;
}

export const sameResponsibility = (a?: MedicalResponsibility | null, b?: MedicalResponsibility | null) =>
  JSON.stringify(buildResponsibility(readResponsibility(a))) === JSON.stringify(buildResponsibility(readResponsibility(b)));
