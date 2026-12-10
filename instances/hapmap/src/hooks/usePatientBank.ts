import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useHospital } from "@/contexts/HospitalContext";
import { BANK_FLAG, buildBank, type BankMovementRow } from "@/utils/patientBank";

/** Pacientes mantidos no banco da unidade (lidos das movimentações de saída marcadas). */
export function usePatientBank(enabled: boolean) {
  const { currentHospital } = useHospital();
  const hospitalId = currentHospital?.id;
  const query = useQuery({
    queryKey: ["patient-bank", hospitalId],
    enabled: enabled && !!hospitalId,
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("patient_movements")
        .select("id, created_at, movement_type, destination, notes, patient_bed, patient_sector, department, patient_name, responsible_doctor, patient_snapshot")
        .eq("hospital_unit_id", hospitalId!)
        .eq(`patient_snapshot->>${BANK_FLAG}`, "true")
        .order("created_at", { ascending: false })
        .limit(2000);
      if (error) throw error;
      return (data ?? []) as BankMovementRow[];
    },
  });
  const bank = useMemo(() => buildBank(query.data ?? []), [query.data]);
  return { bank, isLoading: query.isLoading, isError: query.isError };
}
