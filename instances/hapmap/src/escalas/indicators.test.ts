import { describe, expect, it } from "vitest";
import { generateMonth, publish, setCheck, setMemberRule, offerSlot, applyToOffer, acceptOffer, setSlot, emptyConfig, type SectorConfig } from "./model";
import { adherenceReport, facts, furoHeat, hasRealChecks, hoursReport, illustrate, memberStats, rank, readings, slotHistory } from "./indicators";

const rules = { monthlyShiftLimit: 0, minRestHours: 0, maxConsecutiveHours: 0, ackDeadlineHours: 48 };
const base = (): SectorConfig => ({
  ...emptyConfig(), rules, anchor: "2026-11-08", template: { "1": {}, "2": {} }, patterns: [], absences: [],
  team: [{ id: "ana", name: "Ana Lima" }, { id: "bru", name: "Bruno Sá" }, { id: "caio", name: "Caio Reis" }],
  shifts: [
    { id: "m", name: "Manhã", startTime: "07:00", endTime: "13:00", weekdays: [0, 1, 2, 3, 4, 5, 6], positions: [{ key: "p1", name: "1" }, { key: "p2", name: "2" }], minStaff: 2 },
    { id: "n", name: "Noite", startTime: "19:00", endTime: "07:00", weekdays: [0, 1, 2, 3, 4, 5, 6], positions: [{ key: "p1", name: "1" }], minStaff: 1 },
  ],
});
/** Ana faz todas as manhãs; Bruno, as noites. A segunda posição da manhã fica vazia (furo). */
const setup = () => {
  let c = base();
  for (let wd = 0; wd < 7; wd++) { c = setMemberRule(c, "ana", "m", wd, "all"); c = setMemberRule(c, "bru", "n", wd, "all"); }
  return { c, s: publish(generateMonth(c, "2026-12", null, { by: "g" }), rules, "", "g") };
};
const END = "2027-01-02T00:00:00.000Z";

