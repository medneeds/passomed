import { describe, expect, it } from "vitest";
import { buildMonthSlots, weekStartOf, weeksOfCalendar, scheduleWarnings, shiftDurationMinutes, type FixedPattern, type Rules, type Shift, type Weekday } from "./engine";
import { setWeekdayMinimum, setDayMinimum, setCheck, offerSlot, applyToOffer, acceptOffer, selfCheck, openOffers, setMemberRule, memberRules, rulesSummary, copyMemberRules, nextRuleDates, projectMonth, newMessage, messagesFor, markMessageRead, setMessageInterest, messageAudience, acknowledge, importFile, findMember, memberName, buildNotices, coverage, workload, weekNumber, emptyConfig, EscalaError, generateMonth, publish, setSlot, type SectorConfig } from "./model";

const ALL: Weekday[] = [0, 1, 2, 3, 4, 5, 6];
const shifts: Shift[] = [
  { id: "d", name: "Diurno", startTime: "07:00", endTime: "19:00", weekdays: ALL, positions: [{ key: "p1", name: "P1" }, { key: "p2", name: "P2" }] },
  { id: "n", name: "Noturno", startTime: "19:00", endTime: "07:00", weekdays: ALL, positions: [{ key: "p1", name: "P1" }, { key: "p2", name: "P2" }] },
];
const rules: Rules = { monthlyShiftLimit: 16, minRestHours: 11, maxConsecutiveHours: 24, ackDeadlineHours: 48 };
const fix = (o: Partial<FixedPattern>): FixedPattern => ({ id: "f" + Math.random(), shiftId: "d", positionKey: "p1", profileId: "ana", weekdays: [1, 3], ...o });
const config = (patterns: FixedPattern[] = [], extra: Partial<SectorConfig> = {}): SectorConfig => ({
  ...emptyConfig(), shifts, patterns, team: [{ id: "ana", name: "Ana Lima" }, { id: "bru", name: "Bruno Costa" }, { id: "die", name: "Diego Rocha" }], rules, ...extra,
});
const build = (month: string, patterns: FixedPattern[], o: Partial<Parameters<typeof buildMonthSlots>[0]> = {}) =>
  buildMonthSlots({ month, shifts, patterns, absences: [], members: new Set(["ana", "bru", "die"]), ...o });
const code = (fn: () => unknown) => { try { fn(); return null; } catch (e) { return (e as EscalaError).code; } };

describe("motor das escalas: critérios de aceite", () => {
  it("1. janeiro/2027 com 2 turnos e 2 posições gera 124 plantões", () => {
    expect(build("2027-01", [])).toHaveLength(124);
  });
  it("2. o noturno de 31/01 termina em 01/02 às 07h (Fortaleza) e pertence a 31/01", () => {
    const s = build("2027-01", []).find((x) => x.id === "2027-01-31_n_p1")!;
    expect(s.date).toBe("2027-01-31");
    expect(s.startsAt).toBe("2027-01-31T22:00:00.000Z");
    expect(s.endsAt).toBe("2027-02-01T10:00:00.000Z");
    expect(shiftDurationMinutes("19:00", "07:00")).toBe(720);
  });
  it("3. fixo semanal cai em toda segunda e quarta; semanas 1 e 3 só nos dias 1-7 e 15-21", () => {
    const weekly = build("2027-01", [fix({})]).filter((s) => s.profileId === "ana").map((s) => s.date.slice(8));
    expect(weekly).toEqual(["04", "06", "11", "13", "18", "20", "25", "27"]);
    const weeks = build("2027-01", [fix({ weekdays: [6], weeksOfMonth: [1, 3] })]).filter((s) => s.profileId === "ana").map((s) => s.date.slice(8));
    expect(weeks).toEqual(["02", "16"]);
  });
  it("4. semana sim, semana não continua na virada do mês, sem reiniciar no dia 1", () => {
    const p = fix({ profileId: "die", weekdays: [6], alternateWeeks: true, cycleStart: weekStartOf("2026-12-05") });
    const dec = build("2026-12", [p]).filter((s) => s.profileId === "die").map((s) => s.date);
    const jan = build("2027-01", [p]).filter((s) => s.profileId === "die").map((s) => s.date);
    expect(dec).toEqual(["2026-12-05", "2026-12-19"]);
    expect(jan).toEqual(["2027-01-02", "2027-01-16", "2027-01-30"]);
  });
  it("5. ausência de 10 a 16 esvazia os plantões do fixo com motivo ausência", () => {
    const slots = build("2027-01", [fix({})], { absences: [{ id: "a", profileId: "ana", from: "2027-01-10", to: "2027-01-16", kind: "férias" }] });
    expect(slots.filter((s) => s.emptyReason === "ausencia").map((s) => s.date.slice(8))).toEqual(["11", "13"]);
  });
  it("6. fixo de quem saiu da equipe não entra", () => {
    expect(build("2027-01", [fix({})], { members: new Set(["bru"]) }).some((s) => s.profileId === "ana")).toBe(false);
  });
  it("7. diurno + noturno emendados: sem aviso de descanso; horas seguidas só acima do máximo", () => {
    const slots = build("2027-01", []).map((s) => (s.date === "2027-01-05" && s.positionKey === "p1" ? { ...s, profileId: "ana" } : s));
    expect(scheduleWarnings(slots, rules).map((w) => w.code)).toEqual([]);
    expect(scheduleWarnings(slots, { ...rules, maxConsecutiveHours: 12 }).map((w) => w.code)).toEqual(["CONSECUTIVE_HOURS"]);
  });
  it("pular quinzenais tira os de semana sim/não e os por semana do mês, e mantém os semanais", () => {
    const pats = [fix({}), fix({ profileId: "bru", shiftId: "n", weekdays: [6], weeksOfMonth: [1, 3] }), fix({ profileId: "die", positionKey: "p2", weekdays: [0], alternateWeeks: true, cycleStart: "2026-12-28" })];
    const got = new Set(build("2027-01", pats, { skipFortnightly: true }).map((s) => s.profileId));
    expect(got.has("ana")).toBe(true); expect(got.has("bru")).toBe(false); expect(got.has("die")).toBe(false);
  });
});

