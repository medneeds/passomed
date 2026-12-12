import { useEffect, useState } from "react";
import { BedDouble } from "lucide-react";
import { useDepartment } from "@/contexts/DepartmentContext";
import { useUnitSectors } from "@/hooks/useUnitSectors";
import type { Patient } from "@/types/patient";
import { GlassSidePanel } from "@/components/app/GlassSidePanel";
import { GlassPanel } from "@/components/app/GlassToolbar";
import { releaseBedForFilling } from "@/utils/releaseBed";
import { BANK_ALLOCATE_EVENT, BANK_PENDING_KEY, SMART_ADMISSION_EVENT, type PendingAllocation } from "@/utils/patientBank";

function ageFrom(birthDate: string): string {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(birthDate);
  if (!m) return "";
  const born = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  const now = new Date();
  let age = now.getFullYear() - born.getFullYear();
  if (now < new Date(now.getFullYear(), born.getMonth(), born.getDate())) age -= 1;
  return age >= 0 && age < 130 ? String(age) : "";
}

const readPending = (): PendingAllocation | null => {
  try { const raw = sessionStorage.getItem(BANK_PENDING_KEY); return raw ? (JSON.parse(raw) as PendingAllocation) : null; } catch { return null; }
};

/** Segunda etapa da alocação vinda do banco de pacientes: escolher um leito vago do setor aberto. */
export function BankBedPicker({ patients, onUpdatePatient }: { patients: Patient[]; onUpdatePatient: (p: Patient) => void | Promise<void> }) {
  const [pending, setPending] = useState<PendingAllocation | null>(null);
  const { currentDepartment } = useDepartment();
  const { subsectorName } = useUnitSectors();

  useEffect(() => {
    const onEvent = (e: Event) => setPending((e as CustomEvent<PendingAllocation>).detail ?? readPending());
    window.addEventListener(BANK_ALLOCATE_EVENT, onEvent);
    const waiting = readPending();
    if (waiting) setPending(waiting);
    return () => window.removeEventListener(BANK_ALLOCATE_EVENT, onEvent);
  }, []);

  const close = () => { try { sessionStorage.removeItem(BANK_PENDING_KEY); } catch { /* nada a limpar */ } setPending(null); };
  const vacant = patients.filter((p) => p.isVacant && p.bedStatus !== "maintenance");

  const allocate = async (bed: Patient) => {
    if (!pending) return;
    const data = pending;
    close();
    await onUpdatePatient(releaseBedForFilling(bed, {
      name: data.name,
      birthDate: data.birthDate,
      age: ageFrom(data.birthDate),
      medicalRecordNumber: data.medicalRecordNumber,
      medicalHistory: data.medicalHistory,
      admissionDate: new Date().toISOString().slice(0, 16).replace("T", " "),
      patientCategory: bed.patientCategory,
    }));
    if (data.smartAdmission) window.setTimeout(() => window.dispatchEvent(new CustomEvent(SMART_ADMISSION_EVENT, { detail: { patientId: bed.id } })), 350);
  };

  return (
    <GlassSidePanel
      open={!!pending}
      onOpenChange={(open) => { if (!open) close(); }}
      icon={BedDouble}
      title="Escolha o leito"
      description={pending ? `${pending.name} · leitos vagos do setor aberto` : undefined}
    >
      <GlassPanel className="flex-1">
        {vacant.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">Não há leito vago neste setor. Libere um leito ou troque de setor e busque o paciente de novo.</p>
        ) : (
          <ul className="divide-y divide-border/50">
            {vacant.map((bed) => (
              <li key={bed.id}>
                <button type="button" onClick={() => void allocate(bed)} className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-primary/[0.05]">
                  <span className="rounded-md bg-primary/10 px-2 py-0.5 text-sm font-bold text-primary">{bed.bedNumber}</span>
                  <span className="text-xs text-muted-foreground">{subsectorName(currentDepartment, bed.sector) || "Leito vago"}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </GlassPanel>
    </GlassSidePanel>
  );
}
