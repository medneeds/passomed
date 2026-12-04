import type { PsmState } from "@/utils/psmCycle";

/**
 * O status do PSM, o complemento e o número da solicitação de leito são guardados juntos na coluna
 * `psm_status` (texto livre), no formato "estado|complemento|sol=NÚMERO". Assim não é preciso coluna nova
 * e o conjunto acompanha o paciente. Quem lê recebe os três campos já separados.
 */
export interface PsmValue { psmStatus: PsmState | null; psmDetail: string | null; bedRequestNumber: string | null }

const STATES: PsmState[] = ["aguardando", "favoravel", "desfavoravel", "ir_para"];

export function decodePsm(raw: unknown): PsmValue {
  const parts = String(raw ?? "").split("|");
  const state = STATES.includes(parts[0] as PsmState) ? (parts[0] as PsmState) : null;
  let detail = "";
  let bedRequest = "";
  for (const part of parts.slice(1)) {
    if (part.startsWith("sol=")) bedRequest = part.slice(4).replace(/\D/g, "");
    else if (!detail) detail = part.trim();
  }
  return { psmStatus: state, psmDetail: state && detail ? detail : null, bedRequestNumber: state === "ir_para" && bedRequest ? bedRequest : null };
}

export function encodePsm(value: { psmStatus?: string | null; psmDetail?: string | null; bedRequestNumber?: string | null }): string | null {
  if (!value.psmStatus) return null;
  const detail = String(value.psmDetail ?? "").replace(/\|/g, "/").trim();
  const bedRequest = value.psmStatus === "ir_para" ? String(value.bedRequestNumber ?? "").replace(/\D/g, "") : "";
  return [value.psmStatus, detail, bedRequest ? `sol=${bedRequest}` : ""].join("|").replace(/\|+$/, "");
}

/** Opções do menu do PSM. */
export const PSM_OPTIONS: { group: string; state: PsmState; items: { label: string; detail: string; free?: boolean }[] }[] = [
  { group: "Aguardando resposta", state: "aguardando", items: [{ label: "Aguardando PSM", detail: "" }] },
  { group: "Favorável", state: "favoravel", items: [{ label: "Favorável", detail: "" }, { label: "Favorável · carência contratual", detail: "CARÊNCIA CONTRATUAL" }] },
  { group: "Desfavorável", state: "desfavoravel", items: [{ label: "Desfavorável", detail: "" }, { label: "Desfavorável · PEC 30 horas", detail: "PEC 30 HORAS" }, { label: "Desfavorável · com pendência…", detail: "", free: true }] },
  { group: "Tudo certo, aguardando transferência (ir para)", state: "ir_para", items: [
    { label: "Leito de UTI", detail: "LEITO DE UTI" }, { label: "Enfermaria", detail: "ENFERMARIA" }, { label: "IVV", detail: "IVV" },
    { label: "Hemodinâmica", detail: "HEMODINÂMICA" }, { label: "Centro cirúrgico", detail: "CENTRO CIRÚRGICO" },
  ] },
];

const BASE_LABEL: Record<PsmState, string> = { aguardando: "AGUARDANDO", favoravel: "FAVORÁVEL", desfavoravel: "DESFAVORÁVEL", ir_para: "IR PARA" };

/** Texto do selo: "FAVORÁVEL · CARÊNCIA CONTRATUAL", "IR PARA LEITO DE UTI". */
export function psmLabel(state: PsmState | null, detail?: string | null): string {
  if (!state) return "—";
  if (!detail) return BASE_LABEL[state];
  return state === "ir_para" ? `IR PARA ${detail}` : `${BASE_LABEL[state]} · ${detail}`;
}
