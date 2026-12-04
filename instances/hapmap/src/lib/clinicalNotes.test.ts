import { describe, expect, it } from "vitest";
import { countByType, formatNoteDate, notePreview, noteTypeMeta, rectifiedIds } from "./clinicalNotes";

describe("clinicalNotes", () => {
  it("formata data e hora, com ano só quando não é o corrente", () => {
    const now = new Date(2026, 11, 4, 10, 0);
    expect(formatNoteDate(new Date(2026, 11, 4, 1, 32).toISOString(), now)).toBe("04/12 01:32");
    expect(formatNoteDate(new Date(2025, 0, 9, 23, 5).toISOString(), now)).toBe("09/01/2025 23:05");
    expect(formatNoteDate("x", now)).toBe("");
  });
  it("resume a nota em uma linha", () => {
    expect(notePreview("# HDA\n\nPaciente   refere dispneia\n- há 3 dias")).toBe("HDA Paciente refere dispneia há 3 dias");
    expect(notePreview("a".repeat(200), 20)).toHaveLength(20);
  });
  it("conta por tipo e marca as retificadas", () => {
    const notes = [
      { id: "1", note_type: "admissao" as const, rectifies_id: null },
      { id: "2", note_type: "evolucao" as const, rectifies_id: null },
      { id: "3", note_type: "evolucao" as const, rectifies_id: "2" },
    ];
    expect(countByType(notes)).toMatchObject({ admissao: 1, evolucao: 2, intercorrencia: 0 });
    expect([...rectifiedIds(notes)]).toEqual(["2"]);
    expect(noteTypeMeta("intercorrencia").label).toBe("Intercorrência");
    expect(noteTypeMeta("desconhecido").value).toBe("complementar");
  });
});
