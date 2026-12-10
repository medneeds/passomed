import {
  ackStatusAfterPublish, addDays, addMonths, alternateWeekOn, buildMonthSlots, isAbsent, weekdayOf, isFortnightly, patternApplies, patternsCollide, scheduleWarnings, shiftDatesInMonth, shiftDurationMinutes,
  warningKey, type Absence, type SlotCheck, type FixedPattern, type Rules, type Shift, type Slot, type Warning, type Weekday,
} from "./engine";

export interface Member { id: string; name: string; crm?: string | null; active?: boolean }
/** O que é permanente no setor: vale para todo mês gerado. */
export type WeekNo = "1" | "2";
/** Padrão de duas semanas: chave "turno|posição|dia da semana" -> médico. */
export type Template = Record<WeekNo, Record<string, string>>;
export interface SectorConfig {
  team: Member[]; shifts: Shift[]; patterns: FixedPattern[]; absences: Absence[]; rules: Rules;
  /** Domingo de uma "Semana 1". As semanas alternam 1, 2, 1, 2 a partir daí, sem reiniciar no mês. */
  anchor: string;
  template: Template;
}
export const cellKey = (shiftId: string, positionKey: string, weekday: number) => `${shiftId}|${positionKey}|${weekday}`;
export const weekNumber = (c: Pick<SectorConfig, "anchor">, date: string): 1 | 2 => (alternateWeekOn(c.anchor, date) ? 1 : 2);
/** O padrão de duas semanas vira fixos "semana sim, semana não" para o motor. */
export function allPatterns(c: SectorConfig): FixedPattern[] {
  const out: FixedPattern[] = [...c.patterns];
  for (const week of ["1", "2"] as WeekNo[])
    for (const [key, profileId] of Object.entries(c.template?.[week] ?? {})) {
      const [shiftId, positionKey, wd] = key.split("|");
      if (profileId) out.push({ id: `t${week}|${key}`, shiftId, positionKey, profileId, weekdays: [Number(wd) as Weekday], alternateWeeks: true, cycleStart: week === "1" ? c.anchor : addDays(c.anchor, 7) });
    }
  return out;
}
export interface VersionEntry { version: number; at: string; by: string; reason: string; changed: number; changes: { slotId: string; from: string | null; to: string | null }[] }
export interface AuditEntry { at: string; by: string; action: string; reason?: string; details?: Record<string, unknown> }
/** O que é do mês: não passa adiante. */
export interface MonthSchedule {
  month: string; status: "draft" | "published"; version: number; hasUnpublishedChanges: boolean;
  generatedAt: string; publishedAt: string | null; ackDeadline: string | null;
  slots: Slot[]; versions: VersionEntry[]; audit: AuditEntry[]; keptWarnings: { key: string; reason: string; by: string; at: string }[];
  /** Mínimo ajustado só num dia: chave "data|turno" -> quantos médicos bastam. */
  minOverride?: Record<string, number>;
}

/** Limite mensal e descanso mínimo começam desligados (0): com turnos de 6 h, dobras no mesmo dia são rotina. */
export const DEFAULT_RULES: Rules = { monthlyShiftLimit: 0, minRestHours: 0, maxConsecutiveHours: 24, ackDeadlineHours: 48 };
const ALL: Weekday[] = [0, 1, 2, 3, 4, 5, 6];
export const positions = (n: number) => Array.from({ length: n }, (_, i) => ({ key: `p${String(i + 1).padStart(2, "0")}`, name: `${i + 1}` }));
const trio = () => [{ key: "p1", name: "1º" }, { key: "p2", name: "2º" }, { key: "p3", name: "3º" }];
/** Escala da porta (clínica médica da emergência): mais turnos e muitas posições por turno. */
export const portaConfig = (): SectorConfig => ({
  ...emptyConfig(),
  shifts: [
    { id: "a", name: "Madrugada", startTime: "06:00", endTime: "12:00", weekdays: ALL, positions: positions(1), minStaff: 1 },
    { id: "m", name: "Manhã", startTime: "07:00", endTime: "13:00", weekdays: ALL, positions: positions(11), minStaff: 9 },
    { id: "i", name: "Intermediário", startTime: "09:00", endTime: "15:00", weekdays: ALL, positions: positions(2), minStaff: 1 },
    { id: "t", name: "Tarde", startTime: "13:00", endTime: "19:00", weekdays: ALL, positions: positions(13), minStaff: 8 },
    { id: "n", name: "Noite", startTime: "19:00", endTime: "07:00", weekdays: ALL, positions: positions(2), minStaff: 2 },
    { id: "c", name: "Corujão", startTime: "19:00", endTime: "01:00", weekdays: ALL, positions: positions(4), minStaff: 3 },
  ],
});
export const emptyConfig = (): SectorConfig => ({
  team: [],
  shifts: [
    { id: "m", name: "Manhã", startTime: "07:00", endTime: "13:00", weekdays: ALL, positions: trio() },
    { id: "t", name: "Tarde", startTime: "13:00", endTime: "19:00", weekdays: ALL, positions: trio() },
    { id: "n", name: "Noite", startTime: "19:00", endTime: "07:00", weekdays: ALL, positions: trio() },
  ],
  patterns: [], absences: [], rules: { ...DEFAULT_RULES }, anchor: "2026-11-08", template: { "1": {}, "2": {} },
});

export class EscalaError extends Error {
  constructor(public code: string, message: string) { super(message); }
}
const now = () => new Date().toISOString();
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
export const activeMembers = (c: SectorConfig) => new Set(c.team.filter((m) => m.active !== false).map((m) => m.id));
export const activeShifts = (c: SectorConfig) => c.shifts.filter((s) => s.active !== false);

