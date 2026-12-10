/**
 * Indicadores do gestor: tudo é calculado da escala e do histórico dela, nada fica guardado.
 * Adesão = plantões feitos pelo titular sobre os plantões já conferidos (feito, faltou ou coberto).
 * Plantão passado sem conferência não entra na conta e aparece como pendente.
 */
import { addDays, holidayName, weekStartOf, weekdayOf, type Shift, type Slot } from "./engine";
import { activeShifts, memberName, requiredOn, type MonthSchedule, type SectorConfig, type Member as TeamMember } from "./model";

const HOUR = 3_600_000;
export const slotHours = (s: Slot) => (new Date(s.endsAt).getTime() - new Date(s.startsAt).getTime()) / HOUR;
/** Dono oficial do plantão: o publicado; no rascunho, quem está escalado. */
const ownerOf = (schedule: MonthSchedule, s: Slot) => (schedule.version ? s.publishedProfileId : s.profileId);

export type FactStatus = "feito" | "faltou" | "coberto" | "pendente" | "futuro";
export interface Fact { slot: Slot; owner: string; hours: number; wd: number; weekend: boolean; holiday: boolean; status: FactStatus }
/** Um fato por plantão com dono: é a base de todos os indicadores de adesão. */
export function facts(schedule: MonthSchedule | null, nowIso: string): Fact[] {
  if (!schedule) return [];
  const out: Fact[] = [];
  for (const slot of schedule.slots) {
    const owner = ownerOf(schedule, slot);
    if (!owner) continue;
    const wd = weekdayOf(slot.date);
    const past = slot.endsAt <= nowIso;
    out.push({ slot, owner, hours: slotHours(slot), wd, weekend: wd === 0 || wd === 6, holiday: !!holidayName(slot.date), status: slot.check ? slot.check.status : past ? "pendente" : "futuro" });
  }
  return out;
}

export interface Adherence { done: number; missed: number; covered: number; due: number; pending: number; rate: number | null }
export function adherence(list: Fact[]): Adherence {
  const done = list.filter((f) => f.status === "feito").length, missed = list.filter((f) => f.status === "faltou").length, covered = list.filter((f) => f.status === "coberto").length;
  const due = done + missed + covered;
  return { done, missed, covered, due, pending: list.filter((f) => f.status === "pendente").length, rate: due ? Math.round((done / due) * 100) : null };
}

export interface AdherenceReport {
  overall: Adherence; weekdays: Adherence; weekends: Adherence; holidays: Adherence;
  byShift: { shift: Shift; value: Adherence }[];
}
export function adherenceReport(config: SectorConfig, schedule: MonthSchedule | null, nowIso: string): AdherenceReport {
  const all = facts(schedule, nowIso);
  return {
    overall: adherence(all),
    weekdays: adherence(all.filter((f) => !f.weekend && !f.holiday)),
    weekends: adherence(all.filter((f) => f.weekend && !f.holiday)),
    holidays: adherence(all.filter((f) => f.holiday)),
    byShift: activeShifts(config).map((shift) => ({ shift, value: adherence(all.filter((f) => f.slot.shiftId === shift.id)) })),
  };
}