describe("indicadores do gestor", () => {
  it("adesão: só o conferido entra na conta; sem conferência fica pendente", () => {
    const { c, s } = setup();
    expect(adherenceReport(c, s, "2026-12-01T00:00:00.000Z").overall).toMatchObject({ rate: null, due: 0, pending: 0 });
    expect(adherenceReport(c, s, END).overall).toMatchObject({ rate: null, pending: 62 });
    let x = setCheck(s, c, "2026-12-07_m_p1", "feito", null, "g");
    x = setCheck(x, c, "2026-12-08_m_p1", "feito", null, "g");
    x = setCheck(x, c, "2026-12-09_m_p1", "faltou", null, "g");
    x = setCheck(x, c, "2026-12-12_n_p1", "coberto", "caio", "g"); // sábado
    x = setCheck(x, c, "2026-12-25_m_p1", "faltou", null, "g"); // Natal
    const rep = adherenceReport(c, x, END);
    expect(rep.overall).toMatchObject({ done: 2, missed: 2, covered: 1, due: 5, rate: 40, pending: 57 });
    expect(rep.weekdays.rate).toBe(67);
    expect(rep.weekends.rate).toBe(0);
    expect(rep.holidays).toMatchObject({ due: 1, rate: 0 });
    expect(rep.byShift.map((b) => [b.shift.id, b.value.rate])).toEqual([["m", 50], ["n", 0]]);
    expect(hasRealChecks(x)).toBe(true);
  });

  it("ranking por médico: adesão, faltas, aceitos, ofertas e trocas", () => {
    const { c, s } = setup();
    let x = setCheck(s, c, "2026-12-07_m_p1", "feito", null, "g");
    x = setCheck(x, c, "2026-12-09_m_p1", "faltou", null, "g");
    x = setCheck(x, c, "2026-12-12_n_p1", "coberto", "caio", "g");
    x = acceptOffer(applyToOffer(offerSlot(x, "2026-12-20_m_p1", "ana", true), c, "2026-12-20_m_p1", "caio", true), c, "2026-12-20_m_p1", "caio", "g");
    const stats = memberStats(c, x, END);
    const ana = stats.find((m) => m.member.id === "ana")!, caio = stats.find((m) => m.member.id === "caio")!;
    expect(ana).toMatchObject({ shifts: 31, hours: 186, hoursDone: 6, offers: 1, changes: 1 });
    expect(ana.adherence).toMatchObject({ done: 1, missed: 1, rate: 50 });
    expect(caio).toMatchObject({ shifts: 0, accepted: 2, changes: 1 });
    expect(stats.find((m) => m.member.id === "bru")).toMatchObject({ nights: 31, weekends: 8 });
    expect(rank(stats, "aceitos")[0].member.id).toBe("caio");
    expect(rank(stats, "faltas")[0].member.id).toBe("ana");
    // Quem não tem adesão calculada vai para o fim.
    expect(rank(stats, "adesao").map((m) => m.member.id)).toEqual(["ana", "bru", "caio"]);
  });

  it("horas ofertadas por turno, dia, semana e quinzena fecham com o total", () => {
    const { c, s } = setup();
    const h = hoursReport(c, s);
    // Manhã: mínimo 2 x 6 h x 31 dias; Noite: 1 x 12 h x 31 dias.
    expect(h.offered).toBe(2 * 6 * 31 + 12 * 31);
    expect(h.covered).toBe(6 * 31 + 12 * 31);
    expect(h.byShift.map((b) => [b.shift.id, b.offered, b.covered])).toEqual([["m", 372, 186], ["n", 372, 372]]);
    expect(h.byDay).toHaveLength(31);
    expect(h.byDay[0]).toMatchObject({ label: "01", offered: 24, covered: 18 });
    expect(h.byWeek.map((w) => w.offered)).toEqual([120, 168, 168, 168, 120]);
    expect(h.byWeek[0].label).toBe("01 a 05");
    expect(h.byFortnight.map((f) => f.offered)).toEqual([360, 384]);
    for (const list of [h.byShift, h.byDay, h.byWeek, h.byFortnight]) expect(list.reduce((a, x) => a + x.offered, 0)).toBe(h.offered);
  });

  it("mapa de furos por turno e dia da semana", () => {
    const { c, s } = setup();
    const heat = furoHeat(c, s);
    expect(heat[0].days.every((d) => d.rate === 50)).toBe(true);
    expect(heat[1].days.every((d) => d.rate === 0)).toBe(true);
    expect(heat[0].days[2]).toMatchObject({ required: 10, shortage: 5 }); // 5 terças em dezembro
  });

  it("histórico do plantão: publicação, oferta, aceite, republicação e conferência, em ordem", () => {
    const { c, s } = setup();
    const id = "2026-12-20_m_p1";
    let x = acceptOffer(applyToOffer(offerSlot(s, id, "ana", true), c, id, "caio", true), c, id, "caio", "gestor");
    x = publish(x, rules, "oferta aceita", "gestor");
    x = setCheck(x, c, id, "feito", null, "gestor");
    const h = slotHistory(c, x, id);
    expect(h.map((e) => e.kind)).toEqual(["publicacao", "oferta", "oferta", "mudanca", "publicacao", "conferencia"]);
    expect(h[1].text).toBe("Ana Lima ofertou o plantão");
    expect(h[3]).toMatchObject({ text: "Ana Lima → Caio Reis", by: "gestor" });
    expect(h[4].text).toBe("Republicada na versão 2: Ana Lima → Caio Reis");
    expect(slotHistory(c, x, "2026-12-21_m_p1").map((e) => e.kind)).toEqual(["publicacao"]);
  });

  it("dados ilustrativos: só plantão passado sem conferência, sempre igual e sem tocar no real", () => {
    const { c, s } = setup();
    const real = setCheck(s, c, "2026-12-07_m_p1", "faltou", null, "g");
    const a = illustrate(c, real, "2026-12-16T00:00:00.000Z")!, b = illustrate(c, real, "2026-12-16T00:00:00.000Z")!;
    expect(a).toEqual(b);
    expect(a.slots.find((x) => x.id === "2026-12-07_m_p1")!.check).toMatchObject({ status: "faltou", by: "g" });
    expect(a.slots.filter((x) => x.date >= "2026-12-16").every((x) => !x.check)).toBe(true);
    expect(a.slots.filter((x) => x.profileId && x.date < "2026-12-15").every((x) => !!x.check)).toBe(true);
    expect(real.slots.filter((x) => x.check)).toHaveLength(1);
    expect(hasRealChecks(illustrate(c, s, END))).toBe(false);
    const rep = adherenceReport(c, illustrate(c, s, END), END);
    expect(rep.overall.pending).toBe(0);
    expect(rep.overall.rate).toBeGreaterThan(70);
    expect(facts(illustrate(c, s, END), END).filter((f) => f.status === "coberto").every((f) => f.slot.check!.coveredBy !== f.owner)).toBe(true);
  });

  it("leituras: aponta o que destoa e fica quieta quando está estável", () => {
    const { c, s } = setup();
    expect(readings(c, s, END)).toEqual([]);
    let ok = s;
    for (const sl of s.slots.filter((x) => x.profileId)) ok = setCheck(ok, c, sl.id, "feito", null, "g");
    expect(readings(c, ok, END).map((r) => r.tone)).toEqual(["ok"]);
    let bad = ok;
    for (const sl of s.slots.filter((x) => x.profileId === "bru" && (new Date(x.date + "T12:00:00Z").getUTCDay() % 6 === 0))) bad = setCheck(bad, c, sl.id, "coberto", "caio", "g");
    const r = readings(c, bad, END);
    expect(r.some((x) => x.title.startsWith("Fins de semana"))).toBe(true);
    expect(r.some((x) => x.title.includes("Noite é o turno mais sensível"))).toBe(true);
    expect(r.some((x) => x.title.startsWith("Bruno Sá está com"))).toBe(true);
  });
});