export function generateMonth(config: SectorConfig, month: string, current: MonthSchedule | null, opts: { replace?: boolean; skipFortnightly?: boolean; by: string }): MonthSchedule {
  if (!activeShifts(config).some((s) => s.positions.length)) throw new EscalaError("NO_SHIFTS", "Cadastre ao menos um turno com posição no setor.");
  if (current && current.version > 0) throw new EscalaError("ALREADY_PUBLISHED", "Escala já publicada: ajuste os plantões na grade.");
  if (current && current.slots.length && !opts.replace) throw new EscalaError("DRAFT_EXISTS", "Já existe um rascunho deste mês.");
  const slots = buildMonthSlots({ month, shifts: config.shifts, patterns: allPatterns(config), absences: config.absences, members: activeMembers(config), skipFortnightly: opts.skipFortnightly });
  return {
    month, status: "draft", version: 0, hasUnpublishedChanges: true, generatedAt: now(), publishedAt: null, ackDeadline: null, slots, versions: [], keptWarnings: [],
    audit: [{ at: now(), by: opts.by, action: "generate", details: { total: slots.length, vaziosPorAusencia: slots.filter((s) => s.emptyReason === "ausencia").length, pulouQuinzenais: !!opts.skipFortnightly } }],
  };
}

export function setSlot(s: MonthSchedule, config: SectorConfig, slotId: string, profileId: string | null, reason: string, by: string): MonthSchedule {
  const slot = s.slots.find((x) => x.id === slotId);
  if (!slot) throw new EscalaError("NOT_FOUND", "Plantão não encontrado.");
  if (profileId && !activeMembers(config).has(profileId)) throw new EscalaError("NOT_IN_TEAM", "Só médico da equipe do setor pode ser escalado.");
  if (slot.profileId === profileId) return s;
  if (s.version > 0 && reason.trim().length < 3) throw new EscalaError("REASON_REQUIRED", "Escala publicada: informe o motivo da alteração.");
  return {
    ...s, hasUnpublishedChanges: true,
    slots: s.slots.map((x) => (x.id === slotId ? { ...x, profileId, origin: profileId ? "manual" : "vazio", emptyReason: profileId ? null : "retirado", patternId: null } : x)),
    audit: [...s.audit, { at: now(), by, action: "slot_change", reason: reason.trim() || undefined, details: { slotId, from: slot.profileId, to: profileId } }],
  };
}

/** Arrastar um plantão sobre outro troca os dois médicos de lugar. */
export function swapSlots(s: MonthSchedule, config: SectorConfig, a: string, b: string, reason: string, by: string): MonthSchedule {
  const sa = s.slots.find((x) => x.id === a), sb = s.slots.find((x) => x.id === b);
  if (!sa || !sb || a === b) return s;
  const first = setSlot(s, config, a, sb.profileId, reason, by);
  return setSlot(first, config, b, sa.profileId, reason, by);
}

export function publish(s: MonthSchedule, rules: Rules, reason: string, by: string): MonthSchedule {
  if (!s.slots.length) throw new EscalaError("EMPTY_SCHEDULE", "Gere a escala antes de publicar.");
  const version = s.version + 1;
  if (version > 1 && !s.hasUnpublishedChanges) throw new EscalaError("NOTHING_TO_PUBLISH", "Não há alterações desde a última publicação.");
  if (version > 1 && reason.trim().length < 3) throw new EscalaError("REASON_REQUIRED", "Republicar exige motivo.");
  const changes: VersionEntry["changes"] = [];
  const slots = s.slots.map((x) => {
    const changed = x.publishedProfileId !== x.profileId;
    if (changed) changes.push({ slotId: x.id, from: x.publishedProfileId, to: x.profileId });
    return { ...x, ackStatus: ackStatusAfterPublish(x.publishedProfileId, x.profileId, x.ackStatus), changedInVersion: changed ? version : x.changedInVersion, publishedProfileId: x.profileId };
  });
  const at = now();
  return {
    ...s, slots, version, status: "published", hasUnpublishedChanges: false, publishedAt: at,
    ackDeadline: new Date(Date.now() + rules.ackDeadlineHours * 3600000).toISOString(),
    versions: [{ version, at, by, reason: reason.trim(), changed: changes.length, changes }, ...s.versions],
    audit: [...s.audit, { at, by, action: "publish", reason: reason.trim() || undefined, details: { version, changed: changes.length } }],
  };
}

export function acknowledge(s: MonthSchedule, profileId: string, by: string): MonthSchedule {
  if (!s.version) throw new EscalaError("NOT_PUBLISHED", "A ciência começa na publicação.");
  return {
    ...s, slots: s.slots.map((x) => (x.publishedProfileId === profileId && x.ackStatus === "pending" ? { ...x, ackStatus: "acknowledged" } : x)),
    audit: [...s.audit, { at: now(), by, action: "acknowledge", details: { profileId } }],
  };
}

export function keepWarning(s: MonthSchedule, w: Warning, reason: string, by: string): MonthSchedule {
  if (reason.trim().length < 3) throw new EscalaError("REASON_REQUIRED", "Informe a justificativa.");
  return {
    ...s, keptWarnings: [...s.keptWarnings, { key: warningKey(w), reason: reason.trim(), by, at: now() }],
    audit: [...s.audit, { at: now(), by, action: "keep-warning", reason: reason.trim(), details: { key: warningKey(w) } }],
  };
}

export function activeWarnings(s: MonthSchedule | null, config: SectorConfig): Warning[] {
  if (!s) return [];
  const kept = new Set(s.keptWarnings.map((k) => k.key));
  return scheduleWarnings(s.slots, config.rules, config.absences).filter((w) => !kept.has(warningKey(w)));
}

export function addPattern(config: SectorConfig, p: FixedPattern): SectorConfig {
  const clash = config.patterns.find((x) => x.id !== p.id && patternsCollideSafe(x, p));
  if (clash) {
    const who = config.team.find((m) => m.id === clash.profileId)?.name ?? "Outro médico";
    throw new EscalaError("PATTERN_CONFLICT", `${who} já é fixo nessa posição em dia em comum. Remova o anterior ou use semana sim, semana não em semanas opostas.`);
  }
  return { ...config, patterns: [...config.patterns.filter((x) => x.id !== p.id), p] };
}
const patternsCollideSafe = (a: FixedPattern, b: FixedPattern) => patternsCollide(a, b);

