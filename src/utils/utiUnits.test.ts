import { describe, expect, it } from "vitest";
import { isSectorInUnit, isUtiBedSector, isUtiUnit, sectorOfUnit, unitOfSector, UTI_UNITS } from "@/utils/utiUnits";
import { isOptionalSubsector, isSubsectorEnabled, sanitizeHiddenFields, SUBSECTORS_SCOPE, subsectorToggleList } from "@/lib/fieldSettings";
import { CONFIGURABLE_SECTORS, getDefaultFixedBedCount } from "@/utils/bedCapacityStore";
import { permissionRole, hasSystemAccess, roleLabel } from "@/lib/roles";

describe("unidades do formato UTI", () => {
  it("são cinco, cada uma com o seu setor", () => {
    expect(UTI_UNITS.map((item) => `${item.unit}=${item.sector}`)).toEqual(["UTI 1=blue", "UTI 2=yellow", "UTI 3=green", "UTI 4=purple", "UTI 5=orange"]);
    expect(sectorOfUnit("UTI 3")).toBe("green");
    expect(unitOfSector("purple")).toBe("UTI 4");
    expect(isUtiUnit("UTI 4")).toBe(true);
    expect(isUtiUnit("UTI 5")).toBe(true);
    expect(unitOfSector("orange")).toBe("UTI 5");
    expect(isUtiUnit("UTI 6")).toBe(false);
  });
  it("mantém o setor antigo 'red' dentro da UTI 1 e fora dos leitos fixos", () => {
    expect(unitOfSector("red")).toBe("UTI 1");
    expect(isSectorInUnit("red", "UTI 1")).toBe(true);
    expect(isSectorInUnit("red", "UTI 3")).toBe(false);
    expect(isUtiBedSector("red")).toBe(false);
    expect(isUtiBedSector("outside")).toBe(false);
  });
  it("configura cinco alas em UTI e enfermaria, as novas sem leitos", () => {
    expect(CONFIGURABLE_SECTORS.UTI).toEqual(["blue", "yellow", "green", "purple", "orange"]);
    expect(getDefaultFixedBedCount("UTI", "orange")).toBe(0);
    expect(getDefaultFixedBedCount("UTI", "blue")).toBe(0);
    expect(getDefaultFixedBedCount("URGÊNCIA E EMERGÊNCIA ADULTO", "red")).toBe(0);
    expect(getDefaultFixedBedCount("UTI", "green")).toBe(0);
    expect(getDefaultFixedBedCount("ENFERMARIA", "purple")).toBe(0);
  });
});

describe("unidades 3 e 4 são opcionais", () => {
  it("nascem desligadas e não mudam quem já usa duas unidades", () => {
    const settings = {};
    expect(isSubsectorEnabled(settings, "UTI", "blue")).toBe(true);
    expect(isSubsectorEnabled(settings, "UTI", "yellow")).toBe(true);
    expect(isSubsectorEnabled(settings, "UTI", "green")).toBe(false);
    expect(isSubsectorEnabled(settings, "UTI", "purple")).toBe(false);
    expect(isOptionalSubsector("UTI", "green")).toBe(true);
    expect(isOptionalSubsector("UTI", "blue")).toBe(false);
  });
  it("ligam e desligam pela mesma lista, sem mexer nas demais", () => {
    let list = subsectorToggleList(["UTI|yellow"], "UTI", "green", true);
    expect(list.sort()).toEqual(["+UTI|green", "UTI|yellow"]);
    expect(isSubsectorEnabled({ [SUBSECTORS_SCOPE]: list }, "UTI", "green")).toBe(true);
    expect(isSubsectorEnabled({ [SUBSECTORS_SCOPE]: list }, "UTI", "yellow")).toBe(false);
    list = subsectorToggleList(list, "UTI", "green", false);
    expect(list).toEqual(["UTI|yellow"]);
    expect(subsectorToggleList(list, "UTI", "yellow", true)).toEqual([]);
  });
  it("a limpeza guarda só marcas válidas", () => {
    expect(sanitizeHiddenFields(SUBSECTORS_SCOPE, ["+UTI|green", "+UTI|blue", "UTI|green", "UTI|yellow", "+X|y"])).toEqual(["+UTI|green", "UTI|yellow"]);
  });
});

describe("papéis", () => {
  it("rotineiro e plantonista entram com as permissões do líder", () => {
    expect(permissionRole("rotineiro")).toBe("medico");
    expect(permissionRole("plantonista")).toBe("medico");
    expect(permissionRole("porta")).toBe("porta");
    expect(permissionRole("admin")).toBe("admin");
    expect(roleLabel("plantonista")).toBe("Plantonista");
  });
  it("só coordenação e médicos têm acesso ao sistema", () => {
    expect(["admin", "rotineiro", "plantonista", "medico", "porta"].every(hasSystemAccess)).toBe(true);
    expect(["enfermagem", "fisioterapia", "recepcao", "visitante", null].some(hasSystemAccess)).toBe(false);
  });
});
