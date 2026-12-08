import { useState, type ReactNode } from "react";
import { Check, X } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import type { MedicalResponsibility, PatientCategory } from "@/types/patient";
import {
  RESPONSIBILITY_ROLES, ResponsibilityDraft, ResponsibilityRole,
  buildResponsibility, readResponsibility, sameResponsibility, suggestedCategory,
} from "@/utils/medicalResponsibility";

interface Props {
  value?: MedicalResponsibility;
  /** Cor do setor (r g b em HSL, como nas demais caixas do cartão). */
  tone: string;
  disabled?: boolean;
  onSave: (value: MedicalResponsibility, suggested: PatientCategory) => void;
  /** O botão do cartão que abre a caixa (o "+" ou a sigla ao lado do leito). */
  children: ReactNode;
}

const FIELD =
  "h-7 w-full rounded-md border border-border/70 bg-background px-2 text-[11px] outline-none transition-colors placeholder:text-muted-foreground/60 focus:border-[hsl(var(--clinical-glass-tone,var(--primary)))]";

/**
 * Responsabilidade médica do paciente, na mesma caixa pequena dos atalhos das colunas: abre ao
 * lado do leito, permite marcar mais de uma atribuição e grava a cada marcação.
 */
export function ResponsibilityPopover({ value, tone, disabled, onSave, children }: Props) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<ResponsibilityDraft>(() => readResponsibility(value));

  const commit = (next: ResponsibilityDraft) => {
    const built = buildResponsibility(next);
    if (!sameResponsibility(built, value)) onSave(built, suggestedCategory(built));
  };
  const change = (patch: Partial<ResponsibilityDraft>, save = false) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    if (save) commit(next);
  };
  const toggle = (id: ResponsibilityRole) =>
    change({ roles: draft.roles.includes(id) ? draft.roles.filter((r) => r !== id) : [...draft.roles, id] }, true);

  const hasLeader = draft.roles.includes("lider");
  const hasDesk = draft.roles.some((r) => r !== "lider") || !!draft.other.trim();
  const any = draft.roles.length > 0 || !!draft.other.trim();
  const text = (key: "other" | "office" | "doctors" | "leaders", placeholder: string, label: string) => (
    <input
      value={draft[key]}
      onChange={(e) => change({ [key]: e.target.value })}
      onBlur={() => commit(draft)}
      onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); commit(draft); (e.target as HTMLInputElement).blur(); } }}
      placeholder={placeholder}
      aria-label={label}
      className={FIELD}
    />
  );

  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        if (disabled) return;
        if (o) setDraft(readResponsibility(value));
        else commit(draft);
        setOpen(o);
      }}
    >
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent
        align="start"
        side="bottom"
        className="w-60 p-1.5"
        style={{ ["--clinical-glass-tone" as string]: tone }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-1.5 pb-1 pt-0.5">
          <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Responsabilidade médica</span>
          {any && (
            <button
              type="button"
              onClick={() => change({ roles: [], other: "" }, true)}
              className="inline-flex items-center gap-0.5 rounded px-1 text-[10px] text-muted-foreground hover:text-destructive"
            >
              <X className="h-3 w-3" /> Limpar
            </button>
          )}
        </div>
        {RESPONSIBILITY_ROLES.map((role) => {
          const on = draft.roles.includes(role.id);
          return (
            <button
              key={role.id}
              type="button"
              role="menuitemcheckbox"
              aria-checked={on}
              onClick={() => toggle(role.id)}
              className="flex w-full items-center gap-2 rounded-md px-1.5 py-1.5 text-left transition-colors hover:bg-muted"
            >
              <span
                className={cn(
                  "flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[4px] border transition-colors",
                  on ? "border-transparent bg-[hsl(var(--clinical-glass-tone,var(--primary)))] text-white" : "border-muted-foreground/40",
                )}
              >
                {on && <Check className="h-2.5 w-2.5" strokeWidth={3.5} />}
              </span>
              <span className={cn("whitespace-nowrap text-[11px] font-medium", on && "text-[hsl(var(--clinical-glass-tone,var(--primary)))]")}>{role.label}</span>
              <span className="ml-auto truncate text-[10px] text-muted-foreground">{role.hint}</span>
            </button>
          );
        })}
        <div className="space-y-1 border-t border-border/50 px-1 pb-0.5 pt-1.5">
          {text("other", "Outra especialidade (ex.: Nefro, Cardio)", "Outra especialidade em acompanhamento")}
          {(hasDesk || hasLeader) && (
            <div className="grid grid-cols-[4.5rem_1fr] gap-1">
              {hasDesk ? text("office", "Consult.", "Número do consultório") : <span />}
              {hasDesk ? text("doctors", "Médico(s)", "Nomes dos médicos") : text("leaders", "Líder(es)", "Nomes dos médicos líderes")}
            </div>
          )}
          {hasDesk && hasLeader && text("leaders", "Líder(es)", "Nomes dos médicos líderes")}
        </div>
      </PopoverContent>
    </Popover>
  );
}
