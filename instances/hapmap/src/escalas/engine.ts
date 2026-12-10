/**
 * Motor de regras das Escalas (lógica do MedNeeds, sem valores). Funções puras, sem banco.
 * Horários no fuso da instituição: Fortaleza/São Luís não têm horário de verão (UTC-3).
 */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface Position { key: string; name: string }
export interface Shift {
  id: string; name: string; startTime: string; endTime: string; weekdays: Weekday[]; positions: Position[]; active?: boolean;
  /** Quantos médicos o turno precisa por dia. Abaixo disso é furo; as posições além disso são vagas opcionais. */
  minStaff?: number;
  /** Mínimo diferente em alguns dias da semana (ex.: menos médicos no domingo). Dia ausente usa `minStaff`. */
  minByWeekday?: Partial<Record<number, number>>;
}
export interface FixedPattern {
  id: string; shiftId: string; positionKey: string; profileId: string; weekdays: Weekday[];
  weeksOfMonth?: number[]; alternateWeeks?: boolean; cycleStart?: string | null; validFrom?: string | null; validUntil?: string | null;
}
export interface Absence { id: string; profileId: string; from: string; to: string; kind: string; reason?: string }
export interface Rules { monthlyShiftLimit: number; minRestHours: number; maxConsecutiveHours: number; ackDeadlineHours: number }
export type Origin = "fixo" | "manual" | "vazio";
export type EmptyReason = "ausencia" | "sem_fixo" | "retirado" | null;
export type AckStatus = "none" | "pending" | "acknowledged";
export interface Slot {
  id: string; date: string; shiftId: string; positionKey: string; startsAt: string; endsAt: string;
  profileId: string | null; origin: Origin; emptyReason: EmptyReason; patternId: string | null;
  publishedProfileId: string | null; ackStatus: AckStatus; changedInVersion: number | null;
  /** Conferência do gestor depois do plantão: quem de fato fez. Não mexe na publicação. */
  check?: SlotCheck | null;
  /** O médico ofereceu o plantão à equipe; segue dele até a gestão aceitar um candidato. */
  offer?: SlotOffer | null;
  /** Pedido de permuta feito pelo dono deste plantão: troca com o plantão `withSlotId`, de um colega. */
  swap?: SlotSwap | null;
  /** Passagem direta: o dono quer passar este plantão para um colega específico. */
  handoff?: SlotHandoff | null;
}
export interface SlotHandoff { by: string; to: string; at: string; note?: string; status: "pedida" | "aceita" }
export interface SlotSwap { by: string; withSlotId: string; at: string; note?: string; status: "pedida" | "aceita" }
export interface SlotOffer { by: string; at: string; note?: string; candidates: string[] }
export interface SlotCheck { status: "feito" | "faltou" | "coberto"; coveredBy?: string | null; at: string; by: string }

export const UTC_OFFSET_HOURS = -3;
const HHMM = /^([01]\d|2[0-3]):([0-5]\d)$/;
export const toMinutes = (v: string) => {
  const m = HHMM.exec(v);
  if (!m) throw new Error(`Horário inválido: ${v}`);
  return Number(m[1]) * 60 + Number(m[2]);
};
/** Fim menor ou igual ao início = atravessa a meia-noite; início igual ao fim = 24 h. */
export function shiftDurationMinutes(start: string, end: string) {
  const s = toMinutes(start), e = toMinutes(end);
  return e > s ? e - s : 24 * 60 - s + e;
}
export function zonedToUtc(date: string, time: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  const [h, mi] = time.split(":").map(Number);
  return new Date(Date.UTC(y, m - 1, d, h - UTC_OFFSET_HOURS, mi));
}
export function weekdayOf(date: string): Weekday {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay() as Weekday;
}
export function daysInMonth(month: string) {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}
export function shiftDatesInMonth(month: string, weekdays: Weekday[]): string[] {
  const out: string[] = [];
  for (let d = 1; d <= daysInMonth(month); d++) {
    const date = `${month}-${String(d).padStart(2, "0")}`;
    if (weekdays.includes(weekdayOf(date))) out.push(date);
  }
  return out;
}
export function addMonths(month: string, n: number) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** Semanas contadas de domingo a sábado, como na planilha de escala do hospital. */
export function weekIndex(date: string) {
  const [y, m, d] = date.slice(0, 10).split("-").map(Number);
  return Math.floor((Math.floor(Date.UTC(y, m - 1, d) / 86400000) + 4) / 7);
}
/** Semana sim, semana não: só a paridade em relação à semana de início importa. */
export const alternateWeekOn = (cycleStart: string, date: string) => Math.abs(weekIndex(date) - weekIndex(cycleStart)) % 2 === 0;
export const weekOfMonth = (date: string) => Math.ceil(Number(date.slice(8, 10)) / 7);
export function addDays(date: string, n: number) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
/** Domingo da semana do dia. */
export const weekStartOf = (date: string) => addDays(date, -weekdayOf(date));
/** Semanas do mês (domingo a sábado); dias fora do mês vêm como null. */
export function weeksOfCalendar(month: string): (string | null)[][] {
  const first = `${month}-01`, last = `${month}-${String(daysInMonth(month)).padStart(2, "0")}`;
  const weeks: (string | null)[][] = [];
  for (let start = weekStartOf(first); start <= last; start = addDays(start, 7))
    weeks.push([0, 1, 2, 3, 4, 5, 6].map((i) => { const d = addDays(start, i); return d.slice(0, 7) === month ? d : null; }));
  return weeks;
}