/** Prévia do assistente "Gerar mês": nada é gravado. */
export function previewMonth(config: SectorConfig, month: string, current: MonthSchedule | null, previous: MonthSchedule | null, skipFortnightly: boolean) {
  const members = activeMembers(config);
  const slots = buildMonthSlots({ month, shifts: config.shifts, patterns: allPatterns(config), absences: config.absences, members, skipFortnightly });
  const filled = slots.filter((s) => s.profileId);
  const perDoctor = config.team.filter((m) => members.has(m.id)).map((m) => {
    const mine = filled.filter((s) => s.profileId === m.id);
    const hours = mine.reduce((a, s) => a + (new Date(s.endsAt).getTime() - new Date(s.startsAt).getTime()) / 3600000, 0);
    return { member: m, count: mine.length, hours, over: mine.length > config.rules.monthlyShiftLimit };
  }).filter((r) => r.count > 0).sort((a, b) => b.count - a.count);
  const byPosition = activeShifts(config).flatMap((sh) => sh.positions.map((p) => {
    const list = slots.filter((s) => s.shiftId === sh.id && s.positionKey === p.key);
    return { shift: sh, position: p, total: list.length, covered: list.filter((s) => s.profileId).length };
  }));
  const fortnightly = allPatterns(config).filter((p) => members.has(p.profileId) && isFortnightly(p)).map((p) => {
    const sh = config.shifts.find((s) => s.id === p.shiftId);
    const dates = sh ? shiftDatesInMonth(month, sh.weekdays).filter((d) => patternApplies(p, d)) : [];
    return { pattern: p, dates };
  });
  const gone = allPatterns(config).filter((p) => !members.has(p.profileId));
  const [first, last] = [`${month}-01`, `${month}-31`];
  const absences = config.absences.filter((a) => a.from <= last && a.to >= first).map((a) => ({
    absence: a,
    emptied: buildMonthSlots({ month, shifts: config.shifts, patterns: allPatterns(config).filter((p) => p.profileId === a.profileId), absences: [a], members, skipFortnightly }).filter((s) => s.emptyReason === "ausencia").length,
  }));
  const warnings = scheduleWarnings(slots, config.rules, config.absences);
  return {
    status: !current ? "none" as const : current.version > 0 ? "published" as const : "draft" as const,
    currentSlots: current?.slots.length ?? 0,
    previous: previous ? { month: addMonths(month, -1), total: previous.slots.length, published: previous.version > 0 } : null,
    total: slots.length, filled: filled.length, noPattern: slots.filter((s) => s.emptyReason === "sem_fixo").length, byAbsence: slots.filter((s) => s.emptyReason === "ausencia").length,
    byPosition, fortnightly, gone, absences, perDoctor,
    warnings: { limit: warnings.filter((w) => w.code === "MONTHLY_LIMIT").length, rest: warnings.filter((w) => w.code === "MIN_REST").length, total: warnings.length },
  };
}

export const WD = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
export const memberName = (c: SectorConfig, id: string | null) => (id ? c.team.find((m) => m.id === id)?.name ?? "Fora da equipe" : "");
export function shortName(c: SectorConfig, id: string | null) {
  const parts = memberName(c, id).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "";
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : parts[0];
}
export const shiftHours = (s: Shift) => shiftDurationMinutes(s.startTime, s.endTime) / 60;
export const warningText = (w: Warning) =>
  w.code === "MONTHLY_LIMIT" ? `${w.count} plantões no mês (limite ${w.limit})`
  : w.code === "OVERLAP" ? "dois plantões ao mesmo tempo"
  : w.code === "MIN_REST" ? `descanso de ${w.restHours} h (mínimo ${w.minRestHours} h)`
  : w.code === "CONSECUTIVE_HOURS" ? `${w.hours} h seguidas (máximo ${w.maxConsecutiveHours} h)`
  : `escalado durante ${w.kind}`;
export { isAbsent };

/** Modelos para o gestor cadastrar um turno com um clique; tudo pode ser editado depois. */
export const SHIFT_PRESETS: { name: string; startTime: string; endTime: string }[] = [
  { name: "Madrugada", startTime: "01:00", endTime: "07:00" },
  { name: "Manhã", startTime: "07:00", endTime: "13:00" },
  { name: "Intermediário", startTime: "09:00", endTime: "15:00" },
  { name: "Tarde", startTime: "13:00", endTime: "19:00" },
  { name: "Noite", startTime: "19:00", endTime: "07:00" },
  { name: "Diurno 12 h", startTime: "07:00", endTime: "19:00" },
];
export const newShift = (preset: { name: string; startTime: string; endTime: string }): Shift => ({ id: uid(), ...preset, weekdays: ALL, positions: positions(1), minStaff: 1 });
/** Quantos médicos o turno precisa; com o dia da semana, considera o mínimo próprio daquele dia. */
export const requiredOf = (sh: Shift, wd?: number) => Math.min(sh.positions.length, Math.max(0, (wd !== undefined ? sh.minByWeekday?.[wd] : undefined) ?? sh.minStaff ?? sh.positions.length));
/** Mínimo de um turno numa data: o ajuste daquele dia vence o do dia da semana, que vence o geral. */
export const requiredOn = (sh: Shift, date: string, schedule?: Pick<MonthSchedule, "minOverride"> | null) => {
  const day = schedule?.minOverride?.[`${date}|${sh.id}`];
  return day !== undefined ? Math.min(sh.positions.length, Math.max(0, day)) : requiredOf(sh, weekdayOf(date));
};

