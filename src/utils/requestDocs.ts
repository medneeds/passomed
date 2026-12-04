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
// Endereço e cidade vêm do cadastro da instituição quando existirem; a base não traz dados de nenhuma instituição.
const HOSPITAL = { address: "", city: "" };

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

// Mesmo padrão visual do "Relatório Médico" (PatientReportDialog): faixa azul com a logo da rede,
// barra de título, faixa do paciente, seções e rodapé com o endereço.
const PRINT_CSS = `
  @page { size: A4 portrait; margin: 14mm 13mm 14mm 13mm; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'Segoe UI', 'Helvetica Neue', Arial, sans-serif; color: #1a1a2e; background: #fff; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
  .page { width: 100%; margin: 0 auto; position: relative; }
  .header { background: linear-gradient(135deg, #002b80 0%, #013ba6 40%, #0152d4 100%); padding: 18px 36px 15px; display: flex; align-items: center; justify-content: center; position: relative; }
  .header::after { content: ''; position: absolute; bottom: 0; left: 0; right: 0; height: 4px; background: linear-gradient(90deg, #fbbf24, #f59e0b, #fbbf24); }
  .header img { height: 46px; filter: brightness(0) invert(1); }
  .title-bar { background: #f8fafc; border-bottom: 1px solid #e2e8f0; padding: 10px 36px; display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  .title-bar h1 { font-size: 10pt; font-weight: 700; color: #013ba6; text-transform: uppercase; letter-spacing: 2px; }
  .title-bar .hospital-name { font-size: 7.5pt; color: #64748b; font-weight: 500; white-space: nowrap; }
  .patient-strip { background: #eef2ff; border-bottom: 1px solid #ddd6fe; padding: 10px 36px; display: flex; align-items: center; gap: 18px; flex-wrap: wrap; }
  .patient-strip .field { display: flex; flex-direction: column; }
  .patient-strip .field-label { font-size: 5.5pt; color: #6b7280; text-transform: uppercase; letter-spacing: 1px; font-weight: 700; }
  .patient-strip .field-value { font-size: 8.5pt; color: #111827; font-weight: 600; margin-top: 1px; min-height: 11pt; }
  .patient-strip .divider { width: 1px; height: 24px; background: #c7d2fe; }
  .body-content { padding: 20px 36px 16px; font-size: 9.5pt; line-height: 1.65; color: #334155; position: relative; z-index: 1; }
  .section-title { font-size: 7pt; text-transform: uppercase; letter-spacing: 1.5px; font-weight: 800; color: #013ba6; margin: 16px 0 9px; padding-bottom: 5px; border-bottom: 1.5px solid #dbeafe; display: flex; align-items: center; gap: 6px; }
  .section-title:first-child { margin-top: 0; }
  .section-title::before { content: ''; width: 3px; height: 12px; background: #013ba6; border-radius: 2px; }
  .subject { font-size: 12pt; font-weight: 700; color: #0f172a; margin-bottom: 4px; }
  table { width: 100%; border-collapse: collapse; }
  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px 14px; }
  .grid .field-label { display: block; font-size: 5.5pt; color: #6b7280; text-transform: uppercase; letter-spacing: 1px; font-weight: 700; }
  .grid .field-value { display: block; font-size: 9pt; color: #111827; font-weight: 600; min-height: 12pt; border-bottom: 1px solid #e2e8f0; padding-bottom: 2px; }
  .grid .wide { grid-column: span 2; } .grid .full { grid-column: 1 / -1; }
  .box td, .box th { border: 1px solid #cbd5e1; padding: 5px 7px; font-size: 8.5pt; vertical-align: top; color: #111827; }
  .box th { background: #eef2ff; color: #013ba6; font-size: 6.5pt; text-transform: uppercase; letter-spacing: .8px; text-align: left; }
  .kinds { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px 8px; font-size: 8.5pt; color: #111827; }
  .kinds .on { font-weight: 700; color: #013ba6; }
  .just { border: 1px solid #cbd5e1; border-radius: 4px; min-height: 64px; padding: 8px; white-space: pre-wrap; color: #111827; }
  ol.opme { margin: 2px 0 0 0; padding: 0; list-style: none; counter-reset: i; columns: 1; }
  ol.opme li { counter-increment: i; display: flex; gap: 10px; padding: 5px 2px; border-bottom: 1px solid #e2e8f0; color: #111827; font-weight: 500; }
  ol.opme li::before { content: counter(i, decimal-leading-zero); color: #013ba6; font-weight: 700; font-size: 8pt; min-width: 18px; }
  .signature { margin: 44px auto 0; width: 60%; text-align: center; }
  .signature .line { border-top: 1px solid #334155; padding-top: 5px; font-size: 9pt; font-weight: 700; color: #111827; }
  .signature .crm { font-size: 8pt; color: #475569; }
  .signature .date { font-size: 8pt; color: #64748b; margin-bottom: 40px; }
  .watermark { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%) rotate(-25deg); opacity: 0.06; z-index: 0; pointer-events: none; }
  .watermark img { width: 320px; }
  .footer { position: fixed; bottom: 0; left: 0; right: 0; background: #fff; }
  .footer-accent { height: 2px; background: linear-gradient(90deg, #013ba6, #0152d4, #38bdf8, #0152d4, #013ba6); }
  .footer-content { padding: 8px 36px; display: flex; align-items: center; justify-content: space-between; }
  .footer-content .address { font-size: 6pt; color: #94a3b8; line-height: 1.4; max-width: 60%; }
  .footer-content .meta { font-size: 6pt; color: #94a3b8; text-align: right; line-height: 1.4; }
  .bar { display: flex; gap: 8px; justify-content: center; padding: 10px; background: #f1f5f9; border-bottom: 1px solid #cbd5e1; }
  .bar button { font: inherit; font-size: 10pt; padding: 6px 14px; border-radius: 8px; border: 1px solid #94a3b8; background: #fff; cursor: pointer; }
  @media print { .bar { display: none; } html, body { margin: 0 !important; padding: 0 !important; } .page { margin: 0; width: 100%; } }
  @media screen { .page { box-shadow: 0 8px 32px rgba(0,0,0,0.10); margin: 20px auto; border-radius: 3px; max-width: 210mm; min-height: 297mm; } }
`;

