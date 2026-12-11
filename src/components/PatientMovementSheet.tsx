import { useState } from "react";
import { ArrowLeft, ArrowRight, Building2, LogOut } from "lucide-react";
import type { ReactNode } from "react";
import type { Patient } from "@/types/patient";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { PatientMovementDialog } from "./PatientMovementDialog";
import { TransferToUtiDialog } from "./TransferToUtiDialog";

type MovementType = "ALTA" | "ÓBITO" | "TRANSFERÊNCIA";
type Step =
  | { kind: "menu" }
  | { kind: "uti" }
  | { kind: "form"; title: string; hint: string; type: MovementType; mode?: "internal" | "external" | "evasion"; destination?: string };

interface Props {
  patient: Patient;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Setor (departamento) atual, usado no rótulo de origem da transferência para a UTI. */
  department: string;
  /** Emergência adulto: a ida para a UTI passa pela fila de trânsito da UTI. */
  utiTransit?: boolean;
  /** Bloqueio enquanto houver protocolo ativo; devolve false (e avisa) quando não pode seguir. */
  canProceed?: () => boolean;
  /** Depois de alta, óbito, evasão ou transferência registrada (o cartão libera o leito). */
  onMovementSuccess?: () => void | Promise<void>;
  /** Depois de enviar para a UTI. */
  onTransferred?: () => void;
}

const TONE: Record<string, string> = { red: "var(--critical)", yellow: "var(--warning)", blue: "var(--stable)" };

/** Setores internos do hospital para onde o paciente pode ir. */
const INTERNAL_SECTORS: { label: string; hint: string; destination?: string }[] = [
  { label: "Posto de internação (enfermaria)", hint: "Leito de enfermaria", destination: "ENFERMARIA" },
  { label: "Centro cirúrgico", hint: "Procedimento cirúrgico", destination: "CENTRO CIRÚRGICO" },
  { label: "Hemodinâmica", hint: "Procedimento hemodinâmico", destination: "HEMODINÂMICA" },
  { label: "Outro setor", hint: "Informar o nome do setor" },
];

function Option({ label, hint, onClick }: { label: string; hint: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-full items-center gap-3 rounded-xl border border-border/60 px-3 py-2.5 text-left transition-all duration-200 hover:border-[hsl(var(--mv-tone)/0.55)] hover:bg-[hsl(var(--mv-tone)/0.07)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--mv-tone)/0.4)]"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-foreground">{label}</span>
        <span className="block text-[11px] text-muted-foreground">{hint}</span>
      </span>
      <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-all group-hover:translate-x-0.5 group-hover:text-[hsl(var(--mv-tone))]" />
    </button>
  );
}

function Group({ icon, title, hint, children }: { icon: ReactNode; title: string; hint: string; children: ReactNode }) {
  return (
    <section>
      <div className="mb-2 flex items-center gap-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[hsl(var(--mv-tone)/0.1)] text-[hsl(var(--mv-tone))]">{icon}</span>
        <div>
          <p className="text-[13px] font-semibold leading-tight text-foreground">{title}</p>
          <p className="text-[11px] leading-tight text-muted-foreground">{hint}</p>
        </div>
      </div>
      <div className="space-y-1.5">{children}</div>
    </section>
  );
}

/**
 * Painel lateral de movimentação. Tudo acontece aqui dentro, em dois passos:
 * 1) para onde o paciente vai; 2) o registro. O mapa continua visível ao lado.
 */