export interface ShiftDay { date: string; shift: Shift; filled: number; required: number; shortage: number }
/** Cobertura do mês: furo é o que falta para o mínimo do turno; posição além do mínimo é vaga opcional. */
export function coverage(config: SectorConfig, schedule: MonthSchedule | null) {
  const days: ShiftDay[] = [];
  const shortSlots = new Set<string>();
  if (schedule) {
    const by = new Map<string, Slot[]>();
    for (const s of schedule.slots) { const k = `${s.date}|${s.shiftId}`; by.set(k, [...(by.get(k) ?? []), s]); }
    for (const [k, list] of by) {
      const shift = config.shifts.find((x) => x.id === k.split("|")[1]);
      if (!shift) continue;
      const filled = list.filter((s) => s.profileId).length;
      const required = requiredOn(shift, list[0].date, schedule);
      const shortage = Math.max(0, required - filled);
      days.push({ date: list[0].date, shift, filled, required, shortage });
      list.filter((s) => !s.profileId).sort((a, b) => a.positionKey.localeCompare(b.positionKey)).slice(0, shortage).forEach((s) => shortSlots.add(s.id));
    }
  }
  days.sort((a, b) => a.date.localeCompare(b.date) || a.shift.startTime.localeCompare(b.shift.startTime));
  const required = days.reduce((a, d) => a + d.required, 0);
  const covered = days.reduce((a, d) => a + Math.min(d.filled, d.required), 0);
  return { days, shortSlots, required, covered, furos: required - covered, percent: required ? Math.round((covered / required) * 100) : null };
}

/** Plantões e horas de cada médico no mês. */
export function workload(config: SectorConfig, schedule: MonthSchedule | null) {
  const map = new Map<string, { count: number; hours: number }>();
  for (const s of schedule?.slots ?? []) {
    if (!s.profileId) continue;
    const cur = map.get(s.profileId) ?? { count: 0, hours: 0 };
    cur.count += 1; cur.hours += (new Date(s.endsAt).getTime() - new Date(s.startsAt).getTime()) / 3600000;
    map.set(s.profileId, cur);
  }
  return config.team.filter((m) => m.active !== false || map.has(m.id)).map((m) => ({ member: m, ...(map.get(m.id) ?? { count: 0, hours: 0 }) })).sort((a, b) => b.hours - a.hours);
}
export const pendingAck = (schedule: MonthSchedule | null) => new Set((schedule?.slots ?? []).filter((s) => s.ackStatus === "pending" && s.publishedProfileId).map((s) => s.publishedProfileId as string)).size;

export type NoticeKind = "furo" | "aviso" | "ciencia" | "publicacao" | "permuta" | "oferta" | "passagem";
export interface Notice { id: string; kind: NoticeKind; level: "alta" | "media" | "info"; groupId: string; groupName: string; title: string; detail: string; tab: "mes" | "painel" }

/** Central de notificações do gestor: tudo é calculado da escala, nada fica guardado. */
export function buildNotices(groups: { group: { id: string; name: string }; config: SectorConfig; schedule: MonthSchedule | null }[], month: string, today: string): Notice[] {
  const out: Notice[] = [];
  const br = (d: string) => d.slice(8, 10) + "/" + d.slice(5, 7);
  for (const { group, config, schedule } of groups) {
    const base = { groupId: group.id, groupName: group.name };
    if (!schedule) {
      out.push({ ...base, id: `sem|${group.id}|${month}`, kind: "publicacao", level: "media", title: `${group.name}: mês sem escala`, detail: "Gere o mês a partir do padrão.", tab: "mes" });
      continue;
    }
    const cov = coverage(config, schedule);
    const byDay = new Map<string, ShiftDay[]>();
    for (const d of cov.days) if (d.shortage) byDay.set(d.date, [...(byDay.get(d.date) ?? []), d]);
    const soonLimit = addDays(today, 7);
    const upcoming = [...byDay.keys()].filter((d) => d >= today).sort();
    for (const date of upcoming.filter((d) => d <= soonLimit)) {
      const list = byDay.get(date)!;
      const total = list.reduce((a, d) => a + d.shortage, 0);
      out.push({ ...base, id: `furo|${group.id}|${date}|${total}`, kind: "furo", level: date <= addDays(today, 2) ? "alta" : "media", title: `${group.name} · ${br(date)}: ${total === 1 ? "falta 1 médico" : `faltam ${total} médicos`}`, detail: list.map((d) => `${d.shift.name} ${d.shortage}`).join(" · "), tab: "mes" });
    }
    const later = upcoming.filter((d) => d > soonLimit);
    if (later.length) {
      const total = later.reduce((a, d) => a + byDay.get(d)!.reduce((x, y) => x + y.shortage, 0), 0);
      out.push({ ...base, id: `furos|${group.id}|${month}|${total}`, kind: "furo", level: "info", title: `${group.name}: ${total} furos no restante do mês`, detail: `Em ${later.length} ${later.length === 1 ? "dia" : "dias"} a partir de ${br(later[0])}.`, tab: "mes" });
    }
    const warns = activeWarnings(schedule, config);
    if (warns.length) out.push({ ...base, id: `aviso|${group.id}|${month}|${warns.length}`, kind: "aviso", level: "info", title: `${group.name}: ${warns.length} ${warns.length === 1 ? "aviso de conflito" : "avisos de conflito"}`, detail: [...new Set(warns.map((w) => memberName(config, w.profileId)))].slice(0, 4).join(", "), tab: "mes" });
    if (schedule.version === 0) out.push({ ...base, id: `rasc|${group.id}|${month}`, kind: "publicacao", level: "media", title: `${group.name}: escala em rascunho`, detail: "A equipe só enxerga depois de publicar.", tab: "mes" });
    else if (schedule.hasUnpublishedChanges) out.push({ ...base, id: `alt|${group.id}|${month}|${schedule.audit.length}`, kind: "publicacao", level: "media", title: `${group.name}: alterações não publicadas`, detail: "As trocas só valem para a equipe depois de republicar.", tab: "mes" });
    const pend = pendingAck(schedule);
    if (pend) {
      const late = !!schedule.ackDeadline && new Date(schedule.ackDeadline).getTime() < Date.now();
      out.push({ ...base, id: `ack|${group.id}|${month}|v${schedule.version}|${pend}|${late}`, kind: "ciencia", level: late ? "alta" : "info", title: `${group.name}: ${pend} ${pend === 1 ? "médico sem ciência" : "médicos sem ciência"}${late ? " · prazo vencido" : ""}`, detail: `Versão ${schedule.version} da escala.`, tab: "mes" });
    }
  }
  const order = { alta: 0, media: 1, info: 2 };
  return out.sort((a, b) => order[a.level] - order[b.level]);
}

