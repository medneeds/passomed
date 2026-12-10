import { useMemo, useState } from "react";
import { CalendarPlus, Check, UserRound, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { GlassAction, GlassPanel } from "@/components/app/GlassToolbar";
import { holidayName, weeksOfCalendar } from "./engine";
import { activeShifts, coverage, projectMonth, shortName, workload, type SectorConfig } from "./model";

const LABEL = "text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground";
const DAY = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

/** Projeção do mês: como a escala nasce só com o padrão e as ausências. Nada é gravado. */
export function ProjectionView({ config, month, monthLabel, groupName, hasSchedule, highlight, onHighlight, onGenerate }: {
  config: SectorConfig; month: string; monthLabel: string; groupName: string; hasSchedule: boolean;
  highlight: string | null; onHighlight: (memberId: string | null) => void; onGenerate: () => void;
}) {
  const projected = useMemo(() => projectMonth(config, month), [config, month]);
  const cov = useMemo(() => coverage(config, projected), [config, projected]);
  const load = useMemo(() => workload(config, projected).filter((l) => l.count), [config, projected]);
  const shifts = useMemo(() => activeShifts(config), [config]);
  const weeks = useMemo(() => weeksOfCalendar(month), [month]);
  const [day, setDay] = useState<string | null>(null);
  const byDay = useMemo(() => { const m = new Map<string, typeof cov.days>(); for (const d of cov.days) m.set(d.date, [...(m.get(d.date) ?? []), d]); return m; }, [cov]);
  const mineDays = useMemo(() => new Set(projected.slots.filter((s) => highlight && s.profileId === highlight).map((s) => `${s.date}|${s.shiftId}`)), [projected, highlight]);
  const mine = load.find((l) => l.member.id === highlight);
  const who = config.team.find((m) => m.id === highlight);
  const detail = day ? shifts.map((sh) => ({ sh, info: byDay.get(day)?.find((d) => d.shift.id === sh.id), names: projected.slots.filter((s) => s.date === day && s.shiftId === sh.id && s.profileId).map((s) => ({ id: s.profileId!, name: shortName(config, s.profileId) })) })).filter((x) => x.info) : [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto min-w-0">
          <p className={LABEL}>Projeção · {groupName}</p>
          <p className="text-lg font-bold tracking-tight">{monthLabel}</p>
          <p className="text-[11px] text-muted-foreground">Como o mês nasce com o padrão, as regras por profissional e as ausências. {hasSchedule ? "Este mês já tem escala gerada: a projeção mostra o que o padrão geraria hoje." : "Nada é gravado até você gerar o mês."}</p>
        </div>
        {!hasSchedule && <GlassAction primary icon={CalendarPlus} onClick={onGenerate}>Gerar este mês</GlassAction>}
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {([[cov.required, "plantões necessários", false], [cov.percent === null ? "—" : `${cov.percent}%`, "cobertura projetada", false], [cov.furos, "furos projetados", cov.furos > 0], [load.length, "médicos escalados", false]] as const).map(([v, l, bad]) => (
          <GlassPanel key={l} className={cn("px-4 py-3", bad && "border-destructive/40")}><p className={cn("text-2xl font-bold tabular-nums tracking-tight", bad && "text-destructive")}>{v}</p><p className="text-[11px] text-muted-foreground">{l}</p></GlassPanel>
        ))}
      </div>

      {who && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-primary/40 bg-primary/[0.07] px-3 py-2 text-xs">
          <UserRound className="h-4 w-4 text-primary" />
          <span className="min-w-0 flex-1"><strong>{who.name}</strong> · {mine ? `${mine.count} plantões · ${mine.hours} h em ${monthLabel.toLowerCase()}` : "sem plantão projetado neste mês"}</span>
          <button type="button" aria-label="Tirar destaque" onClick={() => onHighlight(null)} className="grid h-6 w-6 place-items-center rounded-md text-muted-foreground hover:text-foreground"><X className="h-3.5 w-3.5" /></button>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_260px]">
        <GlassPanel className="p-2 sm:p-3">
          <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
            {DAY.map((d, i) => <p key={d} className={cn("pb-1 text-center text-[10px] font-semibold uppercase tracking-wide", i === 0 || i === 6 ? "text-primary" : "text-muted-foreground")}>{d}</p>)}
            {weeks.flat().map((date, i) => {
              if (!date) return <span key={i} className="min-h-[3.5rem] rounded-lg bg-muted/20" />;
              const list = byDay.get(date) ?? [];
              const short = list.reduce((a, d) => a + d.shortage, 0);
              const mineHere = list.some((d) => mineDays.has(`${date}|${d.shift.id}`));
              const holiday = holidayName(date);
              return (
                <button key={date} type="button" aria-pressed={day === date} title={holiday ?? undefined} onClick={() => setDay(day === date ? null : date)}
                  className={cn("min-h-[3.5rem] rounded-lg border p-1 text-left transition-all duration-150 hover:-translate-y-px hover:shadow-sm sm:p-1.5",
                    short ? "border-destructive/40 bg-destructive/[0.06]" : "border-emerald-500/30 bg-emerald-500/[0.05]",
                    mineHere && "ring-2 ring-primary ring-offset-1 ring-offset-background", day === date && "border-primary shadow-md")}>
                  <span className="flex items-center justify-between gap-1">
                    <span className={cn("text-xs font-bold tabular-nums", holiday && "text-primary")}>{Number(date.slice(8))}</span>
                    {short > 0 && <span className="rounded-full bg-destructive px-1.5 text-[9px] font-bold leading-4 text-destructive-foreground">-{short}</span>}
                  </span>
                  <span className="mt-1 block space-y-0.5">
                    {list.map((d) => (
                      <span key={d.shift.id} className="flex items-center gap-1">
                        <span className={cn("h-1.5 min-w-1.5 flex-1 rounded-full sm:max-w-[1.25rem]", d.shortage ? "bg-destructive" : "bg-emerald-500", mineDays.has(`${date}|${d.shift.id}`) && "outline outline-2 outline-primary")} />
                        <span className={cn("hidden flex-[3] truncate text-[9px] leading-none sm:block", d.shortage ? "font-semibold text-destructive" : "text-muted-foreground")}>{d.shift.name.slice(0, 5)} {d.filled}/{d.required}</span>
                      </span>
                    ))}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-muted-foreground">
            <span className="flex items-center gap-1"><span className="h-1.5 w-4 rounded-full bg-emerald-500" />turno coberto</span>
            <span className="flex items-center gap-1"><span className="h-1.5 w-4 rounded-full bg-destructive" />turno com furo</span>
            {who && <span className="flex items-center gap-1"><span className="h-3 w-3 rounded border-2 border-primary" />dia de {who.name.split(" ")[0]}</span>}
            <span>Toque num dia para ver quem está em cada turno.</span>
          </p>
        </GlassPanel>

        <div className="space-y-3">
          {day && (
            <GlassPanel className="p-3">
              <p className={LABEL}>{day.slice(8)}/{day.slice(5, 7)} · {DAY[new Date(day + "T12:00:00").getDay()]}{holidayName(day) ? ` · ${holidayName(day)}` : ""}</p>
              <ul className="mt-2 space-y-2">
                {detail.map(({ sh, info, names }) => (
                  <li key={sh.id} className="text-xs">
                    <p className="flex items-center justify-between gap-2"><span className="font-semibold">{sh.name} <span className="font-normal text-muted-foreground">{sh.startTime}–{sh.endTime}</span></span>
                      {info!.shortage ? <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-[10px] font-bold text-destructive">{info!.shortage === 1 ? "falta 1" : `faltam ${info!.shortage}`}</span> : <Check className="h-3.5 w-3.5 text-emerald-600" />}</p>
                    <p className="mt-0.5 leading-snug text-muted-foreground">{names.length ? names.map((n, i) => <span key={n.id + i} className={cn(n.id === highlight && "font-bold text-primary")}>{i ? ", " : ""}{n.name}</span>) : "Ninguém fixo"}</p>
                  </li>
                ))}
              </ul>
            </GlassPanel>
          )}
          <GlassPanel className="p-3">
            <p className={LABEL}>Carga projetada · toque para destacar</p>
            {load.length === 0 ? <p className="mt-2 text-xs text-muted-foreground">Ninguém tem plantão fixo ainda. Defina as regras por profissional em Turnos e regras.</p> : (
              <ul className="notes-scroll mt-2 max-h-[26rem] space-y-1 overflow-y-auto">
                {load.map((l) => (
                  <li key={l.member.id}>
                    <button type="button" aria-pressed={highlight === l.member.id} onClick={() => onHighlight(highlight === l.member.id ? null : l.member.id)}
                      className={cn("w-full rounded-lg border px-2 py-1.5 text-left text-xs transition-colors", highlight === l.member.id ? "border-primary/50 bg-primary/10" : "border-transparent hover:border-border/60")}>
                      <span className="flex items-baseline justify-between gap-2"><span className="truncate font-semibold">{l.member.name}</span><span className="shrink-0 tabular-nums text-muted-foreground">{l.count} · {l.hours} h</span></span>
                      <span className="mt-1 block h-1 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-primary/70" style={{ width: `${Math.round((l.hours / (load[0].hours || 1)) * 100)}%` }} /></span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </GlassPanel>
        </div>
      </div>
    </div>
  );
}
