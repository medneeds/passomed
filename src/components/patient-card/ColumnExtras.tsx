import { useFieldSettings } from "@/hooks/useFieldSettings";
import { useDepartment } from "@/contexts/DepartmentContext";
import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { Check, CircleDashed, Clock, Copy, History, Loader2, Star, Zap } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { db } from "@/integrations/supabase/untyped";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { formatElapsed, parseItem, stampToDate, stripItemStatus, toggleItemStatus } from "@/utils/itemStatus";
import { formatNoteDate, noteTypeMeta, notePreview } from "@/lib/clinicalNotes";

/**
 * Painéis flutuantes (popover, painel lateral) são desenhados fora do cartão e perdem a cor do setor.
 * Aqui a cor é lida no botão que abriu e repassada ao painel.
 */
export function useSectorTone() {
  const ref = useRef<HTMLButtonElement>(null);
  const [style, setStyle] = useState<CSSProperties>({});
  const capture = () => {
    const tone = ref.current ? getComputedStyle(ref.current).getPropertyValue("--clinical-glass-tone").trim() : "";
    setStyle(tone ? ({ "--clinical-glass-tone": tone } as CSSProperties) : {});
  };
  return { ref, style, capture };
}

/** Mesmo botão dos "templates rápidos" de Programações | Pendências, para todas as colunas. */
const HEADER_ACTION = "h-4 w-4 text-muted-foreground hover:text-foreground";

const HEADER_BTN =
  "inline-flex h-4 w-4 items-center justify-center rounded text-muted-foreground transition-colors hover:text-[hsl(var(--clinical-glass-tone,var(--foreground)))]";

export interface ItemHighlight { active: boolean; toggle: () => void }

/** Um ponto só por item: abre destacar, pendente e concluído. Os horários ficam na linha do tempo. */
function ItemStatusButtonInner({
  item, onChange, disabled, pendingLabel = "Pendente", doneLabel = "Concluído", highlight,
}: { item: string; onChange: (next: string) => void; disabled?: boolean; pendingLabel?: string; doneLabel?: string; highlight?: ItemHighlight }) {
  const [open, setOpen] = useState(false);
  const tone = useSectorTone();
  const p = parseItem(item);
  const state = [highlight?.active ? "destacado" : "", p.status === "pending" ? pendingLabel.toLowerCase() : p.status === "done" ? doneLabel.toLowerCase() : ""].filter(Boolean).join(" · ");
  const title = state ? `Item ${state} — clique para alterar` : `Sinalizar como ${pendingLabel.toLowerCase()} ou ${doneLabel.toLowerCase()}`;
  const Icon = p.status === "done" ? Check : p.status === "pending" ? Clock : highlight?.active ? Star : CircleDashed;
  const row = "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[11px] font-medium transition-colors hover:bg-muted";
  const mark = (on: boolean) => <Check className={cn("ml-auto h-3 w-3 text-[hsl(var(--clinical-glass-tone,var(--primary)))]", !on && "invisible")} />;
  return (
    <Popover open={open} onOpenChange={(o) => { if (o) tone.capture(); setOpen(o); }}>
      <PopoverTrigger asChild>
        <button
          ref={tone.ref}
          type="button"
          data-no-glass
          disabled={disabled}
          onMouseDown={(e) => e.preventDefault()}
          onClick={(e) => e.stopPropagation()}
          title={title}
          aria-label={title}
          className={cn(
            "inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full transition-all hover:scale-110 disabled:pointer-events-none",
            p.status === "done" ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
              : p.status === "pending" ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
              : highlight?.active ? "text-[hsl(var(--clinical-glass-tone,var(--primary)))]"
              : "text-muted-foreground opacity-40 hover:opacity-100 group-hover/row:opacity-80",
          )}
        >
          <Icon className={cn("h-3 w-3", Icon === Star && "fill-current")} />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-44 p-1" style={tone.style} onClick={(e) => e.stopPropagation()}>
        {highlight && (
          <button type="button" className={row} onClick={() => { highlight.toggle(); setOpen(false); }}>
            <Star className={cn("h-3.5 w-3.5 text-muted-foreground", highlight.active && "fill-current text-[hsl(var(--clinical-glass-tone,var(--primary)))]")} /> Destacar {mark(highlight.active)}
          </button>
        )}
        <button type="button" className={row} onClick={() => { onChange(toggleItemStatus(item, "pending")); setOpen(false); }}>
          <Clock className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" /> {pendingLabel} {mark(p.status === "pending")}
        </button>
        <button type="button" className={row} onClick={() => { onChange(toggleItemStatus(item, "done")); setOpen(false); }}>
          <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" /> {doneLabel} {mark(p.status === "done")}
        </button>
      </PopoverContent>
    </Popover>
  );
}

