import { useState } from "react";
import { Copy, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { PsmState } from "@/utils/psmCycle";
import { PSM_OPTIONS, psmLabel } from "@/utils/psmValue";
import { useSectorTone } from "./ColumnExtras";

const PILL: Record<PsmState, string> = {
  aguardando: "bg-warning/10 border-warning/40 text-warning",
  favoravel: "bg-success/10 border-success/40 text-success",
  desfavoravel: "bg-critical/10 border-critical/40 text-critical",
  ir_para: "bg-stable/10 border-stable/40 text-stable",
};
const DOT: Record<PsmState, string> = { aguardando: "bg-warning", favoravel: "bg-success", desfavoravel: "bg-critical", ir_para: "bg-stable" };

interface Value { psmStatus: PsmState | null; psmDetail: string | null; bedRequestNumber: string | null }

/** Selo do PSM: um clique abre as opções (aguardando, favorável, desfavorável, ir para), com complemento. */
export function PsmStatusMenu({ state, detail, canEdit, onChange }: {
  state: PsmState | null; detail: string | null; canEdit: boolean; onChange: (next: Partial<Value>) => void;
}) {
  const tone = useSectorTone();
  const [open, setOpen] = useState(false);
  const [freeText, setFreeText] = useState("");
  const pick = (psmStatus: PsmState, psmDetail: string) => { onChange({ psmStatus, psmDetail: psmDetail || null }); setOpen(false); };
  const isCurrent = (s: PsmState, d: string) => state === s && (detail || "") === d;

  const pill = (
    <button
      ref={tone.ref}
      type="button"
      disabled={!canEdit}
      className={cn(
        "flex max-w-[16rem] items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide transition-colors disabled:cursor-default",
        state ? PILL[state] : "bg-muted/50 border-dashed border-muted-foreground/30 text-muted-foreground hover:border-muted-foreground/60",
      )}
      title="Status do PSM — clique para escolher"
    >
      <span className="text-[9px] font-semibold opacity-80">PSM:</span>
      <span className="truncate">{psmLabel(state, detail)}</span>
    </button>
  );
  if (!canEdit) return pill;

  return (
    <Popover open={open} onOpenChange={(o) => { if (o) { tone.capture(); setFreeText(state === "desfavoravel" && detail && detail !== "PEC 30 HORAS" ? detail : ""); } setOpen(o); }}>
      <PopoverTrigger asChild>{pill}</PopoverTrigger>
      <PopoverContent align="end" className="notes-scroll max-h-[70vh] w-[22rem] max-w-[92vw] overflow-y-auto p-3" style={tone.style} onClick={(e) => e.stopPropagation()}>
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Status do PSM</p>
        <div className="space-y-2.5">
          {PSM_OPTIONS.map((g) => (
            <div key={g.state}>
              <p className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold text-foreground"><span className={cn("h-1.5 w-1.5 rounded-full", DOT[g.state])} />{g.group}</p>
              <div className="flex flex-wrap gap-1.5">
                {g.items.filter((i) => !i.free).map((i) => (
                  <button
                    key={i.label}
                    type="button"
                    aria-pressed={isCurrent(g.state, i.detail)}
                    onClick={() => pick(g.state, i.detail)}
                    className={cn(
                      "rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors",
                      isCurrent(g.state, i.detail) ? cn("border-transparent", PILL[g.state], "ring-1 ring-current") : "border-border/70 text-foreground hover:bg-muted",
                    )}
                  >
                    {i.label}
                  </button>
                ))}
              </div>
              {g.items.some((i) => i.free) && (
                <form className="mt-1.5 flex items-center gap-1.5" onSubmit={(e) => { e.preventDefault(); if (freeText.trim()) pick(g.state, freeText.trim().toUpperCase()); }}>
                  <input
                    value={freeText}
                    onChange={(e) => setFreeText(e.target.value)}
                    placeholder="Desfavorável com pendência: qual? (ex.: parecer da cardiologia)"
                    className="h-8 min-w-0 flex-1 rounded-lg border border-border/60 bg-background px-2 text-[11px] outline-none focus:border-critical/50"
                  />
                  <button type="submit" disabled={!freeText.trim()} className="h-8 shrink-0 rounded-lg border border-critical/40 bg-critical/10 px-2.5 text-[11px] font-semibold text-critical disabled:opacity-40">Aplicar</button>
                </form>
              )}
            </div>
          ))}
        </div>
        {state && (
          <button type="button" onClick={() => { onChange({ psmStatus: null, psmDetail: null, bedRequestNumber: null }); setOpen(false); }} className="mt-3 inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground">
            <X className="h-3 w-3" /> Remover status do PSM
          </button>
        )}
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