// ----- ranking por médico -----
export interface MemberStats {
  member: TeamMember; shifts: number; hours: number; hoursDone: number; nights: number; weekends: number;
  adherence: Adherence; offers: number; accepted: number; changes: number; byShift: { shift: Shift; value: Adherence }[];
}
const isNight = (sh: Shift | undefined) => !!sh && (sh.startTime >= "18:00" || sh.endTime <= sh.startTime);
export function memberStats(config: SectorConfig, schedule: MonthSchedule | null, nowIso: string): MemberStats[] {
  const all = facts(schedule, nowIso);
  const audit = schedule?.audit ?? [];
  const shifts = activeShifts(config);
  return config.team.filter((m) => m.active !== false).map((member) => {
    const mine = all.filter((f) => f.owner === member.id);
    // Aceitos: plantões que ele cobriu ou assumiu de um colega depois da publicação.
    const covered = (schedule?.slots ?? []).filter((s) => s.check?.status === "coberto" && s.check.coveredBy === member.id).length;
    const took = audit.filter((a) => a.action === "slot_change" && a.details?.to === member.id && /oferta/i.test(a.reason ?? "")).length;
    return {
      member, shifts: mine.length, hours: mine.reduce((a, f) => a + f.hours, 0), hoursDone: mine.filter((f) => f.status === "feito").reduce((a, f) => a + f.hours, 0),
      nights: mine.filter((f) => isNight(shifts.find((s) => s.id === f.slot.shiftId))).length, weekends: mine.filter((f) => f.weekend).length,
      adherence: adherence(mine),
      offers: audit.filter((a) => a.action === "offer_open" && a.by === member.id).length,
      accepted: covered + took,
      changes: audit.filter((a) => a.action === "slot_change" && (a.details?.from === member.id || a.details?.to === member.id)).length,
      byShift: shifts.map((shift) => ({ shift, value: adherence(mine.filter((f) => f.slot.shiftId === shift.id)) })).filter((x) => x.value.due + x.value.pending > 0),
    };
  }).filter((s) => s.shifts > 0 || s.accepted > 0);
}
export type RankMetric = "adesao" | "plantoes" | "horas" | "faltas" | "aceitos" | "ofertas" | "trocas";
export const RANK_LABEL: Record<RankMetric, string> = { adesao: "Adesão", plantoes: "Plantões", horas: "Horas", faltas: "Faltas", aceitos: "Aceitos", ofertas: "Ofertados", trocas: "Trocas" };
export const rankValue = (s: MemberStats, metric: RankMetric): number | null =>
  metric === "adesao" ? s.adherence.rate : metric === "plantoes" ? s.shifts : metric === "horas" ? s.hours : metric === "faltas" ? s.adherence.missed : metric === "aceitos" ? s.accepted : metric === "ofertas" ? s.offers : s.changes;
/** Ordena do maior para o menor; quem não tem valor (adesão sem conferência) vai para o fim. Empate: mais plantões primeiro. */
export function rank(stats: MemberStats[], metric: RankMetric): MemberStats[] {
  return [...stats].sort((a, b) => {
    const va = rankValue(a, metric), vb = rankValue(b, metric);
    if (va === null || vb === null) return va === vb ? 0 : va === null ? 1 : -1;
    return vb - va || b.shifts - a.shifts || a.member.name.localeCompare(b.member.name);
  });
}

// ----- horas ofertadas: o número que vai para o financeiro -----
export interface HoursCell { key: string; label: string; offered: number; covered: number }
export interface HoursReport { offered: number; covered: number; byShift: (HoursCell & { shift: Shift })[]; byDay: HoursCell[]; byWeek: HoursCell[]; byFortnight: HoursCell[] }
const short = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
/**
 * Horas ofertadas por turno e dia = o maior entre o mínimo do turno e os médicos escalados, vezes a duração.
 * Horas cobertas = só as posições com médico.
 */
export function hoursReport(config: SectorConfig, schedule: MonthSchedule | null): HoursReport {
  const empty: HoursReport = { offered: 0, covered: 0, byShift: [], byDay: [], byWeek: [], byFortnight: [] };
  if (!schedule) return empty;
  const shifts = activeShifts(config);
  const cells = new Map<string, { date: string; shift: Shift; filled: number; hours: number }>();
  for (const s of schedule.slots) {
    const shift = shifts.find((x) => x.id === s.shiftId);
    if (!shift) continue;
    const key = `${s.date}|${s.shiftId}`;
    const cell = cells.get(key) ?? { date: s.date, shift, filled: 0, hours: slotHours(s) };
    if (s.profileId) cell.filled += 1;
    cells.set(key, cell);
  }
  const rows = [...cells.values()].map((c) => ({ ...c, offered: Math.max(requiredOn(c.shift, c.date, schedule), c.filled) * c.hours, covered: c.filled * c.hours }));
  const group = (keyOf: (r: (typeof rows)[number]) => string, labelOf: (key: string, list: typeof rows) => string): HoursCell[] => {
    const m = new Map<string, typeof rows>();
    for (const r of rows) m.set(keyOf(r), [...(m.get(keyOf(r)) ?? []), r]);
    return [...m.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([key, list]) => ({ key, label: labelOf(key, list), offered: list.reduce((a, r) => a + r.offered, 0), covered: list.reduce((a, r) => a + r.covered, 0) }));
  };
  const range = (list: typeof rows) => { const d = list.map((r) => r.date).sort(); return d[0] === d[d.length - 1] ? short(d[0]) : `${d[0].slice(8)} a ${d[d.length - 1].slice(8)}`; };
  return {
    offered: rows.reduce((a, r) => a + r.offered, 0), covered: rows.reduce((a, r) => a + r.covered, 0),
    byShift: shifts.map((shift) => { const list = rows.filter((r) => r.shift.id === shift.id); return { shift, key: shift.id, label: shift.name, offered: list.reduce((a, r) => a + r.offered, 0), covered: list.reduce((a, r) => a + r.covered, 0) }; }),
    byDay: group((r) => r.date, (key) => key.slice(8)),
    byWeek: group((r) => weekStartOf(r.date), (_key, list) => range(list)),
    byFortnight: group((r) => (r.date.slice(8) <= "15" ? "1" : "2"), (key) => (key === "1" ? "1ª quinzena" : "2ª quinzena")),
  };
}

