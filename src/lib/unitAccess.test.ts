import { describe, expect, it } from "vitest";
import { UNITS } from "@/config/units";
import { findUnit, normalizeCode, searchUnits, unitLoginUrl, verifyUnitCode } from "./unitAccess";

describe("unitAccess", () => {
  it("encontra a unidade pelo nome da plataforma ou do hospital, sem depender de acento", () => {
    expect(searchUnits("hapmap").map((u) => u.slug)).toEqual(["hapmap"]);
    expect(searchUnits("guaras").map((u) => u.slug)).toEqual(["hapmap"]);
    expect(searchUnits("Hospital GUARÁS").map((u) => u.slug)).toEqual(["hapmap"]);
    expect(searchUnits("demonstracao").map((u) => u.slug)).toEqual(["demo"]);
  });

  it("não lista nada com menos de 2 letras nem para unidade inexistente", () => {
    expect(searchUnits("")).toEqual([]);
    expect(searchUnits("h")).toEqual([]);
    expect(searchUnits("santa casa")).toEqual([]);
  });

  it("confere o código ignorando espaços e maiúsculas", async () => {
    const hapmap = findUnit("hapmap")!;
    expect(normalizeCode(" guaras 2026 ")).toBe("GUARAS2026");
    expect(await verifyUnitCode(hapmap, "guaras 2026")).toBe(true);
    expect(await verifyUnitCode(hapmap, "GUARAS2025")).toBe(false);
    expect(await verifyUnitCode(hapmap, "")).toBe(false);
    expect(await verifyUnitCode(findUnit("demo")!, "GUARAS2026")).toBe(false);
  });

  it("manda instância externa para o endereço dela e unidade interna para /auth?i=", () => {
    expect(unitLoginUrl(findUnit("hapmap")!)).toMatch(/^https:\/\/hapmap\.passomed\.com\.br\/auth\?k=[0-9a-f]{64}$/);
    expect(unitLoginUrl(findUnit("demo")!)).toMatch(/auth\?i=demo$/);
  });

  it("toda unidade tem slug único e resumo de código válido", () => {
    expect(new Set(UNITS.map((u) => u.slug)).size).toBe(UNITS.length);
    for (const unit of UNITS) expect(unit.codeHash).toMatch(/^[0-9a-f]{64}$/);
  });
});
