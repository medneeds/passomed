import { describe, expect, it } from "vitest";
import { getBedRequestNumber, setBedRequestNumber } from "./ColumnExtras";

describe("número da solicitação de leito", () => {
  it("guarda só os dígitos e substitui o anterior", () => {
    const a = setBedRequestNumber(["TC DE TÓRAX"], "12.345-678");
    expect(a).toEqual(["TC DE TÓRAX", "SOLICITAÇÃO DE LEITO: 12345678"]);
    expect(getBedRequestNumber(a)).toBe("12345678");
    expect(setBedRequestNumber(a, "999")).toEqual(["TC DE TÓRAX", "SOLICITAÇÃO DE LEITO: 999"]);
  });
  it("apagar o número tira o item", () => {
    expect(setBedRequestNumber(["SOLICITAÇÃO DE LEITO: 1", "X"], "")).toEqual(["X"]);
    expect(getBedRequestNumber(["X"])).toBe("");
  });
});
