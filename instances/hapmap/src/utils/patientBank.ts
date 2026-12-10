import { parseItem } from "@/utils/itemStatus";

/**
 * Banco de pacientes, sem tabela nova: na saída (alta ou transferência externa) o médico decide
 * se mantém o paciente no banco; a decisão fica marcada no retrato do paciente que a movimentação
 * já guarda (`patient_movements.patient_snapshot`). O banco é a leitura dessas movimentações marcadas.
 */
export const BANK_FLAG = "keepInBank";
export const BANK_PENDING_KEY = "patientBank.pendingAllocation";
export const BANK_ALLOCATE_EVENT = "patient-bank:allocate";
export const SMART_ADMISSION_EVENT = "smart-admission:open";

export interface BankMovementRow {
  id: string;
  created_at: string;
  movement_type: string;
  destination: string | null;
  notes: string | null;
  patient_bed: string | null;
  patient_sector: string | null;
  department: string | null;
  patient_name: string;
  responsible_doctor: string | null;
  patient_snapshot: unknown;
}

export interface BankVisit {
  movementId: string;
  date: string;
  type: string;
  destination: string | null;
  bed: string | null;
  department: string | null;
  attendanceNumber: string | null;
  admissionDate: string | null;
  doctor: string | null;
  notes: string | null;
  diagnoses: string[];
}

export interface BankPatient {
  key: string;
  name: string;
  birthDate: string;
  medicalRecordNumber: string | null;
  /** Antecedentes e comorbidades da passagem mais recente. */
  medicalHistory: string[];
  allergies: string[];
  visits: BankVisit[];
}

export interface PendingAllocation {
  name: string;
  birthDate: string;
  medicalRecordNumber: string | null;
  medicalHistory: string[];
  smartAdmission: boolean;
}

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/\s+/g, " ").trim();
const text = (v: unknown) => (typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "");
const list = (v: unknown): string[] =>
  Array.isArray(v) ? v.map((i) => parseItem(text(i)).text.trim()).filter(Boolean) : [];

/** Mesmo paciente = mesmo prontuário; sem prontuário, mesmo nome e mesma data de nascimento. */
export function bankKey(name: string, birthDate: string, medicalRecordNumber: string | null) {
  const mrn = text(medicalRecordNumber).replace(/\s+/g, "");
  return mrn ? `P:${mrn.toUpperCase()}` : `N:${fold(name)}|${text(birthDate)}`;
}

export function withBankFlag<T extends object>(patient: T, keep: boolean): T {
  return keep ? ({ ...patient, [BANK_FLAG]: true } as T) : patient;
}

export function buildBank(rows: BankMovementRow[]): BankPatient[] {
  const byKey = new Map<string, BankPatient>();
  const ordered = [...rows].sort((a, b) => b.created_at.localeCompare(a.created_at));
  for (const row of ordered) {
    const snap = (row.patient_snapshot ?? {}) as Record<string, unknown>;
    if (snap[BANK_FLAG] !== true) continue;
    const name = text(snap.name) || row.patient_name;
    if (!name.trim()) continue;
    const birthDate = text(snap.birthDate);
    const mrn = text(snap.medicalRecordNumber) || null;
    const key = bankKey(name, birthDate, mrn);
    let entry = byKey.get(key);
    if (!entry) {
      // A primeira linha é a mais recente: dela vêm os dados de identificação e os antecedentes.
      entry = { key, name: name.toUpperCase(), birthDate, medicalRecordNumber: mrn, medicalHistory: list(snap.medicalHistory), allergies: list(snap.utiAllergies), visits: [] };
      byKey.set(key, entry);
    }
    entry.visits.push({
      movementId: row.id,
      date: row.created_at,
      type: row.movement_type,
      destination: row.destination,
      bed: row.patient_bed,
      department: row.department,
      attendanceNumber: text(snap.attendanceNumber) || null,
      admissionDate: text(snap.admissionDate) || null,
      doctor: row.responsible_doctor,
      notes: row.notes,
      diagnoses: list(snap.diagnoses),
    });
  }
  return [...byKey.values()].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

/** Busca por nome (qualquer parte, sem acento) ou número de prontuário. */
export function searchBank(bank: BankPatient[], query: string): BankPatient[] {
  const q = fold(query);
  if (!q) return bank;
  const terms = q.split(" ");
  return bank.filter((p) => {
    const name = fold(p.name);
    const mrn = fold(p.medicalRecordNumber ?? "");
    return terms.every((t) => name.includes(t)) || (mrn !== "" && mrn.includes(q.replace(/\s/g, "")));
  });
}

export function visitLabel(v: BankVisit) {
  if (v.type === "ALTA") return v.destination === "EVASÃO" ? "Evasão" : "Alta";
  if (v.type === "TRANSFERÊNCIA") return "Transferência";
  if (v.type === "ÓBITO") return "Óbito";
  return v.type;
}