function strip(fields: [string, string][]): string {
  return `<div class="patient-strip">${fields
    .filter(([, v]) => v)
    .map(([l, v]) => `<div class="field"><span class="field-label">${escapeHtml(l)}</span><span class="field-value">${escapeHtml(v)}</span></div>`)
    .join('<div class="divider"></div>')}</div>`;
}

function pageShell(title: string, heading: string, stripFields: [string, string][], body: string): string {
  const logo = new URL(whitelabel.logos.networkFull, window.location.origin).href;
  const now = new Date();
  const stamp = `${now.toLocaleDateString("pt-BR")} às ${now.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>${PRINT_CSS}</style></head><body>
<div class="bar"><button onclick="window.print()">Imprimir</button><button onclick="window.close()">Fechar</button></div>
<div class="page">
  <div class="watermark"><img src="${escapeHtml(logo)}" alt="" /></div>
  <div class="header"><img src="${escapeHtml(logo)}" alt="" /></div>
  <div class="title-bar"><h1>${escapeHtml(heading)}</h1><span class="hospital-name">${escapeHtml(whitelabel.institution.hospitalName)}</span></div>
  ${strip([...stripFields, ["Emissão", stamp]])}
  <div class="body-content">${body}</div>
  <div class="footer"><div class="footer-accent"></div><div class="footer-content">
    <div class="address">${escapeHtml(whitelabel.institution.hospitalName)}${HOSPITAL.address ? `<br/>${escapeHtml(HOSPITAL.address)}` : ""}</div>
    <div class="meta">${escapeHtml(whitelabel.credits.footerText)}<br/>${escapeHtml(stamp)}</div>
  </div></div>
</div></body></html>`;
}