describe("padrão de duas semanas (Semana 1 / Semana 2), como na planilha", () => {
  const c = config([], { anchor: "2026-11-08", template: { "1": { "d|p1|2": "ana" }, "2": { "d|p1|2": "bru" } } });
  it("a semana de 08/11/2026 é Semana 1 e a de 01/11 é Semana 2; dezembro continua a alternância", () => {
    expect(weekNumber(c, "2026-11-10")).toBe(1);
    expect(weekNumber(c, "2026-11-03")).toBe(2);
    expect(weekNumber(c, "2026-12-01")).toBe(2);
    expect(weekNumber(c, "2026-12-08")).toBe(1);
  });
  it("gera as terças alternando quem está na Semana 1 e na Semana 2", () => {
    const s = generateMonth(c, "2026-12", null, { by: "g" });
    const tue = s.slots.filter((x) => x.shiftId === "d" && x.positionKey === "p1" && x.profileId).map((x) => `${x.date.slice(8)}:${x.profileId}`);
    expect(tue).toEqual(["01:bru", "08:ana", "15:bru", "22:ana", "29:bru"]);
  });
  it("o calendário do mês vem em semanas de domingo a sábado", () => {
    const w = weeksOfCalendar("2026-12");
    expect(w).toHaveLength(5);
    expect(w[0]).toEqual([null, null, "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05"]);
  });
});

describe("cobertura: furo é o que falta para o mínimo do turno", () => {
  it("conta furos pelo mínimo e marca só as primeiras posições vazias como furo", () => {
    const c = config([], { shifts: [{ id: "m", name: "Manhã", startTime: "07:00", endTime: "13:00", weekdays: [2], positions: [{ key: "p1", name: "1" }, { key: "p2", name: "2" }, { key: "p3", name: "3" }], minStaff: 2 }] });
    let s = generateMonth(c, "2026-12", null, { by: "g" });
    expect(coverage(c, s).furos).toBe(10); // 5 terças x mínimo 2
    s = setSlot(s, c, "2026-12-01_m_p3", "ana", "", "g");
    const cov = coverage(c, s);
    expect(cov.furos).toBe(9);
    expect(cov.percent).toBe(10);
    expect(cov.shortSlots.has("2026-12-01_m_p1")).toBe(true);
    expect(cov.shortSlots.has("2026-12-01_m_p2")).toBe(false);
    expect(workload(c, s).find((w) => w.member.id === "ana")).toMatchObject({ count: 1, hours: 6 });
  });
});

