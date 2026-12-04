import type { Patient } from "@/types/patient";

const mentionsPalliative = (items: unknown) =>
  (Array.isArray(items) ? items : [])
    .some((item) => /PALIATIV|PALIAÇÃO|PALIACAO/.test(String(item ?? "").toUpperCase()));

/**
 * Paciente em cuidados paliativos: marcado no status clínico, ou com "cuidados paliativos"
 * escrito em Hipóteses | Diagnósticos ou em Programações | Pendências.
 */
export function isPalliativePatient(patient: Pick<Patient, "pendencies" | "diagnoses"> & { clinicalStatus?: string | null }): boolean {
  return patient.clinicalStatus === "paliativado" || mentionsPalliative(patient.pendencies) || mentionsPalliative(patient.diagnoses);
}