// ----- onde a escala fura: turno x dia da semana -----
export interface HeatCell { required: number; shortage: number; rate: number | null }
export function furoHeat(config: SectorConfig, schedule: MonthSchedule | null): { shift: Shift; days: HeatCell[] }[] {
  const shifts = activeShifts(config);
  return shifts.map((shift) => {
    const days: HeatCell[] = Array.from({ length: 7 }, () => ({ required: 0, shortage: 0, rate: null }));
    const dates = [...new Set((schedule?.slots ?? []).filter((s) => s.shiftId === shift.id).map((s) => s.date))];
    for (const date of dates) {
      const filled = schedule!.slots.filter((s) => s.date === date && s.shiftId === shift.id && s.profileId).length;
      const required = requiredOn(shift, date, schedule);
      const cell = days[weekdayOf(date)];
      cell.required += required; cell.shortage += Math.max(0, required - filled);
    }
    for (const c of days) c.rate = c.required ? Math.round((c.shortage / c.required) * 100) : null;
    return { shift, days };
  });
}

// ----- quem mexeu neste plantão -----
export interface HistoryEntry { at: string; by: string; kind: "publicacao" | "mudanca" | "oferta" | "conferencia"; text: string; detail?: string }
export function slotHistory(config: SectorConfig, schedule: MonthSchedule | null, slotId: string): HistoryEntry[] {
  if (!schedule) return [];
  const name = (id: unknown) => memberName(config, (id as string) ?? null) || "vaga";
  const out: HistoryEntry[] = [];
  const emitted = new Set<number>();
  const version = (v: MonthSchedule["versions"][number]) => {
    emitted.add(v.version);
    const change = v.changes.find((c) => c.slotId === slotId);
    if (v.version === 1) out.push({ at: v.at, by: v.by, kind: "publicacao", text: "Escala publicada, versão 1" });
    else if (change) out.push({ at: v.at, by: v.by, kind: "publicacao", text: `Republicada na versão ${v.version}: ${name(change.from)} → ${name(change.to)}`, detail: v.reason || undefined });
  };
  // O registro já está em ordem de acontecimento; cada publicação entra no ponto em que foi feita.
  for (const a of schedule.audit) {
    if (a.action === "publish") { const v = schedule.versions.find((x) => x.version === a.details?.version); if (v) version(v); continue; }
    if (a.details?.slotId !== slotId) continue;
    const who = name(a.by) === "vaga" ? a.by : name(a.by);
    if (a.action === "slot_change") out.push({ at: a.at, by: a.by, kind: "mudanca", text: `${name(a.details.from)} → ${name(a.details.to)}`, detail: a.reason });
    else if (a.action === "offer_open") out.push({ at: a.at, by: who, kind: "oferta", text: `${who} ofertou o plantão` });
    else if (a.action === "offer_cancel") out.push({ at: a.at, by: who, kind: "oferta", text: `${who} cancelou a oferta` });
    else if (a.action === "offer_apply") out.push({ at: a.at, by: who, kind: "oferta", text: `${who} se candidatou a assumir` });
    else if (a.action === "offer_withdraw") out.push({ at: a.at, by: who, kind: "oferta", text: `${who} retirou a candidatura` });
    else if (a.action === "swap_request") out.push({ at: a.at, by: who, kind: "oferta", text: `${who} pediu permuta` });
    else if (a.action === "swap_accept") out.push({ at: a.at, by: who, kind: "oferta", text: `${who} aceitou a permuta` });
    else if (a.action === "swap_decline") out.push({ at: a.at, by: who, kind: "oferta", text: `${who} recusou a permuta` });
    else if (a.action === "swap_cancel") out.push({ at: a.at, by: who, kind: "oferta", text: `${who} cancelou o pedido de permuta` });
    else if (a.action === "handoff_request") out.push({ at: a.at, by: who, kind: "oferta", text: `${who} quis passar o plantão para ${name(a.details.to)}` });
    else if (a.action === "handoff_accept") out.push({ at: a.at, by: who, kind: "oferta", text: `${who} aceitou receber o plantão` });
    else if (a.action === "handoff_decline") out.push({ at: a.at, by: who, kind: "oferta", text: `${who} recusou receber o plantão` });
    else if (a.action === "handoff_cancel") out.push({ at: a.at, by: who, kind: "oferta", text: `${who} cancelou a passagem` });
    else if (a.action === "self_check") out.push({ at: a.at, by: a.by, kind: "conferencia", text: `${a.by} fez o check-in` });
    else if (a.action === "self_uncheck") out.push({ at: a.at, by: a.by, kind: "conferencia", text: `${a.by} desfez o check-in` });
    else if (a.action === "slot_check") out.push({ at: a.at, by: a.by, kind: "conferencia", text: a.details.status === "feito" ? "Conferido: feito pelo titular" : a.details.status === "faltou" ? "Conferido: falta" : a.details.status === "coberto" ? `Conferido: coberto por ${name(a.details.coveredBy)}` : "Conferência desfeita" });
  }
  const missing = schedule.versions.filter((v) => !emitted.has(v.version));
  if (missing.length) { missing.forEach(version); out.sort((a, b) => a.at.localeCompare(b.at)); }
  return out;
}

