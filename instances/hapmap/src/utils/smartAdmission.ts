import { supabase } from "@/integrations/supabase/client";
import { imageFileToDataUrl } from "@/utils/recognizePatientAdminData";
import { parseItem } from "@/utils/itemStatus";

/** Colunas clínicas do leito que a admissão inteligente sabe preencher. */
export const CLINICAL_SECTIONS = [
  { key: "diagnoses", field: "diagnoses", label: "Hipóteses | Diagnósticos" },
  { key: "medicalHistory", field: "medicalHistory", label: "Antecedentes | Comorbidades" },
  { key: "relevantExams", field: "relevantExams", label: "Exames Complementares" },
  { key: "therapeuticPlan", field: "utiDailyConducts", label: "Plano Terapêutico" },
  { key: "pendencies", field: "pendencies", label: "Programações | Pendências" },
] as const;
export type ClinicalKey = (typeof CLINICAL_SECTIONS)[number]["key"];

export const ADMIN_KEYS = ["name", "birthDate", "medicalRecordNumber", "attendanceNumber"] as const;
export type AdminKey = (typeof ADMIN_KEYS)[number];

export interface AdmissionSuggestion {
  admin: Record<AdminKey, string | null>;
  clinical: Record<ClinicalKey, string[]>;
}

export const MAX_IMAGES = 6;
const MAX_TEXT = 60_000;
/** PDF com menos texto que isto por página é tratado como digitalizado (vira imagem). */
const MIN_TEXT_PER_PAGE = 80;

/**
 * Chave de comparação: ignora o marcador de status do item (◷/✓ com horário), acento,
 * pontuação e o "AGUARDA" inicial, para "AGUARDA TC DE TÓRAX" não repetir "TC DE TÓRAX".
 */
const normalize = (value: string) =>
  parseItem(value).text
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/^\s*AGUARD(?:ANDO|AR|A)\s+/, "")
    .replace(/[^A-Z0-9]+/g, "");

/** Acrescenta os itens novos ao que já existe no leito, sem repetir o que já está lá. */
export function mergeItems(existing: string[] | null | undefined, incoming: string[]): string[] {
  const out = [...(existing ?? [])];
  const seen = new Set(out.map(normalize));
  for (const raw of incoming) {
    const item = raw.replace(/\s+/g, " ").trim().toUpperCase();
    const key = normalize(item);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

/** Itens sugeridos que ainda não estão no leito. */
export const newItemsOnly = (existing: string[] | null | undefined, incoming: string[]) =>
  mergeItems(existing, incoming).slice((existing ?? []).length);

export const suggestionCount = (s: AdmissionSuggestion) =>
  ADMIN_KEYS.filter((k) => s.admin[k]).length + CLINICAL_SECTIONS.reduce((n, c) => n + s.clinical[c.key].length, 0);

export interface AdmissionAttachment {
  id: string;
  name: string;
  kind: "image" | "pdf" | "text";
  /** Texto extraído (PDF com texto, .txt). */
  text?: string;
  /** Imagens prontas para envio (print, foto, páginas de PDF digitalizado). */
  images?: string[];
  pages?: number;
}

const uid = () => Math.random().toString(36).slice(2, 10);

async function readPdf(file: File): Promise<Pick<AdmissionAttachment, "text" | "images" | "pages">> {
  const pdfjs: any = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const { default: workerUrl } = await import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const pages: number = pdf.numPages;
  const parts: string[] = [];
  for (let n = 1; n <= Math.min(pages, 30); n++) {
    const page = await pdf.getPage(n);
    const content = await page.getTextContent();
    let last: number | null = null;
    let line = "";
    for (const item of content.items as Array<{ str: string; transform: number[] }>) {
      const y = Math.round(item.transform[5]);
      if (last !== null && Math.abs(y - last) > 2) { parts.push(line.trim()); line = ""; }
      line += (line && !line.endsWith(" ") ? " " : "") + item.str;
      last = y;
    }
    if (line.trim()) parts.push(line.trim());
    parts.push("");
  }
  const text = parts.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  if (text.replace(/\s/g, "").length >= MIN_TEXT_PER_PAGE * Math.min(pages, 30)) return { text, pages };

  // PDF digitalizado: sem texto, vai como imagem das primeiras páginas.
  const images: string[] = [];
  for (let n = 1; n <= Math.min(pages, MAX_IMAGES); n++) {
    const page = await pdf.getPage(n);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: Math.min(2, 1600 / Math.max(base.width, base.height)) });
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) break;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport, canvas }).promise;
    images.push(canvas.toDataURL("image/jpeg", 0.82));
  }
  return { text: text || undefined, images, pages };
}

