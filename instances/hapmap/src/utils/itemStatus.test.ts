import { describe, expect, it } from "vitest";
import { cycleItemStatus, getItemStatus, setItemStatus, stripItemStatus } from "./itemStatus";

describe("situação do item", () => {
  it("percorre sem marca, pendente, concluído e volta", () => {
    const a = cycleItemStatus("TC DE TÓRAX");
    expect(getItemStatus(a)).toBe("pending");
    const b = cycleItemStatus(a);
    expect(getItemStatus(b)).toBe("done");
    expect(cycleItemStatus(b)).toBe("TC DE TÓRAX");
  });
  it("não acumula marcas e preserva o texto", () => {
    expect(setItemStatus(setItemStatus("HEMOGRAMA", "done"), "pending")).toBe("◷ HEMOGRAMA");
    expect(stripItemStatus("✓ HEMOGRAMA: HB 12")).toBe("HEMOGRAMA: HB 12");
  });
});
