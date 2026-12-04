import { describe, expect, it } from "vitest";
import { buildFavorable, parseFavorable, decodePsm, encodePsm, psmLabel } from "./psmValue";

describe("PSM guardado em um campo só", () => {
  it("lê os valores antigos (só o estado)", () => {
    expect(decodePsm("favoravel")).toEqual({ psmStatus: "favoravel", psmDetail: null, bedRequestNumber: null });
    expect(decodePsm(null)).toEqual({ psmStatus: null, psmDetail: null, bedRequestNumber: null });
    expect(decodePsm("qualquer coisa").psmStatus).toBeNull();
  });
  it("guarda e recupera complemento e solicitação de leito", () => {
    const raw = encodePsm({ psmStatus: "ir_para", psmDetail: "LEITO DE UTI", bedRequestNumber: "12.345-6" });
    expect(raw).toBe("ir_para|LEITO DE UTI|sol=123456");
    expect(decodePsm(raw)).toEqual({ psmStatus: "ir_para", psmDetail: "LEITO DE UTI", bedRequestNumber: "123456" });
    expect(encodePsm({ psmStatus: "ir_para", psmDetail: "", bedRequestNumber: "77" })).toBe("ir_para||sol=77");
    expect(decodePsm("ir_para||sol=77")).toEqual({ psmStatus: "ir_para", psmDetail: null, bedRequestNumber: "77" });
  });
  it("solicitação de leito só existe em 'ir para'; sem estado não guarda nada", () => {
    expect(encodePsm({ psmStatus: "desfavoravel", psmDetail: "PACK 30H", bedRequestNumber: "9" })).toBe("desfavoravel|PACK 30H");
    expect(encodePsm({ psmStatus: null, psmDetail: "X" })).toBeNull();
    expect(encodePsm({ psmStatus: "favoravel" })).toBe("favoravel");
  });
  it("monta o texto do selo", () => {
    expect(psmLabel("favoravel", "CARÊNCIA CONTRATUAL")).toBe("FAVORÁVEL · CARÊNCIA CONTRATUAL");
    expect(psmLabel("ir_para", "LEITO DE UTI")).toBe("IR PARA LEITO DE UTI");
    expect(psmLabel("aguardando")).toBe("AGUARDANDO");
  });
  it("favorável guarda a alocação e a carência juntas", () => {
    expect(buildFavorable("UTI", true)).toBe("UTI · CARÊNCIA CONTRATUAL");
    expect(parseFavorable("UTI · CARÊNCIA CONTRATUAL")).toEqual({ allocation: "UTI", grace: true });
    expect(parseFavorable("CARÊNCIA CONTRATUAL")).toEqual({ allocation: "", grace: true });
    expect(parseFavorable(null)).toEqual({ allocation: "", grace: false });
    expect(psmLabel("favoravel", buildFavorable("ENFERMARIA", false))).toBe("FAVORÁVEL · ENFERMARIA");
  });
});
