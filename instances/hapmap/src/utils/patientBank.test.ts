import { describe, expect, it } from "vitest";
import { bankKey, buildBank, searchBank, withBankFlag, type BankMovementRow } from "./patientBank";

const row = (id: string, date: string, snap: Record<string, unknown>, over: Partial<BankMovementRow> = {}): BankMovementRow => ({
  id, created_at: date, movement_type: "ALTA", destination: null, notes: null, patient_bed: "A01", patient_sector: "yellow",
  department: "UTI", patient_name: String(snap.name ?? ""), responsible_doctor: null, patient_snapshot: snap, ...over,
});

describe("banco de pacientes", () => {
  it("só entra quem foi mantido no banco", () => {
    const bank = buildBank([
      row("1", "2026-12-01T10:00:00Z", { name: "ANA TESTE", birthDate: "01/01/1950", keepInBank: true }),
      row("2", "2026-12-02T10:00:00Z", { name: "JOSE TESTE", birthDate: "02/02/1960" }),
    ]);
    expect(bank.map((p) => p.name)).toEqual(["ANA TESTE"]);
  });

  it("junta passagens pelo prontuário e usa os antecedentes da mais recente", () => {
    const bank = buildBank([
      row("1", "2026-11-01T10:00:00Z", { name: "ANA TESTE", medicalRecordNumber: "123", medicalHistory: ["HAS"], attendanceNumber: "900", keepInBank: true }),
      row("2", "2026-12-01T10:00:00Z", { name: "ANA  TESTE SILVA", medicalRecordNumber: "123", medicalHistory: ["HAS", "✓ DM2"], attendanceNumber: "901", keepInBank: true }),
    ]);
    expect(bank).toHaveLength(1);
    expect(bank[0].medicalHistory).toEqual(["HAS", "DM2"]);
    expect(bank[0].visits.map((v) => v.attendanceNumber)).toEqual(["901", "900"]);
  });

  it("sem prontuário, separa por nome e nascimento", () => {
    expect(bankKey("José  da Silva", "01/01/1950", null)).toBe(bankKey("JOSE DA SILVA", "01/01/1950", ""));
    expect(bankKey("JOSE DA SILVA", "01/01/1950", null)).not.toBe(bankKey("JOSE DA SILVA", "02/01/1950", null));
  });

  it("busca por parte do nome sem acento ou pelo prontuário", () => {
    const bank = buildBank([
      row("1", "2026-12-01T10:00:00Z", { name: "JOSÉ CARLOS PEREIRA", medicalRecordNumber: "445566", keepInBank: true }),
      row("2", "2026-12-01T11:00:00Z", { name: "MARIA LIMA", keepInBank: true }),
    ]);
    expect(searchBank(bank, "jose pereira").map((p) => p.name)).toEqual(["JOSÉ CARLOS PEREIRA"]);
    expect(searchBank(bank, "4455").map((p) => p.name)).toEqual(["JOSÉ CARLOS PEREIRA"]);
    expect(searchBank(bank, "")).toHaveLength(2);
  });

  it("marca o retrato só quando o médico decide manter", () => {
    expect(withBankFlag({ name: "A" }, true)).toEqual({ name: "A", keepInBank: true });
    expect(withBankFlag({ name: "A" }, false)).toEqual({ name: "A" });
  });
});
