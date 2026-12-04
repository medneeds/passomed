import { BedDouble } from "lucide-react";
import { cn } from "@/lib/utils";
import { Patient } from "@/types/patient";
import { useSectorStayTimer } from "@/hooks/useSectorStayTimer";
import { formatTps } from "@/utils/stayTime";
import { openPatientInList } from "@/lib/mapView";
import { bedDragProps, bedDropProps } from "@/lib/bedDrag";

function formatAge(age: Patient["age"]): string {
  const text = String(age ?? "").trim();
  if (!text) return "—";
  return /^\d+$/.test(text) ? `${text} anos` : text.toLowerCase();
}

function BedTile({ patient, canDrag }: { patient: Patient; canDrag: boolean }) {
  const stay = useSectorStayTimer(patient.isVacant ? null : patient.admissionDate);

  if (patient.isVacant) {
    return (
      <button
        type="button"
        {...(canDrag ? bedDropProps(patient.id) : {})}
        onClick={() => openPatientInList(patient.id)}
        title={`Leito ${patient.bedNumber} livre — solte um paciente aqui ou clique para abrir na lista`}
        className="bed-tile bed-tile-vacant group flex aspect-[5/4] min-h-[7.5rem] flex-col rounded-2xl border border-dashed p-3 text-left transition-all duration-300"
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
      {...bedDragProps(patient.id, canDrag && !!patient.name)}
      {...(canDrag ? bedDropProps(patient.id) : {})}
      onClick={() => openPatientInList(patient.id)}
      title={`${patient.name || "Paciente"} — clique para abrir; arraste para outro leito para mudar ou trocar`}
      className="bed-tile bed-tile-occupied group relative flex aspect-[5/4] min-h-[7.5rem] flex-col overflow-hidden rounded-2xl border p-3 text-left transition-all duration-300 hover:-translate-y-0.5 focus-visible:outline-none"
    >
      <span className="bed-tile-bar absolute inset-y-3 left-0 w-[3px] rounded-r-full" aria-hidden />
      <span className="relative flex items-start justify-between gap-2">
        <span className="bed-tile-bed text-lg font-bold tabular-nums leading-none">{patient.bedNumber}</span>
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
  /** Arrastar entre leitos (emergência). Na UTI a realocação segue o fluxo próprio. */
  canDrag?: boolean;
}

/** Formato grade do mapa: leito, nome, idade e TPS. Clicar abre o cartão completo na lista.
 * A cor vem do setor (variável --clinical-glass-tone herdada da seção). */
export function BedGrid({ patients, canDrag = false }: BedGridProps) {
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-8 print:hidden">
      {patients.map((p) => (
        <BedTile key={p.id} patient={p} canDrag={canDrag} />
      ))}
    </div>
  );
}