export function patternApplies(p: FixedPattern, date: string) {
  if (!p.weekdays.includes(weekdayOf(date))) return false;
  if (p.weeksOfMonth?.length && !p.weeksOfMonth.includes(weekOfMonth(date))) return false;
  if (p.alternateWeeks && p.cycleStart && !alternateWeekOn(p.cycleStart, date)) return false;
  if (p.validFrom && date < p.validFrom.slice(0, 10)) return false;
  if (p.validUntil && date > p.validUntil.slice(0, 10)) return false;
  return true;
}
/** Fixos que o gestor pode pular num mês: semana sim/semana não e por semana do mês. */
export const isFortnightly = (p: FixedPattern) => !!p.alternateWeeks || !!p.weeksOfMonth?.length;

const rangesCross = (a: FixedPattern, b: FixedPattern) =>
  !((a.validUntil && b.validFrom && a.validUntil < b.validFrom) || (b.validUntil && a.validFrom && b.validUntil < a.validFrom));
/** Dois fixos na mesma posição colidem, exceto quinzenais em semanas opostas. */
export function patternsCollide(a: FixedPattern, b: FixedPattern) {
  if (a.shiftId !== b.shiftId || a.positionKey !== b.positionKey) return false;
  const sameDay = a.weekdays.some((d) => b.weekdays.includes(d));
  const wa = a.weeksOfMonth ?? [], wb = b.weeksOfMonth ?? [];
  const sameWeek = !wa.length || !wb.length || wa.some((w) => wb.includes(w));
  const opposite = !!a.alternateWeeks && !!b.alternateWeeks && !!a.cycleStart && !!b.cycleStart && !alternateWeekOn(a.cycleStart, b.cycleStart);
  return sameDay && sameWeek && !opposite && rangesCross(a, b);
}

export const isAbsent = (absences: Absence[], profileId: string, date: string) => absences.some((a) => a.profileId === profileId && a.from <= date && date <= a.to);

export function buildMonthSlots(args: { month: string; shifts: Shift[]; patterns: FixedPattern[]; absences: Absence[]; members: Set<string>; skipFortnightly?: boolean }): Slot[] {
  const patterns = args.patterns.filter((p) => args.members.has(p.profileId)).filter((p) => !(args.skipFortnightly && isFortnightly(p)));
  const slots: Slot[] = [];
  for (const shift of args.shifts) {
    if (shift.active === false) continue;
    const minutes = shiftDurationMinutes(shift.startTime, shift.endTime);
    for (const date of shiftDatesInMonth(args.month, shift.weekdays)) {
      const startsAt = zonedToUtc(date, shift.startTime);
      const endsAt = new Date(startsAt.getTime() + minutes * 60000);
      for (const pos of shift.positions) {
        const p = patterns.find((x) => x.shiftId === shift.id && x.positionKey === pos.key && patternApplies(x, date));
        let profileId = p?.profileId ?? null;
        let emptyReason: EmptyReason = p ? null : "sem_fixo";
        if (profileId && isAbsent(args.absences, profileId, date)) { profileId = null; emptyReason = "ausencia"; }
        slots.push({
          id: `${date}_${shift.id}_${pos.key}`, date, shiftId: shift.id, positionKey: pos.key,
          startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString(), profileId,
          origin: profileId ? "fixo" : "vazio", emptyReason, patternId: profileId ? p!.id : null,
          publishedProfileId: null, ackStatus: "none", changedInVersion: null,
        });
      }
    }
  }
  return slots.sort((a, b) => a.startsAt.localeCompare(b.startsAt) || a.positionKey.localeCompare(b.positionKey));
}

