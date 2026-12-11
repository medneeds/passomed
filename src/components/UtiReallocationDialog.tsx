import { useUtiUnits } from "@/hooks/useUtiUnits";
import { isInpatientDepartment, inpatientNoun, inpatientLongName, inpatientUnitLabel } from "@/utils/departments";
import { encodePsm } from "@/utils/psmValue";
import { useState, useEffect, useMemo } from "react";
import { isWithinFixedRange } from "@/utils/bedCapacityStore";
import { Patient } from "@/types/patient";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useHospital } from "@/contexts/HospitalContext";
import { useDepartment } from "@/contexts/DepartmentContext";
import { ArrowRightLeft, BedDouble, Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface UtiReallocationDialogProps {
  patient: Patient | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  currentUtiUnit?: string; // "UTI 1" or "UTI 2"
  allPatients?: Patient[]; // All patients to find empty beds
}

export function UtiReallocationDialog({
  patient,
  isOpen,
  onClose,
  onSuccess,
  currentUtiUnit = "UTI 1",
  allPatients = [],
}: UtiReallocationDialogProps) {
  const [targetUnit, setTargetUnit] = useState<string>("");
  const [targetBedId, setTargetBedId] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();
  const { currentState, currentHospital } = useHospital();
  const { currentDepartment } = useDepartment();
  const units = useUtiUnits();
  // Nome que a instituição dá à unidade (ex.: "UCI 1"), usado na tela e no histórico.
  const unitLabel = (unit: string) => units.find((item) => item.unit === unit)?.label ?? unit;

  // Reset form when dialog opens
  useEffect(() => {
    if (isOpen) {
      setTargetUnit("");
      setTargetBedId("");
    }
  }, [isOpen]);

  const toFirstIsoDate = (dates?: string[]) => {
    const date = dates?.[0];
    if (!date) return null;
    const parts = date.split('/');
    if (parts.length === 3) {
      const [day, month, year] = parts;
      const parsed = new Date(`${year}-${month}-${day}`);
      return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
    }
    const parsed = new Date(date);
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
  };

  // Get fixed empty beds for each unit
  // SAFEGUARD A: Strict vacancy filter — requires both is_vacant === true AND empty name
  // to prevent overwriting beds whose UI state is stale.
  const emptyBeds = useMemo(() => {
    const isStrictlyVacant = (p: Patient) =>
      p.isVacant === true && (!p.name || p.name.trim() === "");

    const filterBySector = (sector: string) =>
      allPatients.filter(p => {
        const isFixedBed = isWithinFixedRange(currentDepartment, sector, p.bedNumber);
        const isNotCurrentPatient = p.id !== patient?.id;
        return p.sector === sector && isFixedBed && isStrictlyVacant(p) && isNotCurrentPatient;
      }).sort((a, b) => {
        const numA = parseInt(a.bedNumber) || 0;
        const numB = parseInt(b.bedNumber) || 0;
        return numA - numB;
      });

    // Um grupo de leitos vagos por unidade ativa (até quatro).
    return Object.fromEntries(units.map((item) => [item.unit, filterBySector(item.sector)])) as Record<string, Patient[]>;
  }, [allPatients, patient?.id, currentDepartment, units]);

  // Get available beds for selected unit
  const availableBeds = targetUnit ? emptyBeds[targetUnit] || [] : [];

  // Get selected target bed patient record
  const targetBedPatient = useMemo(() => {
    return allPatients.find(p => p.id === targetBedId);
  }, [allPatients, targetBedId]);

  const handleSubmit = async () => {
    if (!patient || !targetBedPatient) return;

    if (!targetUnit) {
      toast({
        title: "Campo obrigatório",
        description: "Por favor, selecione a unidade de destino.",
        variant: "destructive",
      });
      return;
    }

    if (!targetBedId) {
      toast({
        title: "Campo obrigatório",
        description: "Por favor, selecione o leito de destino.",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);

    try {
      if (!currentHospital || !currentState) {
        throw new Error('Hospital unit and state must be selected');
      }

      const isSameUnit = targetUnit === currentUtiUnit;
      const originalBedNumber = patient.bedNumber;

      // SAFEGUARD B: Re-fetch destination from DB and verify it is still vacant
      // BEFORE overwriting. Aborts if another user filled the bed in the meantime.
      const { data: freshTarget, error: fetchError } = await supabase
        .from('patients')
        .select('id, name, is_vacant, bed_number, sector')
        .eq('id', targetBedPatient.id)
        .maybeSingle();

      if (fetchError) throw fetchError;

      if (!freshTarget) {
        toast({
          title: "Leito indisponível",
          description: "O leito de destino não foi encontrado. Recarregue e tente novamente.",
          variant: "destructive",
        });
        return;
      }

      const targetIsVacant =
        freshTarget.is_vacant === true &&
        (!freshTarget.name || freshTarget.name.trim() === "");

      if (!targetIsVacant) {
        toast({
          title: "Leito já ocupado",
          description: `O leito ${freshTarget.bed_number} foi ocupado por outro paciente. Selecione outro leito vago.`,
          variant: "destructive",
        });
        return;
      }

      // Step 1: Move patient data to the target bed (update target bed with patient data)
      const { error: targetError } = await supabase
        .from('patients')
        .update({
          name: patient.name,
          age: patient.age?.toString() || null,
          diagnoses: patient.diagnoses?.join('\n') || null,
          medical_history: patient.medicalHistory?.join('\n') || null,
          relevant_exams: patient.relevantExams?.join('\n') || null,
          pendencies: patient.pendencies?.join('\n') || null,
          schedule: patient.schedule?.join('\n') || null,
          admission_history: patient.admissionHistory || null,
          admission_date: patient.admissionDate || null,
          highlighted_diagnoses: patient.highlightedDiagnoses || null,
          highlighted_medical_history: patient.highlightedMedicalHistory || null,
          highlighted_pendencies: patient.highlightedPendencies || null,
          highlighted_conducts: patient.highlightedConducts || null,
          uti_admission_date: toFirstIsoDate(patient.utiAdmissionDate),
          uti_discharge_prediction: patient.utiDischargePrediction?.join('\n') || null,
          uti_allergies: patient.utiAllergies?.join('\n') || null,
          uti_diet: patient.utiDiet?.join('\n') || null,
          uti_admission_reason: patient.utiAdmissionReason?.join('\n') || null,
          uti_current_status: patient.utiCurrentStatus?.join('\n') || null,
          uti_devices: patient.utiDevices?.join('\n') || null,
          uti_cultures_antibiotics: patient.utiCulturesAntibiotics?.join('\n') || null,
          uti_specialties: patient.utiSpecialties?.join('\n') || null,
          uti_origin_sector: patient.utiOriginSector?.join('\n') || null,
          uti_daily_conducts: patient.utiDailyConducts?.join('\n') || null,
          clinical_status: patient.clinicalStatus || null,
          psm_status: encodePsm(patient),
          is_vacant: false,
          bed_status: 'available',
          updated_at: new Date().toISOString(),
        })
        .eq('id', targetBedPatient.id)
        .eq('is_vacant', true); // Extra guard: only update if still vacant

      if (targetError) throw targetError;

      // Step 2: Clear the original bed (make it empty)
      const { error: sourceError } = await supabase
        .from('patients')
        .update({
          name: '',
          age: null,
          diagnoses: null,
          medical_history: null,
          relevant_exams: null,
          pendencies: null,
          schedule: null,
          admission_history: null,
          admission_date: null,
          highlighted_diagnoses: null,
          highlighted_medical_history: null,
          highlighted_pendencies: null,
          highlighted_conducts: null,
          uti_admission_date: null,
          uti_discharge_prediction: null,
          uti_allergies: null,
          uti_diet: null,
          uti_admission_reason: null,
          uti_current_status: null,
          uti_devices: null,
          uti_cultures_antibiotics: null,
          uti_specialties: null,
          uti_origin_sector: null,
          uti_daily_conducts: null,
          clinical_status: null,
          psm_status: null,
          is_vacant: true,
          bed_status: 'available',
          updated_at: new Date().toISOString(),
        })
        .eq('id', patient.id);

      if (sourceError) throw sourceError;

      // Register movement
      // SAFEGUARD D: Always REALOCAÇÃO for UTI-internal moves (UTI 1 ↔ UTI 2 stays inside the UTI department).
      const { data: { user } } = await supabase.auth.getUser();
      
      await supabase
        .from('patient_movements')
        .insert({
          patient_name: patient.name,
          patient_bed: originalBedNumber,
          patient_sector: patient.sector,
          movement_type: 'REALOCAÇÃO',
          destination: `${unitLabel(targetUnit)} - Leito ${targetBedPatient.bedNumber}`,
          notes: `Realocação de ${unitLabel(currentUtiUnit)} Leito ${originalBedNumber} para ${unitLabel(targetUnit)} Leito ${targetBedPatient.bedNumber}`,
          created_by: user?.id,
          patient_snapshot: patient as any,
          department: currentDepartment,
          state_id: currentState.id,
          hospital_unit_id: currentHospital.id,
        });

      toast({
        title: "Paciente realocado",
        description: isSameUnit 
          ? `${patient.name} realocado para o leito ${targetBedPatient.bedNumber}.`
          : `${patient.name} realocado para ${unitLabel(targetUnit)}, leito ${targetBedPatient.bedNumber}.`,
      });

      onSuccess?.();
      handleClose();
    } catch (error) {
      console.error('Error reallocating patient:', error);
      toast({
        title: "Erro ao realocar paciente",
        description: "Não foi possível realocar o paciente. Tente novamente.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    setTargetUnit("");
    setTargetBedId("");
    onClose();
  };

  if (!patient) return null;

  const totalEmptyBeds = units.reduce((sum, item) => sum + (emptyBeds[item.unit]?.length ?? 0), 0);

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <div className="flex items-center gap-3 mb-2">
            <ArrowRightLeft className="h-6 w-6 text-blue-600" />
            <DialogTitle className="text-xl">Realocar Paciente</DialogTitle>
          </div>
          <DialogDescription>
            Selecione um leito vazio disponível para realocar o paciente
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Current patient info */}
          <div className="space-y-2">
            <Label className="text-sm font-medium">Paciente</Label>
            <div className="p-3 bg-muted rounded-lg">
              <p className="font-medium">{patient.name}</p>
              <p className="text-sm text-muted-foreground">
                {unitLabel(currentUtiUnit)} • Leito: {patient.bedNumber}
              </p>
            </div>
          </div>

          {/* Unit selection */}
          <div className="space-y-2">
            <Label htmlFor="targetUnit">Unidade de Destino *</Label>
            <Select value={targetUnit} onValueChange={(value) => {
              setTargetUnit(value);
              setTargetBedId(""); // Reset bed selection when unit changes
            }}>
              <SelectTrigger id="targetUnit">
                <SelectValue placeholder="Selecione a unidade" />
              </SelectTrigger>
              <SelectContent>
                {units.map((item) => (
                  <SelectItem key={item.unit} value={item.unit}>
                    <div className="flex items-center gap-2">
                      <BedDouble className={`h-4 w-4 ${item.variant === "blue" ? "text-blue-500" : "text-amber-500"}`} />
                      <span>{item.label}</span>
                      <Badge variant="secondary" className="ml-2 text-xs">
                        {emptyBeds[item.unit]?.length ?? 0} vago(s)
                      </Badge>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Bed selection - only show empty beds */}
          {targetUnit && (
            <div className="space-y-2">
              <Label htmlFor="targetBed">Leito de Destino *</Label>
              {availableBeds.length > 0 ? (
                <Select value={targetBedId} onValueChange={setTargetBedId}>
                  <SelectTrigger id="targetBed">
                    <SelectValue placeholder="Selecione o leito vago" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableBeds.map((bed) => (
                      <SelectItem key={bed.id} value={bed.id}>
                        <div className="flex items-center gap-2">
                          <Check className="h-4 w-4 text-green-500" />
                          <span>Leito {bed.bedNumber}</span>
                          <Badge variant="outline" className="ml-2 text-xs text-green-600 border-green-300">
                            Disponível
                          </Badge>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg">
                  <p className="text-sm text-amber-700 dark:text-amber-400">
                    Não há leitos vagos disponíveis em {unitLabel(targetUnit)}.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Summary of selection */}
          {targetBedPatient && (
            <div className="p-3 bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800 rounded-lg">
              <p className="text-sm text-green-700 dark:text-green-400">
                <strong>{patient.name}</strong> será realocado para{' '}
                <strong>{unitLabel(targetUnit)} - Leito {targetBedPatient.bedNumber}</strong>
              </p>
            </div>
          )}

          {totalEmptyBeds === 0 && (
            <div className="p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-lg">
              <p className="text-sm text-red-700 dark:text-red-400">
                Não há leitos vagos disponíveis em nenhuma unidade de {inpatientNoun(currentDepartment)}.
              </p>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleClose} disabled={isSubmitting}>
            Cancelar
          </Button>
          <Button 
            onClick={handleSubmit} 
            disabled={isSubmitting || !targetBedId || availableBeds.length === 0}
          >
            {isSubmitting ? "Realocando..." : "Confirmar Realocação"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