export interface QuickGroup { label?: string; items: string[] }

export const COMMON_COMORBIDITIES = [
  "HAS", "DM2", "DISLIPIDEMIA", "OBESIDADE", "DPOC", "ASMA",
  "DRC DIALÍTICO", "DRC NÃO DIALÍTICO", "ICC", "DAC", "FA", "AVC PRÉVIO", "HIPOTIREOIDISMO",
  "TABAGISMO", "ETILISMO",
];

/** Hipóteses mais comuns em paciente grave ou potencialmente grave. */
export const QUICK_DIAGNOSES: QuickGroup[] = [
  { label: "Sepse", items: ["SEPSE DE FOCO A ESCLARECER", "SEPSE DE FOCO PULMONAR", "SEPSE DE FOCO ABDOMINAL", "SEPSE DE FOCO URINÁRIO", "SEPSE DE FOCO CUTÂNEO", "CHOQUE SÉPTICO"] },
  { label: "Cardiovascular", items: ["DOR TORÁCICA A ESCLARECER", "IAM COM SUPRA DE ST", "IAM SEM SUPRA DE ST", "ANGINA INSTÁVEL", "ANGINA ESTÁVEL", "IC DESCOMPENSADA", "EDEMA AGUDO DE PULMÃO", "TEP", "FA DE ALTA RESPOSTA", "EMERGÊNCIA HIPERTENSIVA", "DISSECÇÃO DE AORTA"] },
  { label: "Neurológico", items: ["AVC ISQUÊMICO", "AVC HEMORRÁGICO", "AIT", "HSA", "CRISE CONVULSIVA", "RNC A ESCLARECER"] },
  { label: "Trauma", items: ["POLITRAUMA", "TCE GRAVE", "TCE LEVE/MODERADO"] },
  { label: "Respiratório", items: ["INSUFICIÊNCIA RESPIRATÓRIA AGUDA", "PNEUMONIA", "DPOC EXACERBADO", "CRISE DE ASMA"] },
  { label: "Metabólico e outros", items: ["CETOACIDOSE DIABÉTICA", "ESTADO HIPEROSMOLAR", "HIPOGLICEMIA", "LESÃO RENAL AGUDA", "HDA", "HDB", "ABDOME AGUDO", "PANCREATITE AGUDA", "INTOXICAÇÃO EXÓGENA", "PCR REVERTIDA", "CUIDADOS PALIATIVOS"] },
];

export const QUICK_EXAMS: QuickGroup[] = [
  { label: "Laboratório", items: ["LAB", "GASOMETRIA ARTERIAL", "LACTATO", "TROPONINA", "HEMOCULTURAS", "UROCULTURA", "EAS"] },
  { label: "Imagem e traçados", items: ["ECG", "RX DE TÓRAX", "TC DE CRÂNIO", "TC DE TÓRAX", "TC DE ABDOME", "ANGIO-TC DE TÓRAX", "USG DE ABDOME", "ECOCARDIOGRAMA", "USG À BEIRA DO LEITO"] },
];

export const QUICK_PLAN: QuickGroup[] = [
  { label: "Suporte", items: ["HIDRATAÇÃO VENOSA", "ANALGESIA", "SINTOMÁTICOS", "OXIGENOTERAPIA", "VNI", "MONITORIZAÇÃO CONTÍNUA", "DROGA VASOATIVA", "SEDOANALGESIA"] },
  { label: "Tratamento e profilaxias", items: ["ANTIBIOTICOTERAPIA", "PROFILAXIA DE TEV", "PROTEÇÃO GÁSTRICA", "CONTROLE GLICÊMICO"] },
  { label: "Condução", items: ["JEJUM", "DIETA LIBERADA", "SVD", "SOLICITAR PARECER", "VAGA DE UTI", "REAVALIAÇÃO CLÍNICA"] },
];