/** Arquivo de escala para importar (demonstração ou migração de planilha): nomes e plantões por grupo. */
export interface EscalaFile {
  version: 1; month: string;
  groups: { id: string; name: string; shifts: { id: string; name: string; startTime: string; endTime: string; positions: number; minStaff: number }[]; team: string[]; slots: [string, string, number, number][]; template: Record<WeekNo, [string, number, number, number][]> }[];
}
export function importFile(file: EscalaFile, by: string): { group: { id: string; name: string }; config: SectorConfig; schedule: MonthSchedule }[] {
  if (file?.version !== 1 || !/^\d{4}-\d{2}$/.test(file.month) || !Array.isArray(file.groups)) throw new EscalaError("BAD_FILE", "Arquivo de escala inválido.");
  return file.groups.map((g) => {
    const team: Member[] = g.team.map((name, i) => ({ id: `m${String(i).padStart(3, "0")}`, name }));
    const posKey = (i: number) => `p${String(i + 1).padStart(2, "0")}`;
    const shifts: Shift[] = g.shifts.map((s) => ({ id: s.id, name: s.name, startTime: s.startTime, endTime: s.endTime, weekdays: ALL, minStaff: s.minStaff, positions: Array.from({ length: s.positions }, (_, i) => ({ key: posKey(i), name: s.positions <= 3 && g.shifts.every((x) => x.positions <= 3) ? `${i + 1}º` : `${i + 1}` })) }));
    const template: Template = { "1": {}, "2": {} };
    for (const w of ["1", "2"] as WeekNo[]) for (const [shiftId, pos, wd, who] of g.template?.[w] ?? []) if (team[who]) template[w][cellKey(shiftId, posKey(pos), wd)] = team[who].id;
    const config: SectorConfig = { ...emptyConfig(), team, shifts, template };
    const draft = generateMonth({ ...config, template: { "1": {}, "2": {} } }, file.month, null, { by });
    const assigned = new Map(g.slots.map(([date, shiftId, pos, who]) => [`${date}_${shiftId}_${posKey(pos)}`, team[who]?.id ?? null]));
    const filled: MonthSchedule = { ...draft, slots: draft.slots.map((x) => (assigned.get(x.id) ? { ...x, profileId: assigned.get(x.id)!, origin: "fixo", emptyReason: null } : x)) };
    return { group: { id: g.id, name: g.name }, config, schedule: publish(filled, config.rules, "", by) };
  });
}

const foldName = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z ]+/g, " ").replace(/\s+/g, " ").trim();
/** Acha o médico da equipe que corresponde ao usuário logado (pelo nome ou pelo usuário "nome.sobrenome"). */
export function findMember(config: SectorConfig, candidates: (string | null | undefined)[]): Member | null {
  const keys = candidates.filter(Boolean).map((c) => foldName(String(c).replace(/[._]/g, " ")));
  for (const k of keys) {
    const exact = config.team.find((m) => foldName(m.name) === k);
    if (exact) return exact;
    const parts = k.split(" ");
    const loose = config.team.filter((m) => { const n = foldName(m.name).split(" "); return n[0] === parts[0] && n[n.length - 1] === parts[parts.length - 1]; });
    if (loose.length === 1) return loose[0];
  }
  return null;
}

// ----- regras por profissional: outra forma de editar o mesmo padrão de duas semanas -----
/** "all" = toda semana; "1"/"2" = semana sim, semana não (só na Semana 1 ou só na Semana 2). */
export type RuleMode = "none" | "all" | WeekNo;
const ownCells = (c: SectorConfig, week: WeekNo, memberId: string, shiftId: string, wd: number) =>
  Object.entries(c.template?.[week] ?? {}).filter(([k, v]) => v === memberId && k.startsWith(`${shiftId}|`) && k.endsWith(`|${wd}`)).map(([k]) => k);
/** Regras do médico: chave "turno|dia da semana" -> frequência. */
export function memberRules(c: SectorConfig, memberId: string): Record<string, RuleMode> {
  const out: Record<string, RuleMode> = {};
  for (const sh of c.shifts) for (let wd = 0; wd < 7; wd++) {
    const a = ownCells(c, "1", memberId, sh.id, wd).length > 0, b = ownCells(c, "2", memberId, sh.id, wd).length > 0;
    if (a || b) out[`${sh.id}|${wd}`] = a && b ? "all" : a ? "1" : "2";
  }
  return out;
}
/** Define a frequência do médico num turno e dia da semana, ocupando a primeira posição livre do turno. */
export function setMemberRule(c: SectorConfig, memberId: string, shiftId: string, wd: number, mode: RuleMode): SectorConfig {
  const shift = c.shifts.find((s) => s.id === shiftId);
  if (!shift) throw new EscalaError("NO_SHIFT", "Turno não encontrado.");
  if (!c.team.some((m) => m.id === memberId)) throw new EscalaError("NOT_IN_TEAM", "Médico fora da equipe.");
  const template: Template = { "1": { ...(c.template?.["1"] ?? {}) }, "2": { ...(c.template?.["2"] ?? {}) } };
  for (const week of ["1", "2"] as WeekNo[]) {
    const want = mode === "all" || mode === week;
    const mine = ownCells(c, week, memberId, shiftId, wd);
    if (!want) { for (const k of mine) delete template[week][k]; continue; }
    if (mine.length) continue;
    const free = shift.positions.find((p) => !template[week][cellKey(shiftId, p.key, wd)]);
    if (!free) throw new EscalaError("SHIFT_FULL", `${shift.name} de ${WD[wd]} já está com todas as posições ocupadas na Semana ${week}. Aumente as posições do turno ou tire alguém no Padrão.`);
    template[week][cellKey(shiftId, free.key, wd)] = memberId;
  }
  return { ...c, template };
}
/** Copia as regras de um médico para outro (o que não couber por falta de posição fica de fora e é contado). */
export function copyMemberRules(c: SectorConfig, fromId: string, toId: string): { config: SectorConfig; skipped: number } {
  let config = c, skipped = 0;
  for (const [key, mode] of Object.entries(memberRules(c, fromId))) {
    const [shiftId, wd] = key.split("|");
    try { config = setMemberRule(config, toId, shiftId, Number(wd), mode); } catch { skipped += 1; }
  }
  return { config, skipped };
}
/** Resumo curto das regras: "Manhã seg, qua, sex · Manhã sáb (quinzenal)". */
export function rulesSummary(c: SectorConfig, memberId: string): string {
  const rules = memberRules(c, memberId);
  const parts: string[] = [];
  for (const sh of c.shifts) {
    const every = [1, 2, 3, 4, 5, 6, 0].filter((wd) => rules[`${sh.id}|${wd}`] === "all").map((wd) => WD[wd]);
    const alt = [1, 2, 3, 4, 5, 6, 0].filter((wd) => rules[`${sh.id}|${wd}`] === "1" || rules[`${sh.id}|${wd}`] === "2").map((wd) => WD[wd]);
    if (every.length) parts.push(`${sh.name} ${every.join(", ")}`);
    if (alt.length) parts.push(`${sh.name} ${alt.join(", ")} (quinzenal)`);
  }
  return parts.join(" · ");
}
/** Próximas datas em que uma regra cai, a partir de um dia: tira a dúvida de qual é a "semana sim". */
export function nextRuleDates(c: SectorConfig, wd: number, mode: RuleMode, from: string, n = 3): string[] {
  const out: string[] = [];
  for (let i = 0, d = from; i < 70 && out.length < n && mode !== "none"; i++, d = addDays(d, 1))
    if (new Date(d + "T12:00:00Z").getUTCDay() === wd && (mode === "all" || String(weekNumber(c, d)) === mode)) out.push(d);
  return out;
}

