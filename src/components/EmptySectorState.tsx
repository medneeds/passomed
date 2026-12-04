import { BedDouble, Plus } from "lucide-react";

interface EmptySectorStateProps {
  sectorName: string;
  sectorIcon: string;
  onAddBed?: () => void;
}

/** Setor sem leitos: uma linha discreta, na cor do setor, com a ação ao lado. */
export function EmptySectorState({ sectorName, onAddBed }: EmptySectorStateProps) {
  return (
    <div
      className="flex items-center justify-between gap-2 rounded-md border border-dashed px-3 py-1.5 animate-fade-in"
      style={{
        borderColor: "hsl(var(--clinical-glass-tone, var(--muted-foreground)) / 0.3)",
        background: "hsl(var(--clinical-glass-tone, var(--muted-foreground)) / 0.03)",
      }}
      aria-label={`${sectorName}: sem leitos`}
    >
      <span className="flex items-center gap-2 text-xs italic text-muted-foreground">
        <BedDouble className="h-3.5 w-3.5 opacity-60" />
        Sem leitos
      </span>
      {onAddBed && (
        <button
          type="button"
          onClick={onAddBed}
          className="sector-tone-action inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-muted-foreground transition-colors"
        >
          <Plus className="h-3.5 w-3.5" />
          Adicionar leito
        </button>
      )}
    </div>
  );
}