/** Dispositivos invasivos e de suporte mais usados na UTI. */
export const QUICK_DEVICES: QuickGroup[] = [
  { label: "Via aérea e ventilação", items: ["TOT", "TQT", "VM", "VNI", "CNAF", "CATETER NASAL", "MÁSCARA NÃO REINALANTE"] },
  { label: "Acessos", items: ["CVC", "PICC", "CATETER DE DIÁLISE", "PAI", "AVP", "PORT-A-CATH"] },
  { label: "Sondas e drenos", items: ["SVD", "SNE", "SNG", "GASTROSTOMIA", "DRENO DE TÓRAX", "DRENO ABDOMINAL", "CISTOSTOMIA", "COLOSTOMIA"] },
  { label: "Neurológico e cardiovascular", items: ["DVE", "PIC", "MARCAPASSO PROVISÓRIO", "BALÃO INTRA-AÓRTICO", "ECMO"] },
];

/** Alergias mais relatadas em paciente internado. */
export const QUICK_ALLERGIES: QuickGroup[] = [
  { label: "Sem alergia conhecida", items: ["NEGA ALERGIAS", "ALERGIAS DESCONHECIDAS"] },
  { label: "Analgésicos e anti-inflamatórios", items: ["DIPIRONA", "AAS", "AINES", "PARACETAMOL", "MORFINA", "TRAMADOL"] },
  { label: "Antibióticos", items: ["PENICILINAS", "CEFALOSPORINAS", "SULFAS", "QUINOLONAS", "VANCOMICINA"] },
  { label: "Procedimentos e materiais", items: ["CONTRASTE IODADO", "LÁTEX", "ESPARADRAPO", "CLOREXIDINA", "IODO", "HEPARINA"] },
  { label: "Alimentos", items: ["FRUTOS DO MAR", "OVO", "LEITE", "AMENDOIM"] },
];

/** Especialidades e equipes que acompanham o paciente na UTI. */
export const QUICK_SPECIALTIES: QuickGroup[] = [
  { label: "Telemedicina", items: ["TELECARDIOLOGIA", "TELENEUROLOGIA", "TELENEFROLOGIA", "TELEINFECTOLOGIA", "TELEPNEUMOLOGIA"] },
  { label: "Clínicas", items: ["CARDIOLOGIA", "NEUROLOGIA", "NEFROLOGIA", "PNEUMOLOGIA", "INFECTOLOGIA", "GASTROENTEROLOGIA", "HEMATOLOGIA", "ONCOLOGIA", "ENDOCRINOLOGIA", "GERIATRIA", "PSIQUIATRIA", "CUIDADOS PALIATIVOS"] },
  { label: "Cirúrgicas", items: ["CIRURGIA GERAL", "CIRURGIA CARDÍACA", "CIRURGIA VASCULAR", "CIRURGIA TORÁCICA", "NEUROCIRURGIA", "ORTOPEDIA", "UROLOGIA", "CIRURGIA PLÁSTICA", "BUCOMAXILOFACIAL", "OTORRINOLARINGOLOGIA", "GINECOLOGIA E OBSTETRÍCIA"] },
  { label: "Intervenção e procedimentos", items: ["HEMODINÂMICA", "ENDOSCOPIA", "BRONCOSCOPIA", "RADIOLOGIA INTERVENCIONISTA", "HEMODIÁLISE"] },
  { label: "Equipe multiprofissional", items: ["FISIOTERAPIA", "NUTRIÇÃO", "FONOAUDIOLOGIA", "PSICOLOGIA", "SERVIÇO SOCIAL", "FARMÁCIA CLÍNICA", "ESTOMATERAPIA", "ODONTOLOGIA"] },
];

