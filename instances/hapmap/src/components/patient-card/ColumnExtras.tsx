import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { Check, CircleDashed, Clock, Copy, History, HeartPulse, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { db } from "@/integrations/supabase/untyped";
import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cycleItemStatus, getItemStatus } from "@/utils/itemStatus";
import { formatNoteDate, noteTypeMeta, notePreview } from "@/lib/clinicalNotes";

/**
 * Painéis flutuantes (popover, painel lateral) são desenhados fora do cartão e perdem a cor do setor.
 * Aqui a cor é lida no botão que abriu e repassada ao painel.
 */
function useSectorTone() {
  const ref = useRef<HTMLButtonElement>(null);
  const [style, setStyle] = useState<CSSProperties>({});
  const capture = () => {
    const tone = ref.current ? getComputedStyle(ref.current).getPropertyValue("--clinical-glass-tone").trim() : "";
    setStyle(tone ? ({ "--clinical-glass-tone": tone } as CSSProperties) : {});
  };
  return { ref, style, capture };
}

const HEADER_BTN =
  "inline-flex h-4 w-4 items-center justify-center rounded text-muted-foreground transition-colors hover:text-[hsl(var(--clinical-glass-tone,var(--foreground)))]";

/** Botão por item: sem marca → pendente → concluído. */
export function ItemStatusButton({
  item, onChange, disabled, pendingLabel = "Pendente", doneLabel = "Concluído",
}: { item: string; onChange: (next: string) => void; disabled?: boolean; pendingLabel?: string; doneLabel?: string }) {
  const status = getItemStatus(item);
  const title =
    status === "none" ? `Marcar como ${pendingLabel.toLowerCase()}`
    : status === "pending" ? `${pendingLabel} — clique para marcar como ${doneLabel.toLowerCase()}`
    : `${doneLabel} — clique para tirar a marca`;
  return (
    <button
      type="button"
      data-no-glass
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={(e) => { e.stopPropagation(); onChange(cycleItemStatus(item)); }}
      title={title}
      aria-label={title}
      className={cn(
        "inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full transition-all hover:scale-110",
        status === "none" && "text-muted-foreground opacity-0 group-hover:opacity-100 focus-visible:opacity-100 max-md:opacity-50",
        status === "pending" && "bg-amber-500/15 text-amber-600 dark:text-amber-400",
        status === "done" && "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
      )}
    >
      {status === "done" ? <Check className="h-3 w-3" /> : status === "pending" ? <Clock className="h-3 w-3" /> : <CircleDashed className="h-3 w-3" />}
    </button>
  );
}

export const COMMON_COMORBIDITIES = [
  "HAS", "DM2", "DISLIPIDEMIA", "OBESIDADE", "DPOC", "ASMA",
  "DRC DIALÍTICO", "DRC NÃO DIALÍTICO", "ICC", "DAC", "FA", "AVC PRÉVIO", "HIPOTIREOIDISMO",
  "TABAGISMO", "ETILISMO",
];

/** Comorbidades mais comuns: um clique acrescenta (ou retira) da lista de antecedentes. */
export function ComorbidityTemplates({ items, onChange }: { items: string[]; onChange: (next: string[]) => void }) {
  const has = (c: string) => items.some((i) => i.trim().toUpperCase() === c);
  const toggle = (c: string) => onChange(has(c) ? items.filter((i) => i.trim().toUpperCase() !== c) : [...items, c]);
  const tone = useSectorTone();
  return (
    <Popover onOpenChange={(o) => { if (o) tone.capture(); }}>
      <PopoverTrigger asChild>
        <button ref={tone.ref} type="button" className={HEADER_BTN} title="Comorbidades frequentes" aria-label="Comorbidades frequentes" onClick={(e) => e.stopPropagation()}>
          <HeartPulse className="h-3 w-3" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-3" style={tone.style} onClick={(e) => e.stopPropagation()}>
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Comorbidades frequentes</p>
        <div className="flex flex-wrap gap-1.5">
          {COMMON_COMORBIDITIES.map((c) => (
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
      </PopoverContent>
    </Popover>
  );
}

const FIELD_LABELS: Record<string, string> = {
  name: "Nome", age: "Idade", birth_date: "Nascimento", bed_number: "Leito", sector: "Setor", department: "Setor",
  is_vacant: "Ocupação do leito", diagnoses: "Hipóteses | diagnósticos", medical_history: "Antecedentes",
  relevant_exams: "Exames", uti_daily_conducts: "Plano terapêutico", pendencies: "Programações | pendências",
  admission_history: "História admissional", admission_date: "Data de admissão", highlighted_pendencies: "Destaques",
  medical_record: "Prontuário", attendance_number: "Atendimento",
};
const ACTION_LABELS: Record<string, string> = { INSERT: "Cadastro", UPDATE: "Edição", DELETE: "Remoção" };

type TimelineEntry = { id: string; at: string; who: string; title: string; detail?: string; dot: string };

/** Linha do tempo do paciente: notas clínicas e edições do cartão, da mais recente para a mais antiga. */
export function PatientTimelineButton({ patientId, patientName }: { patientId: string; patientName?: string }) {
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
      <button ref={tone.ref} type="button" className={HEADER_BTN} title="Linha do tempo do paciente" aria-label="Linha do tempo do paciente" onClick={(e) => { e.stopPropagation(); tone.capture(); setOpen(true); }}>
        <History className="h-3 w-3" />
      </button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="side-flow flex w-[min(26rem,92vw)] flex-col gap-0 border-l border-[hsl(var(--clinical-glass-tone,var(--primary))/0.25)] p-0 shadow-2xl sm:max-w-none" style={tone.style} onClick={(e) => e.stopPropagation()}>
          <SheetHeader className="space-y-1 border-b border-border/50 px-5 py-4 text-left">
            <SheetTitle className="text-base">Linha do tempo</SheetTitle>
            <SheetDescription className="text-xs">{patientName || "Paciente"} · notas clínicas e edições do cartão, da mais recente para a mais antiga</SheetDescription>
          </SheetHeader>
          <div className="notes-scroll flex-1 overflow-y-auto px-5 py-5">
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
