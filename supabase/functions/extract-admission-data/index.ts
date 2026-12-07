// Admissão inteligente: a partir de texto desorganizado, prints ou páginas de PDF, devolve os
// dados administrativos (nome, nascimento, prontuário, atendimento) e a história clínica já
// separada nas colunas do leito (hipóteses, antecedentes, exames, plano e pendências).
// É sempre uma SUGESTÃO: o médico revisa e confirma na tela antes de qualquer gravação.
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";
import { createOpenAI } from "npm:@ai-sdk/openai@4";
import { NoObjectGeneratedError, Output, streamText } from "npm:ai@7";
import { z } from "npm:zod@4";

import {
  createLovableAiGatewayRunIdFetch,
  getLovableAiGatewayRunId,
} from "../_shared/run-id.ts";

const GATEWAY_URL = "https://ai.gateway.lovable.dev/v1";
const MODEL = "openai/gpt-6-astra";

const MAX_TEXT = 60_000;
const MAX_IMAGE_CHARS = 4_000_000; // ~3 MB em base64 por imagem
const MAX_IMAGES = 6;
const MAX_ITEMS = 25;
const MAX_ITEM_CHARS = 220;

const BodySchema = z.object({
  text: z.string().max(MAX_TEXT).optional().nullable(),
  images: z
    .array(z.string().max(MAX_IMAGE_CHARS).regex(/^data:image\/(png|jpe?g|webp|gif);base64,/i, "Imagem inválida"))
    .max(MAX_IMAGES)
    .optional()
    .nullable(),
});

const ResultSchema = z.object({
  patientName: z.string().nullable(),
  birthDate: z.string().nullable(),
  medicalRecordNumber: z.string().nullable(),
  attendanceNumber: z.string().nullable(),
  diagnoses: z.array(z.string()),
  medicalHistory: z.array(z.string()),
  relevantExams: z.array(z.string()),
  therapeuticPlan: z.array(z.string()),
  pendencies: z.array(z.string()),
});

const INSTRUCTIONS = `Você organiza a admissão de um paciente para o mapa de leitos de um hospital brasileiro. Recebe texto desorganizado (evolução, admissão, passagem de plantão, resumo de alta, laudos) e/ou prints e páginas de documentos. Devolve os dados separados nos campos abaixo, para o médico revisar.

REGRA CENTRAL: use SOMENTE o que está escrito no material. Não invente, não complete com conhecimento médico, não sugira conduta, exame ou diagnóstico que o texto não traz. Campo sem informação: null (dados administrativos) ou lista vazia.

DADOS ADMINISTRATIVOS
- patientName: nome completo do PACIENTE (rótulos: "Paciente", "Nome", "Beneficiário"). Nunca o nome da mãe, do responsável, do acompanhante ou do médico.
- birthDate: data de nascimento, DD/MM/AAAA (rótulos: "Data de Nascimento", "Dt. Nasc.", "DN"). Não confunda com data de admissão ou atendimento.
- medicalRecordNumber: número do prontuário (rótulos: "Prontuário", "Pront.", "Registro").
- attendanceNumber: número do atendimento (rótulos: "Atendimento", "Atend.", "Conta").

HISTÓRIA CLÍNICA (listas; um item por linha, curto, em MAIÚSCULAS, sem numeração, sem ponto final)
- diagnoses: hipóteses e diagnósticos do caso ATUAL, como o texto os apresenta (ex.: "HD", "Hipótese", "Impressão", "Diagnóstico", ou o problema que motivou a internação). Do mais importante para o menos. Um diagnóstico por item; pode trazer o qualificador que o texto dá (ex.: "PNEUMONIA COMUNITÁRIA · CURB-65 2").
- medicalHistory: antecedentes e comorbidades prévias (HAS, DM2, DRC, AVC prévio, cirurgias, tabagismo, etilismo), alergias ("ALERGIA A DIPIRONA") e medicações de uso contínuo quando citadas ("USO CONTÍNUO: LOSARTANA 50MG 12/12H"). Um por item.
- relevantExams: exames relevantes para o caso: resultados ALTERADOS e exames de imagem/laudos com achado, com valor e data quando o texto informa (ex.: "CR 2,8 (07/12)", "TC CRÂNIO 06/12: SEM SANGRAMENTO"). Agrupe laboratórios normais em um único item só se o texto os destaca. Não liste exame apenas solicitado aqui.
- therapeuticPlan: o que foi INSTITUÍDO ou está em curso: antibiótico com dia de início ou D quando houver, drogas vasoativas, suporte ventilatório, dieta, profilaxias, hidratação, medidas (ex.: "CEFTRIAXONA 2G/DIA D2", "NORADRENALINA 0,1 MCG/KG/MIN", "CNAF 40L 40%").
- pendencies: programações e pendências: tudo que está aguardando, solicitado ou agendado (ex.: "AGUARDA TC DE TÓRAX", "AGUARDA PARECER DA CARDIOLOGIA", "COLHER HEMOCULTURAS", "AGUARDA VAGA DE UTI", "REAVALIAR LACTATO 6H").

Cada informação entra em UM campo só. Se houver mais de um paciente no material, considere apenas o principal. Abreviações médicas usuais são bem-vindas. No máximo 25 itens por lista.`;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function normalizeDate(value: string | null): string | null {
  if (!value) return null;
  const v = value.trim();
  let m = v.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/);
  if (m) {
    let [, d, mo, y] = m;
    if (y.length === 2) {
      const yy = Number(y);
      const current = new Date().getFullYear() % 100;
      y = String(yy > current ? 1900 + yy : 2000 + yy);
    }
    const day = Number(d), month = Number(mo), year = Number(y);
    if (day < 1 || day > 31 || month < 1 || month > 12 || year < 1900 || year > new Date().getFullYear()) return null;
    return `${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}/${year}`;
  }
  m = v.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return normalizeDate(`${m[3]}/${m[2]}/${m[1]}`);
  return null;
}

