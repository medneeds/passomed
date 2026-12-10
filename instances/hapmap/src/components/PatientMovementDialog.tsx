import { useState, useEffect } from "react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import { TrendingUp, Skull, ArrowLeftRight } from "lucide-react";
import { withBankFlag } from "@/utils/patientBank";
import { useQueryClient } from "@tanstack/react-query";
import { isPalliativePatient } from "@/utils/palliative";
import { usePalliativeFarewell } from "@/contexts/PalliativeFarewellContext";

interface PatientMovementDialogProps {
  patient: Patient | null;
  movementType: "ALTA" | "ÓBITO" | "TRANSFERÊNCIA" | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void | Promise<void>;
  /** Renderiza só o formulário (sem janela), para uso dentro do painel lateral de movimentação. */
  embedded?: boolean;
  /**
   * Variante do registro dentro do painel:
   * - internal: destino fixo (setor do hospital) em `presetDestination`
   * - external: pede o hospital/serviço de destino
   * - evasion: saída por evasão (gravada como ALTA com destino "EVASÃO", pois o banco só aceita os três tipos)
   */
  mode?: "internal" | "external" | "evasion";
  presetDestination?: string;
}

const movementConfig = {
  ALTA: {
    title: "Registrar Alta",
    description: "Registre a alta do paciente do serviço de emergência",
    icon: TrendingUp,
    color: "text-green-600",
    showDestination: false,
  },
  ÓBITO: {
    title: "Registrar Óbito",
    description: "Registre o óbito do paciente",
    icon: Skull,
    color: "text-red-600",
    showDestination: false,
  },
  TRANSFERÊNCIA: {
    title: "Registrar Transferência",
    description: "Registre a transferência do paciente para outro setor",
    icon: ArrowLeftRight,
    color: "text-blue-600",
    showDestination: true,
  },
};

const transferDestinations = [
  "UTI",
  "UTI NEONATAL",
  "UTI PEDIÁTRICA",
  "ENFERMARIA",
  "ENFERMARIA PEDIÁTRICA",
  "HEMODINÂMICA",
  "CENTRO CIRÚRGICO",
  "INSTITUTO VOLTA VIDA (IVV)",
  "PSIQUIATRIA (INSTITUTO VOLTA VIDA)",
  "OUTRO HOSPITAL",
];

