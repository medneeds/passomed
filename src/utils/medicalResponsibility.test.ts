import { describe, expect, it } from "vitest";
import { buildResponsibility, readResponsibility, responsibilityLabels, sameResponsibility, suggestedCategory } from "./medicalResponsibility";

const draft = (over: Partial<ReturnType<typeof readResponsibility>>) => ({ roles: [], other: "", office: "", doctors: "", leaders: "", ...over });

describe("responsabilidade médica", () => {
  it("sem nada marcado fica sem tipo", () => {
    expect(buildResponsibility(draft({ office: "3" }))).toEqual({ type: null });
  });
  it("uma atribuição grava o próprio tipo", () => {
    expect(buildResponsibility(draft({ roles: ["porta"], office: " 3 " }))).toEqual({ type: "porta", officeNumber: "3", portaNames: undefined, leaderNames: undefined });
  });
  it("duas ou mais viram conjunto, na ordem da lista", () => {
    const r = buildResponsibility(draft({ roles: ["cirurgiao_geral", "porta"], other: "nefro; cardio" }));
    expect(r.type).toBe("conjunto");
    expect(r.conjuntoWith).toEqual(["porta", "cirurgiao_geral"]);
    expect(r.conjuntoFreeText).toBe("nefro, cardio");
    expect(responsibilityLabels(r)).toEqual(["PRT", "CIR", "NEFRO", "CARDIO"]);
  });
  it("só especialidade em texto livre também é conjunto", () => {
    const r = buildResponsibility(draft({ other: "Neurologia" }));
    expect(r).toMatchObject({ type: "conjunto", conjuntoWith: [], conjuntoFreeText: "Neurologia" });
    expect(responsibilityLabels(r)).toEqual(["NEUROL"]);
  });
  it("nome do líder só fica quando o líder está marcado", () => {
    expect(buildResponsibility(draft({ roles: ["porta"], leaders: "Dr. A" })).leaderNames).toBeUndefined();
    expect(buildResponsibility(draft({ roles: ["lider"], leaders: "Dr. A", office: "2" }))).toEqual({ type: "lider", officeNumber: undefined, portaNames: undefined, leaderNames: "Dr. A" });
  });
  it("lê registros já salvos, únicos ou em conjunto", () => {
    expect(readResponsibility({ type: "obstetra", officeNumber: "5" })).toMatchObject({ roles: ["obstetra"], office: "5" });
    expect(readResponsibility({ type: "conjunto", conjuntoWith: ["lider", "porta"] }).roles).toEqual(["porta", "lider"]);
    expect(readResponsibility(undefined).roles).toEqual([]);
    expect(responsibilityLabels({ type: "conjunto" })).toEqual(["CONJUNTO"]);
  });
  it("sugere categoria e compara registros", () => {
    expect(suggestedCategory({ type: "conjunto", conjuntoWith: ["porta", "traumatologista"] })).toBe("cirurgico");
    expect(suggestedCategory({ type: "porta" })).toBeNull();
    expect(sameResponsibility({ type: "porta", officeNumber: "3" }, { type: "porta", officeNumber: "3", leaderNames: "x" })).toBe(true);
    expect(sameResponsibility(undefined, { type: null })).toBe(true);
    expect(sameResponsibility({ type: "porta" }, { type: "lider" })).toBe(false);
  });
});
