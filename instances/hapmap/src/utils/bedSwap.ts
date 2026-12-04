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

export async function swapBedAssignments(a: BedAssignment, b: BedAssignment): Promise<void> {
  // O número do leito é único dentro do setor: A sai para um nome provisório, B assume o leito de A, A assume o de B.
  const tempBed = `__TMP_${a.id.slice(0, 8)}`;
  const toTemp = await supabase.from("patients").update({ bed_number: tempBed }).eq("id", a.id);
  if (toTemp.error) throw toTemp.error;

  const moveB = await supabase
    .from("patients")
    .update({ bed_number: a.bedNumber, sector: a.sector, display_order: a.displayOrder ?? 0 })
    .eq("id", b.id);
  if (moveB.error) {
    await supabase.from("patients").update({ bed_number: a.bedNumber }).eq("id", a.id); // desfaz o provisório
    throw moveB.error;
  }

  const moveA = await supabase
    .from("patients")
    .update({ bed_number: b.bedNumber, sector: b.sector, display_order: b.displayOrder ?? 0 })
    .eq("id", a.id);
  if (moveA.error) {
    // desfaz: B volta ao leito dele e A ao leito de origem
    await supabase.from("patients").update({ bed_number: b.bedNumber, sector: b.sector, display_order: b.displayOrder ?? 0 }).eq("id", b.id);
    await supabase.from("patients").update({ bed_number: a.bedNumber }).eq("id", a.id);
    throw moveA.error;
  }
}