// ----- leituras automáticas: o que mudou e o que decidir -----
export interface Reading { tone: "critico" | "atencao" | "ok"; title: string; detail: string; action: string }
export function readings(config: SectorConfig, schedule: MonthSchedule | null, nowIso: string): Reading[] {
  const rep = adherenceReport(config, schedule, nowIso);
  const stats = memberStats(config, schedule, nowIso);
  const out: Reading[] = [];
  const all = rep.overall.rate;
  if (all === null) return out;
  const gap = (label: string, a: Adherence, action: string) => { if (a.rate !== null && a.due >= 5 && all - a.rate >= 5) out.push({ tone: all - a.rate >= 10 ? "critico" : "atencao", title: `${label}: ${all - a.rate} pontos abaixo da adesão geral`, detail: `Adesão de ${a.rate}% contra ${all}% no geral (${a.missed + a.covered} de ${a.due} não feitos pelo titular).`, action }); };
  gap("Feriados", rep.holidays, "Abrir plantão extra com antecedência no próximo feriado.");
  gap("Fins de semana", rep.weekends, "Rever os fixos de sábado e domingo nas regras por profissional.");
  const worst = [...rep.byShift].filter((s) => s.value.rate !== null && s.value.due >= 5).sort((a, b) => a.value.rate! - b.value.rate!)[0];
  if (worst && all - worst.value.rate! >= 4) out.push({ tone: "atencao", title: `${worst.shift.name} é o turno mais sensível`, detail: `Adesão de ${worst.value.rate}% (${worst.value.missed} faltas e ${worst.value.covered} coberturas).`, action: `Reforçar os fixos de ${worst.shift.name} ou revisar o mínimo do turno.` });
  const covers = [...stats].filter((s) => s.accepted > 0).sort((a, b) => b.accepted - a.accepted);
  const totalCover = covers.reduce((a, s) => a + s.accepted, 0);
  if (totalCover >= 4 && covers.length) { const top = covers.slice(0, 3); const share = Math.round((top.reduce((a, s) => a + s.accepted, 0) / totalCover) * 100); if (share >= 50) out.push({ tone: "atencao", title: `${top.length} médicos seguram ${share}% das coberturas`, detail: top.map((s) => `${s.member.name} (${s.accepted})`).join(", ") + ".", action: "Reconhecer quem cobre e ampliar a lista de quem pode assumir." }); }
  const low = [...stats].filter((s) => s.adherence.rate !== null && s.adherence.due >= 4).sort((a, b) => a.adherence.rate! - b.adherence.rate!)[0];
  if (low && low.adherence.rate! < 85 && all - low.adherence.rate! >= 8) out.push({ tone: "critico", title: `${low.member.name} está com ${low.adherence.rate}% de adesão`, detail: `${low.adherence.missed} faltas e ${low.adherence.covered} plantões cobertos por colegas em ${low.adherence.due} conferidos.`, action: "Conversar antes de fechar a próxima escala." });
  if (!out.length) out.push({ tone: "ok", title: "Escala estável", detail: `Adesão geral de ${all}%, sem turno ou dia destoando.`, action: "Manter o padrão e acompanhar a projeção do mês seguinte." });
  return out;
}