export function PatientMovementDialog({
  patient,
  movementType,
  isOpen,
  onClose,
  onSuccess,
  embedded = false,
  mode,
  presetDestination,
}: PatientMovementDialogProps) {
  const [destination, setDestination] = useState("");
  const [customDestination, setCustomDestination] = useState("");
  const [notes, setNotes] = useState("");
  const [responsibleDoctor, setResponsibleDoctor] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [doctors, setDoctors] = useState<{ id: string; full_name: string }[]>([]);
  const { toast } = useToast();
  const { triggerFarewell } = usePalliativeFarewell();
  const { currentState, currentHospital } = useHospital();

  useEffect(() => {
    if (isOpen) {
      const fetchDoctors = async () => {
        const { data } = await supabase
          .from('profiles')
          .select('id, full_name')
          .not('full_name', 'is', null)
          .order('full_name');
        if (data) {
          setDoctors(data.filter(d => d.full_name && d.full_name.trim() !== ''));
        }
      };
      fetchDoctors();
    }
  }, [isOpen]);

  // Saída do hospital (alta, evasão ou transferência externa): o médico decide se mantém o paciente no banco.
  const asksBank = movementType === "ALTA" || (movementType === "TRANSFERÊNCIA" && mode !== "internal");
  const [keepInBank, setKeepInBank] = useState<boolean | null>(null);
  const queryClient = useQueryClient();
  useEffect(() => { if (isOpen) setKeepInBank(null); }, [isOpen, patient?.id, movementType, mode]);
  const config = movementType ? movementConfig[movementType] : null;
  const Icon = config?.icon;

  const handleSubmit = async () => {
    if (!patient || !movementType) return;

    if (mode === "external" && !customDestination.trim()) {
      toast({ title: "Campo obrigatório", description: "Informe o hospital ou serviço de destino.", variant: "destructive" });
      return;
    }
    if (!mode && movementType === "TRANSFERÊNCIA" && !destination && !customDestination) {
      toast({
        title: "Campo obrigatório",
        description: "Por favor, selecione ou especifique o destino da transferência.",
        variant: "destructive",
      });
      return;
    }

    if (asksBank && keepInBank === null) {
      toast({ title: "Falta uma decisão", description: "Informe se o paciente fica no banco de pacientes.", variant: "destructive" });
      return;
    }

    setIsSubmitting(true);

    try {
      if (!currentHospital || !currentState) {
        throw new Error('Hospital unit and state must be selected');
      }

      const { data: { user } } = await supabase.auth.getUser();
      
      const finalDestination =
        mode === "external" ? `OUTRO HOSPITAL: ${customDestination.trim()}`
        : mode === "evasion" ? "EVASÃO"
        : mode === "internal" ? (presetDestination || customDestination.trim())
        : destination === "OUTRO" ? customDestination : destination;

      // Get patient's department from the patient object
      const patientDepartment = (patient as any).department || 'URGÊNCIA E EMERGÊNCIA ADULTO';

      const { data: movementData, error } = await supabase
        .from('patient_movements')
        .insert({
          patient_name: patient.name,
          patient_bed: patient.bedNumber,
          patient_sector: patient.sector,
          movement_type: movementType,
          destination: finalDestination || null,
          notes: notes || null,
          responsible_doctor: responsibleDoctor || null,
          created_by: user?.id,
          patient_snapshot: withBankFlag(patient, asksBank && keepInBank === true) as any,
          department: patientDepartment,
          state_id: currentState.id,
          hospital_unit_id: currentHospital.id,
        })
        .select()
        .single();

      if (error) throw error;

      toast({
        title: mode === "evasion" ? "Evasão registrada" : `${config?.title} realizado com sucesso`,
        description: asksBank && keepInBank ? "Registrado no histórico e mantido no banco de pacientes." : `${movementType.toLowerCase()} registrado(a) no histórico.`,
      });
      if (asksBank && keepInBank) void queryClient.invalidateQueries({ queryKey: ["patient-bank"] });

      // 1) Trigger the palliative farewell overlay FIRST, while we still hold
      //    the patient reference and BEFORE onSuccess unmounts the card.
      //    The overlay lives in the global provider, so it survives unmount.
      const isPalliative = isPalliativePatient(patient as any);
      const isPalliativeByPendency = isPalliative;
      const shouldTriggerFarewell = movementType === 'ÓBITO' && (isPalliative || isPalliativeByPendency);
      console.log('[FAREWELL] death movement saved', {
        patientName: patient.name,
        bed: patient.bedNumber,
        sector: patient.sector,
        movementType,
        clinicalStatus: (patient as any).clinicalStatus,
        isPalliative,
        isPalliativeByPendency,
        willTriggerOverlay: shouldTriggerFarewell,
        movementId: movementData?.id ?? null,
        timestamp: new Date().toISOString(),
      });
      if (shouldTriggerFarewell) {
        console.log('[FAREWELL] calling triggerFarewell()', { patientName: patient.name });
        try {
          triggerFarewell(patient.name);
        } catch (e) {
          console.error('[FAREWELL] triggerFarewell threw', e);
        }
      }

      // 2) Create the post-death review record (best-effort — must not block
      //    the rest of the flow if the table/policy fails for any reason).
      //    SKIP for non-UTI departments (Urgência/Emergência): bed is released
      //    immediately without post-death audit checklist.
      if (movementType === "ÓBITO" && patientDepartment === "UTI") {
        try {
          const { data: existingReview, error: lookupError } = await supabase
            .from('death_reviews' as any)
            .select('id')
            .eq('state_id', currentState.id)
            .eq('hospital_unit_id', currentHospital.id)
            .eq('department', patientDepartment)
            .eq('patient_bed', patient.bedNumber)
            .is('completed_at', null)
            .maybeSingle();

          if (lookupError) {
            console.error('[DEATH_REVIEW] lookup failed before insert (non-blocking)', lookupError);
          } else if ((existingReview as any)?.id) {
            console.log('[DEATH_REVIEW] pending review already exists — skipping duplicate insert', {
              reviewId: (existingReview as any).id,
              bed: patient.bedNumber,
            });
          } else {
            const { error: reviewError } = await supabase
              .from('death_reviews' as any)
            .insert({
              patient_movement_id: movementData?.id ?? null,
              patient_name: patient.name,
              patient_bed: patient.bedNumber,
              patient_sector: patient.sector,
              department: patientDepartment,
              state_id: currentState.id,
              hospital_unit_id: currentHospital.id,
              created_by: user?.id,
            });
            if (reviewError) {
              console.error('[DEATH_REVIEW] insert failed (non-blocking)', reviewError);
            }
          }
        } catch (e) {
          console.error('[DEATH_REVIEW] insert threw (non-blocking)', e);
        }
      }

      // 3) Notify parent + close dialog. Keep the parent cleanup asynchronous
      //    so the dialog can close before an emergency card is deleted/unmounted.
      const successResult = onSuccess?.();
      handleClose();
      if (successResult && typeof (successResult as Promise<void>).catch === "function") {
        void (successResult as Promise<void>).catch((e) => {
          console.error('[MOVEMENT] post-success cleanup failed', e);
        });
      }
    } catch (error) {
      console.error('Error creating movement:', error);
      toast({
        title: "Erro ao registrar movimentação",
        description: "Não foi possível registrar a movimentação. Tente novamente.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    setDestination("");
    setCustomDestination("");
    setNotes("");
    setResponsibleDoctor("");
    onClose();
  };

  if (!config || !patient) return null;

  if (embedded) {
    const FIELD = "w-full rounded-lg border border-border/60 bg-background px-2.5 text-sm outline-none transition-colors focus:border-[hsl(var(--mv-tone,var(--primary))/0.6)] focus:ring-2 focus:ring-[hsl(var(--mv-tone,var(--primary))/0.15)]";
    const LABEL = "mb-1 block text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground";
    return (
      <div className="space-y-4">
        {mode === "internal" && presetDestination && (
          <div><span className={LABEL}>Destino</span><p className="rounded-lg bg-[hsl(var(--mv-tone,var(--primary))/0.08)] px-3 py-2 text-sm font-semibold text-foreground">{presetDestination}</p></div>
        )}
        {mode === "internal" && !presetDestination && (
          <label className="block"><span className={LABEL}>Setor de destino *</span>
            <input className={`${FIELD} h-9`} value={customDestination} onChange={(e) => setCustomDestination(e.target.value.toUpperCase())} placeholder="Nome do setor" />
          </label>
        )}
        {mode === "external" && (
          <label className="block"><span className={LABEL}>Hospital ou serviço de destino *</span>
            <input className={`${FIELD} h-9`} value={customDestination} onChange={(e) => setCustomDestination(e.target.value.toUpperCase())} placeholder="Para onde o paciente vai" />
          </label>
        )}
        <label className="block"><span className={LABEL}>Médico responsável</span>
          <select className={`${FIELD} h-9`} value={responsibleDoctor} onChange={(e) => setResponsibleDoctor(e.target.value)}>
            <option value="">Opcional</option>
            {doctors.map((doctor) => <option key={doctor.id} value={doctor.full_name!}>{doctor.full_name!.toUpperCase()}</option>)}
          </select>
        </label>
        <label className="block"><span className={LABEL}>Observações</span>
          <textarea className={`${FIELD} notes-scroll h-28 resize-y py-2`} value={notes} onChange={(e) => setNotes(e.target.value.toUpperCase())} placeholder="Opcional" />
        </label>
{asksBank && (
          <div>
            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">Manter no banco de pacientes? *</span>
            <div role="radiogroup" aria-label="Manter no banco de pacientes" className="grid grid-cols-2 gap-2">
              {([[true, "Sim, manter", "Fica na busca de pacientes, com o histórico"], [false, "Não", "Vai só para o histórico de movimentações"]] as const).map(([value, label, hint]) => (
                <button
                  key={label}
                  type="button"
                  role="radio"
                  aria-checked={keepInBank === value}
                  onClick={() => setKeepInBank(value)}
                  className={`rounded-xl border px-3 py-2 text-left transition-all duration-200 ${keepInBank === value ? "border-primary/60 bg-primary/10 shadow-sm" : "border-border/60 hover:border-primary/35 hover:bg-primary/[0.04]"}`}
                >
                  <span className="block text-sm font-semibold text-foreground">{label}</span>
                  <span className="block text-[11px] leading-snug text-muted-foreground">{hint}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="flex items-center justify-end gap-2 pt-1">
          <button type="button" onClick={handleClose} disabled={isSubmitting} className="h-9 rounded-lg px-3 text-sm font-medium text-muted-foreground hover:bg-muted disabled:opacity-50">Voltar</button>
          <button type="button" onClick={handleSubmit} disabled={isSubmitting || (mode === "internal" && !presetDestination && !customDestination.trim())} className="h-9 rounded-lg bg-[hsl(var(--mv-tone,var(--primary)))] px-4 text-sm font-semibold text-white shadow-sm transition-all hover:brightness-110 disabled:opacity-50">
            {isSubmitting ? "Registrando…" : "Confirmar"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <div className="flex items-center gap-3 mb-2">
            {Icon && <Icon className={`h-6 w-6 ${config.color}`} />}
            <DialogTitle className="text-xl">{config.title}</DialogTitle>
          </div>
          <DialogDescription>{config.description}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label className="text-sm font-medium">Paciente</Label>
            <div className="p-3 bg-muted rounded-lg">
              <p className="font-medium">{patient.name}</p>
              <p className="text-sm text-muted-foreground">
                Leito: {patient.bedNumber} • Setor: {patient.sector}
              </p>
            </div>
          </div>

          {config.showDestination && (
            <div className="space-y-2">
              <Label htmlFor="destination">Destino da Transferência *</Label>
              <Select value={destination} onValueChange={setDestination}>
                <SelectTrigger id="destination">
                  <SelectValue placeholder="Selecione o destino" />
                </SelectTrigger>
                <SelectContent>
                  {transferDestinations.map((dest) => (
                    <SelectItem key={dest} value={dest}>
                      {dest}
                    </SelectItem>
                  ))}
                  <SelectItem value="OUTRO">OUTRO (especificar)</SelectItem>
                </SelectContent>
              </Select>
              {destination === "OUTRO" && (
                <Input
                  placeholder="Especifique o destino"
                  value={customDestination}
                  onChange={(e) => setCustomDestination(e.target.value.toUpperCase())}
                  className="mt-2"
                />
              )}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="responsibleDoctor">Médico Responsável</Label>
            <Select value={responsibleDoctor} onValueChange={setResponsibleDoctor}>
              <SelectTrigger id="responsibleDoctor">
                <SelectValue placeholder="Selecione o médico responsável (opcional)" />
              </SelectTrigger>
              <SelectContent>
                {doctors.map((doctor) => (
                  <SelectItem key={doctor.id} value={doctor.full_name!}>
                    {doctor.full_name!.toUpperCase()}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Observações</Label>
            <Textarea
              id="notes"
              placeholder="Adicione observações sobre esta movimentação (opcional)"
              value={notes}
              onChange={(e) => setNotes(e.target.value.toUpperCase())}
              rows={4}
              className="resize-none"
            />
          </div>
          {asksBank && (
            <div>
              <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">Manter no banco de pacientes? *</span>
              <div role="radiogroup" aria-label="Manter no banco de pacientes" className="grid grid-cols-2 gap-2">
                {([[true, "Sim, manter", "Fica na busca de pacientes, com o histórico"], [false, "Não", "Vai só para o histórico de movimentações"]] as const).map(([value, label, hint]) => (
                  <button
                    key={label}
                    type="button"
                    role="radio"
                    aria-checked={keepInBank === value}
                    onClick={() => setKeepInBank(value)}
                    className={`rounded-xl border px-3 py-2 text-left transition-all duration-200 ${keepInBank === value ? "border-primary/60 bg-primary/10 shadow-sm" : "border-border/60 hover:border-primary/35 hover:bg-primary/[0.04]"}`}
                  >
                    <span className="block text-sm font-semibold text-foreground">{label}</span>
                    <span className="block text-[11px] leading-snug text-muted-foreground">{hint}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
          </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleClose} disabled={isSubmitting}>
            Cancelar
          </Button>
          <Button onClick={handleSubmit} disabled={isSubmitting}>
            {isSubmitting ? "Registrando..." : "Confirmar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
