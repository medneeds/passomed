import { useMemo, useState } from "react";
import { AlertTriangle, BarChart3, CheckCircle2, FileDown, FlaskConical, Send, Sparkles, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";
import { GlassAction, GlassPanel, GlassSegmented } from "@/components/app/GlassToolbar";
import { ask, suggestions, type Answer } from "./assistant";
import { exportReportPdf } from "./reportPdf";
import { GlassSidePanel } from "@/components/app/GlassSidePanel";
import { holidayName, weeksOfCalendar } from "./engine";
import { coverage, type MonthSchedule, type SectorConfig } from "./model";
import { offersReport, adherenceReport, facts, furoHeat, hasRealChecks, hoursReport, illustrate, memberStats, rank, rankValue, RANK_LABEL, readings, type Adherence, type HoursCell, type MemberStats, type RankMetric } from "./indicators";

const LABEL = "text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground";
const DAY = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const nf = (n: number) => Math.round(n).toLocaleString("pt-BR");
const pct = (a: Adherence) => (a.rate === null ? "—" : `${a.rate}%`);
/** Estado da adesão: a cor nunca vem sozinha, sempre com o número ao lado. */
const tone = (rate: number | null, goal: number) => (rate === null ? "text-muted-foreground" : rate >= goal ? "text-emerald-600 dark:text-emerald-400" : rate >= goal - 10 ? "text-amber-600 dark:text-amber-400" : "text-destructive");
const barTone = (rate: number | null, goal: number) => (rate === null ? "bg-muted-foreground/30" : rate >= goal ? "bg-primary" : rate >= goal - 10 ? "bg-amber-500" : "bg-destructive");

function Bar({ label, value, max, text, className, hint }: { label: string; value: number; max: number; text: string; className?: string; hint?: string }) {
  return (
    <div title={hint} className="grid grid-cols-[minmax(4.5rem,7rem)_1fr_auto] items-center gap-2.5 text-xs">
      <span className="truncate">{label}</span>
      <span className="h-2 overflow-hidden rounded-full bg-foreground/10"><span className={cn("block h-full rounded-full", className ?? "bg-primary")} style={{ width: `${max ? Math.max(2, Math.min(100, (value / max) * 100)) : 0}%` }} /></span>
      <span className="min-w-[3rem] text-right font-bold tabular-nums">{text}</span>
    </div>
  );
}

/** Colunas de horas: ofertadas ao fundo, cobertas à frente. Um eixo só. */
function HoursColumns({ cells }: { cells: HoursCell[] }) {
  const W = 640, H = 190, pad = 8, base = H - 26;
  const max = Math.max(1, ...cells.map((c) => c.offered));
  const step = (W - pad * 2) / Math.max(1, cells.length), bw = Math.min(64, step * 0.68);
  const dense = cells.length > 8;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Horas ofertadas e cobertas por período">
      <line x1={pad} x2={W - pad} y1={base} y2={base} className="stroke-foreground/20" />
      {cells.map((c, i) => {
        const x = pad + i * step + (step - bw) / 2, ho = (c.offered / max) * (base - 26), hc = (c.covered / max) * (base - 26);
        return (
          <g key={c.key}>
            <title>{`${c.label}: ${nf(c.offered)} h ofertadas, ${nf(c.covered)} h cobertas`}</title>
            <rect x={x} y={base - ho} width={bw} height={ho} rx={Math.min(5, bw / 3)} className="fill-foreground/15" />
            <rect x={x} y={base - hc} width={bw} height={hc} rx={Math.min(5, bw / 3)} className="fill-primary" />
            {!dense && <text x={x + bw / 2} y={base - ho - 6} textAnchor="middle" className="fill-foreground text-[15px] font-bold">{nf(c.offered)}</text>}
            {(!dense || i % 5 === 0 || i === cells.length - 1) && <text x={x + bw / 2} y={H - 7} textAnchor="middle" className="fill-muted-foreground text-[14px]">{c.label}</text>}
          </g>
        );
      })}
    </svg>
  );
}

