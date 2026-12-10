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

import { ask, suggestions } from "./assistant";
import { requestSwap, answerSwap, approveSwap, cancelSwap, openSwaps } from "./model";

describe("permuta pedida pelo profissional", () => {
  it("dono pede, colega aceita, gestão aprova; antes disso a escala não muda", () => {
    const { c, s } = setup();
    const mine = "2026-12-20_m_p1", theirs = "2026-12-21_n_p1";
    const code = (fn: () => unknown) => { try { fn(); return null; } catch (e) { return (e as { code: string }).code; } };
    expect(code(() => requestSwap(s, mine, "bru", theirs))).toBe("NOT_OWNER");
    expect(code(() => requestSwap(s, mine, "ana", "2026-12-21_m_p1"))).toBe("SWAP_TARGET");
    const asked = requestSwap(s, mine, "ana", theirs, "consulta");
    expect(openSwaps(asked).map((x) => x.id)).toEqual([mine]);
    expect(asked.hasUnpublishedChanges).toBe(false);
    expect(code(() => approveSwap(asked, c, mine, "g"))).toBe("NO_SWAP");
    expect(code(() => answerSwap(asked, mine, "ana", true))).toBe("NOT_OWNER");
    expect(openSwaps(answerSwap(asked, mine, "bru", false))).toHaveLength(0);
    expect(openSwaps(cancelSwap(asked, mine, "ana"))).toHaveLength(0);
    const done = approveSwap(answerSwap(asked, mine, "bru", true), c, mine, "gestor");
    expect(done.slots.find((x) => x.id === mine)).toMatchObject({ profileId: "bru", publishedProfileId: "ana", swap: null });
    expect(done.slots.find((x) => x.id === theirs)!.profileId).toBe("ana");
    expect(done.hasUnpublishedChanges).toBe(true);
    expect(slotHistory(c, done, mine).map((e) => e.text)).toEqual(["Escala publicada, versão 1", "Ana Lima pediu permuta", "Bruno Sá aceitou a permuta", "Ana Lima → Bruno Sá"]);
  });
});

describe("IA do PassoMed (demonstração)", () => {
  const ctx = () => {
    const { c, s } = setup();
    let x = setCheck(s, c, "2026-12-07_m_p1", "feito", null, "g");
    x = setCheck(x, c, "2026-12-09_m_p1", "faltou", null, "g");
    x = setCheck(x, c, "2026-12-12_n_p1", "coberto", "caio", "g");
    x = setCheck(x, c, "2026-12-25_m_p1", "faltou", null, "g");
    return { c, x };
  };
  it("responde só com os números da escala", () => {
    const { c, x } = ctx();
    expect(ask("Quem mais faltou no mês?", c, x, END).text).toBe("Ana Lima lidera as faltas, com 2.");
    expect(ask("Como foi a adesão nos feriados?", c, x, END).text).toBe("Adesão nos feriados: 0% (0 de 1). No geral: 25% (1 de 4).");
    expect(ask("Quantas horas de noite foram ofertadas?", c, x, END).text).toBe("Noite: 372 h ofertadas no mês, 372 h cobertas.");
    expect(ask("horas por semana", c, x, END).items!.map((i) => i.value)).toEqual(["120 h", "168 h", "168 h", "168 h", "120 h"]);
    expect(ask("Onde a escala mais fura?", c, x, END).text).toContain("Manhã de");
    expect(ask("Quem mais cobre os colegas?", c, x, END).text).toBe("Caio Reis é quem mais cobre: 1 plantão.");
    expect(ask("me fala do bruno sá", c, x, END).text).toContain("Bruno Sá: adesão de 0% (0 de 1), 31 plantões e 372 h no mês.");
    expect(ask("quem fez a noite do dia 12?", c, x, END).items![0]).toEqual({ label: "Noite · Bruno Sá", value: "coberto por Caio Reis · 1 mov." });
  });
  it("pergunta fora do escopo recebe orientação, sem inventar; sugestões usam os turnos reais", () => {
    const { c, x } = ctx();
    expect(ask("qual a previsão do tempo?", c, x, END).text).toContain("Nesta demonstração eu respondo sobre");
    expect(ask("oi", c, null, END).text).toBe("Ainda não há escala gerada neste mês.");
    expect(suggestions(c)[2]).toBe("Quantas horas de noite foram ofertadas?");
  });
});

import { requestHandoff, answerHandoff, approveHandoff, cancelHandoff, openHandoffs } from "./model";
import { offersReport } from "./indicators";

describe("passagem de plantão e ofertas", () => {
  const code = (fn: () => unknown) => { try { fn(); return null; } catch (e) { return (e as { code: string }).code; } };
  it("passagem direta: dono indica o colega, colega aceita, gestão aprova", () => {
    const { c, s } = setup();
    const id = "2026-12-22_m_p1";
    expect(code(() => requestHandoff(s, c, id, "bru", "caio"))).toBe("NOT_OWNER");
    expect(code(() => requestHandoff(s, c, id, "ana", "ana"))).toBe("HANDOFF_TARGET");
    const asked = requestHandoff(s, c, id, "ana", "caio", "viagem");
    expect(openHandoffs(asked).map((x) => x.id)).toEqual([id]);
    expect(code(() => requestSwap(asked, id, "ana", "2026-12-21_n_p1"))).toBe("SWAP_OFFERED");
    expect(code(() => answerHandoff(asked, id, "bru", true))).toBe("NOT_OWNER");
    expect(code(() => approveHandoff(asked, c, id, "g"))).toBe("NO_HANDOFF");
    expect(openHandoffs(cancelHandoff(asked, id, "ana"))).toHaveLength(0);
    expect(openHandoffs(answerHandoff(asked, id, "caio", false))).toHaveLength(0);
    const done = approveHandoff(answerHandoff(asked, id, "caio", true), c, id, "gestor");
    expect(done.slots.find((x) => x.id === id)).toMatchObject({ profileId: "caio", publishedProfileId: "ana", handoff: null });
    expect(done.hasUnpublishedChanges).toBe(true);
    expect(slotHistory(c, done, id).map((e) => e.text)).toEqual(["Escala publicada, versão 1", "Ana Lima quis passar o plantão para Caio Reis", "Caio Reis aceitou receber o plantão", "Ana Lima → Caio Reis"]);
  });
  it("ofertas e aceites: aceita é a que terminou com outro médico no plantão", () => {
    const { c, s } = setup();
    expect(offersReport(s)).toEqual({ offered: 0, accepted: 0, open: 0, rate: null });
    let x = offerSlot(s, "2026-12-20_m_p1", "ana", true);
    x = offerSlot(x, "2026-12-21_m_p1", "ana", true);
    x = acceptOffer(applyToOffer(x, c, "2026-12-20_m_p1", "caio", true), c, "2026-12-20_m_p1", "caio", "g");
    expect(offersReport(x)).toEqual({ offered: 2, accepted: 1, open: 1, rate: 50 });
    const demo = illustrate(c, s, END)!;
    const rep = offersReport(demo);
    expect(rep.offered).toBeGreaterThan(0);
    expect(rep.accepted).toBeLessThanOrEqual(rep.offered);
    expect(s.audit.some((a) => a.action === "offer_open")).toBe(false);
  });
});
