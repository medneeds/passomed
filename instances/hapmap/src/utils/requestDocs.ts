import { PDFDocument, StandardFonts } from "pdf-lib";
import type { Patient } from "@/types/patient";
import { whitelabel } from "@/config/whitelabel";
import { getPatientAgeDisplay } from "@/utils/ageDisplay";
import { escapeHtml } from "@/utils/escapeHtml";
import { drawSpot, type DocLayout } from "@/utils/pdfOverlay";
import { TREATMENT_KINDS, type TreatmentKind } from "@/data/requestTemplates";
import layout from "./tcLayout.json";

/**
 * Documentos e solicitações do paciente.
 * - Tomografias: os valores são escritos por cima dos formulários originais (public/documents/tomografias),
 *   nas posições de `tcLayout.json`; os originais nunca são alterados.
 * - Alto custo e OPME: os modelos do hospital estavam preenchidos com dados de outros pacientes, então o
 *   documento é montado aqui com a mesma estrutura, só com os dados deste paciente.
 */

/** Dados do cabeçalho, como constam nos modelos do próprio hospital. */
const HOSPITAL = {
  address: "Rua Armando Vieira da Silva s/n · Bairro de Fátima · São Luís – MA · CEP 65030-130 · (98) 3223-8700",
  city: "SÃO LUÍS – MARANHÃO",
};

export interface Requester { name: string; crm: string }

export const TC_DOCS: { key: string; title: string; group: "Questionário" | "Termo e ficha" }[] = [
  { key: "q_cranio", title: "Crânio", group: "Questionário" },
  { key: "q_cabeca_e_pescoco", title: "Cabeça e pescoço", group: "Questionário" },
  { key: "q_torax", title: "Tórax", group: "Questionário" },
  { key: "q_abdome_pelve", title: "Abdome e pelve", group: "Questionário" },
  { key: "q_coluna", title: "Coluna", group: "Questionário" },
  { key: "q_membros", title: "Membros", group: "Questionário" },
  { key: "q_angios", title: "Angiotomografias", group: "Questionário" },
  { key: "q_cardiovascular", title: "Cardiovascular", group: "Questionário" },
  { key: "termo_tc", title: "Termo de consentimento (contraste)", group: "Termo e ficha" },
  { key: "ficha_tc", title: "Ficha de acompanhamento", group: "Termo e ficha" },
];

export const todayBr = (d = new Date()) => d.toLocaleDateString("pt-BR");

export function patientBasics(patient: Patient) {
  return {
    nome: (patient.name || "").toUpperCase(),
    nascimento: patient.birthDate || "",
    idade: getPatientAgeDisplay(patient),
    atendimento: patient.attendanceNumber || "",
    prontuario: patient.medicalRecordNumber || "",
    leito: patient.bedNumber || "",
    convenio: [patient.insuranceCompany, patient.insurancePlan].filter(Boolean).join(" · "),
  };
}

export interface TcExtra { motivo: string; sexo: string; peso: string; dataProcedimento: string }

export function buildTcValues(patient: Patient, extra: TcExtra): Record<string, string> {
  return { ...patientBasics(patient), ...extra };
}

/** Um PDF com os formulários escolhidos, na ordem da lista, já preenchidos. */
export async function generateTcPdf(keys: string[], values: Record<string, string>): Promise<Uint8Array> {
  const out = await PDFDocument.create();
  const regular = await out.embedFont(StandardFonts.Helvetica);
  const bold = await out.embedFont(StandardFonts.HelveticaBold);
  const docs = layout as unknown as Record<string, DocLayout>;
  for (const { key } of TC_DOCS) {
    if (!keys.includes(key)) continue;
    const doc = docs[key];
    const res = await fetch(`/documents/tomografias/${doc.file}`);
    if (!res.ok) throw new Error(`Não foi possível abrir o formulário ${doc.file}.`);
    const src = await PDFDocument.load(await res.arrayBuffer());
    const pages = await out.copyPages(src, src.getPageIndices());
    pages.forEach((p) => out.addPage(p));
    for (const [field, spot] of Object.entries(doc.fields)) {
      const value = values[field];
      if (value) drawSpot(pages[spot.page], spot, value, regular, bold, doc.size);
    }
  }
  out.setTitle("Tomografia · formulários");
  return out.save();
}

// ---------- Documentos montados (alto custo e OPME) ----------