// ----- projeção: como o mês fica só com o padrão e as ausências, sem gravar nada -----
export function projectMonth(config: SectorConfig, month: string): MonthSchedule {
  const slots = buildMonthSlots({ month, shifts: config.shifts, patterns: allPatterns(config), absences: config.absences, members: activeMembers(config) });
  return { month, status: "draft", version: 0, hasUnpublishedChanges: false, generatedAt: "", publishedAt: null, ackDeadline: null, slots, versions: [], audit: [], keptWarnings: [] };
}

// ----- comunicados da gestão para a equipe -----
export type MessageKind = "corte" | "extra" | "aviso";
export interface TeamMessage {
  id: string; kind: MessageKind; title: string; text: string; date: string | null; shiftId: string | null;
  /** Destinatários; vazio = toda a equipe do grupo. */
  to: string[]; at: string; by: string; readBy: string[]; interested: string[];
}
export const MESSAGE_LABEL: Record<MessageKind, string> = { corte: "Corte de escala", extra: "Plantão extra", aviso: "Aviso" };
export function newMessage(config: SectorConfig, m: { kind: MessageKind; title?: string; text: string; date?: string | null; shiftId?: string | null; to?: string[]; by: string }): TeamMessage {
  const shift = config.shifts.find((s) => s.id === m.shiftId);
  if (m.kind !== "aviso" && (!m.date || !shift)) throw new EscalaError("MESSAGE_SLOT", "Informe o dia e o turno.");
  if (m.kind === "corte" && !(m.to ?? []).length) throw new EscalaError("MESSAGE_TO", "Escolha quem está sendo cortado.");
  const where = m.date && shift ? ` · ${m.date.slice(8, 10)}/${m.date.slice(5, 7)} · ${shift.name} ${shift.startTime}–${shift.endTime}` : "";
  const title = (m.title ?? "").trim() || `${MESSAGE_LABEL[m.kind]}${where}`;
  if (m.kind === "aviso" && !title.trim() && !m.text.trim()) throw new EscalaError("MESSAGE_EMPTY", "Escreva o aviso.");
  return { id: uid(), kind: m.kind, title, text: m.text.trim(), date: m.date ?? null, shiftId: shift?.id ?? null, to: m.to ?? [], at: now(), by: m.by, readBy: [], interested: [] };
}
/** O que um médico enxerga: o que foi para todos ou para ele, do mais novo para o mais antigo. */
export const messagesFor = (list: TeamMessage[], memberId: string) => list.filter((m) => !m.to.length || m.to.includes(memberId)).sort((a, b) => b.at.localeCompare(a.at));
const toggled = (arr: string[], id: string, on: boolean) => (on ? [...new Set([...arr, id])] : arr.filter((x) => x !== id));
export const markMessageRead = (list: TeamMessage[], id: string, memberId: string) => list.map((m) => (m.id === id ? { ...m, readBy: toggled(m.readBy, memberId, true) } : m));
export const setMessageInterest = (list: TeamMessage[], id: string, memberId: string, on: boolean) => list.map((m) => (m.id === id ? { ...m, interested: toggled(m.interested, memberId, on), readBy: toggled(m.readBy, memberId, true) } : m));
/** Quem deveria ler: os destinatários, ou a equipe ativa quando é para todos. */
export const messageAudience = (config: SectorConfig, m: TeamMessage) => (m.to.length ? m.to : config.team.filter((x) => x.active !== false).map((x) => x.id));

// ----- conferência do plantão (check-in feito pelo gestor) -----
export function setCheck(s: MonthSchedule, config: SectorConfig, slotId: string, status: SlotCheck["status"] | null, coveredBy: string | null, by: string): MonthSchedule {
  const slot = s.slots.find((x) => x.id === slotId);
  if (!slot) throw new EscalaError("NOT_FOUND", "Plantão não encontrado.");
  if (!slot.profileId) throw new EscalaError("CHECK_EMPTY", "Não há médico neste plantão para conferir.");
  if (status === "coberto" && (!coveredBy || coveredBy === slot.profileId || !config.team.some((m) => m.id === coveredBy))) throw new EscalaError("CHECK_COVER", "Escolha o colega que cobriu o plantão.");
  const check: SlotCheck | null = status ? { status, coveredBy: status === "coberto" ? coveredBy : null, at: now(), by } : null;
  return { ...s, slots: s.slots.map((x) => (x.id === slotId ? { ...x, check } : x)), audit: [...s.audit, { at: now(), by, action: "slot_check", details: { slotId, status, coveredBy: check?.coveredBy ?? null } }] };
}
/** Posições livres do turno naquele dia da semana, em cada semana do padrão: para avisar "cheio" antes do clique. */
export const freeInTemplate = (c: SectorConfig, week: WeekNo, shiftId: string, wd: number) => (c.shifts.find((s) => s.id === shiftId)?.positions ?? []).filter((p) => !c.template?.[week]?.[cellKey(shiftId, p.key, wd)]).length;

