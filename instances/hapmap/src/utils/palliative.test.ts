import { describe, expect, it } from "vitest";
import { isPalliativePatient } from "./palliative";

describe("cuidados paliativos", () => {
  it("reconhece em pendências, em hipóteses e pelo status clínico", () => {
    expect(isPalliativePatient({ pendencies: ["CUIDADOS PALIATIVOS"], diagnoses: [] })).toBe(true);
    expect(isPalliativePatient({ pendencies: [], diagnoses: ["NEOPLASIA DE PULMÃO EM CUIDADOS PALIATIVOS EXCLUSIVOS"] })).toBe(true);
    expect(isPalliativePatient({ pendencies: [], diagnoses: [], clinicalStatus: "paliativado" })).toBe(true);
  });
  it("não marca quem não tem a menção", () => {
    expect(isPalliativePatient({ pendencies: ["TC DE TÓRAX"], diagnoses: ["PNEUMONIA"] })).toBe(false);
    expect(isPalliativePatient({ pendencies: undefined as never, diagnoses: undefined as never })).toBe(false);
  });
});
