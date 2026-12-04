import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowLeftRight, ArrowRight, BedDouble, Loader2, Plus, Search } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { supabase } from "@/integrations/supabase/client";
import { useHospital } from "@/contexts/HospitalContext";
import { useDepartment } from "@/contexts/DepartmentContext";
import { toast } from "@/hooks/use-toast";
import type { Patient } from "@/types/patient";
import { bedSwapErrorMessage, swapBedAssignments } from "@/utils/bedSwap";
import { getNextBedNumber } from "@/utils/bedNaming";
import { cn } from "@/lib/utils";

type Sector = Patient["sector"];
const TONE: Record<string, string> = { red: "var(--critical)", yellow: "var(--warning)", blue: "var(--stable)" };
const ORDER: Sector[] = ["red", "yellow", "blue", "outside"];

interface Row { id: string; name: string | null; bed_number: string; sector: Sector; display_order: number | null; is_vacant: boolean | null }

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patient: Patient;
  sectorLabels: Record<string, string>;
  /** Mudança para leito vago, leito extra ou "fora das alas" (mesma regra do mapa). */
  onTransfer?: (patientId: string, sector: Sector, bedNumber?: string, vacantPlaceholderId?: string) => void | Promise<void>;
  onRefetch?: () => void | Promise<void>;
}