describe("central de notificações", () => {
  it("avisa furos dos próximos dias, rascunho e mês sem escala", () => {
    const c = config([], { shifts: [{ id: "m", name: "Manhã", startTime: "07:00", endTime: "13:00", weekdays: [0, 1, 2, 3, 4, 5, 6], positions: [{ key: "p1", name: "1" }], minStaff: 1 }] });
    const s = generateMonth(c, "2026-12", null, { by: "g" });
    const n = buildNotices([{ group: { id: "", name: "Líderes" }, config: c, schedule: s }, { group: { id: "porta", name: "Porta" }, config: c, schedule: null }], "2026-12", "2026-12-10");
    expect(n.filter((x) => x.kind === "furo" && x.level !== "info")).toHaveLength(8); // dias 10 a 17
    expect(n[0].level).toBe("alta");
    expect(n.some((x) => x.title === "Líderes: escala em rascunho")).toBe(true);
    expect(n.some((x) => x.title === "Porta: mês sem escala")).toBe(true);
    expect(n.some((x) => x.title.includes("furos no restante do mês"))).toBe(true);
  });
});

describe("importar arquivo de escala e achar o médico logado", () => {
  const file = { version: 1 as const, month: "2026-12", groups: [{ id: "", name: "Líderes", shifts: [{ id: "m", name: "Manhã", startTime: "07:00", endTime: "13:00", positions: 2, minStaff: 2 }], team: ["ANA FICTICIA LIMA", "BRUNO TESTE COSTA"], slots: [["2026-12-01", "m", 0, 0], ["2026-12-01", "m", 1, 1], ["2026-12-02", "m", 0, 1]] as [string, string, number, number][], template: { "1": [["m", 0, 2, 0]] as [string, number, number, number][], "2": [] } }] };
  it("monta equipe, padrão e escala publicada com os plantões do arquivo", () => {
    const [g] = importFile(file, "g");
    expect(g.schedule.version).toBe(1);
    expect(g.schedule.slots).toHaveLength(62);
    expect(g.schedule.slots.filter((x) => x.profileId).map((x) => `${x.id}:${memberName(g.config, x.profileId)}`)).toEqual(["2026-12-01_m_p01:ANA FICTICIA LIMA", "2026-12-01_m_p02:BRUNO TESTE COSTA", "2026-12-02_m_p01:BRUNO TESTE COSTA"]);
    expect(Object.keys(g.config.template["1"])).toEqual(["m|p01|2"]);
    expect(coverage(g.config, g.schedule).furos).toBe(62 - 3);
  });
  it("reconhece o usuário pelo login nome.sobrenome", () => {
    const [g] = importFile(file, "g");
    expect(findMember(g.config, ["ana.lima"])?.name).toBe("ANA FICTICIA LIMA");
    expect(findMember(g.config, ["fulano.teste"])).toBeNull();
  });
});

describe("escala do mês: publicar, editar e ciência", () => {
  const c = config([fix({})]);
  const draft = () => generateMonth(c, "2027-01", null, { by: "gestor" });
  it("8. publicada: trocar sem motivo é recusado; com motivo marca alteração não publicada", () => {
    const pub = publish(draft(), rules, "", "gestor");
    expect(code(() => setSlot(pub, c, "2027-01-04_d_p1", "bru", "", "gestor"))).toBe("REASON_REQUIRED");
    const edited = setSlot(pub, c, "2027-01-04_d_p1", "bru", "troca por atestado", "gestor");
    expect(edited.hasUnpublishedChanges).toBe(true);
    expect(edited.slots.find((s) => s.id === "2027-01-04_d_p1")!.origin).toBe("manual");
  });
  it("9. republicar sem alteração é recusado; com alteração, só o plantão trocado volta a pendente", () => {
    const v1 = acknowledge(publish(draft(), rules, "", "gestor"), "ana", "ana");
    expect(code(() => publish(v1, rules, "motivo", "gestor"))).toBe("NOTHING_TO_PUBLISH");
    const edited = setSlot(v1, c, "2027-01-04_d_p1", "bru", "troca", "gestor");
    expect(code(() => publish(edited, rules, "", "gestor"))).toBe("REASON_REQUIRED");
    const v2 = publish(edited, rules, "troca por atestado", "gestor");
    expect(v2.version).toBe(2);
    expect(v2.versions[0].changed).toBe(1);
    expect(v2.slots.filter((s) => s.ackStatus === "pending").map((s) => s.id)).toEqual(["2027-01-04_d_p1"]);
    expect(v2.slots.find((s) => s.id === "2027-01-06_d_p1")!.ackStatus).toBe("acknowledged");
  });
  it("11. gerar de novo uma escala publicada é recusado; rascunho só com confirmação", () => {
    expect(code(() => generateMonth(c, "2027-01", publish(draft(), rules, "", "g"), { by: "g", replace: true }))).toBe("ALREADY_PUBLISHED");
    expect(code(() => generateMonth(c, "2027-01", draft(), { by: "g" }))).toBe("DRAFT_EXISTS");
    expect(generateMonth(c, "2027-01", draft(), { by: "g", replace: true }).slots).toHaveLength(124);
  });
  it("só médico da equipe entra no plantão; sem plantões não publica", () => {
    expect(code(() => setSlot(draft(), c, "2027-01-04_d_p1", "zzz", "", "g"))).toBe("NOT_IN_TEAM");
    expect(code(() => publish({ ...draft(), slots: [] }, rules, "", "g"))).toBe("EMPTY_SCHEDULE");
  });
});

