import { describe, expect, it, vi } from "vitest";

// As funções testadas são puras; o cliente do banco não é usado aqui.
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { mergeItems, newItemsOnly, suggestionCount } from "./smartAdmission";

describe("admissão inteligente", () => {
  it("acrescenta sem repetir o que já está no leito, ignorando acento e pontuação", () => {
    expect(mergeItems(["HAS", "DM2"], ["has", "Dm-2", "DRC estágio 3"])).toEqual(["HAS", "DM2", "DRC ESTÁGIO 3"]);
  });
  it("preserva os itens existentes como estão, inclusive marcadores de status", () => {
    expect(mergeItems(["◷ 07/12 10:00 · AGUARDA TC"], ["Aguarda parecer"])).toEqual(["◷ 07/12 10:00 · AGUARDA TC", "AGUARDA PARECER"]);
  });
  it("não repete item que já existe com marcador de status ou sem o AGUARDA", () => {
    expect(newItemsOnly(["◷ 07/12 10:00 · TC DE TÓRAX", "✓ 04/12 06:10 → 04/12 07:42 · PARECER DA CIRURGIA"], ["AGUARDA TC DE TÓRAX", "Parecer da cirurgia", "AGUARDA VAGA DE UTI"]))
      .toEqual(["AGUARDA VAGA DE UTI"]);
  });
  it("devolve só o que é novo", () => {
    expect(newItemsOnly(["SEPSE"], ["sepse", "PNM"])).toEqual(["PNM"]);
    expect(newItemsOnly(undefined, [" ", "PNM", "pnm"])).toEqual(["PNM"]);
  });
  it("conta as sugestões encontradas", () => {
    expect(suggestionCount({
      admin: { name: "A", birthDate: null, medicalRecordNumber: "1", attendanceNumber: null },
      clinical: { diagnoses: ["X"], medicalHistory: [], relevantExams: [], therapeuticPlan: ["Y", "Z"], pendencies: [] },
    })).toBe(5);
  });
});
