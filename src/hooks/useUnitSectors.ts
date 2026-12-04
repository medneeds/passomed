import { useMemo } from "react";
import { DEPARTMENTS, type Department } from "@/contexts/DepartmentContext";
import { useFieldSettings } from "@/hooks/useFieldSettings";
import { isSectorEnabled, isSubsectorEnabled, sectorDisplayName, subsectorCustomName, subsectorDisplayName } from "@/lib/fieldSettings";

/** Setores que a instituição atual usa e o nome que cada um tem nela. */
export function useUnitSectors() {
  const { hiddenByDepartment } = useFieldSettings();
  return useMemo(() => {
    const enabled = DEPARTMENTS.filter((department) => isSectorEnabled(hiddenByDepartment, department));
    return {
      // Uma instituição nunca fica sem setor: se todos forem desligados, valem todos.
      enabledDepartments: (enabled.length ? enabled : DEPARTMENTS) as Department[],
      sectorName: (department: string | null | undefined) => sectorDisplayName(hiddenByDepartment, department),
      /** Área (subsetor) dentro do setor: nome da instituição, nome padrão e se está ativa. */
      subsectorName: (department: string | null | undefined, sector: string) => subsectorDisplayName(hiddenByDepartment, department, sector),
      subsectorCustomName: (department: string | null | undefined, sector: string) => subsectorCustomName(hiddenByDepartment, department, sector),
      isSubsectorEnabled: (department: string | null | undefined, sector: string) => isSubsectorEnabled(hiddenByDepartment, department, sector),
    };
  }, [hiddenByDepartment]);
}
