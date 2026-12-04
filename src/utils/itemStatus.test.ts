import { describe, expect, it } from "vitest";
import { formatElapsed, getItemStatus, parseItem, replaceItemText, setItemStatus, stampToDate, stripItemStatus, toggleItemStatus } from "./itemStatus";

const at = (h: number, m: number) => new Date(2026, 11, 4, h, m);

describe("situação do item", () => {
  it("guarda desde quando está pendente e quando foi concluído", () => {
    const pending = setItemStatus("TC DE TÓRAX", "pending", at(9, 38));
    expect(pending).toBe("◷ 04/12 09:38 · TC DE TÓRAX");
    const done = setItemStatus(pending, "done", at(11, 10));
    expect(done).toBe("✓ 04/12 09:38 → 04/12 11:10 · TC DE TÓRAX");
    expect(parseItem(done)).toEqual({ status: "done", text: "TC DE TÓRAX", since: "04/12 09:38", doneAt: "04/12 11:10" });
    expect(setItemStatus(done, "none")).toBe("TC DE TÓRAX");
  });
  it("concluir direto registra só o horário da conclusão", () => {
    expect(setItemStatus("HEMOGRAMA", "done", at(8, 5))).toBe("✓ 04/12 08:05 · HEMOGRAMA");
  });
  it("clicar de novo na mesma situação tira a marca; a outra troca", () => {
    const pending = toggleItemStatus("ECG", "pending", at(9, 0));
    expect(toggleItemStatus(pending, "pending")).toBe("ECG");
    expect(getItemStatus(toggleItemStatus(pending, "done", at(9, 30)))).toBe("done");
  });
  it("aceita itens antigos sem horário e preserva o texto", () => {
    expect(parseItem("◷ HEMOGRAMA")).toEqual({ status: "pending", text: "HEMOGRAMA", since: null, doneAt: null });
    expect(stripItemStatus("✓ HEMOGRAMA: HB 12")).toBe("HEMOGRAMA: HB 12");
    expect(replaceItemText("◷ 04/12 09:38 · TC", "TC DE CRÂNIO")).toBe("◷ 04/12 09:38 · TC DE CRÂNIO");
  });
  it("calcula o tempo decorrido", () => {
    expect(formatElapsed(at(9, 38), at(9, 50))).toBe("12min");
    expect(formatElapsed(at(9, 38), at(12, 48))).toBe("3h10");
    expect(formatElapsed(new Date(2026, 11, 2, 8, 0), at(12, 0))).toBe("2d 4h");
    expect(stampToDate("31/12 23:00", new Date(2027, 0, 1, 1, 0))?.getFullYear()).toBe(2026);
  });
});