describe("regras por profissional, projeção e comunicados", () => {
  const base = () => config([], { anchor: "2026-11-08", template: { "1": {}, "2": {} }, shifts: [{ id: "m", name: "Manhã", startTime: "07:00", endTime: "13:00", weekdays: [0, 1, 2, 3, 4, 5, 6], positions: [{ key: "p1", name: "1" }, { key: "p2", name: "2" }], minStaff: 1 }] });
  it("fixo toda semana e sábado quinzenal entram no padrão e na projeção", () => {
    let c = base();
    for (const wd of [1, 3, 5]) c = setMemberRule(c, "ana", "m", wd, "all");
    c = setMemberRule(c, "ana", "m", 6, "1");
    expect(memberRules(c, "ana")).toEqual({ "m|1": "all", "m|3": "all", "m|5": "all", "m|6": "1" });
    expect(rulesSummary(c, "ana")).toBe("Manhã seg, qua, sex · Manhã sáb (quinzenal)");
    const mine = projectMonth(c, "2027-01").slots.filter((s) => s.profileId === "ana").map((s) => s.date);
    expect(mine.filter((d) => new Date(d + "T12:00:00Z").getUTCDay() === 6)).toEqual(nextRuleDates(c, 6, "1", "2027-01-01", 3).filter((d) => d.startsWith("2027-01")));
    expect(mine.filter((d) => new Date(d + "T12:00:00Z").getUTCDay() === 1)).toHaveLength(4);
    const dates = nextRuleDates(c, 6, "1", "2026-12-10", 2);
    expect((new Date(dates[1]).getTime() - new Date(dates[0]).getTime()) / 86400000).toBe(14);
  });
  it("trocar a frequência, tirar a regra, turno cheio e copiar de um colega", () => {
    let c = setMemberRule(base(), "ana", "m", 6, "1");
    c = setMemberRule(c, "ana", "m", 6, "2");
    expect(memberRules(c, "ana")).toEqual({ "m|6": "2" });
    c = setMemberRule(setMemberRule(c, "ana", "m", 6, "all"), "bru", "m", 6, "all");
    const { config: copied, skipped } = copyMemberRules(setMemberRule(c, "ana", "m", 1, "all"), "ana", "die");
    expect(skipped).toBe(1); // sábado já está cheio
    expect(memberRules(copied, "die")).toEqual({ "m|1": "all" });
    expect(memberRules(setMemberRule(c, "ana", "m", 6, "none"), "ana")).toEqual({});
  });
  it("comunicado: corte exige quem, extra exige dia e turno, leitura e interesse", () => {
    const c = base();
    expect(code(() => newMessage(c, { kind: "corte", text: "", date: "2026-12-12", shiftId: "m", by: "g" }))).toBe("MESSAGE_TO");
    expect(code(() => newMessage(c, { kind: "extra", text: "", by: "g" }))).toBe("MESSAGE_SLOT");
    const cut = newMessage(c, { kind: "corte", text: "Baixa demanda", date: "2026-12-12", shiftId: "m", to: ["ana"], by: "g" });
    const extra = newMessage(c, { kind: "extra", text: "4º líder", date: "2026-12-13", shiftId: "m", by: "g" });
    expect(cut.title).toBe("Corte de escala · 12/12 · Manhã 07:00–13:00");
    expect(messagesFor([cut, extra], "bru").map((m) => m.kind)).toEqual(["extra"]);
    expect(messagesFor([cut, extra], "ana")).toHaveLength(2);
    const list = setMessageInterest(markMessageRead([cut, extra], cut.id, "ana"), extra.id, "bru", true);
    expect(list[0].readBy).toEqual(["ana"]);
    expect(list[1].interested).toEqual(["bru"]);
    expect(messageAudience(c, cut)).toEqual(["ana"]);
  });
});