/** Realocação no painel lateral: todos os leitos do departamento, por setor, sem sair do mapa. */
export function PatientReallocationSheet({ open, onOpenChange, patient, sectorLabels, onTransfer, onRefetch }: Props) {
  const { currentHospital, currentState } = useHospital();
  const { currentDepartment } = useDepartment();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [swapTarget, setSwapTarget] = useState<Row | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setSearch(""); setSwapTarget(null);
    if (!currentHospital?.id || !currentState?.id) return;
    let cancelled = false;
    setLoading(true);
    (async () => {
      const { data, error } = await supabase
        .from("patients")
        .select("id, name, bed_number, sector, display_order, is_vacant")
        .eq("hospital_unit_id", currentHospital.id)
        .eq("state_id", currentState.id)
        .eq("department", currentDepartment)
        .neq("id", patient.id);
      if (cancelled) return;
      if (error) console.error("[Realocação] leitos", error);
      setRows(((data || []) as Row[]).filter((r) => r.id !== patient.id).sort((a, b) => a.bed_number.localeCompare(b.bed_number, "pt-BR", { numeric: true })));
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [open, patient.id, currentHospital?.id, currentState?.id, currentDepartment]);

  const isVacant = (r: Row) => !!r.is_vacant || !(r.name || "").trim();
  const groups = useMemo(() => {
    const q = search.trim().toUpperCase();
    const visible = q ? rows.filter((r) => r.bed_number.toUpperCase().includes(q) || (r.name || "").toUpperCase().includes(q)) : rows;
    return ORDER.filter((s) => sectorLabels[s]).map((s) => ({ sector: s, beds: visible.filter((r) => r.sector === s) }));
  }, [rows, search, sectorLabels]);

  const run = async (fn: () => void | Promise<void>) => {
    setBusy(true);
    try { await fn(); onOpenChange(false); } finally { setBusy(false); }
  };
  const moveToVacant = (r: Row) => run(async () => { await onTransfer?.(patient.id, r.sector, r.bed_number, r.id); });
  const moveToExtra = (sector: Sector) => run(async () => {
    if (sector === "outside") { await onTransfer?.(patient.id, sector); return; }
    const taken = rows.filter((r) => r.sector === sector).map((r) => r.bed_number);
    if (patient.sector === sector) taken.push(patient.bedNumber);
    await onTransfer?.(patient.id, sector, getNextBedNumber(sector, taken, currentDepartment));
  });
  const confirmSwap = () => swapTarget && run(async () => {
    try {
      await swapBedAssignments(
        { id: patient.id, bedNumber: patient.bedNumber, sector: patient.sector, displayOrder: patient.displayOrder },
        { id: swapTarget.id, bedNumber: swapTarget.bed_number, sector: swapTarget.sector, displayOrder: swapTarget.display_order },
      );
      toast({ title: "Permuta realizada", description: `${patient.name} → ${swapTarget.bed_number} · ${swapTarget.name} → ${patient.bedNumber}` });
      await onRefetch?.();
    } catch (err) {
      console.error("[Realocação] permuta", err);
      toast({ title: "Erro na permuta", description: bedSwapErrorMessage(err), variant: "destructive" });
      throw err;
    }
  }).catch(() => undefined);

  const tone = (s: string) => ({ ["--rl-tone" as string]: TONE[s] || "var(--muted-foreground)" });

  return (
    <Sheet open={open} onOpenChange={(o) => { if (!busy) onOpenChange(o); }}>
      <SheetContent
        side="right"
        className="side-flow flex w-[min(25rem,92vw)] flex-col gap-0 border-l border-[hsl(var(--mv-tone)/0.25)] p-0 shadow-2xl sm:max-w-none"
        style={{ ["--mv-tone" as string]: TONE[patient.sector] || "var(--primary)", ["--clinical-glass-tone" as string]: "var(--mv-tone)" }}
      >
        <SheetHeader className="space-y-1 border-b border-border/50 px-5 py-4 text-left">
          <div className="flex items-center gap-2">
            {swapTarget && (
              <button type="button" onClick={() => setSwapTarget(null)} disabled={busy} aria-label="Voltar aos leitos" className="-ml-1.5 inline-flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-[hsl(var(--mv-tone)/0.1)] hover:text-[hsl(var(--mv-tone))]">
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <SheetTitle className="text-base">{swapTarget ? "Confirmar permuta" : "Realocação"}</SheetTitle>
          </div>
          <SheetDescription className="text-xs">
            <span className="font-bold text-[hsl(var(--mv-tone))]">{patient.bedNumber}</span> · {patient.name}
          </SheetDescription>
        </SheetHeader>

        {swapTarget ? (
          <div className="flex flex-1 flex-col gap-4 px-5 py-5">
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
              {[{ bed: patient.bedNumber, name: patient.name, sector: patient.sector }, { bed: swapTarget.bed_number, name: swapTarget.name || "", sector: swapTarget.sector }].map((x, i) => (
                <div key={x.bed} className={cn("rounded-xl border border-[hsl(var(--rl-tone)/0.35)] bg-[hsl(var(--rl-tone)/0.06)] p-3", i === 1 && "order-3")} style={tone(x.sector)}>
                  <p className="text-lg font-bold leading-none text-[hsl(var(--rl-tone))]">{x.bed}</p>
                  <p className="mt-1 text-[10px] uppercase tracking-wide text-muted-foreground">{sectorLabels[x.sector]}</p>
                  <p className="mt-2 text-xs font-semibold uppercase leading-snug">{x.name}</p>
                </div>
              ))}
              <ArrowLeftRight className="order-2 h-4 w-4 text-muted-foreground" />
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Só o leito muda. Notas clínicas, PSM, pendências e o histórico continuam com cada paciente.
            </p>
            <div className="mt-auto flex justify-end gap-2 border-t border-border/50 pt-3">
              <button type="button" disabled={busy} onClick={() => setSwapTarget(null)} className="h-9 rounded-lg px-3 text-xs font-medium text-muted-foreground hover:text-foreground">Voltar</button>
              <button type="button" disabled={busy} onClick={confirmSwap} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[hsl(var(--mv-tone)/0.45)] bg-[hsl(var(--mv-tone)/0.12)] px-3.5 text-xs font-semibold text-[hsl(var(--mv-tone))] disabled:opacity-50">
                {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Trocar leitos
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="relative px-5 pt-4">
              <Search className="pointer-events-none absolute left-8 top-1/2 mt-2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar leito ou paciente" className="h-9 w-full rounded-lg border border-border/60 bg-background pl-8 pr-3 text-xs outline-none focus:border-[hsl(var(--mv-tone)/0.5)]" />
            </div>
            <div className="notes-scroll flex-1 space-y-5 overflow-y-auto px-5 py-4">
              {loading ? (
                <div className="flex items-center justify-center py-10 text-xs text-muted-foreground"><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Carregando leitos…</div>
              ) : groups.map((g) => (
                <section key={g.sector} style={tone(g.sector)}>
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                      <span className="h-1.5 w-1.5 rounded-full bg-[hsl(var(--rl-tone))]" />{sectorLabels[g.sector]}
                      {g.sector === patient.sector && <span className="normal-case tracking-normal text-[hsl(var(--rl-tone))]">· setor atual</span>}
                    </h3>
                    {!search && (g.sector !== "outside" || patient.sector !== "outside") && (
                      <button type="button" disabled={busy} onClick={() => moveToExtra(g.sector)} className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold text-[hsl(var(--rl-tone))] hover:bg-[hsl(var(--rl-tone)/0.1)]">
                        <Plus className="h-3 w-3" />{g.sector === "outside" ? "Mover para cá" : "Leito extra"}
                      </button>
                    )}
                  </div>
                  {g.beds.length === 0 ? (
                    <p className="text-[11px] text-muted-foreground/70">{search ? "Nada encontrado." : "Sem outros leitos neste setor."}</p>
                  ) : (
                    <div className="space-y-1">
                      {g.beds.map((r) => {
                        const vacant = isVacant(r);
                        return (
                          <button
                            key={r.id}
                            type="button"
                            disabled={busy}
                            onClick={() => (vacant ? moveToVacant(r) : setSwapTarget(r))}
                            className={cn(
                              "group flex w-full items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left transition-all hover:border-[hsl(var(--rl-tone)/0.55)] hover:bg-[hsl(var(--rl-tone)/0.07)] disabled:opacity-50",
                              vacant ? "border-dashed border-border/70" : "border-border/60",
                            )}
                          >
                            <span className="inline-flex h-7 min-w-[2.6rem] items-center justify-center rounded-lg bg-[hsl(var(--rl-tone)/0.1)] px-1.5 text-[11px] font-bold text-[hsl(var(--rl-tone))]">{r.bed_number}</span>
                            <span className="min-w-0 flex-1">
                              {vacant ? (
                                <span className="flex items-center gap-1.5 text-xs italic text-muted-foreground"><BedDouble className="h-3.5 w-3.5" /> Leito disponível</span>
                              ) : (
                                <span className="block truncate text-xs font-semibold uppercase">{r.name}</span>
                              )}
                            </span>
                            <span className="inline-flex shrink-0 items-center gap-1 text-[10px] font-semibold text-muted-foreground group-hover:text-[hsl(var(--rl-tone))]">
                              {vacant ? <>Mover <ArrowRight className="h-3 w-3" /></> : <>Permutar <ArrowLeftRight className="h-3 w-3" /></>}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>
              ))}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