/** Atalhos de preenchimento: um clique acrescenta (ou retira) o item da lista da coluna. */
function QuickTemplatesInner({ title, groups, items, onChange, wide, loose }: {
  title: string; groups: QuickGroup[]; items: string[]; onChange: (next: string[]) => void; wide?: boolean;
  /** Reconhece o item mesmo com complemento depois do nome ("CVC JUGULAR D 05/12", "TOT 7,5"). */
  loose?: boolean;
}) {
  const tone = useSectorTone();
  // Compara sem a marca de situação e aceita o item já com resultado ("TROPONINA: 0,02").
  const matches = (item: string, c: string) => {
    const t = stripItemStatus(item).trim().toUpperCase();
    return t === c || t.startsWith(`${c}:`) || (!!loose && (t.startsWith(`${c} `) || t.startsWith(`${c}(`)));
  };
  const has = (c: string) => items.some((i) => matches(i, c));
  const toggle = (c: string) => onChange(has(c) ? items.filter((i) => !matches(i, c)) : [...items, c]);
  return (
    <Popover onOpenChange={(o) => { if (o) tone.capture(); }}>
      <PopoverTrigger asChild>
        <Button ref={tone.ref} type="button" size="icon" variant="ghost" className={HEADER_ACTION} title={title} aria-label={title} onClick={(e) => e.stopPropagation()}>
          <Zap className="h-3 w-3" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className={cn("notes-scroll max-h-[70vh] overflow-y-auto p-3", wide ? "w-[30rem] max-w-[92vw]" : "w-80")} style={tone.style} onClick={(e) => e.stopPropagation()}>
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{title}</p>
        <div className="space-y-2.5">
          {groups.map((g, gi) => (
            <div key={g.label ?? gi}>
              {g.label && <p className="mb-1 text-[10px] font-semibold text-[hsl(var(--clinical-glass-tone,var(--primary)))]">{g.label}</p>}
              <div className="flex flex-wrap gap-1.5">
                {g.items.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => toggle(c)}
                    aria-pressed={has(c)}
                    className={cn(
                      "rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors",
                      has(c)
                        ? "border-transparent bg-[hsl(var(--clinical-glass-tone,var(--primary)))] text-white"
                        : "border-border/70 text-foreground hover:border-[hsl(var(--clinical-glass-tone,var(--primary))/0.6)] hover:bg-[hsl(var(--clinical-glass-tone,var(--primary))/0.08)]",
                    )}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** Comorbidades mais comuns (atalho da coluna de antecedentes). */
function ComorbidityTemplatesInner({ items, onChange }: { items: string[]; onChange: (next: string[]) => void }) {
  return <QuickTemplates title="Comorbidades frequentes" groups={[{ items: COMMON_COMORBIDITIES }]} items={items} onChange={onChange} />;
}

const FIELD_LABELS: Record<string, string> = {
  name: "Nome", age: "Idade", birth_date: "Nascimento", bed_number: "Leito", sector: "Setor", department: "Setor",
  is_vacant: "Ocupação do leito", diagnoses: "Hipóteses | diagnósticos", medical_history: "Antecedentes",
  relevant_exams: "Exames complementares", uti_daily_conducts: "Plano terapêutico", pendencies: "Programações | pendências",
  admission_history: "História admissional", admission_date: "Data de admissão", highlighted_pendencies: "Destaques",
  medical_record: "Prontuário", attendance_number: "Atendimento",
};
const ACTION_LABELS: Record<string, string> = { INSERT: "Cadastro", UPDATE: "Edição", DELETE: "Remoção" };

type TimelineEntry = { id: string; at: string; who: string; title: string; detail?: string; dot: string };

/** Linha do tempo do paciente: notas clínicas e edições do cartão, da mais recente para a mais antiga. */
export interface TrackedGroup { label: string; items: string[]; pendingLabel?: string; doneLabel?: string }

/** Itens sinalizados (pendentes e concluídos) com os horários — o tempo aparece só aqui, não na linha do item. */
function TrackedItems({ groups }: { groups: TrackedGroup[] }) {
  const rows = groups.flatMap((g) => g.items.map((raw) => ({ g, p: parseItem(raw) })).filter((x) => x.p.status !== "none"));
  if (rows.length === 0) return null;
  const order = (x: (typeof rows)[number]) => (x.p.status === "pending" ? 0 : 1);
  rows.sort((a, b) => order(a) - order(b) || (stampToDate(a.p.since || a.p.doneAt)?.getTime() ?? 0) - (stampToDate(b.p.since || b.p.doneAt)?.getTime() ?? 0));
  return (
    <section className="mb-5">
      <h3 className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Pendências e tempos</h3>
      <ul className="space-y-1.5">
        {rows.map(({ g, p }, i) => {
          const since = stampToDate(p.since);
          const doneAt = stampToDate(p.doneAt);
          const pending = p.status === "pending";
          return (
            <li key={`${g.label}-${i}`} className="flex items-start gap-2 rounded-xl border border-border/50 px-2.5 py-2">
              <span className={cn("mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full", pending ? "bg-amber-500/15 text-amber-600 dark:text-amber-400" : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400")}>
                {pending ? <Clock className="h-3 w-3" /> : <Check className="h-3 w-3" />}
              </span>
              <div className="min-w-0 flex-1">
                <p className={cn("text-xs font-semibold uppercase leading-snug", !pending && "text-muted-foreground")}>{p.text}</p>
                <p className="text-[11px] tabular-nums text-muted-foreground">
                  {g.label} · {pending
                    ? (p.since ? `${(g.pendingLabel || "Pendente").toLowerCase()} desde ${p.since}` : `${(g.pendingLabel || "Pendente").toLowerCase()}, sem horário registrado`)
                    : (p.doneAt ? `${p.since ? `${p.since} → ` : ""}${(g.doneLabel || "Concluído").toLowerCase()} em ${p.doneAt}` : `${(g.doneLabel || "Concluído").toLowerCase()}, sem horário registrado`)}
                </p>
              </div>
              {pending && since && <span className="shrink-0 rounded-full bg-amber-500/15 px-1.5 text-[10px] font-semibold leading-5 tabular-nums text-amber-700 dark:text-amber-400">há {formatElapsed(since)}</span>}
              {!pending && since && doneAt && <span className="shrink-0 rounded-full bg-emerald-500/15 px-1.5 text-[10px] font-semibold leading-5 tabular-nums text-emerald-700 dark:text-emerald-400">{formatElapsed(since, doneAt)}</span>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function PatientTimelineButtonInner({ patientId, patientName, tracked = [] }: { patientId: string; patientName?: string; tracked?: TrackedGroup[] }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [entries, setEntries] = useState<TimelineEntry[]>([]);
  const [auditVisible, setAuditVisible] = useState(true);
  const tone = useSectorTone();

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    (async () => {
      const [notesRes, auditRes] = await Promise.all([
        db.from("clinical_notes").select("id, note_type, content, author_name, created_at, rectifies_id").eq("patient_id", patientId).order("created_at", { ascending: false }).limit(100),
        supabase.from("audit_logs").select("id, action, changed_fields, created_at, user_email").eq("table_name", "patients").eq("record_id", patientId).order("created_at", { ascending: false }).limit(150),
      ]);
      if (!active) return;
      const list: TimelineEntry[] = [];
      for (const n of (notesRes.data || []) as Array<{ id: string; note_type: string; content: string; author_name: string | null; created_at: string; rectifies_id: string | null }>) {
        list.push({
          id: `n-${n.id}`, at: n.created_at, who: n.author_name || "—",
          title: `Nota clínica · ${noteTypeMeta(n.note_type as never).label}${n.rectifies_id ? " (retificação)" : ""}`,
          detail: notePreview(n.content, 160), dot: "bg-[hsl(var(--clinical-glass-tone,var(--primary)))]",
        });
      }
      setAuditVisible(!auditRes.error);
      for (const a of auditRes.data || []) {
        const fields = (a.changed_fields || []).filter((f) => f !== "updated_at").map((f) => FIELD_LABELS[f] || f);
        if (a.action === "UPDATE" && fields.length === 0) continue;
        list.push({
          id: `a-${a.id}`, at: a.created_at, who: (a.user_email || "—").split("@")[0].toUpperCase(),
          title: ACTION_LABELS[String(a.action)] || String(a.action),
          detail: fields.length ? fields.join(" · ") : undefined, dot: "bg-muted-foreground/50",
        });
      }
      list.sort((x, y) => y.at.localeCompare(x.at));
      setEntries(list);
      setLoading(false);
    })();
    return () => { active = false; };
  }, [open, patientId]);

  return (
    <>
      <Button ref={tone.ref} type="button" size="icon" variant="ghost" className={HEADER_ACTION} title="Linha do tempo do paciente" aria-label="Linha do tempo do paciente" onClick={(e) => { e.stopPropagation(); tone.capture(); setOpen(true); }}>
        <History className="h-3 w-3" />
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="side-flow flex w-[min(26rem,92vw)] flex-col gap-0 border-l border-[hsl(var(--clinical-glass-tone,var(--primary))/0.25)] p-0 shadow-2xl sm:max-w-none" style={tone.style} onClick={(e) => e.stopPropagation()}>
          <SheetHeader className="space-y-1 border-b border-border/50 px-5 py-4 text-left">
            <SheetTitle className="text-base">Linha do tempo</SheetTitle>
            <SheetDescription className="text-xs">{patientName || "Paciente"} · notas clínicas e edições do cartão, da mais recente para a mais antiga</SheetDescription>
          </SheetHeader>
          <div className="notes-scroll flex-1 overflow-y-auto px-5 py-5">
            {open && <TrackedItems groups={tracked} />}
            {loading ? (
              <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Carregando…</div>
            ) : entries.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">Ainda não há registros para este paciente.</p>
            ) : (
              <ol className="relative ml-2 space-y-3 border-l border-border/60 pl-4">
                {entries.map((e) => (
                  <li key={e.id} className="relative">
                    <span className={cn("absolute -left-[21px] top-1.5 h-2 w-2 rounded-full ring-2 ring-background", e.dot)} />
                    <p className="text-[11px] tabular-nums text-muted-foreground">{formatNoteDate(e.at)} · {e.who}</p>
                    <p className="text-sm font-semibold text-foreground">{e.title}</p>
                    {e.detail && <p className="text-xs text-muted-foreground">{e.detail}</p>}
                  </li>
                ))}
              </ol>
            )}
            {!loading && !auditVisible && (
              <p className="mt-3 text-[11px] text-muted-foreground">As edições do cartão não puderam ser consultadas com o seu perfil; aparecem só as notas clínicas.</p>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

/** Botão pequeno de copiar, ao lado de um dado do cabeçalho do cartão (nome, nascimento, idade). */
export function CopyMini({ text, label, onCopy }: { text: string; label: string; onCopy: (text: string, label: string) => void }) {
  if (!text.trim()) return null;
  return (
    <button
      type="button"
      onClick={(e) => { e.stopPropagation(); onCopy(text, label); }}
      className="card-mini-action h-5 w-5 shrink-0 inline-flex items-center justify-center rounded text-muted-foreground/70 transition-colors print:hidden"
      title={`Copiar ${label.toLowerCase()}`}
      aria-label={`Copiar ${label.toLowerCase()}`}
    >
      <Copy className="h-3 w-3" />
    </button>
  );
}

export function ItemStatusButton(props: Parameters<typeof ItemStatusButtonInner>[0]) {
  return useCardFeature("itemStatus") ? <ItemStatusButtonInner {...props} /> : null;
}

export function QuickTemplates(props: Parameters<typeof QuickTemplatesInner>[0]) {
  return useCardFeature("quickTemplates") ? <QuickTemplatesInner {...props} /> : null;
}

export function ComorbidityTemplates(props: Parameters<typeof ComorbidityTemplatesInner>[0]) {
  return useCardFeature("quickTemplates") ? <ComorbidityTemplatesInner {...props} /> : null;
}

export function PatientTimelineButton(props: Parameters<typeof PatientTimelineButtonInner>[0]) {
  return useCardFeature("timeline") ? <PatientTimelineButtonInner {...props} /> : null;
}

/** A função está ligada para o setor aberto? (Gestão › Instituição › Campos e funções) */
export function useCardFeature(key: string): boolean {
  const { showField } = useFieldSettings();
  const { currentDepartment } = useDepartment();
  return showField(currentDepartment, key);
}