// ----- mínimo variável: menos médicos em alguns dias não é furo -----
/** Ajusta o mínimo de um turno só naquele dia do mês (ex.: domingo de baixa demanda). */
export function setDayMinimum(s: MonthSchedule, date: string, shiftId: string, min: number | null, by: string): MonthSchedule {
  const minOverride = { ...(s.minOverride ?? {}) };
  if (min === null) delete minOverride[`${date}|${shiftId}`]; else minOverride[`${date}|${shiftId}`] = Math.max(0, Math.round(min));
  return { ...s, minOverride, audit: [...s.audit, { at: now(), by, action: "day_minimum", details: { date, shiftId, min } }] };
}
/** Ajusta o mínimo de um turno para todo aquele dia da semana, daqui em diante (vale também na projeção). */
export function setWeekdayMinimum(c: SectorConfig, shiftId: string, wd: number, min: number | null): SectorConfig {
  return { ...c, shifts: c.shifts.map((sh) => {
    if (sh.id !== shiftId) return sh;
    const minByWeekday = { ...(sh.minByWeekday ?? {}) };
    if (min === null || Math.round(min) === (sh.minStaff ?? sh.positions.length)) delete minByWeekday[wd]; else minByWeekday[wd] = Math.max(0, Math.min(sh.positions.length, Math.round(min)));
    return { ...sh, minByWeekday };
  }) };
}

// ----- ambiente do profissional: oferta de plantão e check-in do próprio médico -----
const ownSlot = (s: MonthSchedule, slotId: string, memberId: string) => {
  const slot = s.slots.find((x) => x.id === slotId);
  if (!slot) throw new EscalaError("NOT_FOUND", "Plantão não encontrado.");
  if (slot.publishedProfileId !== memberId) throw new EscalaError("NOT_OWNER", "Este plantão não é seu na escala publicada.");
  return slot;
};
const patchSlot = (s: MonthSchedule, slotId: string, patch: Partial<Slot>, entry: Omit<AuditEntry, "at">): MonthSchedule =>
  ({ ...s, slots: s.slots.map((x) => (x.id === slotId ? { ...x, ...patch } : x)), audit: [...s.audit, { at: now(), ...entry }] });
/** O médico oferece (ou retira a oferta de) um plantão dele. O plantão continua dele até a gestão aceitar alguém. */
export function offerSlot(s: MonthSchedule, slotId: string, memberId: string, on: boolean, note = ""): MonthSchedule {
  const slot = ownSlot(s, slotId, memberId);
  if (on && slot.check) throw new EscalaError("OFFER_DONE", "Plantão já conferido não pode ser ofertado.");
  if (on && (slot.swap || slot.handoff)) throw new EscalaError("OFFER_BUSY", "Este plantão já tem permuta ou passagem em aberto.");
  return patchSlot(s, slotId, { offer: on ? { by: memberId, at: now(), note: note.trim() || undefined, candidates: [] } : null }, { by: memberId, action: on ? "offer_open" : "offer_cancel", details: { slotId } });
}
/** Um colega se candidata (ou desiste) a assumir um plantão ofertado. */
export function applyToOffer(s: MonthSchedule, config: SectorConfig, slotId: string, memberId: string, on: boolean): MonthSchedule {
  const slot = s.slots.find((x) => x.id === slotId);
  if (!slot?.offer) throw new EscalaError("NO_OFFER", "Este plantão não está mais em oferta.");
  if (slot.offer.by === memberId) throw new EscalaError("OWN_OFFER", "A oferta é sua.");
  if (!activeMembers(config).has(memberId)) throw new EscalaError("NOT_IN_TEAM", "Só médico da equipe pode assumir.");
  const candidates = on ? [...new Set([...slot.offer.candidates, memberId])] : slot.offer.candidates.filter((x) => x !== memberId);
  return patchSlot(s, slotId, { offer: { ...slot.offer, candidates } }, { by: memberId, action: on ? "offer_apply" : "offer_withdraw", details: { slotId } });
}
/** A gestão aceita um candidato: o plantão passa para ele (fica como alteração a republicar) e a oferta fecha. */
export function acceptOffer(s: MonthSchedule, config: SectorConfig, slotId: string, candidateId: string, by: string): MonthSchedule {
  const slot = s.slots.find((x) => x.id === slotId);
  if (!slot?.offer?.candidates.includes(candidateId)) throw new EscalaError("NO_OFFER", "Esse médico não está entre os interessados.");
  const moved = setSlot(s, config, slotId, candidateId, `Oferta de plantão aceita (de ${memberName(config, slot.offer.by)})`, by);
  return { ...moved, slots: moved.slots.map((x) => (x.id === slotId ? { ...x, offer: null } : x)) };
}
/** Check-in do próprio médico: confirma que fez (ou assumiu) o plantão. Se havia oferta sem aceite, ela fecha. */
export function selfCheck(s: MonthSchedule, slotId: string, memberId: string, name: string, on: boolean): MonthSchedule {
  ownSlot(s, slotId, memberId);
  return patchSlot(s, slotId, on ? { check: { status: "feito", coveredBy: null, at: now(), by: name }, offer: null } : { check: null }, { by: name, action: on ? "self_check" : "self_uncheck", details: { slotId } });
}
/** Ofertas abertas do mês, para a gestão e para os colegas. */
export const openOffers = (s: MonthSchedule | null) => (s?.slots ?? []).filter((x) => x.offer && x.publishedProfileId === x.offer.by).sort((a, b) => a.startsAt.localeCompare(b.startsAt));