const PRINT_CSS = `
  @page { size: A4; margin: 16mm 16mm 18mm; }
  * { box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; font-size: 11pt; color: #000; margin: 0; }
  .head { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 14px; }
  .head img { max-height: 46px; max-width: 200px; }
  .head .addr { text-align: right; font-size: 9pt; line-height: 1.35; }
  h1 { font-size: 13pt; text-align: center; margin: 12px 0 14px; letter-spacing: .3px; }
  h2 { font-size: 11pt; text-align: center; margin: 14px 0 6px; }
  table { width: 100%; border-collapse: collapse; }
  .f td { padding: 3px 4px; vertical-align: top; }
  .f td.l { font-weight: bold; white-space: nowrap; width: 1%; }
  .box td, .box th { border: 1px solid #000; padding: 4px 6px; font-size: 10pt; vertical-align: top; }
  .box th { background: #eee; }
  .kinds { display: grid; grid-template-columns: repeat(4, 1fr); gap: 3px 8px; font-size: 10pt; margin: 4px 0 10px; }
  .just { border: 1px solid #000; min-height: 70px; padding: 6px; white-space: pre-wrap; font-size: 10.5pt; }
  .city { text-align: center; margin-top: 22px; }
  .sign { margin: 48px auto 0; width: 62%; border-top: 1px solid #000; text-align: center; padding-top: 4px; font-size: 10.5pt; }
  ul.opme { margin: 6px 0 0 18px; padding: 0; line-height: 1.7; }
  .bar { display: flex; gap: 8px; justify-content: center; padding: 10px; background: #f1f5f9; border-bottom: 1px solid #cbd5e1; }
  .bar button { font: inherit; padding: 6px 14px; border-radius: 8px; border: 1px solid #94a3b8; background: #fff; cursor: pointer; }
  @media print { .bar { display: none; } }
`;