/** Lê um arquivo anexado (print, foto, PDF ou texto) e o deixa pronto para a IA. */
export async function readAttachment(file: File): Promise<AdmissionAttachment> {
  const name = file.name || "arquivo";
  if (file.size > 25 * 1024 * 1024) throw new Error(`${name}: arquivo muito grande (máx. 25 MB).`);
  if (file.type.startsWith("image/")) return { id: uid(), name, kind: "image", images: [await imageFileToDataUrl(file)] };
  if (file.type === "application/pdf" || /\.pdf$/i.test(name)) return { id: uid(), name, kind: "pdf", ...(await readPdf(file)) };
  if (file.type.startsWith("text/") || /\.(txt|md|csv|rtf)$/i.test(name)) return { id: uid(), name, kind: "text", text: (await file.text()).slice(0, MAX_TEXT) };
  throw new Error(`${name}: formato não aceito. Use print, foto, PDF ou texto.`);
}

const ADMISSION_FUNCTIONS = ["swift-handler", "extract-admission-data"] as const;
/** Endereço inexistente: 404, ou falha de rede (o 404 do servidor vem sem liberação para o navegador). */
const isMissingFunction = (error: unknown) =>
  (error as any)?.context?.status === 404 || (error as Error)?.name === "FunctionsFetchError";

/** Junta o texto colado e os anexos e pede à IA a sugestão de preenchimento. */
export async function suggestAdmission(input: { text: string; attachments: AdmissionAttachment[] }): Promise<AdmissionSuggestion> {
  const blocks = [input.text.trim(), ...input.attachments.filter((a) => a.text).map((a) => `--- ${a.name} ---\n${a.text}`)].filter(Boolean);
  const images = input.attachments.flatMap((a) => a.images ?? []).slice(0, MAX_IMAGES);
  const body = { text: blocks.join("\n\n").slice(0, MAX_TEXT) || null, images };
  // A função foi publicada no painel do Supabase com o endereço "swift-handler" (o nome exibido é
  // extract-admission-data, mas o endereço é fixado na criação). Tenta os dois, nessa ordem.
  let { data, error } = await supabase.functions.invoke(ADMISSION_FUNCTIONS[0], { body });
  if (error && isMissingFunction(error)) ({ data, error } = await supabase.functions.invoke(ADMISSION_FUNCTIONS[1], { body }));
  if (error) {
    let message = "Não foi possível organizar a admissão. Tente novamente.";
    // Sem mensagem própria da função, mostra o motivo técnico para o suporte localizar a causa.
    let detail = "";
    const context = (error as any).context;
    if (context && typeof context.status === "number") {
      try {
        const body = await context.clone().json();
        if (body?.error) message = body.error;
        else detail = [context.status, body?.code, body?.message ?? body?.msg].filter(Boolean).join(" · ");
      } catch {
        detail = String(context.status);
      }
      if (detail && context.status === 404) message = "A função de IA não foi encontrada neste servidor.";
      if (detail && context.status === 401) message = "O servidor recusou o acesso à função de IA.";
    } else {
      detail = (error as Error)?.name === "FunctionsFetchError" ? "sem resposta do servidor" : ((error as Error)?.message || "").slice(0, 120);
    }
    throw new Error(detail ? `${message} (${detail})` : message);
  }
  const list = (value: unknown) => (Array.isArray(value) ? value.filter((v): v is string => typeof v === "string" && !!v.trim()) : []);
  return {
    admin: {
      name: data?.patientName ?? null,
      birthDate: data?.birthDate ?? null,
      medicalRecordNumber: data?.medicalRecordNumber ?? null,
      attendanceNumber: data?.attendanceNumber ?? null,
    },
    clinical: {
      diagnoses: list(data?.diagnoses),
      medicalHistory: list(data?.medicalHistory),
      relevantExams: list(data?.relevantExams),
      therapeuticPlan: list(data?.therapeuticPlan),
      pendencies: list(data?.pendencies),
    },
  };
}
