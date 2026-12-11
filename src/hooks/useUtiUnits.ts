import { useMemo } from "react";
import { useDepartment } from "@/contexts/DepartmentContext";
import { useUnitSectors } from "@/hooks/useUnitSectors";
import { inpatientLongName, inpatientUnitLabel } from "@/utils/departments";
import { UTI_UNITS } from "@/utils/utiUnits";

/** Unidades de UTI/enfermaria ativas na instituição, com o nome que ela deu a cada uma. */
export function useUtiUnits(department?: string | null) {
  const { currentDepartment } = useDepartment();
  const { isSubsectorEnabled, subsectorCustomName } = useUnitSectors();
  const dept = department ?? currentDepartment;
  return useMemo(() => {
    const active = UTI_UNITS.filter((item) => isSubsectorEnabled(dept, item.sector));
    // Uma UTI nunca fica sem unidade: se todas forem desligadas, vale a primeira.
    return (active.length ? active : UTI_UNITS.slice(0, 1)).map((item) => {
      const custom = subsectorCustomName(dept, item.sector);
      return {
        ...item,
        /** Nome curto: "UTI 1", "Enfermaria 2" ou o nome dado pela instituição. */
        label: custom ?? inpatientUnitLabel(dept, item.unit),
        /** Título da seção e dos impressos. */
        title: custom ?? `${inpatientLongName(dept)} ${item.index}`,
      };
    });
  }, [dept, isSubsectorEnabled, subsectorCustomName]);
}
export type ActiveUtiUnit = ReturnType<typeof useUtiUnits>[number];
