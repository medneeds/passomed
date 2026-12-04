import { BedDouble } from "lucide-react";
import { Patient } from "@/types/patient";
import { cn } from "@/lib/utils";
import { useSectorStayTimer } from "@/hooks/useSectorStayTimer";
import { formatTps } from "@/utils/stayTime";
import { openPatientInList } from "@/lib/mapView";

type Tone = "red" | "yellow" | "blue" | "neutral";

const TONE: Record<Tone, { bar: string; ring: string; bed: string }> = {
  red: { bar: "bg-red-500", ring: "hover:border-red-400/60 hover:shadow-red-500/10", bed: "text-red-600 dark:text-red-400" },
  yellow: { bar: "bg-amber-400", ring: "hover:border-amber-400/70 hover:shadow-amber-500/10", bed: "text-amber-600 dark:text-amber-400" },
  blue: { bar: "bg-blue-500", ring: "hover:border-blue-400/60 hover:shadow-blue-500/10", bed: "text-blue-600 dark:text-blue-400" },
  neutral: { bar: "bg-muted-foreground/40", ring: "hover:border-foreground/25", bed: "text-foreground" },
};

function formatAge(age: Patient["age"]): string {
  const text = String(age ?? "").trim();
  if (!text) return "—";
  return /^\d+$/.test(text) ? `${text} anos` : text.toLowerCase();
}

function BedTile({ patient, tone }: { patient: Patient; tone: Tone }) {
  const stay = useSectorStayTimer(patient.isVacant ? null : patient.admissionDate);
  const t = TONE[tone];

  if (patient.isVacant) {
    return (
      <button
        type="button"
        onClick={() => openPatientInList(patient.id)}
        title={`Leito ${patient.bedNumber} livre — abrir na lista`}
        className="group flex aspect-[5/4] min-h-[7.5rem] flex-col rounded-2xl border border-dashed border-border/70 bg-card/40 p-3 text-left transition-all duration-300 hover:border-foreground/25 hover:bg-card/70"
      >
        <span className="text-lg font-bold tabular-nums leading-none text-muted-foreground/70">{patient.bedNumber}</span>
        <span className="mt-auto flex items-center gap-1.5 text-xs font-medium text-muted-foreground/70">
          <BedDouble className="h-3.5 w-3.5" /> Livre
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => openPatientInList(patient.id)}
      title={`${patient.name || "Paciente"} — abrir cartão completo`}
      className={cn(
        "app-glass-surface group relative flex aspect-[5/4] min-h-[7.5rem] flex-col overflow-hidden rounded-2xl border border-border/60 p-3 text-left transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
        t.ring,
      )}
    >
      <span className={cn("absolute inset-y-3 left-0 w-[3px] rounded-r-full", t.bar)} aria-hidden />
      <span className="relative flex items-start justify-between gap-2">
        <span className={cn("text-lg font-bold tabular-nums leading-none", t.bed)}>{patient.bedNumber}</span>
        <span
          className={cn(
            "rounded-md border px-1.5 py-0.5 text-[10px] font-bold tabular-nums leading-none",
            stay ? stay.colorClasses : "border-transparent bg-muted/50 text-muted-foreground",
            stay?.level === "pulsing" && "animate-pulse",
          )}
          title="Tempo de permanência no setor"
        >
          TPS {stay ? formatTps(stay.totalMinutes) : "—"}
        </span>
      </span>
      <span className="relative mt-auto line-clamp-2 text-[13px] font-semibold uppercase leading-tight text-foreground">
        {patient.name || "SEM NOME"}
      </span>
      <span className="relative mt-1 text-[11px] text-muted-foreground">{formatAge(patient.age)}</span>
    </button>
  );
}

interface BedGridProps {
  patients: Patient[];
  tone?: Tone;
}

/** Formato grade do mapa: leito, nome, idade e TPS. Clicar abre o cartão completo na lista. */
export function BedGrid({ patients, tone = "neutral" }: BedGridProps) {
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-8 print:hidden">
      {patients.map((p) => (
        <BedTile key={p.id} patient={p} tone={tone} />
      ))}
    </div>
  );
}