function pageShell(title: string, body: string): string {
  const logo = new URL(whitelabel.logos.networkFull, window.location.origin).href;
  const inst = whitelabel.institution;
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>${PRINT_CSS}</style></head><body>
<div class="bar"><button onclick="window.print()">Imprimir</button><button onclick="window.close()">Fechar</button></div>
<div style="padding:0 2mm">
<div class="head"><img src="${escapeHtml(logo)}" alt=""><div class="addr"><strong>${escapeHtml(inst.hospitalName)}</strong><br>${escapeHtml(HOSPITAL.address)}</div></div>
${body}
</div></body></html>`;
}

const cityLine = () => `<p class="city">${escapeHtml(HOSPITAL.city)}<br>${escapeHtml(todayBr())}</p>`;
const signature = (r: Requester) => `<div class="sign">${escapeHtml(r.name.toUpperCase())}<br>CRM ${escapeHtml(r.crm)}</div>`;

export interface HighCostRow { drug: string; presentation: string; fraction: string; total: string; duration: string; schedule: string }
export interface HighCostForm {
  urgency: "urgencia" | "eletivo" | "intercorrencia";
  kind: TreatmentKind | "";
  diagnosis: string; cid: string; exams: string; password: string;
  rows: HighCostRow[];
  justification: string;
}

export function buildHighCostHtml(patient: Patient, requester: Requester, form: HighCostForm): string {
  const b = patientBasics(patient);
  const mark = (on: boolean) => (on ? "( X )" : "(&nbsp;&nbsp;)");
  const rows = form.rows.filter((r) => r.drug.trim());
  const body = `
<h1>PROTOCOLO DE SOLICITAÇÃO DE TRATAMENTO</h1>
<table class="f">
<tr><td class="l">NOME:</td><td>${escapeHtml(b.nome)}</td><td class="l">ATENDIMENTO:</td><td>${escapeHtml(b.atendimento)}</td></tr>
<tr><td class="l">EMPRESA:</td><td>${escapeHtml(patient.insuranceCompany || "")}</td><td class="l">PRONTUÁRIO:</td><td>${escapeHtml(b.prontuario)}</td></tr>
<tr><td class="l">PLANO:</td><td>${escapeHtml(patient.insurancePlan || "")}</td><td class="l">LEITO:</td><td>${escapeHtml(b.leito)}</td></tr>
<tr><td class="l">TIPO DE TRATAMENTO:</td><td colspan="3">URGÊNCIA ${mark(form.urgency === "urgencia")} &nbsp; ELETIVO ${mark(form.urgency === "eletivo")} &nbsp; INTERCORRÊNCIA ${mark(form.urgency === "intercorrencia")}</td></tr>
<tr><td class="l">SENHA INTERNAÇÃO:</td><td colspan="3">${escapeHtml(form.password)}</td></tr>
<tr><td class="l">HOSPITAL:</td><td colspan="3">${escapeHtml(whitelabel.institution.hospitalName.toUpperCase())}</td></tr>
<tr><td class="l">MÉDICO SOLICITANTE:</td><td>${escapeHtml(requester.name.toUpperCase())}</td><td class="l">CRM:</td><td>${escapeHtml(requester.crm)}</td></tr>
<tr><td class="l">DIAGNÓSTICO:</td><td>${escapeHtml(form.diagnosis.toUpperCase())}</td><td class="l">CID:</td><td>${escapeHtml(form.cid.toUpperCase())}</td></tr>
<tr><td class="l">EXAMES:</td><td colspan="3">${escapeHtml(form.exams)}</td></tr>
</table>
<h2>TRATAMENTO SOLICITADO</h2>
<div class="kinds">${TREATMENT_KINDS.map((k) => `<span>${mark(form.kind === k.key)} ${escapeHtml(k.label)}</span>`).join("")}</div>
<table class="box"><thead><tr><th>MEDICAMENTOS</th><th>DOSE</th><th>FRAÇÃO</th><th>DOSE TOTAL</th><th>TEMPO DE TRATAMENTO</th><th>POSOLOGIA</th></tr></thead><tbody>
${(rows.length ? rows : [{ drug: "", presentation: "", fraction: "", total: "", duration: "", schedule: "" }]).map((r) => `<tr><td>${escapeHtml(r.drug.toUpperCase())}&nbsp;</td><td>${escapeHtml(r.presentation)}</td><td>${escapeHtml(r.fraction)}</td><td>${escapeHtml(r.total)}</td><td>${escapeHtml(r.duration)}</td><td>${escapeHtml(r.schedule)}</td></tr>`).join("")}
</tbody></table>
<p style="margin:12px 0 4px"><strong>Justificativa:</strong></p>
<div class="just">${escapeHtml(form.justification)}</div>
${cityLine()}${signature(requester)}`;
  return pageShell(`Alto custo · ${b.nome}`, body);
}

export interface OpmeForm { procedure: string; items: string[]; note: string }

export function buildOpmeHtml(patient: Patient, requester: Requester, form: OpmeForm): string {
  const b = patientBasics(patient);
  const items = form.items.map((i) => i.trim()).filter(Boolean);
  const body = `
<h1>RELATÓRIO MÉDICO</h1>
<h2>PEDIDO DE ${escapeHtml(form.procedure.toUpperCase())}</h2>
<table class="f" style="margin-top:14px">
<tr><td class="l">NOME:</td><td>${escapeHtml(b.nome)}${b.idade ? `, ${escapeHtml(b.idade)}` : ""}</td></tr>
<tr><td class="l">ATENDIMENTO:</td><td>${escapeHtml(b.atendimento)}${b.prontuario ? ` &nbsp;·&nbsp; <strong>PRONTUÁRIO:</strong> ${escapeHtml(b.prontuario)}` : ""}${b.leito ? ` &nbsp;·&nbsp; <strong>LEITO:</strong> ${escapeHtml(b.leito)}` : ""}</td></tr>
</table>
<p style="margin:16px 0 0"><strong>LISTA DE OPME:</strong></p>
<ul class="opme">${items.map((i) => `<li>${escapeHtml(i.toUpperCase())}</li>`).join("")}</ul>
${form.note.trim() ? `<p style="margin-top:14px"><strong>OBSERVAÇÃO:</strong> ${escapeHtml(form.note)}</p>` : ""}
${cityLine()}${signature(requester)}`;
  return pageShell(`OPME · ${b.nome}`, body);
}

/** Abre a janela já no clique (para o navegador não bloquear) e escreve o documento nela. */
export function openPrintWindow(): Window | null {
  const w = window.open("", "_blank");
  if (w) w.document.write("<!doctype html><title>Gerando documento…</title><p style='font-family:Arial;padding:24px'>Gerando documento…</p>");
  return w;
}
export function writePrintHtml(w: Window, html: string) {
  w.document.open();
  w.document.write(html);
  w.document.close();
}
