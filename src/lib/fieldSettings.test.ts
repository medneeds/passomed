import { describe, expect, it } from "vitest";
import { fieldCatalog, isFieldVisible, sanitizeHiddenFields } from "./fieldSettings";

describe("campos do leito por unidade", () => {
  it("usa o catálogo de internação para UTI e enfermaria", () => {
    expect(fieldCatalog("UTI").some((f) => f.key === "devices")).toBe(true);
    expect(fieldCatalog("ENFERMARIA").some((f) => f.key === "diet")).toBe(true);
    expect(fieldCatalog("URGÊNCIA E EMERGÊNCIA ADULTO").some((f) => f.key === "devices")).toBe(false);
  });

  it("campo nasce visível e some quando desligado naquele departamento", () => {
    const settings = { UTI: ["diet", "devices"] };
    expect(isFieldVisible({}, "UTI", "diet")).toBe(true);
    expect(isFieldVisible(settings, "UTI", "diet")).toBe(false);
    expect(isFieldVisible(settings, "ENFERMARIA", "diet")).toBe(true);
    expect(isFieldVisible(settings, "UTI", "pendencies")).toBe(true);
  });

  it("campo essencial nunca é escondido", () => {
    expect(isFieldVisible({ UTI: ["diagnoses"] }, "UTI", "diagnoses")).toBe(true);
    expect(sanitizeHiddenFields("UTI", ["diagnoses", "diet", "diet", "inexistente"])).toEqual(["diet"]);
  });
});

import {
  isSectorEnabled, isSubsectorEnabled, sectorDisplayName, subsectorDisplayName,
  SECTOR_NAMES_SCOPE, SECTORS_SCOPE, SUBSECTOR_NAMES_SCOPE, SUBSECTORS_SCOPE, DOCUMENTS_SCOPE,
} from "./fieldSettings";

describe("setores e alas da instituição", () => {
  const UE = "URGÊNCIA E EMERGÊNCIA ADULTO";
  it("usa o nome da instituição e cai no padrão quando não há", () => {
    const settings = { [SECTOR_NAMES_SCOPE]: [`${UE}=PRONTO-SOCORRO`], [SUBSECTOR_NAMES_SCOPE]: [`${UE}|yellow=Ala Amarela`, `${UE}|outside=Vigilância`] };
    expect(sectorDisplayName(settings, UE)).toBe("PRONTO-SOCORRO");
    expect(sectorDisplayName(settings, "UTI")).toBe("UTI");
    expect(subsectorDisplayName(settings, UE, "yellow")).toBe("Ala Amarela");
    expect(subsectorDisplayName(settings, UE, "outside")).toBe("Vigilância");
    expect(subsectorDisplayName(settings, UE, "red")).toBe("Sala Vermelha");
    expect(subsectorDisplayName(settings, "ENFERMARIA", "blue")).toBe("Enfermaria 1");
  });
  it("desliga setor e ala só quando pedido", () => {
    const settings = { [SECTORS_SCOPE]: ["ENFERMARIA"], [SUBSECTORS_SCOPE]: [`${UE}|blue`] };
    expect(isSectorEnabled(settings, "ENFERMARIA")).toBe(false);
    expect(isSectorEnabled(settings, "UTI")).toBe(true);
    expect(isSubsectorEnabled(settings, UE, "blue")).toBe(false);
    expect(isSubsectorEnabled(settings, UE, "red")).toBe(true);
  });
  it("limpa nomes inválidos, iguais ao padrão e alas desconhecidas", () => {
    expect(sanitizeHiddenFields(SUBSECTOR_NAMES_SCOPE, [`${UE}|red=  Sala   Laranja `, `${UE}|blue=Observação Azul`, "UTI|red=X", "lixo"])).toEqual([`${UE}|red=Sala Laranja`]);
    expect(sanitizeHiddenFields(SUBSECTORS_SCOPE, [`${UE}|blue`, "UTI|red", "x"])).toEqual([`${UE}|blue`]);
    expect(sanitizeHiddenFields(SECTOR_NAMES_SCOPE, ["UTI=uti geral", "UTI=UTI", "X=Y"])).toEqual(["UTI=UTI GERAL"]);
  });
  it("documentos com dados de paciente real ficam ocultos para todos", () => {
    expect(isFieldVisible({}, DOCUMENTS_SCOPE, "opme")).toBe(false);
    expect(isFieldVisible({}, DOCUMENTS_SCOPE, "tomografias")).toBe(true);
  });
});
