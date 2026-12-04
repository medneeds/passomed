import { supabase } from "@/integrations/supabase/client";

/**
 * Troca de leito entre dois registros.
 *
 * O registro É o paciente: notas clínicas, protocolos e todo o histórico estão ligados a ele.
 * Por isso a troca não copia dados de um registro para outro — só o leito muda de dono
 * (número do leito, setor e posição na lista). Vale para dois pacientes e também para
 * paciente ↔ leito vago (o registro vago passa a representar o leito de origem).
 */
export interface BedAssignment { id: string; bedNumber: string; sector: string; displayOrder?: number | null }

/** Erro de permuta com a mensagem do servidor, para a tela explicar o motivo. */
export function bedSwapErrorMessage(err: unknown): string {
  const e = err as { code?: string; message?: string } | null;
  if (e?.code === "PGRST202" || /swap_patient_beds/.test(e?.message || "")) return "A permuta ainda não foi habilitada no banco de dados desta instalação.";
  return e?.message || "Não foi possível trocar os leitos. Tente novamente.";
}

/** A troca acontece inteira no banco (uma transação): ou os dois mudam de leito, ou nada muda. */
export async function swapBedAssignments(a: BedAssignment, b: BedAssignment): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase as any).rpc("swap_patient_beds", { _a: a.id, _b: b.id });
  if (error) throw error;
}