// ----- permuta pedida pelo profissional: colega aceita, gestão aprova -----
/** O médico pede para trocar um plantão dele pelo de um colega. Nada muda na escala até a gestão aprovar. */
export function requestSwap(s: MonthSchedule, slotId: string, memberId: string, withSlotId: string, note = ""): MonthSchedule {
  const mine = ownSlot(s, slotId, memberId);
  const other = s.slots.find((x) => x.id === withSlotId);
  if (!other?.publishedProfileId || other.publishedProfileId === memberId) throw new EscalaError("SWAP_TARGET", "Escolha o plantão de um colega para permutar.");
  if (mine.check || other.check) throw new EscalaError("SWAP_DONE", "Plantão já conferido não pode ser permutado.");
  if (mine.offer || mine.handoff) throw new EscalaError("SWAP_OFFERED", "Este plantão já tem oferta ou passagem em aberto. Cancele antes de pedir permuta.");
  return patchSlot(s, slotId, { swap: { by: memberId, withSlotId, at: now(), note: note.trim() || undefined, status: "pedida" } }, { by: memberId, action: "swap_request", details: { slotId, withSlotId } });
}
/** O colega dono do outro plantão aceita ou recusa. Aceita: fica aguardando a gestão. Recusada: o pedido some. */
export function answerSwap(s: MonthSchedule, slotId: string, memberId: string, accept: boolean): MonthSchedule {
  const slot = s.slots.find((x) => x.id === slotId);
  if (!slot?.swap) throw new EscalaError("NO_SWAP", "Este pedido de permuta não existe mais.");
  const other = s.slots.find((x) => x.id === slot.swap!.withSlotId);
  if (other?.publishedProfileId !== memberId) throw new EscalaError("NOT_OWNER", "Só o colega dono do outro plantão responde ao pedido.");
  return patchSlot(s, slotId, { swap: accept ? { ...slot.swap, status: "aceita" } : null }, { by: memberId, action: accept ? "swap_accept" : "swap_decline", details: { slotId, withSlotId: slot.swap.withSlotId } });
}
/** Quem pediu desiste da permuta. */
export function cancelSwap(s: MonthSchedule, slotId: string, memberId: string): MonthSchedule {
  const slot = ownSlot(s, slotId, memberId);
  if (!slot.swap) return s;
  return patchSlot(s, slotId, { swap: null }, { by: memberId, action: "swap_cancel", details: { slotId, withSlotId: slot.swap.withSlotId } });
}
/** A gestão aprova uma permuta já aceita pelo colega: os dois trocam de plantão (fica como alteração a republicar). */
export function approveSwap(s: MonthSchedule, config: SectorConfig, slotId: string, by: string): MonthSchedule {
  const slot = s.slots.find((x) => x.id === slotId);
  if (!slot?.swap || slot.swap.status !== "aceita") throw new EscalaError("NO_SWAP", "A permuta ainda não foi aceita pelo colega.");
  const swapped = swapSlots(s, config, slotId, slot.swap.withSlotId, `Permuta pedida por ${memberName(config, slot.swap.by)}`, by);
  return { ...swapped, slots: swapped.slots.map((x) => (x.id === slotId ? { ...x, swap: null } : x)) };
}
/** Permutas em aberto do mês (pedidas ou aceitas), para o colega e para a gestão. */
export const openSwaps = (s: MonthSchedule | null) => (s?.slots ?? []).filter((x) => x.swap && x.publishedProfileId === x.swap.by).sort((a, b) => a.startsAt.localeCompare(b.startsAt));

// ----- passagem de plantão direta: dono passa para um colega, que aceita; a gestão aprova -----
export function requestHandoff(s: MonthSchedule, config: SectorConfig, slotId: string, memberId: string, toId: string, note = ""): MonthSchedule {
  const slot = ownSlot(s, slotId, memberId);
  if (toId === memberId || !activeMembers(config).has(toId)) throw new EscalaError("HANDOFF_TARGET", "Escolha um colega da equipe para receber o plantão.");
  if (slot.check) throw new EscalaError("HANDOFF_DONE", "Plantão já conferido não pode ser passado.");
  if (slot.offer || slot.swap) throw new EscalaError("HANDOFF_BUSY", "Este plantão já tem oferta ou permuta em aberto.");
  return patchSlot(s, slotId, { handoff: { by: memberId, to: toId, at: now(), note: note.trim() || undefined, status: "pedida" } }, { by: memberId, action: "handoff_request", details: { slotId, to: toId } });
}
export function answerHandoff(s: MonthSchedule, slotId: string, memberId: string, accept: boolean): MonthSchedule {
  const slot = s.slots.find((x) => x.id === slotId);
  if (!slot?.handoff) throw new EscalaError("NO_HANDOFF", "Esta passagem de plantão não existe mais.");
  if (slot.handoff.to !== memberId) throw new EscalaError("NOT_OWNER", "Só o colega indicado responde à passagem.");
  return patchSlot(s, slotId, { handoff: accept ? { ...slot.handoff, status: "aceita" } : null }, { by: memberId, action: accept ? "handoff_accept" : "handoff_decline", details: { slotId } });
}
export function cancelHandoff(s: MonthSchedule, slotId: string, memberId: string): MonthSchedule {
  const slot = ownSlot(s, slotId, memberId);
  return slot.handoff ? patchSlot(s, slotId, { handoff: null }, { by: memberId, action: "handoff_cancel", details: { slotId } }) : s;
}
/** A gestão aprova a passagem já aceita: o plantão vai para o colega (alteração a republicar). */
export function approveHandoff(s: MonthSchedule, config: SectorConfig, slotId: string, by: string): MonthSchedule {
  const slot = s.slots.find((x) => x.id === slotId);
  if (!slot?.handoff || slot.handoff.status !== "aceita") throw new EscalaError("NO_HANDOFF", "A passagem ainda não foi aceita pelo colega.");
  const moved = setSlot(s, config, slotId, slot.handoff.to, `Passagem de plantão de ${memberName(config, slot.handoff.by)}`, by);
  return { ...moved, slots: moved.slots.map((x) => (x.id === slotId ? { ...x, handoff: null } : x)) };
}
export const openHandoffs = (s: MonthSchedule | null) => (s?.slots ?? []).filter((x) => x.handoff && x.publishedProfileId === x.handoff.by).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