export type Warning =
  | { code: "MONTHLY_LIMIT"; profileId: string; slotIds: string[]; count: number; limit: number }
  | { code: "OVERLAP"; profileId: string; slotIds: string[] }
  | { code: "MIN_REST"; profileId: string; slotIds: string[]; restHours: number; minRestHours: number }
  | { code: "CONSECUTIVE_HOURS"; profileId: string; slotIds: string[]; hours: number; maxConsecutiveHours: number }
  | { code: "ABSENCE"; profileId: string; slotIds: string[]; kind: string };

export const warningKey = (w: Warning) => `${w.code}|${w.profileId}|${w.slotIds.join(",")}`;

export function scheduleWarnings(slots: Slot[], rules: Rules, absences: Absence[] = []): Warning[] {
  const by = new Map<string, Slot[]>();
  for (const s of slots) if (s.profileId) by.set(s.profileId, [...(by.get(s.profileId) ?? []), s]);
  const out: Warning[] = [];
  const H = 3600000;
  const t = (iso: string) => new Date(iso).getTime();
  for (const [profileId, list] of by) {
    if (rules.monthlyShiftLimit > 0 && list.length > rules.monthlyShiftLimit) out.push({ code: "MONTHLY_LIMIT", profileId, slotIds: [], count: list.length, limit: rules.monthlyShiftLimit });
    list.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    for (let i = 1; i < list.length; i++) {
      const gap = t(list[i].startsAt) - t(list[i - 1].endsAt);
      // Plantões emendados (intervalo zero) não contam como falta de descanso: só entram nas horas seguidas.
      if (gap < 0) out.push({ code: "OVERLAP", profileId, slotIds: [list[i - 1].id, list[i].id] });
      else if (rules.minRestHours > 0 && gap > 0 && gap < rules.minRestHours * H) out.push({ code: "MIN_REST", profileId, slotIds: [list[i - 1].id, list[i].id], restHours: Math.round((gap / H) * 10) / 10, minRestHours: rules.minRestHours });
    }
    const max = Number(rules.maxConsecutiveHours ?? 0);
    if (max > 0) {
      let chain: Slot[] = [];
      const flush = () => {
        if (chain.length < 2) return;
        const hours = (t(chain[chain.length - 1].endsAt) - t(chain[0].startsAt)) / H;
        if (hours > max) out.push({ code: "CONSECUTIVE_HOURS", profileId, slotIds: chain.map((c) => c.id), hours: Math.round(hours * 10) / 10, maxConsecutiveHours: max });
      };
      for (const cur of list) {
        const prev = chain[chain.length - 1];
        const gap = prev ? t(cur.startsAt) - t(prev.endsAt) : -1;
        if (prev && gap >= 0 && gap < H) chain.push(cur);
        else { flush(); chain = [cur]; }
      }
      flush();
    }
    for (const s of list) {
      const a = absences.find((x) => x.profileId === profileId && x.from <= s.date && s.date <= x.to);
      if (a) out.push({ code: "ABSENCE", profileId, slotIds: [s.id], kind: a.kind });
    }
  }
  return out;
}

export const ackStatusAfterPublish = (previous: string | null, next: string | null, current: AckStatus): AckStatus =>
  !next ? "none" : previous === next ? (current === "none" ? "pending" : current) : "pending";

export function easterSunday(year: number) {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(year, month - 1, day));
}
/** Feriados nacionais, só para destacar o dia na grade. */
export function holidayName(date: string): string | null {
  const y = Number(date.slice(0, 4));
  const gf = new Date(easterSunday(y).getTime() - 2 * 86400000).toISOString().slice(0, 10);
  if (date === gf) return "Sexta-feira Santa";
  const fixed: Record<string, string> = {
    "01-01": "Confraternização Universal", "04-21": "Tiradentes", "05-01": "Dia do Trabalho", "09-07": "Independência do Brasil",
    "10-12": "Nossa Senhora Aparecida", "11-02": "Finados", "11-15": "Proclamação da República", "12-25": "Natal",
    ...(y >= 2024 ? { "11-20": "Consciência Negra" } : {}),
  };
  return fixed[date.slice(5)] ?? null;
}
