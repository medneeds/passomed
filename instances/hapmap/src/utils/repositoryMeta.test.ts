import { describe, expect, it } from "vitest";
import { buildTags, fileDay, filterFiles, folderCounts, formatDay, knownPatients, presetRange, readMeta } from "./repositoryMeta";

const file = (file_name: string, tags: string[], created_at = "2026-12-05T15:00:00", description = "") => ({ file_name, tags, created_at, description });
const files = [
  file("ECG.PDF", ["SETOR:UTI", "PASTA:EXAMES", "PACIENTE:JOSÉ DA SILVA", "DATA:2026-12-01", "URGENTE"]),
  file("PROTOCOLO SEPSE.PDF", ["SETOR:UTI", "PASTA:PROTOCOLOS"], "2026-12-08T10:00:00"),
  file("ESCALA.XLSX", ["SETOR:URGÊNCIA E EMERGÊNCIA ADULTO"], "2026-12-09T10:00:00"),
  file("ANTIGO.JPG", ["RAIO-X"], "2026-11-20T10:00:00", "TÓRAX DO JOSÉ"),
];

describe("repositório do setor", () => {
  it("lê e remonta setor, pasta, paciente, data e etiquetas livres", () => {
    const meta = readMeta(files[0].tags);
    expect(meta).toEqual({ sector: "UTI", folder: "EXAMES", patient: "JOSÉ DA SILVA", docDate: "2026-12-01", tags: ["URGENTE"] });
    expect(buildTags(meta)).toEqual(files[0].tags);
    expect(buildTags({ folder: " protocolos ", tags: ["a", "A", "pasta:x", ""] })).toEqual(["PASTA:PROTOCOLOS", "A", "X"]);
    expect(readMeta(["DATA:12/2026"]).docDate).toBe("");
  });
  it("usa a data do documento e, na falta, a do envio", () => {
    expect(fileDay(files[0])).toBe("2026-12-01");
    expect(fileDay(files[1])).toBe("2026-12-08");
    expect(formatDay("2026-12-01")).toBe("01/12/2026");
  });
  it("mostra no setor os arquivos dele e os antigos sem setor", () => {
    expect(filterFiles(files, { sector: "UTI" }).map((f) => f.file_name)).toEqual(["ECG.PDF", "PROTOCOLO SEPSE.PDF", "ANTIGO.JPG"]);
    expect(filterFiles(files, { sector: null })).toHaveLength(4);
  });
  it("filtra por pasta, paciente, texto e período", () => {
    expect(filterFiles(files, { sector: "UTI", folder: "EXAMES" }).map((f) => f.file_name)).toEqual(["ECG.PDF"]);
    expect(filterFiles(files, { sector: "UTI", folder: "" }).map((f) => f.file_name)).toEqual(["ANTIGO.JPG"]);
    expect(filterFiles(files, { sector: "UTI", patient: "jose" }).map((f) => f.file_name)).toEqual(["ECG.PDF"]);
    expect(filterFiles(files, { sector: "UTI", query: "torax jose" }).map((f) => f.file_name)).toEqual(["ANTIGO.JPG"]);
    expect(filterFiles(files, { sector: "UTI", from: "2026-12-01", to: "2026-12-07" }).map((f) => f.file_name)).toEqual(["ECG.PDF"]);
  });
  it("conta pastas e lista pacientes do setor", () => {
    expect(folderCounts(files, "UTI")).toEqual({ folders: [{ name: "EXAMES", count: 1 }, { name: "PROTOCOLOS", count: 1 }], loose: 1, total: 3 });
    expect(knownPatients(files, "UTI")).toEqual(["JOSÉ DA SILVA"]);
    expect(knownPatients(files, "URGÊNCIA E EMERGÊNCIA ADULTO")).toEqual([]);
  });
  it("monta os períodos prontos", () => {
    const now = new Date(2026, 11, 9, 12);
    expect(presetRange("today", now)).toEqual({ from: "2026-12-09", to: "2026-12-09" });
    expect(presetRange("7d", now)).toEqual({ from: "2026-12-03", to: "2026-12-09" });
    expect(presetRange("30d", now).from).toBe("2026-11-10");
  });
});