const patientStrip = (b: ReturnType<typeof patientBasics>): [string, string][] => [
  ["Paciente", b.nome], ["Idade", b.idade], ["Leito", b.leito], ["Atendimento", b.atendimento], ["Prontuário", b.prontuario],
];

const signature = (r: Requester) => `<div class="signature"><p class="date">${HOSPITAL.city ? `${escapeHtml(HOSPITAL.city)}, ` : ""}${escapeHtml(todayBr())}</p><div class="line">${escapeHtml(r.name.toUpperCase())}</div><p class="crm">Médico solicitante · CRM ${escapeHtml(r.crm)}</p></div>`;
const cell = (label: string, value: string, cls = "") => `<div class="${cls}"><span class="field-label">${escapeHtml(label)}</span><span class="field-value">${escapeHtml(value)}</span></div>`;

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
  const rows = form.rows.filter((r) => r.drug.trim());
  const urgency = { urgencia: "Urgência", eletivo: "Eletivo", intercorrencia: "Intercorrência" }[form.urgency];
  const body = `
<div class="section-title">Identificação</div>
<div class="grid">
  ${cell("Empresa", patient.insuranceCompany || "", "wide")}${cell("Plano", patient.insurancePlan || "", "wide")}
  ${cell("Tipo de tratamento", urgency)}${cell("Senha internação", form.password)}${cell("Médico solicitante", requester.name.toUpperCase())}${cell("CRM", requester.crm)}
  ${cell("Diagnóstico", form.diagnosis.toUpperCase(), "wide")}${cell("CID", form.cid.toUpperCase())}${cell("Exames", form.exams)}
</div>
<div class="section-title">Tratamento solicitado</div>
<div class="kinds">${TREATMENT_KINDS.map((k) => `<span class="${form.kind === k.key ? "on" : ""}">${form.kind === k.key ? "( X )" : "(&nbsp;&nbsp;&nbsp;)"} ${escapeHtml(k.label)}</span>`).join("")}</div>
<table class="box" style="margin-top:10px"><thead><tr><th>Medicamento</th><th>Dose</th><th>Fração</th><th>Dose total</th><th>Tempo de tratamento</th><th>Posologia</th></tr></thead><tbody>
${(rows.length ? rows : [{ drug: "", presentation: "", fraction: "", total: "", duration: "", schedule: "" }]).map((r) => `<tr><td><strong>${escapeHtml(r.drug.toUpperCase())}</strong>&nbsp;</td><td>${escapeHtml(r.presentation)}</td><td>${escapeHtml(r.fraction)}</td><td>${escapeHtml(r.total)}</td><td>${escapeHtml(r.duration)}</td><td>${escapeHtml(r.schedule)}</td></tr>`).join("")}
</tbody></table>
<div class="section-title">Justificativa</div>
<div class="just">${escapeHtml(form.justification)}</div>
${signature(requester)}`;
  return pageShell(`Alto custo · ${b.nome}`, "Protocolo de Solicitação de Tratamento", patientStrip(b), body);
}

export interface OpmeForm { procedure: string; items: string[]; note: string }

export function buildOpmeHtml(patient: Patient, requester: Requester, form: OpmeForm): string {
  const b = patientBasics(patient);
  const items = form.items.map((i) => i.trim()).filter(Boolean);
  const body = `
<div class="section-title">Procedimento solicitado</div>
<p class="subject">${escapeHtml(form.procedure.toUpperCase())}</p>
<div class="section-title">Lista de OPME · ${items.length} ${items.length === 1 ? "item" : "itens"}</div>
<ol class="opme">${items.map((i) => `<li>${escapeHtml(i.toUpperCase())}</li>`).join("")}</ol>
${form.note.trim() ? `<div class="section-title">Observação</div><p>${escapeHtml(form.note)}</p>` : ""}
${signature(requester)}`;
  return pageShell(`OPME · ${b.nome}`, "Relatório Médico · Pedido de OPME", patientStrip(b), body);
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