export function IndicatorsView({ config, schedule, month, monthLabel, groupName, institution, sector, goal = 85 }: {
  config: SectorConfig; schedule: MonthSchedule | null; month: string; monthLabel: string; groupName: string; institution: string; sector: string; goal?: number;
}) {
  const [chat, setChat] = useState<{ q: string; a: Answer }[]>([]);
  const [question, setQuestion] = useState("");
  const real = hasRealChecks(schedule);
  // Com poucos check-ins reais o painel abre na demonstração; quando o uso engrena, abre no real.
  const [demo, setDemo] = useState(() => (schedule?.slots.filter((s) => s.check).length ?? 0) < 20);
  const [gran, setGran] = useState<"dia" | "semana" | "quinzena">("semana");
  const [metric, setMetric] = useState<RankMetric>("adesao");
  const [open, setOpen] = useState<string | null>(null);
  // No modo ilustrativo o mês é tratado como fechado, para o painel aparecer inteiro.
  const now = useMemo(() => (demo ? "9999" : new Date().toISOString()), [demo]);
  const data = useMemo(() => (demo ? illustrate(config, schedule, now) : schedule), [demo, config, schedule, now]);
  const rep = useMemo(() => adherenceReport(config, data, now), [config, data, now]);
  const hours = useMemo(() => hoursReport(config, data), [config, data]);
  const stats = useMemo(() => memberStats(config, data, now), [config, data, now]);
  const ranked = useMemo(() => rank(stats, metric), [stats, metric]);
  const heat = useMemo(() => furoHeat(config, data), [config, data]);
  const notes = useMemo(() => readings(config, data, now), [config, data, now]);
  const cov = useMemo(() => coverage(config, data), [config, data]);
  const offers = useMemo(() => offersReport(data), [data]);
  const cells = gran === "dia" ? hours.byDay : gran === "semana" ? hours.byWeek : hours.byFortnight;
  const maxRank = Math.max(1, ...ranked.map((s) => rankValue(s, metric) ?? 0));
  const low = useMemo(() => rank(stats.filter((s) => s.adherence.rate !== null && s.adherence.due >= 3), "adesao").reverse().filter((s) => s.adherence.rate! < goal).slice(0, 3), [stats, goal]);
  const heatMax = Math.max(1, ...heat.flatMap((r) => r.days.map((d) => d.rate ?? 0)));
  const send = (q: string) => { const text = q.trim(); if (!text) return; setChat((c) => [...c.slice(-5), { q: text, a: ask(text, config, data, now) }]); setQuestion(""); };
  const who = stats.find((s) => s.member.id === open) ?? null;

  const sim = demo ? <span className="rounded-full border border-amber-500/50 px-1.5 py-px text-[9px] normal-case tracking-normal text-amber-700 dark:text-amber-300">simulado</span> : null;
  if (!schedule) return <GlassPanel className="px-6 py-12 text-center text-sm text-muted-foreground">Gere a escala do mês para ver os indicadores.</GlassPanel>;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto min-w-0">
          <p className={cn(LABEL, "flex items-center gap-2")}>Indicadores · {groupName}<span className="rounded-full border border-amber-500/60 bg-amber-500/15 px-2 py-0.5 text-[9px] tracking-[0.14em] text-amber-700 dark:text-amber-300">BETA</span></p>
          <p className="text-lg font-bold tracking-tight">{monthLabel}</p>
        </div>
        <GlassAction icon={FileDown} onClick={() => data && exportReportPdf({ config, schedule: data, nowIso: now, institution, sector, group: groupName, monthLabel, demo, goal })}>Relatório PDF</GlassAction>
        <label className={cn("flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors", demo ? "border-amber-500/60 bg-amber-500/15 text-amber-700 dark:text-amber-300" : "border-border/60 text-muted-foreground")}>
          <input type="checkbox" className="sr-only" checked={demo} onChange={(e) => setDemo(e.target.checked)} />
          <FlaskConical className="h-3.5 w-3.5" />{demo ? "Dados ilustrativos ligados" : "Usar dados ilustrativos"}
        </label>
      </div>
      {demo ? <p className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200"><strong>Demonstração.</strong> A escala é a real; a conferência de quem fez cada plantão é simulada para o mês inteiro, só nesta tela. Nada é gravado. {real ? "Desligue para ver só o que já foi conferido de verdade." : "Quando os check-ins reais começarem, o painel passa a usá-los."}</p>
        : rep.overall.pending > 0 && <p className="rounded-xl border border-border/60 px-3 py-2 text-xs text-muted-foreground"><strong className="text-foreground">{rep.overall.pending} plantões passados sem conferência</strong> ficam fora da adesão até alguém marcar quem fez.</p>}

      <div className="grid grid-cols-2 gap-2 lg:grid-cols-5">
        <GlassPanel className="col-span-2 px-4 py-3 lg:col-span-1"><p className={LABEL}>Adesão geral</p><p className={cn("mt-1 text-4xl font-bold tabular-nums tracking-tight", tone(rep.overall.rate, goal))}>{pct(rep.overall)}</p><p className="text-[11px] text-muted-foreground">{rep.overall.done} de {rep.overall.due} feitos pelo titular · meta {goal}%</p></GlassPanel>
        {([[`${nf(hours.offered)} h`, "horas ofertadas"], [hours.offered ? `${Math.round((hours.covered / hours.offered) * 100)}%` : "—", "das horas cobertas"], [String(cov.furos), "furos no mês"], [String(stats.length), "médicos escalados"]] as const).map(([v, l]) => (
          <GlassPanel key={l} className="px-4 py-3"><p className="text-2xl font-bold tabular-nums tracking-tight">{v}</p><p className="text-[11px] text-muted-foreground">{l}</p></GlassPanel>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <GlassPanel className="p-4">
          <p className={cn(LABEL, "flex items-center gap-2")}>Adesão aos plantões{sim}</p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {([["Dias úteis", rep.weekdays], ["Fins de semana", rep.weekends], ["Feriados", rep.holidays]] as const).map(([l, a]) => (
              <div key={l} className="rounded-xl border border-border/50 px-3 py-2"><p className={cn("text-xl font-bold tabular-nums", tone(a.rate, goal))}>{pct(a)}</p><p className="text-[11px] leading-tight text-muted-foreground">{l}{a.due ? ` · ${a.due}` : ""}</p></div>
            ))}
          </div>
          <p className={cn(LABEL, "mt-4")}>Por turno</p>
          <div className="mt-2 space-y-2">
            {rep.byShift.map(({ shift, value }) => <Bar key={shift.id} label={shift.name} value={value.rate ?? 0} max={100} text={pct(value)} className={barTone(value.rate, goal)} hint={`${shift.name}: ${value.done} feitos, ${value.missed} faltas, ${value.covered} cobertos por colega`} />)}
          </div>
          <p className="mt-3 text-[11px] text-muted-foreground">Adesão = plantões feitos pelo titular ÷ plantões conferidos. Azul: na meta. Âmbar: até 10 pontos abaixo. Vermelho: mais que isso.</p>
        </GlassPanel>

        <GlassPanel className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className={LABEL}>Horas ofertadas</p>
            <GlassSegmented<"dia" | "semana" | "quinzena"> label="Período das horas" value={gran} onChange={setGran} options={[["dia", "Dia"], ["semana", "Semana"], ["quinzena", "Quinzena"]]} />
          </div>
          <p className="mt-2 text-3xl font-bold tabular-nums tracking-tight">{nf(hours.offered)} h <span className="text-sm font-medium text-muted-foreground">no mês · {nf(hours.covered)} h cobertas</span></p>
          <HoursColumns cells={cells} />
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground"><span className="flex items-center gap-1.5"><span className="h-2 w-4 rounded-full bg-primary" />cobertas</span><span className="flex items-center gap-1.5"><span className="h-2 w-4 rounded-full bg-foreground/15" />ofertadas</span><span className="max-md:hidden">Passe o mouse para ver os valores.</span></p>
          <p className={cn(LABEL, "mt-4")}>Por turno · horas no mês</p>
          <div className="mt-2 space-y-2">
            {hours.byShift.map((b) => <Bar key={b.key} label={b.label} value={b.offered} max={Math.max(...hours.byShift.map((x) => x.offered), 1)} text={`${nf(b.offered)} h`} hint={`${b.label}: ${nf(b.offered)} h ofertadas, ${nf(b.covered)} h cobertas`} />)}
          </div>
        </GlassPanel>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <GlassPanel className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className={cn(LABEL, "flex items-center gap-2")}>Ranking dos médicos · toque para ver o retrato{sim}</p>
            <GlassSegmented<RankMetric> label="Critério do ranking" value={metric} onChange={setMetric} options={(Object.keys(RANK_LABEL) as RankMetric[]).map((k) => [k, RANK_LABEL[k]] as const)} className="max-w-full !overflow-x-auto" />
          </div>
          <ol className="notes-scroll mt-3 max-h-[26rem] space-y-1 overflow-y-auto pr-1">
            {ranked.map((s, i) => {
              const v = rankValue(s, metric);
              return (
                <li key={s.member.id}>
                  <button type="button" onClick={() => setOpen(s.member.id)} className="grid w-full grid-cols-[1.75rem_minmax(0,1fr)_auto] items-center gap-2.5 rounded-xl border border-transparent px-2 py-1.5 text-left transition-colors hover:border-border/60 hover:bg-foreground/[0.03]">
                    <span className={cn("text-center text-sm font-bold tabular-nums", i < 3 ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground")}>{i + 1}</span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{s.member.name}</span>
                      <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-foreground/10"><span className={cn("block h-full rounded-full", metric === "adesao" ? barTone(v, goal) : metric === "faltas" ? "bg-destructive" : "bg-primary")} style={{ width: `${v === null ? 0 : Math.max(2, (v / (metric === "adesao" ? 100 : maxRank)) * 100)}%` }} /></span>
                      <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">{s.shifts} plantões · {nf(s.hours)} h · {s.adherence.missed} {s.adherence.missed === 1 ? "falta" : "faltas"} · {s.accepted} aceitos</span>
                    </span>
                    <span className={cn("text-base font-bold tabular-nums", metric === "adesao" && tone(v, goal))}>{v === null ? "—" : metric === "adesao" ? `${v}%` : metric === "horas" ? `${nf(v)} h` : v}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </GlassPanel>

        <div className="space-y-4">
          <GlassPanel className="p-4">
            <p className={cn(LABEL, "flex items-center gap-2")}>Ofertas e aceites{sim}</p>
            <div className="mt-2 grid grid-cols-4 gap-2 text-center">
              {([[offers.offered, "ofertados"], [offers.accepted, "aceitos"], [offers.rate === null ? "—" : `${offers.rate}%`, "aceitação"], [offers.offered - offers.accepted, "sem aceite"]] as const).map(([v, l]) => <div key={l} className="rounded-xl border border-border/50 px-1 py-2"><p className="text-xl font-bold tabular-nums">{v}</p><p className="text-[11px] text-muted-foreground">{l}</p></div>)}
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">Oferta sem aceite: o titular assume o plantão ou ele vira furo. Use os critérios "Ofertados" e "Aceitos" no ranking para ver quem passa e quem assume.</p>
          </GlassPanel>
          {low.length > 0 && (
            <GlassPanel className="border-destructive/35 p-4">
              <p className={cn(LABEL, "flex items-center gap-1.5 text-destructive")}><AlertTriangle className="h-3.5 w-3.5" />Pedem atenção · abaixo da meta{sim}</p>
              <ul className="mt-2 space-y-1">
                {low.map((s) => <li key={s.member.id}><button type="button" onClick={() => setOpen(s.member.id)} className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-foreground/[0.04]"><span className="min-w-0"><span className="block truncate font-semibold">{s.member.name}</span><span className="block text-[11px] text-muted-foreground">{s.adherence.missed} faltas · {s.adherence.covered} cobertos por colega</span></span><span className={cn("font-bold tabular-nums", tone(s.adherence.rate, goal))}>{s.adherence.rate}%</span></button></li>)}
              </ul>
            </GlassPanel>
          )}
          <GlassPanel className="p-4">
            <p className={LABEL}>Onde a escala fura · % das vagas abaixo do mínimo</p>
            <div className="mt-3 grid gap-1" style={{ gridTemplateColumns: "minmax(3.5rem,5rem) repeat(7, minmax(0,1fr))" }}>
              <span />{[1, 2, 3, 4, 5, 6, 0].map((wd) => <span key={wd} className="text-center text-[10px] font-semibold text-muted-foreground">{DAY[wd]}</span>)}
              {heat.map(({ shift, days }) => [
                <span key={shift.id} className="flex items-center truncate text-xs font-semibold">{shift.name}</span>,
                ...[1, 2, 3, 4, 5, 6, 0].map((wd) => {
                  const c = days[wd]; const a = c.rate === null ? 0 : c.rate / heatMax;
                  return <span key={shift.id + wd} title={c.rate === null ? "Sem plantão neste dia" : `${shift.name}, ${DAY[wd]}: faltaram ${c.shortage} de ${c.required} vagas`} className={cn("grid h-8 place-items-center rounded-lg text-[11px] font-semibold tabular-nums", c.rate === null ? "text-muted-foreground/40" : a > 0.5 ? "text-primary-foreground" : "text-foreground")} style={{ backgroundColor: c.rate === null ? "transparent" : `hsl(var(--primary) / ${0.06 + a * 0.88})` }}>{c.rate === null ? "·" : `${c.rate}%`}</span>;
                }),
              ])}
            </div>
            <p className="mt-2 flex items-center gap-2 text-[10px] text-muted-foreground">menos furos<span className="h-1.5 flex-1 rounded-full" style={{ background: "linear-gradient(90deg, hsl(var(--primary) / .06), hsl(var(--primary) / .94))" }} />mais furos</p>
          </GlassPanel>
        </div>
      </div>

      <GlassPanel className="p-4">
        <p className={cn(LABEL, "flex items-center gap-1.5")}><Sparkles className="h-3.5 w-3.5 text-amber-600" />Leituras do painel · o que mudou e o que decidir{sim}</p>
        {notes.length === 0 ? <p className="mt-2 text-xs text-muted-foreground">Ainda não há plantões conferidos para gerar leituras.</p> : (
          <ul className="mt-2 grid gap-2 md:grid-cols-2">
            {notes.map((n, i) => (
              <li key={i} className={cn("rounded-xl border p-3", n.tone === "critico" ? "border-destructive/40 bg-destructive/[0.05]" : n.tone === "atencao" ? "border-amber-500/40 bg-amber-500/[0.06]" : "border-emerald-500/40 bg-emerald-500/[0.06]")}>
                <p className="flex items-start gap-2 text-sm font-bold leading-snug">{n.tone === "ok" ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> : <AlertTriangle className={cn("mt-0.5 h-4 w-4 shrink-0", n.tone === "critico" ? "text-destructive" : "text-amber-600")} />}{n.title}</p>
                <p className="mt-1 text-xs text-muted-foreground">{n.detail}</p>
                <p className="mt-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">Sugestão: {n.action}</p>
              </li>
            ))}
          </ul>
        )}
      </GlassPanel>

      <GlassPanel className="border-amber-500/40 p-4">
        <p className={cn(LABEL, "flex items-center gap-2")}><Sparkles className="h-3.5 w-3.5 text-amber-600" />IA do PassoMed · pergunte sobre a escala<span className="rounded-full border border-amber-500/50 px-1.5 py-px text-[9px] normal-case tracking-normal text-amber-700 dark:text-amber-300">demonstração</span></p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {suggestions(config).map((q) => <button key={q} type="button" onClick={() => send(q)} className="rounded-full border border-border/60 bg-background/60 px-3 py-1.5 text-xs font-medium transition-colors hover:border-primary/45 hover:text-primary">{q}</button>)}
        </div>
        {chat.length > 0 && (
          <ul className="mt-3 space-y-3" aria-live="polite">
            {chat.map((m, i) => (
              <li key={i} className="space-y-1.5">
                <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-primary px-3 py-2 text-sm text-primary-foreground">{m.q}</p>
                <div className="w-fit max-w-[92%] rounded-2xl rounded-bl-md border border-border/60 bg-background/70 px-3 py-2 text-sm">
                  <p className="font-medium leading-snug">{m.a.text}</p>
                  {m.a.items && <ul className="mt-1.5 space-y-0.5">{m.a.items.map((it, k) => <li key={k} className="flex items-baseline justify-between gap-4 text-xs"><span className="min-w-0 truncate text-muted-foreground">{it.label}</span><span className="shrink-0 font-semibold tabular-nums">{it.value}</span></li>)}</ul>}
                  {m.a.note && <p className="mt-1.5 text-[11px] text-muted-foreground">{m.a.note}</p>}
                </div>
              </li>
            ))}
          </ul>
        )}
        <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); send(question); }}>
          <input aria-label="Pergunta para a IA do PassoMed" value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Ex.: quem fez a noite do dia 14?" className="h-10 min-w-0 flex-1 rounded-xl border border-border/60 bg-background/70 px-3 text-sm outline-none focus:border-primary/55 focus:ring-2 focus:ring-primary/15" />
          <GlassAction primary icon={Send} type="submit" disabled={!question.trim()}>Perguntar</GlassAction>
        </form>
        <p className="mt-2 text-[11px] text-muted-foreground">Nesta demonstração a IA entende perguntas sobre adesão, faltas, horas, furos, coberturas, trocas e sobre um médico pelo nome, e responde só com os números desta tela{demo ? ", que estão com conferência simulada" : ""}. Não usa serviço externo.</p>
      </GlassPanel>

      <GlassSidePanel open={!!who} onOpenChange={(o) => !o && setOpen(null)} icon={UserRound} title={who?.member.name ?? ""} description={who ? `${groupName} · ${who.shifts} plantões · ${nf(who.hours)} h em ${monthLabel.toLowerCase()}` : undefined} width="lg">
        {who && (() => {
          const mine = facts(data, now).filter((f) => f.owner === who.member.id);
          const byDate = new Map<string, typeof mine>(); for (const f of mine) byDate.set(f.slot.date, [...(byDate.get(f.slot.date) ?? []), f]);
          const color = (st: string) => (st === "feito" ? "bg-emerald-600 text-white" : st === "faltou" ? "bg-destructive text-destructive-foreground" : st === "coberto" ? "bg-sky-600 text-white" : st === "pendente" ? "bg-amber-500 text-white" : "border border-primary/40 text-primary");
          const worst = (list: typeof mine) => (list.some((f) => f.status === "faltou") ? "faltou" : list.some((f) => f.status === "coberto") ? "coberto" : list.some((f) => f.status === "pendente") ? "pendente" : list.some((f) => f.status === "futuro") ? "futuro" : "feito");
          const position = rank(stats, "adesao").findIndex((s) => s.member.id === who.member.id) + 1;
          return (
            <div className="space-y-5">
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xl border border-border/50 px-3 py-2"><p className={cn("text-2xl font-bold tabular-nums", tone(who.adherence.rate, goal))}>{pct(who.adherence)}</p><p className="text-[11px] text-muted-foreground">adesão{who.adherence.rate !== null ? ` · ${position}º de ${stats.length}` : ""}</p></div>
                <div className="rounded-xl border border-border/50 px-3 py-2"><p className="text-2xl font-bold tabular-nums">{nf(who.hoursDone)} h</p><p className="text-[11px] text-muted-foreground">feitas de {nf(who.hours)} h</p></div>
                <div className="rounded-xl border border-border/50 px-3 py-2"><p className="text-2xl font-bold tabular-nums">{who.nights}<span className="text-sm font-medium text-muted-foreground"> · {who.weekends}</span></p><p className="text-[11px] text-muted-foreground">noites · fins de semana</p></div>
              </div>
              <section>
                <p className={cn(LABEL, "mb-2")}>{monthLabel} · dia a dia</p>
                <div className="grid grid-cols-7 gap-1">
                  {DAY.map((d) => <span key={d} className="text-center text-[10px] font-semibold text-muted-foreground">{d}</span>)}
                  {weeksOfCalendar(month).flat().map((date, i) => {
                    if (!date) return <span key={i} />;
                    const list = byDate.get(date);
                    return <span key={date} title={list ? list.map((f) => `${config.shifts.find((s) => s.id === f.slot.shiftId)?.name}: ${f.status}`).join(" · ") : holidayName(date) ?? undefined} className={cn("grid h-9 place-items-center rounded-lg text-xs font-semibold tabular-nums", list ? color(worst(list)) : "bg-foreground/[0.05] text-muted-foreground")}>{Number(date.slice(8))}</span>;
                  })}
                </div>
                <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">{([["bg-emerald-600", "feito"], ["bg-sky-600", "coberto por colega"], ["bg-destructive", "falta"], ["bg-amber-500", "sem conferência"], ["border border-primary/40", "a fazer"]] as const).map(([c, l]) => <span key={l} className="flex items-center gap-1.5"><span className={cn("h-2.5 w-2.5 rounded", c)} />{l}</span>)}</p>
              </section>
              <section>
                <p className={cn(LABEL, "mb-2")}>Adesão por turno</p>
                <div className="space-y-2">{who.byShift.map(({ shift, value }) => <Bar key={shift.id} label={shift.name} value={value.rate ?? 0} max={100} text={pct(value)} className={barTone(value.rate, goal)} hint={`${value.done} feitos de ${value.due} conferidos`} />)}</div>
              </section>
              <section className="grid grid-cols-4 gap-2 text-center">
                {([[who.adherence.missed, "faltas"], [who.changes, "trocas"], [who.offers, "ofertas"], [who.accepted, "aceitos"]] as const).map(([v, l]) => <div key={l} className="rounded-xl border border-border/50 px-2 py-2"><p className="text-xl font-bold tabular-nums">{v}</p><p className="text-[11px] text-muted-foreground">{l}</p></div>)}
              </section>
              {demo && <p className="flex items-start gap-2 text-[11px] text-muted-foreground"><BarChart3 className="mt-0.5 h-3.5 w-3.5 shrink-0" />Conferência simulada para demonstração. Os números reais deste médico aparecem quando os check-ins começarem.</p>}
            </div>
          );
        })()}
      </GlassSidePanel>
    </div>
  );
}
