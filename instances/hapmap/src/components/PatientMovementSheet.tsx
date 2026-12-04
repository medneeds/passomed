import { ArrowRight, Building2, DoorOpen, LogOut } from "lucide-react";
import type { ReactNode } from "react";
import type { Patient } from "@/types/patient";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";

export interface MovementOption { key: string; label: string; hint: string; onSelect: () => void }

interface Props {
  patient: Patient;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Destinos dentro do hospital (o paciente continua internado). */
  internal: MovementOption[];
  /** Saídas do hospital (alta, óbito, transferência externa). */
  exits: MovementOption[];
}

const TONE: Record<string, string> = { red: "var(--critical)", yellow: "var(--warning)", blue: "var(--stable)" };

function Group({ icon, title, hint, options, close }: { icon: ReactNode; title: string; hint: string; options: MovementOption[]; close: () => void }) {
  if (options.length === 0) return null;
  return (
    <section>
      <div className="mb-2 flex items-center gap-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[hsl(var(--mv-tone)/0.1)] text-[hsl(var(--mv-tone))]">{icon}</span>
        <div>
          <p className="text-[13px] font-semibold leading-tight text-foreground">{title}</p>
          <p className="text-[11px] leading-tight text-muted-foreground">{hint}</p>
        </div>
      </div>
      <div className="space-y-1.5">
        {options.map((o) => (
          <button
            key={o.key}
            type="button"
            onClick={() => { close(); o.onSelect(); }}
            className="group flex w-full items-center gap-3 rounded-xl border border-border/60 px-3 py-2.5 text-left transition-all duration-200 hover:border-[hsl(var(--mv-tone)/0.55)] hover:bg-[hsl(var(--mv-tone)/0.07)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--mv-tone)/0.4)]"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-foreground">{o.label}</span>
              <span className="block text-[11px] text-muted-foreground">{o.hint}</span>
            </span>
            <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-all group-hover:translate-x-0.5 group-hover:text-[hsl(var(--mv-tone))]" />
          </button>
        ))}
      </div>
    </section>
  );
}

/** Painel lateral de movimentação: primeiro "para onde", depois o registro da movimentação escolhida. */
export function PatientMovementSheet({ patient, open, onOpenChange, internal, exits }: Props) {
  const close = () => onOpenChange(false);
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="side-flow flex w-[min(24rem,92vw)] flex-col gap-0 border-l border-[hsl(var(--mv-tone)/0.25)] p-0 shadow-2xl sm:max-w-none"
        style={{ ["--mv-tone" as string]: TONE[patient.sector] || "var(--primary)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <SheetHeader className="space-y-1 border-b border-border/50 px-5 py-4 text-left">
          <SheetTitle className="text-base">Movimentação</SheetTitle>
          <SheetDescription className="text-xs">
            <span className="font-bold text-[hsl(var(--mv-tone))]">{patient.bedNumber}</span> · {patient.name}
          </SheetDescription>
        </SheetHeader>
        <div className="notes-scroll flex-1 space-y-6 overflow-y-auto px-5 py-5" style={{ ["--clinical-glass-tone" as string]: "var(--mv-tone)" }}>
          <Group icon={<Building2 className="h-4 w-4" />} title="Transferência interna" hint="O paciente continua no hospital, em outro setor" options={internal} close={close} />
          <Group icon={<LogOut className="h-4 w-4" />} title="Saída do hospital" hint="Encerra a permanência neste hospital" options={exits} close={close} />
          {internal.length + exits.length === 0 && (
            <p className="flex items-center gap-2 text-sm text-muted-foreground"><DoorOpen className="h-4 w-4" /> Seu perfil não registra movimentações.</p>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