export function PatientMovementSheet({ patient, open, onOpenChange, department, utiTransit, canProceed, onMovementSuccess, onTransferred }: Props) {
  const [step, setStep] = useState<Step>({ kind: "menu" });
  const go = (next: Step) => { if (!canProceed || canProceed()) setStep(next); };
  const back = () => setStep({ kind: "menu" });
  const close = () => { setStep({ kind: "menu" }); onOpenChange(false); };

  const title = step.kind === "menu" ? "Movimentação" : step.kind === "uti" ? "Transferir para a UTI" : step.title;
  const subtitle = step.kind === "form" ? step.hint : step.kind === "uti" ? "Escolha a UTI de destino" : null;

  return (
    <Sheet open={open} onOpenChange={(o) => (o ? onOpenChange(true) : close())}>
      <SheetContent
        side="right"
        className="side-flow flex w-[min(24rem,92vw)] flex-col gap-0 border-l border-[hsl(var(--mv-tone)/0.25)] p-0 shadow-2xl sm:max-w-none"
        style={{ ["--mv-tone" as string]: TONE[patient.sector] || "var(--primary)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <SheetHeader className="space-y-1 border-b border-border/50 px-5 py-4 text-left">
          <div className="flex items-center gap-2">
            {step.kind !== "menu" && (
              <button type="button" onClick={back} aria-label="Voltar às opções" className="-ml-1.5 inline-flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-[hsl(var(--mv-tone)/0.1)] hover:text-[hsl(var(--mv-tone))]">
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <SheetTitle className="text-base">{title}</SheetTitle>
          </div>
          <SheetDescription className="text-xs">
            <span className="font-bold text-[hsl(var(--mv-tone))]">{patient.bedNumber}</span> · {patient.name}
            {subtitle ? <span className="block pt-0.5 text-muted-foreground">{subtitle}</span> : null}
          </SheetDescription>
        </SheetHeader>

        <div className="notes-scroll flex-1 space-y-6 overflow-y-auto px-5 py-5" style={{ ["--clinical-glass-tone" as string]: "var(--mv-tone)" }}>
          {step.kind === "menu" && (
            <>
              <Group icon={<Building2 className="h-4 w-4" />} title="Transferência interna" hint="O paciente continua no hospital, em outro setor">
                {utiTransit && <Option label="UTI" hint="Escolher a unidade de destino" onClick={() => go({ kind: "uti" })} />}
                {INTERNAL_SECTORS.map((s) => (
                  <Option key={s.label} label={s.label} hint={s.hint} onClick={() => go({ kind: "form", title: s.destination ? s.label : "Outro setor do hospital", hint: "Transferência interna", type: "TRANSFERÊNCIA", mode: "internal", destination: s.destination })} />
                ))}
              </Group>
              <Group icon={<LogOut className="h-4 w-4" />} title="Saída do hospital" hint="Encerra a permanência neste hospital">
                <Option label="Alta" hint="Alta hospitalar" onClick={() => go({ kind: "form", title: "Alta", hint: "Saída do hospital", type: "ALTA" })} />
                <Option label="Transferência externa" hint="Outro hospital ou serviço" onClick={() => go({ kind: "form", title: "Transferência externa", hint: "Saída do hospital", type: "TRANSFERÊNCIA", mode: "external" })} />
                <Option label="Evasão" hint="Paciente deixou o hospital sem alta" onClick={() => go({ kind: "form", title: "Evasão", hint: "Saída do hospital", type: "ALTA", mode: "evasion" })} />
                <Option label="Óbito" hint="Registro de óbito" onClick={() => go({ kind: "form", title: "Óbito", hint: "Saída do hospital", type: "ÓBITO" })} />
              </Group>
            </>
          )}

          {step.kind === "uti" && (
            <TransferToUtiDialog
              embedded
              open
              onOpenChange={(o) => { if (!o) back(); }}
              patient={patient}
              department={department}
              onTransferred={() => { close(); onTransferred?.(); }}
            />
          )}

          {step.kind === "form" && (
            <PatientMovementDialog
              key={`${step.type}-${step.mode ?? ""}-${step.destination ?? ""}`}
              embedded
              isOpen
              patient={patient}
              movementType={step.type}
              mode={step.mode}
              presetDestination={step.destination}
              onClose={() => { if (open) back(); }}
              onSuccess={async () => { close(); await onMovementSuccess?.(); }}
            />
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
