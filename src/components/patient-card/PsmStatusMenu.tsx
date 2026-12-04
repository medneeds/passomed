import { useState } from "react";
import { Copy, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { PsmState } from "@/utils/psmCycle";
import { FAVORABLE_ALLOCATIONS, GRACE_PERIOD, PSM_OPTIONS, psmLabel } from "@/utils/psmValue";
import { useSectorTone } from "./ColumnExtras";

const PILL: Record<PsmState, string> = {
  aguardando: "bg-warning/10 border-warning/40 text-warning",
  favoravel: "bg-success/10 border-success/40 text-success",
  desfavoravel: "bg-critical/10 border-critical/40 text-critical",
  ir_para: "bg-stable/10 border-stable/40 text-stable",
};
const DOT: Record<PsmState, string> = { aguardando: "bg-warning", favoravel: "bg-success", desfavoravel: "bg-critical", ir_para: "bg-stable" };

interface Value { psmStatus: PsmState | null; psmDetail: string | null; bedRequestNumber: string | null }

const KNOWN: Record<PsmState, string[]> = {
  aguardando: [],
  favoravel: FAVORABLE_ALLOCATIONS.map((a) => a.detail),
  desfavoravel: ["PACK 30H"],
  ir_para: (PSM_OPTIONS.find((g) => g.state === "ir_para")?.items || []).map((i) => i.detail),
};
const NOTE_HINT: Record<PsmState, string> = {
  aguardando: "Observação (opcional)",
  favoravel: "Observação (opcional) — ex.: liberado após parecer",
  desfavoravel: "Pendência ou justificativa — ex.: avaliação presencial da cirurgia",
  ir_para: "Observação (opcional)",
};

/** Separa o complemento salvo em opção escolhida, carência e observação livre. */
function splitDetail(state: PsmState | null, detail: string | null) {
  const parts = String(detail ?? "").split(" · ").map((x) => x.trim()).filter(Boolean);
  const preset = state ? parts.find((x) => KNOWN[state].includes(x)) || "" : "";
  const grace = state === "favoravel" && parts.includes(GRACE_PERIOD);
  const note = parts.filter((x) => x !== preset && !(grace && x === GRACE_PERIOD)).join(" · ");
  return { preset, grace, note };
}

/** Selo do PSM: um clique abre as opções; nada é aplicado antes de confirmar. */
export function PsmStatusMenu({ state, detail, canEdit, onChange }: {
  state: PsmState | null; detail: string | null; canEdit: boolean; onChange: (next: Partial<Value>) => void;
}) {
  const tone = useSectorTone();
  const [open, setOpen] = useState(false);
  const [dState, setDState] = useState<PsmState | null>(null);
  const [dPreset, setDPreset] = useState("");
  const [dGrace, setDGrace] = useState(false);
  const [dNote, setDNote] = useState("");
  const load = () => { const d = splitDetail(state, detail); setDState(state); setDPreset(d.preset); setDGrace(d.grace); setDNote(d.note); };
  const choose = (s: PsmState, preset: string) => { setDState(s); setDPreset(preset); if (s !== "favoravel") setDGrace(false); };
  const confirm = () => {
    if (!dState) return;
    const full = [dPreset, dState === "favoravel" && dGrace ? GRACE_PERIOD : "", dNote.trim().toUpperCase().replace(/\s+/g, " ")].filter(Boolean).join(" · ");
    onChange({ psmStatus: dState, psmDetail: full || null });
    setOpen(false);
  };
  const chip = (active: boolean, s: PsmState) => cn(
    "rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors",
    active ? cn("border-transparent", PILL[s], "ring-1 ring-current") : "border-border/70 text-foreground hover:bg-muted",
  );
  const sub = "mb-1 text-[9px] font-semibold uppercase tracking-[0.12em] text-muted-foreground";

  const pill = (
    <button
      ref={tone.ref}
      type="button"
      disabled={!canEdit}
      className={cn(
        "flex max-w-[24rem] items-start gap-1 rounded-md border px-2 py-0.5 text-left text-[10px] font-bold uppercase tracking-wide transition-colors disabled:cursor-default",
        state ? PILL[state] : "bg-muted/50 border-dashed border-muted-foreground/30 text-muted-foreground hover:border-muted-foreground/60",
      )}
      title={`PSM: ${psmLabel(state, detail)}${canEdit ? " — clique para alterar" : ""}`}
    >
      <span className="shrink-0 text-[9px] font-semibold opacity-80">PSM:</span>
      <span className="whitespace-normal break-words leading-snug">{psmLabel(state, detail)}</span>
    </button>
  );
  if (!canEdit) return pill;

  return (
    <Popover open={open} onOpenChange={(o) => { if (o) { tone.capture(); load(); } setOpen(o); }}>
      <PopoverTrigger asChild>{pill}</PopoverTrigger>
      <PopoverContent align="end" className="flex max-h-[80vh] w-[23rem] max-w-[92vw] flex-col p-0" style={tone.style} onClick={(e) => e.stopPropagation()}>
        <p className="px-3 pt-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Status do PSM</p>
        <div className="notes-scroll flex-1 space-y-2 overflow-y-auto px-3 py-2">
          {PSM_OPTIONS.map((g) => (
            <div key={g.state} className={cn("rounded-xl border border-border/50 p-2.5 transition-colors", dState === g.state && "border-border bg-muted/40")}>
              <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-foreground"><span className={cn("h-1.5 w-1.5 rounded-full", DOT[g.state])} />{g.group}</p>
              {g.state === "ir_para" && <p className={sub}>Ir para</p>}
              <div className="flex flex-wrap gap-1.5">
                {g.items.filter((i) => !i.free).map((i) => {
                  const active = dState === g.state && dPreset === i.detail;
                  return <button key={i.label} type="button" aria-pressed={active} onClick={() => choose(g.state, i.detail)} className={chip(active, g.state)}>{i.label}</button>;
                })}
              </div>
              {g.state === "favoravel" && (
                <>
                  <p className={cn(sub, "mt-2")}>Favorável para alocação em</p>
                  <div className="flex flex-wrap gap-1.5">
                    {FAVORABLE_ALLOCATIONS.map((a) => {
                      const active = dState === "favoravel" && dPreset === a.detail;
                      return <button key={a.detail} type="button" aria-pressed={active} onClick={() => choose("favoravel", active ? "" : a.detail)} className={chip(active, "favoravel")}>{a.label}</button>;
                    })}
                  </div>
                  <p className={cn(sub, "mt-2")}>Condição</p>
                  <button type="button" aria-pressed={dState === "favoravel" && dGrace} onClick={() => { const on = !(dState === "favoravel" && dGrace); if (dState !== "favoravel") choose("favoravel", ""); setDGrace(on); }} className={chip(dState === "favoravel" && dGrace, "favoravel")}>Com carência contratual</button>
                </>
              )}
            </div>
          ))}
          {dState && (
            <div>
              <p className={sub}>{dState === "desfavoravel" ? "Pendência | justificativa" : "Observação"}</p>
              <textarea
                value={dNote}
                onChange={(e) => setDNote(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) confirm(); }}
                rows={2}
                maxLength={240}
                placeholder={NOTE_HINT[dState]}
                className="notes-scroll w-full resize-none rounded-lg border border-border/60 bg-background px-2 py-1.5 text-[11px] outline-none focus:border-[hsl(var(--clinical-glass-tone)/0.5)]"
              />
            </div>
          )}
        </div>
        <div className="flex items-center justify-between gap-2 border-t border-border/50 px-3 py-2">
          {state ? (
            <button type="button" onClick={() => { onChange({ psmStatus: null, psmDetail: null, bedRequestNumber: null }); setOpen(false); }} className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground">
              <X className="h-3 w-3" /> Remover status
            </button>
          ) : <span />}
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={() => setOpen(false)} className="h-8 rounded-lg px-2.5 text-[11px] font-medium text-muted-foreground hover:text-foreground">Cancelar</button>
            <button type="button" disabled={!dState} onClick={confirm} className="h-8 rounded-lg border border-[hsl(var(--clinical-glass-tone)/0.45)] bg-[hsl(var(--clinical-glass-tone)/0.12)] px-3 text-[11px] font-semibold text-[hsl(var(--clinical-glass-tone))] disabled:opacity-40">Confirmar</button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** Número da solicitação de leito: aparece quando o PSM está em "ir para". Opcional, só dígitos. */
export function BedRequestField({ value, canEdit, onChange, onCopy }: {
  value: string | null; canEdit: boolean; onChange: (next: string | null) => void; onCopy: (text: string, label: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const commit = () => { setEditing(false); const digits = draft.replace(/\D/g, ""); if (digits !== (value || "")) onChange(digits || null); };
  if (editing) {
    return (
      <input
        autoFocus
        inputMode="numeric"
        value={draft}
        onChange={(e) => setDraft(e.target.value.replace(/\D/g, "").slice(0, 30))}
        onBlur={commit}
        onKeyDown={(e) => { if (e.key === "Enter") commit(); if (e.key === "Escape") setEditing(false); }}
        onClick={(e) => e.stopPropagation()}
        placeholder="Nº da solicitação de leito"
        aria-label="Número da solicitação de leito"
        className="h-5 w-40 shrink-0 rounded border border-stable/50 bg-background px-1.5 text-[10px] tabular-nums outline-none focus:ring-2 focus:ring-stable/20 print:hidden"
      />
    );
  }
  if (!value && !canEdit) return null;
  return (
    <span className="shrink-0 inline-flex items-center gap-0.5 rounded-md border border-stable/30 bg-stable/5 px-1.5 py-0.5 text-[10px]">
      <button type="button" disabled={!canEdit} onClick={(e) => { e.stopPropagation(); setDraft(value || ""); setEditing(true); }} className="inline-flex items-center gap-1 text-stable disabled:cursor-default" title={value ? "Alterar número da solicitação de leito" : "Incluir número da solicitação de leito (opcional)"}>
        <span className="text-[9px] font-semibold opacity-80">SOL. LEITO:</span>
        <span className={cn("font-bold tabular-nums", !value && "font-medium opacity-60")}>{value || "incluir"}</span>
      </button>
      {value && (
        <button type="button" onClick={(e) => { e.stopPropagation(); onCopy(value, "Solicitação de leito"); }} className="ml-0.5 inline-flex h-4 w-4 items-center justify-center rounded text-stable/70 hover:text-stable print:hidden" title="Copiar número da solicitação de leito" aria-label="Copiar número da solicitação de leito">
          <Copy className="h-2.5 w-2.5" />
        </button>
      )}
    </span>
  );
}
