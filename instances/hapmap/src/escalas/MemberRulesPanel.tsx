import { useEffect, useMemo, useState } from "react";
import { CalendarRange, Copy, Eraser, Search, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";
import { GlassAction, GlassPanel } from "@/components/app/GlassToolbar";
import { activeShifts, freeInTemplate, copyMemberRules, memberRules, nextRuleDates, rulesSummary, setMemberRule, type RuleMode, type SectorConfig } from "./model";

const LABEL = "text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground";
const ORDER = [1, 2, 3, 4, 5, 6, 0];
const DAY = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const NEXT: Record<RuleMode, RuleMode> = { none: "all", all: "1", "1": "2", "2": "none" };
const TEXT: Record<RuleMode, string> = { none: "", all: "Toda", "1": "Sem. 1", "2": "Sem. 2" };
const TONE: Record<RuleMode, string> = {
  none: "border-border/50 text-transparent hover:border-primary/40",
  all: "border-primary/50 bg-primary/15 text-primary",
  "1": "border-amber-500/50 bg-amber-500/15 text-amber-700 dark:text-amber-300",
  "2": "border-sky-500/50 bg-sky-500/15 text-sky-700 dark:text-sky-300",
};
const short = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;

/**
 * Regras por profissional: os plantões fixos de cada médico, por turno e dia da semana.
 * É outra porta para o mesmo Padrão de duas semanas, então as duas telas andam sempre juntas.
 */
export function MemberRulesPanel({ config, apply, onProject }: {
  config: SectorConfig;
  /** Roda a mudança com o tratamento de erro da página e grava o resultado. */
  apply: (change: () => SectorConfig, done?: string) => void;
  onProject: (memberId: string) => void;
}) {
  const members = useMemo(() => config.team.filter((m) => m.active !== false), [config]);
  const shifts = useMemo(() => activeShifts(config), [config]);
  const [selected, setSelected] = useState("");
  const [query, setQuery] = useState("");
  useEffect(() => { if (!members.some((m) => m.id === selected)) setSelected(members[0]?.id ?? ""); }, [members, selected]);
  const rules = useMemo(() => (selected ? memberRules(config, selected) : {}), [config, selected]);
  const today = new Date().toISOString().slice(0, 10);
  const member = members.find((m) => m.id === selected);
  const shown = members.filter((m) => m.name.toLowerCase().includes(query.trim().toLowerCase()));
  const entries = Object.entries(rules);

  if (!members.length) return <GlassPanel className="p-6 text-center text-sm text-muted-foreground md:col-span-2">Cadastre os médicos na aba Equipe para definir as regras de cada um.</GlassPanel>;
  return (
    <GlassPanel className="p-4 md:col-span-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className={LABEL}>Regras por profissional · plantões fixos</p>
        <p className="text-[11px] text-muted-foreground">Toque no quadro para alternar: toda semana → Semana 1 → Semana 2 → sem plantão · "cheio" = turno sem posição livre</p>
      </div>
      <div className="mt-3 grid gap-4 md:grid-cols-[220px_minmax(0,1fr)]">
        <div>
          <label className="relative block">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <input aria-label="Buscar médico" placeholder="Buscar médico" value={query} onChange={(e) => setQuery(e.target.value)} className="h-9 w-full rounded-xl border border-border/60 bg-background/70 pl-8 pr-2 text-xs outline-none focus:border-primary/55" />
          </label>
          <ul className="notes-scroll mt-2 flex max-h-40 gap-1.5 overflow-auto md:max-h-[26rem] md:flex-col">
            {shown.map((m) => {
              const summary = rulesSummary(config, m.id);
              return (
                <li key={m.id} className="shrink-0">
                  <button type="button" aria-pressed={m.id === selected} onClick={() => setSelected(m.id)}
                    className={cn("flex w-44 items-start gap-2 rounded-xl border px-2.5 py-2 text-left transition-colors md:w-full", m.id === selected ? "border-primary/50 bg-primary/10" : "border-border/50 hover:border-primary/35")}>
                    <UserRound className={cn("mt-0.5 h-3.5 w-3.5 shrink-0", summary ? "text-primary" : "text-muted-foreground/50")} />
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-semibold">{m.name}</span>
                      <span className="line-clamp-2 block text-[10px] leading-snug text-muted-foreground">{summary || "Sem plantão fixo"}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        {member && (
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="mr-auto truncate text-base font-bold tracking-tight">{member.name}</p>
              <select aria-label="Copiar regras de outro médico" value="" className="h-9 max-w-[11rem] rounded-xl border border-border/60 bg-background/70 px-2 text-xs font-semibold outline-none"
                onChange={(e) => { const from = e.target.value; if (!from) return; const r = copyMemberRules(config, from, member.id); apply(() => r.config, r.skipped ? `Regras copiadas. ${r.skipped} não couberam por falta de posição no turno.` : "Regras copiadas"); }}>
                <option value="">Copiar regras de…</option>
                {members.filter((m) => m.id !== member.id && rulesSummary(config, m.id)).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
              <GlassAction icon={Eraser} className="h-9 px-3 text-xs" disabled={!entries.length} onClick={() => apply(() => entries.reduce((c, [k]) => setMemberRule(c, member.id, k.split("|")[0], Number(k.split("|")[1]), "none"), config))}>Limpar</GlassAction>
              <GlassAction icon={CalendarRange} className="h-9 px-3 text-xs" onClick={() => onProject(member.id)}>Ver na projeção</GlassAction>
            </div>

            <div className="notes-scroll mt-3 overflow-x-auto">
              <table className="w-full min-w-[30rem] border-separate border-spacing-1 text-center">
                <thead><tr><th className="w-28" />{ORDER.map((wd) => <th key={wd} className={cn("pb-0.5 text-[11px] font-semibold", wd === 0 || wd === 6 ? "text-primary" : "text-muted-foreground")}>{DAY[wd]}</th>)}</tr></thead>
                <tbody>
                  {shifts.map((sh) => (
                    <tr key={sh.id}>
                      <th className="pr-1 text-left"><span className="block truncate text-xs font-semibold">{sh.name}</span><span className="block text-[10px] font-normal tabular-nums text-muted-foreground">{sh.startTime}–{sh.endTime}</span></th>
                      {ORDER.map((wd) => {
                        const mode = rules[`${sh.id}|${wd}`] ?? "none";
                        if (!sh.weekdays.includes(wd as 0)) return <td key={wd}><span className="block h-10 rounded-lg bg-muted/30" /></td>;
                        // Sem posição livre nas duas semanas: avisa antes do clique, em vez de recusar depois.
                        if (mode === "none" && !freeInTemplate(config, "1", sh.id, wd) && !freeInTemplate(config, "2", sh.id, wd))
                          return <td key={wd}><span title={`${sh.name} de ${DAY[wd].toLowerCase()} já tem todas as posições ocupadas. Aumente as posições do turno, logo abaixo, ou libere uma no Padrão.`} className="grid h-10 place-items-center rounded-lg border border-dashed border-border/50 text-[9px] font-semibold uppercase tracking-wide text-muted-foreground/60">cheio</span></td>;
                        return (
                          <td key={wd}>
                            <button type="button" aria-label={`${sh.name}, ${DAY[wd]}: ${mode === "none" ? "sem plantão" : mode === "all" ? "toda semana" : `quinzenal, Semana ${mode}`}`}
                              onClick={() => apply(() => {
                                // Alterna pulando a frequência que não cabe (semana já cheia).
                                let next = NEXT[mode];
                                for (let i = 0; i < 3; i++) { try { return setMemberRule(config, member.id, sh.id, wd, next); } catch (e) { if (next === "none") throw e; next = NEXT[next]; } }
                                return config;
                              })}
                              className={cn("h-10 w-full rounded-lg border text-[11px] font-bold transition-all duration-150 hover:-translate-y-px", TONE[mode])}>{TEXT[mode] || "·"}</button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {entries.length === 0 ? <p className="mt-3 text-xs text-muted-foreground">Sem plantão fixo. Marque no quadro os turnos e dias em que {member.name.split(" ")[0]} trabalha sempre.</p> : (
              <ul className="mt-3 flex flex-wrap gap-1.5">
                {entries.map(([k, mode]) => {
                  const [shiftId, wd] = k.split("|"); const sh = shifts.find((s) => s.id === shiftId);
                  return (
                    <li key={k} className={cn("rounded-lg border px-2.5 py-1 text-[11px]", TONE[mode])}>
                      <strong>{sh?.name} · {DAY[Number(wd)].toLowerCase()}</strong> · {mode === "all" ? "toda semana" : `de 15 em 15 dias (Semana ${mode})`}
                      <span className="text-foreground/60"> · próximos: {nextRuleDates(config, Number(wd), mode, today, mode === "all" ? 2 : 3).map(short).join(", ")}</span>
                    </li>
                  );
                })}
              </ul>
            )}
            <p className="mt-2 text-[11px] text-muted-foreground">Vale para todo mês gerado daqui em diante. Para o plantão quinzenal cair na outra quinzena, troque de Semana 1 para Semana 2: as próximas datas aparecem acima.</p>
          </div>
        )}
      </div>
    </GlassPanel>
  );
}