describe("mínimo variável, conferência e oferta de plantão", () => {
  const c0 = () => config([], { anchor: "2026-11-08", template: { "1": {}, "2": {} }, shifts: [{ id: "m", name: "Manhã", startTime: "07:00", endTime: "13:00", weekdays: [0, 1, 2, 3, 4, 5, 6], positions: [{ key: "p1", name: "1" }, { key: "p2", name: "2" }], minStaff: 2 }] });
  it("domingo com menos médicos não é furo: por dia da semana e só num dia", () => {
    let c = c0();
    for (let wd = 0; wd < 7; wd++) c = setMemberRule(c, "ana", "m", wd, "all");
    const s = generateMonth(c, "2026-12", null, { by: "g" });
    expect(coverage(c, s).furos).toBe(31);
    const sundays = setWeekdayMinimum(c, "m", 0, 1);
    expect(coverage(sundays, s).furos).toBe(31 - 4);
    expect(coverage(sundays, projectMonth(sundays, "2027-01")).furos).toBe(31 - 5);
    const oneDay = setDayMinimum(s, "2026-12-08", "m", 1, "g");
    expect(coverage(c, oneDay).furos).toBe(30);
    expect(coverage(c, setDayMinimum(oneDay, "2026-12-08", "m", null, "g")).furos).toBe(31);
    expect(setWeekdayMinimum(sundays, "m", 0, 2).shifts[0].minByWeekday).toEqual({});
  });
  it("conferência do gestor: feito, coberto por colega e limpar", () => {
    const c = setMemberRule(c0(), "ana", "m", 1, "all");
    const s = publish(generateMonth(c, "2026-12", null, { by: "g" }), rules, "", "g");
    const id = "2026-12-07_m_p1";
    expect(code(() => setCheck(s, c, id, "coberto", null, "g"))).toBe("CHECK_COVER");
    expect(code(() => setCheck(s, c, "2026-12-07_m_p2", "feito", null, "g"))).toBe("CHECK_EMPTY");
    const done = setCheck(s, c, id, "coberto", "bru", "g");
    expect(done.slots.find((x) => x.id === id)!.check).toMatchObject({ status: "coberto", coveredBy: "bru" });
    expect(done.hasUnpublishedChanges).toBe(false);
    expect(setCheck(done, c, id, null, null, "g").slots.find((x) => x.id === id)!.check).toBeNull();
  });
  it("oferta: só o dono oferta, colega se candidata, gestão aceita; sem aceite, o dono faz o check-in", () => {
    const c = setMemberRule(c0(), "ana", "m", 1, "all");
    const s = publish(generateMonth(c, "2026-12", null, { by: "g" }), rules, "", "g");
    const id = "2026-12-07_m_p1";
    expect(code(() => offerSlot(s, id, "bru", true))).toBe("NOT_OWNER");
    const offered = offerSlot(s, id, "ana", true, "congresso");
    expect(openOffers(offered).map((x) => x.id)).toEqual([id]);
    expect(code(() => applyToOffer(offered, c, id, "ana", true))).toBe("OWN_OFFER");
    const applied = applyToOffer(offered, c, id, "bru", true);
    expect(code(() => acceptOffer(applied, c, id, "die", "g"))).toBe("NO_OFFER");
    const accepted = acceptOffer(applied, c, id, "bru", "g");
    expect(accepted.slots.find((x) => x.id === id)).toMatchObject({ profileId: "bru", publishedProfileId: "ana", offer: null });
    expect(accepted.hasUnpublishedChanges).toBe(true);
    const assumed = selfCheck(offered, id, "ana", "Ana Lima", true);
    expect(assumed.slots.find((x) => x.id === id)).toMatchObject({ offer: null, check: { status: "feito" } });
    expect(openOffers(assumed)).toHaveLength(0);
  });
});