// ----- ofertas e aceites -----
export interface OffersReport { offered: number; accepted: number; open: number; rate: number | null }
/** Ofertas do mês: aceita é a que terminou com outro médico no plantão (aceite da gestão ou cobertura conferida). */
export function offersReport(schedule: MonthSchedule | null): OffersReport {
  if (!schedule) return { offered: 0, accepted: 0, open: 0, rate: null };
  const byId = new Map(schedule.slots.map((s) => [s.id, s]));
  const ids = [...new Set(schedule.audit.filter((a) => a.action === "offer_open").map((a) => a.details?.slotId as string))].filter((id) => byId.has(id));
  const who = (id: string) => schedule.audit.find((a) => a.action === "offer_open" && a.details?.slotId === id)!.by;
  const accepted = ids.filter((id) => { const s = byId.get(id)!; return (s.profileId && s.profileId !== who(id)) || (s.check?.status === "coberto" && !!s.check.coveredBy); }).length;
  const open = ids.filter((id) => !!byId.get(id)!.offer).length;
  return { offered: ids.length, accepted, open, rate: ids.length ? Math.round((accepted / ids.length) * 100) : null };
}

// ----- dados ilustrativos (beta): conferência simulada para mostrar o painel antes do uso real -----
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 10000) / 10000; };
/**
 * Preenche, só na tela, a conferência dos plantões passados que ainda não têm nenhuma.
 * É determinístico (o mesmo plantão dá sempre o mesmo resultado) e nunca é gravado.
 */
export function illustrate(config: SectorConfig, schedule: MonthSchedule | null, nowIso: string): MonthSchedule | null {
  if (!schedule) return null;
  const shifts = activeShifts(config);
  const team = config.team.filter((m) => m.active !== false).map((m) => m.id);
  const slots = schedule.slots.map((s) => {
    const owner = ownerOf(schedule, s);
    if (!owner || s.check || s.endsAt > nowIso) return s;
    const wd = weekdayOf(s.date);
    let ok = holidayName(s.date) ? 0.78 : wd === 0 || wd === 6 ? 0.87 : 0.94;
    if (isNight(shifts.find((x) => x.id === s.shiftId))) ok -= 0.05;
    ok -= (hash("m" + owner) - 0.5) * 0.16; // cada médico tem o seu perfil
    const r = hash(s.id);
    if (r < ok) return { ...s, check: { status: "feito" as const, coveredBy: null, at: s.endsAt, by: "ilustrativo" } };
    const others = team.filter((id) => id !== owner);
    const cover = others.length && hash(s.id + "c") < 0.6 ? others[Math.floor(Math.pow(hash(s.id + "w"), 2.2) * others.length)] : null;
    return { ...s, check: cover ? { status: "coberto" as const, coveredBy: cover, at: s.endsAt, by: "ilustrativo" } : { status: "faltou" as const, coveredBy: null, at: s.endsAt, by: "ilustrativo" } };
  });
  // Movimentação ilustrativa: parte das coberturas nasceu de uma oferta, e algumas ofertas ficaram sem aceite.
  const audit = [...schedule.audit];
  for (const x of slots) {
    const owner = ownerOf(schedule, x);
    if (!owner || x.check?.by !== "ilustrativo") continue;
    const r = hash(x.id + "o");
    if ((x.check.status === "coberto" && r < 0.7) || (x.check.status === "feito" && r < 0.025)) audit.push({ at: x.startsAt, by: owner, action: "offer_open", details: { slotId: x.id, ilustrativo: true } });
  }
  return { ...schedule, slots, audit };
}
export const hasRealChecks = (schedule: MonthSchedule | null) => !!schedule?.slots.some((s) => s.check && s.check.by !== "ilustrativo");
export { addDays };