function cleanName(value: string | null): string | null {
  if (!value) return null;
  const v = value
    .replace(/^(nome( do paciente)?|paciente|benefici[aá]rio)\s*[:#-]?\s*/i, "")
    .replace(/[^\p{L}\s'.-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (v.length < 3 || v.length > 120) return null;
  return v.toUpperCase();
}

function cleanId(value: string | null): string | null {
  if (!value) return null;
  const v = value.replace(/^(pront[uú]?[aá]?rio|pront\.?|atendimento|atend\.?|n[ºo°]\.?)\s*[:#-]?\s*/i, "").trim();
  if (!v || v.length > 40) return null;
  return v.toUpperCase();
}

function cleanList(values: string[] | null | undefined): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of values ?? []) {
    const v = String(raw ?? "")
      .replace(/^\s*(?:[-•*·]+|\d+[.)])\s*/, "")
      .replace(/\s+/g, " ")
      .replace(/[.;]+$/, "")
      .trim()
      .toUpperCase()
      .slice(0, MAX_ITEM_CHARS);
    if (v.length < 2 || seen.has(v)) continue;
    seen.add(v);
    out.push(v);
    if (out.length >= MAX_ITEMS) break;
  }
  return out;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Método não permitido" }, 405);

  // Autenticação: somente usuários logados.
  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return json({ error: "Não autorizado" }, 401);
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: claims, error: claimsError } = await supabase.auth.getClaims(authHeader.replace("Bearer ", ""));
  if (claimsError || !claims?.claims?.sub) return json({ error: "Não autorizado" }, 401);

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return json({ error: "Corpo inválido" }, 400);
  }
  const parsed = BodySchema.safeParse(raw);
  if (!parsed.success) return json({ error: "Dados inválidos", details: parsed.error.flatten().fieldErrors }, 400);
  const text = parsed.data.text?.trim() || "";
  const images = parsed.data.images ?? [];
  if (!text && images.length === 0) return json({ error: "Cole um texto ou anexe um print ou PDF." }, 400);

  const apiKey = Deno.env.get("LOVABLE_API_KEY");
  if (!apiKey) return json({ error: "IA não configurada" }, 500);

  const runIdFetch = createLovableAiGatewayRunIdFetch(getLovableAiGatewayRunId(req));
  const provider = createOpenAI({
    baseURL: GATEWAY_URL,
    apiKey,
    headers: { "Lovable-API-Key": apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
    fetch: runIdFetch.fetch,
  });

  const content: Array<{ type: "text"; text: string } | { type: "image"; image: URL }> = [];
  content.push({ type: "text", text: text ? `Material do paciente:\n${text}` : "Organize a admissão a partir das imagens abaixo." });
  for (const image of images) content.push({ type: "image", image: new URL(image) });

  try {
    const result = streamText({
      model: provider.responses(MODEL),
      instructions: INSTRUCTIONS,
      messages: [{ role: "user", content }],
      output: Output.object({ schema: ResultSchema }),
      abortSignal: req.signal,
      providerOptions: {
        openai: {
          store: false,
          forceReasoning: true,
          reasoningEffort: "medium",
          reasoningSummary: "auto",
          include: ["reasoning.encrypted_content"],
        },
      },
    });

    let output: z.infer<typeof ResultSchema> | null = null;
    try {
      output = (await result.output) as z.infer<typeof ResultSchema>;
    } catch (err) {
      if (NoObjectGeneratedError.isInstance(err) && err.text) {
        try {
          output = ResultSchema.parse(JSON.parse(err.text));
        } catch {
          output = null;
        }
      } else {
        throw err;
      }
    }

    if (!output) return json({ error: "Não foi possível reconhecer os dados." }, 422);

    return json({
      patientName: cleanName(output.patientName),
      birthDate: normalizeDate(output.birthDate),
      medicalRecordNumber: cleanId(output.medicalRecordNumber),
      attendanceNumber: cleanId(output.attendanceNumber),
      diagnoses: cleanList(output.diagnoses),
      medicalHistory: cleanList(output.medicalHistory),
      relevantExams: cleanList(output.relevantExams),
      therapeuticPlan: cleanList(output.therapeuticPlan),
      pendencies: cleanList(output.pendencies),
    });
  } catch (err) {
    const status = (err as { statusCode?: number })?.statusCode;
    if (status === 429) return json({ error: "Muitas solicitações. Aguarde alguns segundos e tente novamente." }, 429);
    if (status === 402) return json({ error: "Créditos de IA esgotados. Adicione créditos em Configurações → Planos e créditos." }, 402);
    if (status === 403) return json({ error: "A IA está bloqueada para este espaço de trabalho." }, 403);
    if ((err as Error)?.name === "AbortError") return json({ error: "Cancelado" }, 499);
    console.error("extract-admission-data error", (err as Error)?.message);
    return json({ error: "Falha ao organizar a admissão. Tente novamente." }, 500);
  }
});
