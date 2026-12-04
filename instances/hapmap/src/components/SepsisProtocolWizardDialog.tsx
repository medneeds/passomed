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
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { toast as popupToast } from "sonner";
import { useHospital } from "@/contexts/HospitalContext";
import { useAuth } from "@/contexts/AuthContext";
import { Activity, ArrowLeft, ArrowRight, Check, ChevronRight, Clock, FileText, Loader2, AlertTriangle, CheckCircle2, Stethoscope, Trash2 } from "lucide-react";
import { localPartsToTimestamp, timestampToLocalParts } from "@/utils/sepsisFicha";
import { printSepsisFicha, type SepsisFichaProgress } from "@/utils/sepsisFichaPrint";
import { DeleteSepsisProtocolDialog } from "./DeleteSepsisProtocolDialog";
import { cn } from "@/lib/utils";

interface SepsisProtocolWizardDialogProps {
  patient: Patient | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  existingProtocolId?: string | null;
}

const STEPS = [
  { key: "identification", label: "IDENTIFICAÇÃO" },
  { key: "sirs", label: "CRITÉRIOS SIRS" },
  { key: "dysfunction", label: "DISFUNÇÕES" },
  { key: "focus", label: "FOCO INFECCIOSO" },
  { key: "treatment", label: "TRATAMENTO" },
  { key: "outcome", label: "DESFECHO" },
] as const;

type StepKey = typeof STEPS[number]["key"];

/** Uma linha de orientação por etapa, mostrada no cabeçalho da janela. */
const STEP_HELP: Record<StepKey, string> = {
  identification: "Confira os dados do paciente.",
  sirs: "Marque os critérios de resposta inflamatória presentes na avaliação.",
  dysfunction: "Marque as disfunções orgânicas identificadas.",
  focus: "Informe se há suspeita de infecção e o foco provável.",
  treatment: "Registre as medidas do tratamento e os horários em que foram feitas.",
  outcome: "Registre o desfecho para encerrar o protocolo.",
};

interface FormData {
  patient_name: string;
  birth_date: string;
  attendance_number: string;
  hospital: string;
  responsible_name: string;
  opening_date: string;
  opening_time: string;
  patient_weight: string;
  // SIRS
  sirs_temp_high: boolean;
  sirs_temp_low: boolean;
  sirs_heart_rate: boolean;
  sirs_respiratory_rate: boolean;
  sirs_leukocytosis: boolean;
  sirs_leukopenia: boolean;
  sirs_young_cells: boolean;
  // Dysfunction
  has_organic_dysfunction: boolean | null;
  dysfunction_hypotension: boolean;
  dysfunction_oliguria: boolean;
  dysfunction_pao2: boolean;
  dysfunction_platelets: boolean;
  dysfunction_acidosis: boolean;
  dysfunction_consciousness: boolean;
  dysfunction_bilirubin: boolean;
  dysfunction_excluded_day: string;
  dysfunction_excluded_hour: string;
  // Infection
  has_infection: boolean | null;
  focus_pulmonary: boolean;
  focus_urinary: boolean;
  focus_abdominal: boolean;
  focus_skin: boolean;
  focus_neurological: boolean;
  focus_other: string;
  infection_excluded_day: string;
  infection_excluded_hour: string;
  // Treatment
  medical_evaluation_date: string;
  medical_evaluation_time: string;
  blood_culture_date: string;
  blood_culture_time: string;
  lactate_date: string;
  lactate_time: string;
  lactate_result: string;
  lactate_result_date: string;
  lactate_result_time: string;
  second_lactate_date: string;
  second_lactate_time: string;
  second_lactate_result: string;
  second_lactate_result_date: string;
  second_lactate_result_time: string;
  antibiotic_prescription_date: string;
  antibiotic_prescription_time: string;
  antibiotic_administration_date: string;
  antibiotic_administration_time: string;
  antibiotic_names: string;
  volume_administered: string;
  fluid_date: string;
  fluid_time: string;
  fluid_solution: string;
  // Outcome
  destination: string;
  destination_hospital: string;
  destination_date: string;
  destination_time: string;
  outcome: string;
  outcome_date: string;
  outcome_time: string;
  notes: string;
}

const initialFormData: FormData = {
  patient_name: "",
  birth_date: "",
  attendance_number: "",
  hospital: "",
  responsible_name: "",
  opening_date: new Date().toISOString().split("T")[0],
  opening_time: new Date().toTimeString().slice(0, 5),
  patient_weight: "",
  sirs_temp_high: false,
  sirs_temp_low: false,
  sirs_heart_rate: false,
  sirs_respiratory_rate: false,
  sirs_leukocytosis: false,
  sirs_leukopenia: false,
  sirs_young_cells: false,
  has_organic_dysfunction: null,
  dysfunction_hypotension: false,
  dysfunction_oliguria: false,
  dysfunction_pao2: false,
  dysfunction_platelets: false,
  dysfunction_acidosis: false,
  dysfunction_consciousness: false,
  dysfunction_bilirubin: false,
  dysfunction_excluded_day: "",
  dysfunction_excluded_hour: "",
  has_infection: null,
  focus_pulmonary: false,
  focus_urinary: false,
  focus_abdominal: false,
  focus_skin: false,
  focus_neurological: false,
  focus_other: "",
  infection_excluded_day: "",
  infection_excluded_hour: "",
  medical_evaluation_date: "",
  medical_evaluation_time: "",
  blood_culture_date: "",
  blood_culture_time: "",
  lactate_date: "",
  lactate_time: "",
  lactate_result: "",
  lactate_result_date: "",
  lactate_result_time: "",
  second_lactate_date: "",
  second_lactate_time: "",
  second_lactate_result: "",
  second_lactate_result_date: "",
  second_lactate_result_time: "",
  antibiotic_prescription_date: "",
  antibiotic_prescription_time: "",
  antibiotic_administration_date: "",
  antibiotic_administration_time: "",
  antibiotic_names: "",
  volume_administered: "",
  fluid_date: "",
  fluid_time: "",
  fluid_solution: "",
  destination: "",
  destination_hospital: "",
  destination_date: "",
  destination_time: "",
  outcome: "",
  outcome_date: "",
  outcome_time: "",
  notes: "",
};

const FICHA_STEPS = ["Frente · identificação e critérios", "Verso · gerenciamento do protocolo"];

/** Overlay shown while the original form is filled and turned into its print pages. */
function SepsisFichaGeneratingOverlay({ progress }: { progress: SepsisFichaProgress }) {
  const total = FICHA_STEPS.length;
  const pct = Math.round(((progress.finished ? total : progress.index + 0.5) / total) * 100);
  return (
    <div
      className="absolute inset-0 z-20 flex items-center justify-center rounded-[inherit] bg-background/90 backdrop-blur-sm motion-safe:animate-in motion-safe:fade-in-0"
      role="status"
      aria-live="polite"
    >
      <div className="w-full max-w-xs space-y-5 px-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="relative h-16 w-16">
            {!progress.finished && <span className="absolute inset-0 rounded-full bg-critical/15 motion-safe:animate-ping [animation-duration:1.8s]" />}
            <span
              className={cn(
                "relative flex h-16 w-16 items-center justify-center rounded-full ring-1 transition-colors duration-300",
                progress.finished ? "bg-critical text-critical-foreground ring-critical" : "bg-critical/10 text-critical ring-critical/30"
              )}
            >
              {progress.finished ? <Check className="h-7 w-7 motion-safe:animate-in motion-safe:zoom-in-50" /> : <Activity className="h-7 w-7 motion-safe:animate-pulse" />}
            </span>
          </div>
          <div className="space-y-0.5">
            <p className="text-sm font-semibold">{progress.finished ? "Ficha pronta" : "Gerando ficha do protocolo"}</p>
            <p className="min-h-[1rem] text-xs text-muted-foreground">
              {progress.finished ? "Abrindo a janela de impressão…" : `${progress.index + 1} de ${total} · ${FICHA_STEPS[progress.index]?.split(" · ")[0]}`}
            </p>
          </div>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-critical transition-[width] duration-500 ease-out" style={{ width: `${pct}%` }} />
        </div>
        <ul className="space-y-1.5">
          {FICHA_STEPS.map((label, i) => {
            const state = progress.finished || i < progress.index ? "done" : i === progress.index ? "active" : "pending";
            return (
              <li key={label} className={cn("flex items-center gap-2 text-xs transition-colors", state === "pending" ? "text-muted-foreground/70" : "text-foreground")}>
                <span className="flex h-4 w-4 shrink-0 items-center justify-center">
                  {state === "done" && <Check className="h-3.5 w-3.5 text-critical" />}
                  {state === "active" && <Loader2 className="h-3.5 w-3.5 animate-spin text-critical" />}
                  {state === "pending" && <span className="h-2 w-2 rounded-full border border-muted-foreground/50" />}
                </span>
                <span className={cn("truncate", state === "active" && "font-medium")}>{label}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

export function SepsisProtocolWizardDialog({
  patient,
  isOpen,
  onClose,
  onSuccess,
  existingProtocolId,
}: SepsisProtocolWizardDialogProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const [formData, setFormData] = useState<FormData>({ ...initialFormData });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [protocolId, setProtocolId] = useState<string | null>(existingProtocolId || null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [startTime, setStartTime] = useState<Date | null>(null);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [fichaProgress, setFichaProgress] = useState<SepsisFichaProgress | null>(null);
  const { toast } = useToast();
  const { currentHospital, currentState } = useHospital();
  const { user } = useAuth();

  // Initialize form with patient data
  useEffect(() => {
    if (isOpen && patient) {
      const br = (patient.birthDate || "").match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
      setFormData({
        ...initialFormData,
        patient_name: patient.name || "",
        birth_date: br ? `${br[3]}-${br[2]}-${br[1]}` : "",
        attendance_number: patient.attendanceNumber || "",
        hospital: (currentHospital?.name || "").toUpperCase(),
      });
      if (!existingProtocolId) {
        setCurrentStep(0);
        setProtocolId(null);
        setStartTime(null);
        setElapsedSeconds(0);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, patient, existingProtocolId]);

  // New protocol: the logged-in doctor opens the form
  useEffect(() => {
    if (!isOpen || existingProtocolId || !user) return;
    let active = true;
    supabase
      .from("profiles")
      .select("full_name")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        const name = (data?.full_name || "").trim().toUpperCase();
        if (active && name) setFormData((f) => (f.responsible_name ? f : { ...f, responsible_name: name }));
      });
    return () => {
      active = false;
    };
  }, [isOpen, existingProtocolId, user]);

  // Load existing protocol data
  useEffect(() => {
    if (isOpen && existingProtocolId) {
      const loadProtocol = async () => {
        const { data, error } = await supabase
          .from('sepsis_protocols')
          .select('*')
          .eq('id', existingProtocolId)
          .single();
        
        if (data && !error) {
          setProtocolId(data.id);
          setFormData({
            patient_name: data.patient_name || "",
            birth_date: data.birth_date || "",
            attendance_number: data.attendance_number || "",
            hospital: data.hospital || "",
            responsible_name: data.responsible_name || "",
            opening_date: data.opening_date || "",
            opening_time: data.opening_time || "",
            patient_weight: data.patient_weight?.toString() || "",
            sirs_temp_high: data.sirs_temp_high || false,
            sirs_temp_low: data.sirs_temp_low || false,
            sirs_heart_rate: data.sirs_heart_rate || false,
            sirs_respiratory_rate: data.sirs_respiratory_rate || false,
            sirs_leukocytosis: data.sirs_leukocytosis || false,
            sirs_leukopenia: data.sirs_leukopenia || false,
            sirs_young_cells: data.sirs_young_cells || false,
            has_organic_dysfunction: data.has_organic_dysfunction,
            dysfunction_hypotension: data.dysfunction_hypotension || false,
            dysfunction_oliguria: data.dysfunction_oliguria || false,
            dysfunction_pao2: data.dysfunction_pao2 || false,
            dysfunction_platelets: data.dysfunction_platelets || false,
            dysfunction_acidosis: data.dysfunction_acidosis || false,
            dysfunction_consciousness: data.dysfunction_consciousness || false,
            dysfunction_bilirubin: data.dysfunction_bilirubin || false,
            dysfunction_excluded_day: timestampToLocalParts(data.dysfunction_excluded_date).date,
            dysfunction_excluded_hour: timestampToLocalParts(data.dysfunction_excluded_date).time,
            has_infection: data.has_infection,
            focus_pulmonary: data.focus_pulmonary || false,
            focus_urinary: data.focus_urinary || false,
            focus_abdominal: data.focus_abdominal || false,
            focus_skin: data.focus_skin || false,
            focus_neurological: data.focus_neurological || false,
            focus_other: data.focus_other || "",
            infection_excluded_day: timestampToLocalParts(data.infection_excluded_date).date,
            infection_excluded_hour: timestampToLocalParts(data.infection_excluded_date).time,
            medical_evaluation_date: data.medical_evaluation_date || "",
            medical_evaluation_time: data.medical_evaluation_time || "",
            blood_culture_date: data.blood_culture_date || "",
            blood_culture_time: data.blood_culture_time || "",
            lactate_date: data.lactate_date || "",
            lactate_time: data.lactate_time || "",
            lactate_result: data.lactate_result || "",
            lactate_result_date: data.lactate_result_date || "",
            lactate_result_time: data.lactate_result_time || "",
            second_lactate_date: data.second_lactate_date || "",
            second_lactate_time: data.second_lactate_time || "",
            second_lactate_result: data.second_lactate_result || "",
            second_lactate_result_date: data.second_lactate_result_date || "",
            second_lactate_result_time: data.second_lactate_result_time || "",
            antibiotic_prescription_date: data.antibiotic_prescription_date || "",
            antibiotic_prescription_time: data.antibiotic_prescription_time || "",
            antibiotic_administration_date: (data as any).antibiotic_administration_date || "",
            antibiotic_administration_time: (data as any).antibiotic_administration_time || "",
            antibiotic_names: (data as any).antibiotic_names || "",
            volume_administered: data.volume_administered?.toString() || "",
            fluid_date: data.fluid_date || "",
            fluid_time: data.fluid_time || "",
            fluid_solution: data.fluid_solution || "",
            destination: data.destination || "",
            destination_hospital: data.destination_hospital || "",
            destination_date: data.destination_date || "",
            destination_time: data.destination_time || "",
            outcome: data.outcome || "",
            outcome_date: data.outcome_date || "",
            outcome_time: data.outcome_time || "",
            notes: data.notes || "",
          });
          // Set start time from protocol data
          if (data.opening_date && data.opening_time) {
            setStartTime(new Date(`${data.opening_date}T${data.opening_time}`));
          } else {
            setStartTime(new Date(data.created_at));
          }
        }
      };
      loadProtocol();
    }
  }, [isOpen, existingProtocolId]);

  // Timer
  useEffect(() => {
    if (!startTime || formData.outcome) return;
    const tick = () => {
      setElapsedSeconds(Math.max(0, Math.floor((Date.now() - startTime.getTime()) / 1000)));
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [startTime, formData.outcome]);

  const ONE_HOUR = 3600;
  const progressPercent = Math.min(100, (elapsedSeconds / ONE_HOUR) * 100);
  const isExpired = elapsedSeconds >= ONE_HOUR;

  const formatTimer = (s: number) => {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = Math.floor(s % 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  };

  const updateField = (field: keyof FormData, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };


  const showPendingPopup = (title: string, pendencies: string[]) => {
    popupToast.error(title, {
      description: (
        <div className="mt-2 space-y-1 text-xs leading-relaxed">
          {pendencies.slice(0, 6).map((item) => (
            <div key={item}>• {item}</div>
          ))}
          {pendencies.length > 6 && <div>• Mais {pendencies.length - 6} pendência(s)...</div>}
        </div>
      ),
      duration: 9000,
    });
  };

  // No field is mandatory; the only thing needed to save is an opened protocol.
  const getProtocolPendencies = () => {
    const pendencies: Array<{ step: number; message: string }> = [];
    if (!protocolId) pendencies.push({ step: 0, message: "Abra o protocolo antes de tentar finalizar." });
    return pendencies;
  };

  const exclusionData = () => ({
    dysfunction_excluded_date:
      formData.has_organic_dysfunction === false ? localPartsToTimestamp(formData.dysfunction_excluded_day, formData.dysfunction_excluded_hour) : null,
    infection_excluded_date:
      formData.has_infection === false ? localPartsToTimestamp(formData.infection_excluded_day, formData.infection_excluded_hour) : null,
  });

  const fichaTreatmentData = () => ({
    medical_evaluation_date: formData.medical_evaluation_date || null,
    medical_evaluation_time: formData.medical_evaluation_time || null,
    lactate_result: formData.lactate_result.trim().toUpperCase() || null,
    lactate_result_date: formData.lactate_result_date || null,
    lactate_result_time: formData.lactate_result_time || null,
    second_lactate_date: formData.second_lactate_date || null,
    second_lactate_time: formData.second_lactate_time || null,
    second_lactate_result: formData.second_lactate_result.trim().toUpperCase() || null,
    second_lactate_result_date: formData.second_lactate_result_date || null,
    second_lactate_result_time: formData.second_lactate_result_time || null,
    fluid_date: formData.fluid_date || null,
    fluid_time: formData.fluid_time || null,
    fluid_solution: formData.fluid_solution.trim().toUpperCase() || null,
  });

  const getFullProtocolUpdateData = (outcomeDate?: string, outcomeTime?: string) => ({
    patient_name: formData.patient_name?.trim().toUpperCase(),
    birth_date: formData.birth_date || null,
    attendance_number: formData.attendance_number || null,
    hospital: formData.hospital || null,
    responsible_name: formData.responsible_name || null,
    opening_date: formData.opening_date || null,
    opening_time: formData.opening_time || null,
    patient_weight: formData.patient_weight ? parseFloat(formData.patient_weight) : null,
    sirs_temp_high: formData.sirs_temp_high,
    sirs_temp_low: formData.sirs_temp_low,
    sirs_heart_rate: formData.sirs_heart_rate,
    sirs_respiratory_rate: formData.sirs_respiratory_rate,
    sirs_leukocytosis: formData.sirs_leukocytosis,
    sirs_leukopenia: formData.sirs_leukopenia,
    sirs_young_cells: formData.sirs_young_cells,
    has_organic_dysfunction: formData.has_organic_dysfunction,
    dysfunction_hypotension: formData.dysfunction_hypotension,
    dysfunction_oliguria: formData.dysfunction_oliguria,
    dysfunction_pao2: formData.dysfunction_pao2,
    dysfunction_platelets: formData.dysfunction_platelets,
    dysfunction_acidosis: formData.dysfunction_acidosis,
    dysfunction_consciousness: formData.dysfunction_consciousness,
    dysfunction_bilirubin: formData.dysfunction_bilirubin,
    has_infection: formData.has_infection,
    focus_pulmonary: formData.focus_pulmonary,
    focus_urinary: formData.focus_urinary,
    focus_abdominal: formData.focus_abdominal,
    focus_skin: formData.focus_skin,
    focus_neurological: formData.focus_neurological,
    focus_other: formData.focus_other || null,
    blood_culture_date: formData.blood_culture_date || null,
    blood_culture_time: formData.blood_culture_time || null,
    lactate_date: formData.lactate_date || null,
    lactate_time: formData.lactate_time || null,
    antibiotic_prescription_date: formData.antibiotic_prescription_date || null,
    antibiotic_prescription_time: formData.antibiotic_prescription_time || null,
    antibiotic_administration_date: formData.antibiotic_administration_date || null,
    antibiotic_administration_time: formData.antibiotic_administration_time || null,
    antibiotic_names: formData.antibiotic_names || null,
    volume_administered: formData.volume_administered ? parseFloat(formData.volume_administered) : null,
    destination: formData.destination || null,
    destination_date: formData.destination_date || null,
    destination_time: formData.destination_time || null,
    outcome: formData.outcome || null,
    outcome_date: outcomeDate || formData.outcome_date || null,
    outcome_time: outcomeTime || formData.outcome_time || null,
    notes: formData.notes || null,
    destination_hospital: formData.destination_hospital.trim().toUpperCase() || null,
    ...exclusionData(),
    ...fichaTreatmentData(),
  });

  const handleStartProtocol = async () => {
    if (isSubmitting) return;

    if (!patient) {
      toast({ title: "Erro", description: "Nenhum paciente selecionado.", variant: "destructive" });
      return;
    }
    if (!currentHospital || !currentState) {
      toast({ title: "Erro", description: "Hospital/Estado não configurado.", variant: "destructive" });
      return;
    }
    if (!user) {
      toast({ title: "Erro", description: "Sessão expirada. Faça login novamente.", variant: "destructive" });
      return;
    }

    setIsSubmitting(true);
    try {
      const now = new Date();
      const openingDate = formData.opening_date || now.toISOString().split("T")[0];
      const openingTime = formData.opening_time || now.toTimeString().slice(0, 5);
      const openingDateTime = new Date(`${openingDate}T${openingTime}`);

      const { data, error } = await supabase
        .from('sepsis_protocols')
        .insert({
          patient_id: patient.id,
          patient_name: formData.patient_name || patient.name,
          hospital_unit_id: currentHospital.id,
          state_id: currentState.id,
          created_by: user.id,
          opening_date: openingDate,
          opening_time: openingTime,
          birth_date: formData.birth_date || null,
          attendance_number: formData.attendance_number || null,
          hospital: formData.hospital || null,
          responsible_name: formData.responsible_name || null,
          patient_weight: formData.patient_weight ? parseFloat(formData.patient_weight) : null,
        })
        .select('id, created_at')
        .single();

      if (error) throw error;
      if (!data) throw new Error("Nenhum dado retornado");

      setProtocolId(data.id);
      setStartTime(openingDateTime);
      setCurrentStep(1);
      onSuccess?.();
      toast({ title: "Protocolo Sepse iniciado", description: "Golden Hour em andamento. Preencha as etapas." });
    } catch (err: any) {
      console.error('Erro ao iniciar protocolo sepse:', err);
      toast({ title: "Erro ao iniciar protocolo", description: err?.message || "Não foi possível iniciar o protocolo.", variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const saveCurrentStep = async () => {
    if (!protocolId) return;
    setIsSubmitting(true);
    try {
      const stepKey = STEPS[currentStep].key;
      let updateData: Record<string, any> = {};

      if (stepKey === "sirs") {
        updateData = {
          sirs_temp_high: formData.sirs_temp_high,
          sirs_temp_low: formData.sirs_temp_low,
          sirs_heart_rate: formData.sirs_heart_rate,
          sirs_respiratory_rate: formData.sirs_respiratory_rate,
          sirs_leukocytosis: formData.sirs_leukocytosis,
          sirs_leukopenia: formData.sirs_leukopenia,
          sirs_young_cells: formData.sirs_young_cells,
        };
      } else if (stepKey === "dysfunction") {
        updateData = {
          has_organic_dysfunction: formData.has_organic_dysfunction,
          dysfunction_hypotension: formData.dysfunction_hypotension,
          dysfunction_oliguria: formData.dysfunction_oliguria,
          dysfunction_pao2: formData.dysfunction_pao2,
          dysfunction_platelets: formData.dysfunction_platelets,
          dysfunction_acidosis: formData.dysfunction_acidosis,
          dysfunction_consciousness: formData.dysfunction_consciousness,
          dysfunction_bilirubin: formData.dysfunction_bilirubin,
          dysfunction_excluded_date: exclusionData().dysfunction_excluded_date,
        };
      } else if (stepKey === "focus") {
        updateData = {
          has_infection: formData.has_infection,
          focus_pulmonary: formData.focus_pulmonary,
          focus_urinary: formData.focus_urinary,
          focus_abdominal: formData.focus_abdominal,
          focus_skin: formData.focus_skin,
          focus_neurological: formData.focus_neurological,
          focus_other: formData.focus_other || null,
          infection_excluded_date: exclusionData().infection_excluded_date,
        };
      } else if (stepKey === "treatment") {
        updateData = {
          blood_culture_date: formData.blood_culture_date || null,
          blood_culture_time: formData.blood_culture_time || null,
          lactate_date: formData.lactate_date || null,
          lactate_time: formData.lactate_time || null,
          antibiotic_prescription_date: formData.antibiotic_prescription_date || null,
          antibiotic_prescription_time: formData.antibiotic_prescription_time || null,
          antibiotic_administration_date: formData.antibiotic_administration_date || null,
          antibiotic_administration_time: formData.antibiotic_administration_time || null,
          antibiotic_names: formData.antibiotic_names || null,
          volume_administered: formData.volume_administered ? parseFloat(formData.volume_administered) : null,
          patient_weight: formData.patient_weight ? parseFloat(formData.patient_weight) : null,
          ...fichaTreatmentData(),
        };
      } else if (stepKey === "outcome") {
        updateData = {
          destination: formData.destination || null,
          destination_date: formData.destination_date || null,
          destination_time: formData.destination_time || null,
          destination_hospital: formData.destination_hospital.trim().toUpperCase() || null,
          outcome: formData.outcome || null,
          outcome_date: formData.outcome_date || null,
          outcome_time: formData.outcome_time || null,
          notes: formData.notes || null,
        };
      }

      if (Object.keys(updateData).length > 0) {
        const { error } = await supabase
          .from('sepsis_protocols')
          .update(updateData)
          .eq('id', protocolId);
        if (error) throw error;
      }
    } catch (err) {
      console.error(err);
      toast({ title: "Erro ao salvar", description: "Tente novamente.", variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleNext = async () => {
    const validationError = validateCurrentStep();
    if (validationError) {
      toast({ title: "VALIDAÇÃO PENDENTE", description: validationError, variant: "destructive" });
      showPendingPopup("PENDÊNCIA NA ETAPA", [validationError]);
      return;
    }
    if (currentStep === 0 && !protocolId) {
      await handleStartProtocol();
      return;
    }
    await saveCurrentStep();
    if (currentStep < STEPS.length - 1) {
      setCurrentStep(prev => prev + 1);
    }
  };

  const handlePrev = () => {
    if (currentStep > 0) setCurrentStep(prev => prev - 1);
  };

  const handleFinalize = async () => {
    const pendencies = getProtocolPendencies();
    if (pendencies.length > 0) {
      const firstPendingStep = pendencies[0].step;
      setCurrentStep(firstPendingStep);
      showPendingPopup(
        `${pendencies.length} PENDÊNCIA(S) PARA ENCERRAR`,
        pendencies.map((item) => item.message),
      );
      return;
    }
    if (!protocolId) return;

    setIsSubmitting(true);
    try {
      // Without an outcome the protocol is saved as it is and stays open (nothing is mandatory).
      if (!formData.outcome) {
        const { error } = await supabase
          .from('sepsis_protocols')
          .update(getFullProtocolUpdateData())
          .eq('id', protocolId);
        if (error) throw error;
        toast({ title: "Protocolo Sepse salvo", description: "Sem desfecho informado, o protocolo continua em aberto." });
        onSuccess?.();
        onClose();
        return;
      }

      const now = new Date();
      const resolvedOutcomeDate = formData.outcome_date || now.toISOString().split("T")[0];
      const resolvedOutcomeTime = formData.outcome_time || now.toTimeString().slice(0, 5);
      const updateData = getFullProtocolUpdateData(resolvedOutcomeDate, resolvedOutcomeTime);

      const { data, error } = await supabase
        .from('sepsis_protocols')
        .update(updateData)
        .eq('id', protocolId)
        .select('id, outcome, outcome_date, outcome_time')
        .maybeSingle();

      if (error) throw error;
      if (!data?.outcome) {
        throw new Error("O protocolo não pôde ser encerrado. Atualize a página e tente novamente.");
      }


      setFormData(prev => ({
        ...prev,
        outcome_date: resolvedOutcomeDate,
        outcome_time: resolvedOutcomeTime,
      }));

      toast({ title: "Protocolo Sepse finalizado", description: "Protocolo registrado com sucesso." });
      popupToast.success("PROTOCOLO DE SEPSE ENCERRADO", {
        description: `Desfecho registrado: ${data.outcome}.`,
      });
      onSuccess?.();
      onClose();
    } catch (err: any) {
      console.error('Erro ao finalizar protocolo:', err);
      const message = err?.message || "Tente novamente.";
      toast({ title: "Erro ao finalizar", description: message, variant: "destructive" });
      popupToast.error("ERRO AO ENCERRAR PROTOCOLO", {
        description: message.includes("permission") || message.includes("row-level security")
          ? "Sua sessão não tem permissão para editar este protocolo. Faça login novamente ou chame um administrador."
          : message,
        duration: 9000,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  /** Fills the original sepsis form (frente e verso) with what is on screen and opens it to print. */
  const handlePrintFicha = async () => {
    if (fichaProgress) return;
    setFichaProgress({ index: 0, total: 2, finished: false });
    try {
      const mode = await printSepsisFicha(
        {
          ...formData,
          patient_name: formData.patient_name || patient?.name || "",
          ...exclusionData(),
        },
        setFichaProgress
      );
      if (protocolId && !isSubmitting) void saveCurrentStep();
      await new Promise((r) => setTimeout(r, 500));
      toast({
        title: "Ficha gerada",
        description:
          mode === "window"
            ? "Frente e verso abertos em abas na janela de impressão."
            : "O navegador bloqueou a janela de impressão; o PDF da ficha foi baixado.",
      });
    } catch (e: any) {
      console.error("Erro ao gerar ficha do protocolo de sepse:", e);
      toast({ title: "Não foi possível gerar a ficha", description: e?.message || "Tente novamente.", variant: "destructive" });
    } finally {
      setFichaProgress(null);
    }
  };

  const handleProtocolDeleted = () => {
    setProtocolId(null);
    setFormData({ ...initialFormData });
    setCurrentStep(0);
    onSuccess?.();
    onClose();
  };

  // No field is mandatory: every step can be saved and skipped with whatever was filled in.
  const validateCurrentStep = (): string | null => null;

  const sirsCount = [
    formData.sirs_temp_high,
    formData.sirs_temp_low,
    formData.sirs_heart_rate,
    formData.sirs_respiratory_rate,
    formData.sirs_leukocytosis,
    formData.sirs_leukopenia,
    formData.sirs_young_cells,
  ].filter(Boolean).length;

  const dysfunctionCount = [
    formData.dysfunction_hypotension,
    formData.dysfunction_oliguria,
    formData.dysfunction_pao2,
    formData.dysfunction_platelets,
    formData.dysfunction_acidosis,
    formData.dysfunction_consciousness,
    formData.dysfunction_bilirubin,
  ].filter(Boolean).length;

  const focusCount = [formData.focus_pulmonary, formData.focus_urinary, formData.focus_abdominal, formData.focus_skin, formData.focus_neurological].filter(Boolean).length + (formData.focus_other ? 1 : 0);
  const hasTreatmentData = !!(formData.blood_culture_date || formData.lactate_date || formData.antibiotic_prescription_date || formData.volume_administered);

  const getStepStatus = (i: number): "empty" | "partial" | "complete" | "alert" => {
    if (i === 0) return protocolId ? "complete" : formData.patient_name ? "partial" : "empty";
    if (i === 1) return sirsCount >= 2 ? "alert" : sirsCount > 0 ? "partial" : "empty";
    if (i === 2) return dysfunctionCount > 0 ? (formData.has_organic_dysfunction !== null ? "complete" : "partial") : "empty";
    if (i === 3) return formData.has_infection !== null ? (focusCount > 0 ? "complete" : "partial") : "empty";
    if (i === 4) return hasTreatmentData ? "partial" : "empty";
    if (i === 5) return formData.outcome ? "complete" : "empty";
    return "empty";
  };

  const fillNowDateTime = (dateField: keyof FormData, timeField: keyof FormData) => {
    const now = new Date();
    updateField(dateField, now.toISOString().split("T")[0]);
    updateField(timeField, now.toTimeString().slice(0, 5));
  };

  const NowButton = ({ dateField, timeField, label }: { dateField: keyof FormData; timeField: keyof FormData; label?: string }) => (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="h-7 text-[10px] gap-1 px-2 font-semibold uppercase"
      onClick={() => fillNowDateTime(dateField, timeField)}
    >
      <Clock className="h-3 w-3" />
      {label || "AGORA"}
    </Button>
  );

  const renderStepContent = () => {
    const step = STEPS[currentStep].key;

    if (step === "identification") {
      return (
        <div className="space-y-4">
          <div className="flex justify-end">
            <NowButton dateField="opening_date" timeField="opening_time" label="DATA/HORA ABERTURA = AGORA" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <Label className="text-xs font-semibold uppercase">Nome do Paciente</Label>
              <Input value={formData.patient_name} onChange={e => updateField("patient_name", e.target.value.toUpperCase())} className="uppercase" />
            </div>
            <div>
              <Label className="text-xs font-semibold uppercase">Data de Nascimento</Label>
              <Input type="date" value={formData.birth_date} onChange={e => updateField("birth_date", e.target.value)} />
            </div>
            <div>
              <Label className="text-xs font-semibold uppercase">Nº Atendimento</Label>
              <Input value={formData.attendance_number} onChange={e => updateField("attendance_number", e.target.value)} />
            </div>
            <div>
              <Label className="text-xs font-semibold uppercase">Peso (kg)</Label>
              <Input type="number" step="0.1" value={formData.patient_weight} onChange={e => updateField("patient_weight", e.target.value)} />
            </div>
            <div>
              <Label className="text-xs font-semibold uppercase">Médico Responsável</Label>
              <Input value={formData.responsible_name} onChange={e => updateField("responsible_name", e.target.value.toUpperCase())} className="uppercase" />
            </div>
            <div>
              <Label className="text-xs font-semibold uppercase">Data Abertura</Label>
              <Input type="date" value={formData.opening_date} onChange={e => updateField("opening_date", e.target.value)} />
            </div>
            <div>
              <Label className="text-xs font-semibold uppercase">Hora Abertura</Label>
              <Input type="time" value={formData.opening_time} onChange={e => updateField("opening_time", e.target.value)} />
            </div>
          </div>
        </div>
      );
    }

    if (step === "sirs") {
      return (
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">Marque os critérios presentes (≥2 para triagem positiva):</p>
          <div className={cn("text-xs font-bold px-2 py-1 rounded", sirsCount >= 2 ? "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400" : "bg-muted text-muted-foreground")}>
            {sirsCount}/7 CRITÉRIOS MARCADOS {sirsCount >= 2 && "— TRIAGEM POSITIVA"}
          </div>
          {[
            { key: "sirs_temp_high", label: "Temperatura > 38,3°C" },
            { key: "sirs_temp_low", label: "Temperatura < 36°C" },
            { key: "sirs_heart_rate", label: "Frequência cardíaca > 90 bpm" },
            { key: "sirs_respiratory_rate", label: "Frequência respiratória > 20 irpm ou PaCO₂ < 32" },
            { key: "sirs_leukocytosis", label: "Leucocitose > 12.000/mm³" },
            { key: "sirs_leukopenia", label: "Leucopenia < 4.000/mm³" },
            { key: "sirs_young_cells", label: "Desvio à esquerda (> 10% formas jovens)" },
          ].map(({ key, label }) => (
            <label key={key} className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-accent cursor-pointer">
              <Checkbox checked={(formData as any)[key]} onCheckedChange={v => updateField(key as keyof FormData, !!v)} />
              <span className="text-sm">{label}</span>
            </label>
          ))}
        </div>
      );
    }

    if (step === "dysfunction") {
      return (
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">Marque as disfunções orgânicas presentes:</p>
          <div className={cn("text-xs font-bold px-2 py-1 rounded", dysfunctionCount > 0 ? "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400" : "bg-muted text-muted-foreground")}>
            {dysfunctionCount}/7 DISFUNÇÕES MARCADAS
          </div>
          {[
            { key: "dysfunction_hypotension", label: "Hipotensão (PAS < 90 ou PAM < 65 mmHg)" },
            { key: "dysfunction_oliguria", label: "Oligúria (diurese < 0,5 ml/kg/h por 2h)" },
            { key: "dysfunction_pao2", label: "Relação PaO₂/FiO₂ < 300" },
            { key: "dysfunction_platelets", label: "Plaquetas < 100.000/mm³" },
            { key: "dysfunction_acidosis", label: "Lactato > 2x o valor normal" },
            { key: "dysfunction_consciousness", label: "Rebaixamento do nível de consciência" },
            { key: "dysfunction_bilirubin", label: "Bilirrubina > 2 mg/dL" },
          ].map(({ key, label }) => (
            <label key={key} className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-accent cursor-pointer">
              <Checkbox checked={(formData as any)[key]} onCheckedChange={v => updateField(key as keyof FormData, !!v)} />
              <span className="text-sm">{label}</span>
            </label>
          ))}
          <div className="pt-2 border-t">
            <Label className="text-xs font-semibold uppercase">Há disfunção orgânica confirmada?</Label>
            <div className="flex gap-4 mt-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <Checkbox checked={formData.has_organic_dysfunction === true} onCheckedChange={() => updateField("has_organic_dysfunction", true)} />
                <span className="text-sm">SIM</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <Checkbox checked={formData.has_organic_dysfunction === false} onCheckedChange={() => updateField("has_organic_dysfunction", false)} />
                <span className="text-sm">NÃO</span>
              </label>
            </div>
            {formData.has_organic_dysfunction === false && (
              <div className="mt-3 space-y-2 rounded-lg bg-muted/50 p-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase">Exclusão da disfunção (opcional)</h4>
                  <NowButton dateField="dysfunction_excluded_day" timeField="dysfunction_excluded_hour" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div><Label className="text-xs">Data</Label><Input type="date" value={formData.dysfunction_excluded_day} onChange={e => updateField("dysfunction_excluded_day", e.target.value)} /></div>
                  <div><Label className="text-xs">Hora</Label><Input type="time" value={formData.dysfunction_excluded_hour} onChange={e => updateField("dysfunction_excluded_hour", e.target.value)} /></div>
                </div>
              </div>
            )}
          </div>
        </div>
      );
    }

    if (step === "focus") {
      return (
        <div className="space-y-3">
          <div className="border-b pb-3">
            <Label className="text-xs font-semibold uppercase">Há infecção confirmada ou suspeita?</Label>
            <div className="flex gap-4 mt-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <Checkbox checked={formData.has_infection === true} onCheckedChange={() => updateField("has_infection", true)} />
                <span className="text-sm">SIM</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <Checkbox checked={formData.has_infection === false} onCheckedChange={() => updateField("has_infection", false)} />
                <span className="text-sm">NÃO</span>
              </label>
            </div>
            {formData.has_infection === false && (
              <div className="mt-3 space-y-2 rounded-lg bg-muted/50 p-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase">Exclusão da infecção (opcional)</h4>
                  <NowButton dateField="infection_excluded_day" timeField="infection_excluded_hour" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div><Label className="text-xs">Data</Label><Input type="date" value={formData.infection_excluded_day} onChange={e => updateField("infection_excluded_day", e.target.value)} /></div>
                  <div><Label className="text-xs">Hora</Label><Input type="time" value={formData.infection_excluded_hour} onChange={e => updateField("infection_excluded_hour", e.target.value)} /></div>
                </div>
              </div>
            )}
          </div>
          <p className="text-xs text-muted-foreground">Foco infeccioso suspeito/confirmado:</p>
          {[
            { key: "focus_pulmonary", label: "Pulmonar" },
            { key: "focus_urinary", label: "Urinário" },
            { key: "focus_abdominal", label: "Abdominal" },
            { key: "focus_skin", label: "Pele / Partes moles" },
            { key: "focus_neurological", label: "Neurológico" },
          ].map(({ key, label }) => (
            <label key={key} className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-accent cursor-pointer">
              <Checkbox checked={(formData as any)[key]} onCheckedChange={v => updateField(key as keyof FormData, !!v)} />
              <span className="text-sm">{label}</span>
            </label>
          ))}
          <div>
            <Label className="text-xs font-semibold uppercase">Outro foco</Label>
            <Input value={formData.focus_other} onChange={e => updateField("focus_other", e.target.value.toUpperCase())} className="uppercase" placeholder="ESPECIFICAR" />
          </div>
        </div>
      );
    }

    if (step === "treatment") {
      return (
        <div className="space-y-4">
          <p className="text-xs text-muted-foreground">Todos os campos são opcionais; o que for preenchido aparece no verso da ficha.</p>
          <div className="space-y-2 p-3 rounded-lg bg-muted/50">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase">Avaliação Médica</h4>
              <NowButton dateField="medical_evaluation_date" timeField="medical_evaluation_time" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label className="text-xs">Data</Label><Input type="date" value={formData.medical_evaluation_date} onChange={e => updateField("medical_evaluation_date", e.target.value)} /></div>
              <div><Label className="text-xs">Hora</Label><Input type="time" value={formData.medical_evaluation_time} onChange={e => updateField("medical_evaluation_time", e.target.value)} /></div>
            </div>
          </div>
          <div className="space-y-2 p-3 rounded-lg bg-muted/50">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase">Hemocultura</h4>
              <NowButton dateField="blood_culture_date" timeField="blood_culture_time" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label className="text-xs">Data</Label><Input type="date" value={formData.blood_culture_date} onChange={e => updateField("blood_culture_date", e.target.value)} /></div>
              <div><Label className="text-xs">Hora</Label><Input type="time" value={formData.blood_culture_time} onChange={e => updateField("blood_culture_time", e.target.value)} /></div>
            </div>
          </div>
          <div className="space-y-2 p-3 rounded-lg bg-muted/50">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase">Lactato</h4>
              <NowButton dateField="lactate_date" timeField="lactate_time" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label className="text-xs">Data</Label><Input type="date" value={formData.lactate_date} onChange={e => updateField("lactate_date", e.target.value)} /></div>
              <div><Label className="text-xs">Hora</Label><Input type="time" value={formData.lactate_time} onChange={e => updateField("lactate_time", e.target.value)} /></div>
            </div>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2 pt-1">
              <div><Label className="text-xs">Resultado</Label><Input value={formData.lactate_result} onChange={e => updateField("lactate_result", e.target.value.toUpperCase())} className="uppercase" placeholder="EX: 3,8 MMOL/L" /></div>
              <NowButton dateField="lactate_result_date" timeField="lactate_result_time" label="RESULTADO AGORA" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label className="text-xs">Data do resultado</Label><Input type="date" value={formData.lactate_result_date} onChange={e => updateField("lactate_result_date", e.target.value)} /></div>
              <div><Label className="text-xs">Hora do resultado</Label><Input type="time" value={formData.lactate_result_time} onChange={e => updateField("lactate_result_time", e.target.value)} /></div>
            </div>
          </div>
          <div className="space-y-2 p-3 rounded-lg bg-muted/50">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase">Segundo Lactato</h4>
              <NowButton dateField="second_lactate_date" timeField="second_lactate_time" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label className="text-xs">Data da coleta</Label><Input type="date" value={formData.second_lactate_date} onChange={e => updateField("second_lactate_date", e.target.value)} /></div>
              <div><Label className="text-xs">Hora da coleta</Label><Input type="time" value={formData.second_lactate_time} onChange={e => updateField("second_lactate_time", e.target.value)} /></div>
            </div>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2 pt-1">
              <div><Label className="text-xs">Resultado</Label><Input value={formData.second_lactate_result} onChange={e => updateField("second_lactate_result", e.target.value.toUpperCase())} className="uppercase" placeholder="EX: 2,1 MMOL/L" /></div>
              <NowButton dateField="second_lactate_result_date" timeField="second_lactate_result_time" label="RESULTADO AGORA" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label className="text-xs">Data do resultado</Label><Input type="date" value={formData.second_lactate_result_date} onChange={e => updateField("second_lactate_result_date", e.target.value)} /></div>
              <div><Label className="text-xs">Hora do resultado</Label><Input type="time" value={formData.second_lactate_result_time} onChange={e => updateField("second_lactate_result_time", e.target.value)} /></div>
            </div>
          </div>
          <div className="space-y-2 p-3 rounded-lg bg-muted/50">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase">Prescrição de Antibiótico</h4>
              <NowButton dateField="antibiotic_prescription_date" timeField="antibiotic_prescription_time" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label className="text-xs">Data Prescrição</Label><Input type="date" value={formData.antibiotic_prescription_date} onChange={e => updateField("antibiotic_prescription_date", e.target.value)} /></div>
              <div><Label className="text-xs">Hora Prescrição</Label><Input type="time" value={formData.antibiotic_prescription_time} onChange={e => updateField("antibiotic_prescription_time", e.target.value)} /></div>
            </div>
          </div>
          <div className="space-y-2 p-3 rounded-lg bg-muted/50">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase">Administração de Antibiótico</h4>
              <NowButton dateField="antibiotic_administration_date" timeField="antibiotic_administration_time" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label className="text-xs">Data Administração</Label><Input type="date" value={formData.antibiotic_administration_date} onChange={e => updateField("antibiotic_administration_date", e.target.value)} /></div>
              <div><Label className="text-xs">Hora Administração</Label><Input type="time" value={formData.antibiotic_administration_time} onChange={e => updateField("antibiotic_administration_time", e.target.value)} /></div>
            </div>
          </div>
          <div className="space-y-2 p-3 rounded-lg bg-muted/50">
            <h4 className="text-xs font-bold uppercase">Antibiótico(s) Prescrito(s)</h4>
            <Textarea
              value={formData.antibiotic_names}
              onChange={e => updateField("antibiotic_names", e.target.value.toUpperCase())}
              className="uppercase text-sm min-h-[60px]"
              placeholder="EX: CEFTRIAXONA 2G IV 12/12H + METRONIDAZOL 500MG IV 8/8H"
            />
          </div>
          <div className="space-y-2 p-3 rounded-lg bg-muted/50">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase">Reposição Volêmica</h4>
              <NowButton dateField="fluid_date" timeField="fluid_time" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label className="text-xs">Data</Label><Input type="date" value={formData.fluid_date} onChange={e => updateField("fluid_date", e.target.value)} /></div>
              <div><Label className="text-xs">Hora</Label><Input type="time" value={formData.fluid_time} onChange={e => updateField("fluid_time", e.target.value)} /></div>
            </div>
            <div><Label className="text-xs">Solução administrada</Label><Input value={formData.fluid_solution} onChange={e => updateField("fluid_solution", e.target.value.toUpperCase())} className="uppercase" placeholder="EX: RINGER LACTATO" /></div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label className="text-xs">Peso (kg)</Label><Input type="number" step="0.1" value={formData.patient_weight} onChange={e => updateField("patient_weight", e.target.value)} /></div>
              <div><Label className="text-xs">Volume (mL)</Label><Input type="number" value={formData.volume_administered} onChange={e => updateField("volume_administered", e.target.value)} /></div>
            </div>
          </div>
        </div>
      );
    }

    if (step === "outcome") {
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <Label className="text-xs font-semibold uppercase">Destino</Label>
              <Select value={formData.destination} onValueChange={v => updateField("destination", v)}>
                <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="UTI">UTI</SelectItem>
                  <SelectItem value="ENFERMARIA">ENFERMARIA</SelectItem>
                  <SelectItem value="CENTRO CIRÚRGICO">CENTRO CIRÚRGICO</SelectItem>
                  <SelectItem value="PERMANECE EMERGÊNCIA">PERMANECE EMERGÊNCIA</SelectItem>
                  <SelectItem value="OUTRO HOSPITAL">OUTRO HOSPITAL</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="col-span-2 flex justify-end">
              <NowButton dateField="destination_date" timeField="destination_time" label="DESTINO = AGORA" />
            </div>
            <div><Label className="text-xs">Data Destino</Label><Input type="date" value={formData.destination_date} onChange={e => updateField("destination_date", e.target.value)} /></div>
            <div><Label className="text-xs">Hora Destino</Label><Input type="time" value={formData.destination_time} onChange={e => updateField("destination_time", e.target.value)} /></div>
            <div className="col-span-2">
              <Label className="text-xs">Hospital de destino</Label>
              <Input value={formData.destination_hospital} onChange={e => updateField("destination_hospital", e.target.value.toUpperCase())} className="uppercase" placeholder="OPCIONAL" />
            </div>
          </div>
          <div className="border-t pt-4 space-y-3">
            <div className="col-span-2">
              <Label className="text-xs font-semibold uppercase">Desfecho</Label>
              <Select value={formData.outcome} onValueChange={v => updateField("outcome", v)}>
                <SelectTrigger><SelectValue placeholder="Selecione o desfecho" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALTA">ALTA</SelectItem>
                  <SelectItem value="ÓBITO">ÓBITO</SelectItem>
                  <SelectItem value="TRANSFERÊNCIA">TRANSFERÊNCIA</SelectItem>
                  <SelectItem value="INTERNAÇÃO">INTERNAÇÃO</SelectItem>
                  <SelectItem value="SEPSE DESCARTADA">SEPSE DESCARTADA</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2 flex justify-end">
                <NowButton dateField="outcome_date" timeField="outcome_time" label="DESFECHO = AGORA" />
              </div>
              <div><Label className="text-xs">Data Desfecho</Label><Input type="date" value={formData.outcome_date} onChange={e => updateField("outcome_date", e.target.value)} /></div>
              <div><Label className="text-xs">Hora Desfecho</Label><Input type="time" value={formData.outcome_time} onChange={e => updateField("outcome_time", e.target.value)} /></div>
            </div>
            <div>
              <Label className="text-xs font-semibold uppercase">Observações</Label>
              <Textarea value={formData.notes} onChange={e => updateField("notes", e.target.value.toUpperCase())} className="uppercase resize-none" rows={3} />
            </div>
          </div>
        </div>
      );
    }

    return null;
  };

  return (
    <Dialog open={isOpen} onOpenChange={v => { if (!v && !isSubmitting) onClose(); }}>
      <DialogContent className="w-[min(940px,96vw)] max-w-none sm:max-w-none max-h-[92vh] flex flex-col p-0 gap-0" onInteractOutside={e => { if (isSubmitting || protocolId) e.preventDefault(); }} onEscapeKeyDown={e => { if (isSubmitting) e.preventDefault(); }}>
        {fichaProgress && <SepsisFichaGeneratingOverlay progress={fichaProgress} />}
        {/* Timer Header */}
        {startTime && (
          <div className={cn(
            "px-4 py-2 flex items-center gap-3 border-b",
            isExpired ? "bg-red-600/15 animate-pulse" : "bg-orange-500/10"
          )}>
            <Activity className={cn("h-4 w-4", isExpired ? "text-red-500" : "text-orange-500")} />
            <span className={cn("text-xs font-bold uppercase", isExpired ? "text-red-600 dark:text-red-400" : "text-orange-600 dark:text-orange-400")}>
              {isExpired ? "GOLDEN HOUR EXCEDIDA" : "GOLDEN HOUR"}
            </span>
            <div className="flex-1">
              <Progress value={progressPercent} className={cn("h-2", isExpired ? "[&>div]:bg-red-500" : "[&>div]:bg-orange-500")} />
            </div>
            <span className={cn("text-xs font-mono font-bold tabular-nums", isExpired ? "text-red-600 dark:text-red-400" : "text-orange-600 dark:text-orange-400")}>
              {formatTimer(elapsedSeconds)}
            </span>
          </div>
        )}

        {/* Step Indicators */}
        <div className="px-4 py-2 border-b bg-muted/30 flex items-center gap-1 overflow-x-auto scrollbar-none">
          {STEPS.map((step, i) => (
            <button
              key={step.key}
              onClick={() => { if (protocolId && i > 0) { saveCurrentStep(); setCurrentStep(i); } }}
              className={cn(
                "flex items-center gap-1 px-2 py-1 rounded text-[10px] font-semibold uppercase whitespace-nowrap transition-colors",
                i === currentStep
                  ? "bg-primary text-primary-foreground"
                  : getStepStatus(i) === "complete" ? "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-400 cursor-pointer"
                  : getStepStatus(i) === "alert" ? "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400 cursor-pointer"
                  : getStepStatus(i) === "partial" ? "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400 cursor-pointer"
                  : "text-muted-foreground/60"
              )}
            >
              {getStepStatus(i) === "complete" ? <Check className="h-3 w-3" />
                : getStepStatus(i) === "alert" ? <AlertTriangle className="h-3 w-3" />
                : <span className="text-[9px]">{i + 1}</span>}
              <span>{step.label}</span>
            </button>
          ))}
        </div>

        {/* Status Summary Bar */}
        {protocolId && (
          <div className="px-4 py-1.5 border-b bg-muted/20 flex items-center gap-3 text-[10px] font-semibold uppercase overflow-x-auto scrollbar-none">
            <span className={cn("flex items-center gap-1", sirsCount >= 2 ? "text-red-600 dark:text-red-400" : "text-muted-foreground")}>
              <Stethoscope className="h-3 w-3" />SIRS {sirsCount}/7
            </span>
            <span className={cn("flex items-center gap-1", dysfunctionCount > 0 ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground")}>
              DISF {dysfunctionCount}/7
            </span>
            <span className={cn("flex items-center gap-1", formData.has_infection === true ? "text-red-600 dark:text-red-400" : "text-muted-foreground")}>
              INF {formData.has_infection === true ? "SIM" : formData.has_infection === false ? "NÃO" : "—"}
            </span>
            <span className={cn("flex items-center gap-1", focusCount > 0 ? "text-blue-600 dark:text-blue-400" : "text-muted-foreground")}>
              FOCO {focusCount}
            </span>
            <span className={cn("flex items-center gap-1", hasTreatmentData ? "text-green-600 dark:text-green-400" : "text-muted-foreground")}>
              {hasTreatmentData ? <CheckCircle2 className="h-3 w-3" /> : null}TTO
            </span>
          </div>
        )}

        <DialogHeader className="px-6 pt-4 pb-0">
          <DialogTitle className="text-base font-bold uppercase flex items-center gap-2">
            <Activity className="h-5 w-5 text-orange-500" />
            {STEPS[currentStep].label}
          </DialogTitle>
          <DialogDescription className="text-xs">
            {currentStep === 0 && !protocolId
              ? 'Confira a identificação e clique em "ABRIR AGORA" para iniciar o protocolo e a contagem da primeira hora.'
              : `Etapa ${currentStep + 1} de ${STEPS.length} · ${STEP_HELP[STEPS[currentStep].key]}`}
          </DialogDescription>
          <div className="mt-2 flex items-start gap-2 rounded-lg border border-border/60 bg-muted/30 px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
            <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <p>
              O protocolo guarda o horário de cada etapa conforme você avança. A <span className="font-semibold text-foreground">ficha do gerenciamento</span> pode ser impressa a qualquer momento, pelo botão "Imprimir ficha", já com os dados e os tempos registrados até ali.
            </p>
          </div>
        </DialogHeader>

        {/* Content */}
        <div className="notes-scroll flex-1 overflow-y-auto px-6 py-4">
          {renderStepContent()}
        </div>

        {/* Footer */}
        <DialogFooter className="px-6 py-3 border-t flex-row gap-2 flex-wrap">
          {protocolId && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setCancelDialogOpen(true)}
              className="text-destructive hover:text-destructive hover:bg-destructive/10"
            >
              <Trash2 className="h-4 w-4 mr-1" />
              CANCELAR PROTOCOLO
            </Button>
          )}
          {currentStep > 0 && (
            <Button variant="outline" onClick={handlePrev} size="sm">
              <ArrowLeft className="h-4 w-4 mr-1" />
              ANTERIOR
            </Button>
          )}
          {(protocolId || currentStep === 0) && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handlePrintFicha}
              disabled={fichaProgress !== null}
              title="Imprime a ficha do gerenciamento do protocolo com o que já foi registrado"
            >
              <FileText className="h-4 w-4 mr-1" />
              IMPRIMIR FICHA
            </Button>
          )}
          {protocolId && currentStep > 0 && currentStep < STEPS.length - 1 && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={async () => {
                await saveCurrentStep();
                onSuccess?.();
                toast({ title: "Etapa salva", description: `${STEPS[currentStep].label} salva com sucesso.` });
              }}
              disabled={isSubmitting}
            >
              <Check className="h-3.5 w-3.5 mr-1" />
              {isSubmitting ? "SALVANDO..." : "SALVAR ETAPA"}
            </Button>
          )}
          <div className="flex-1" />
          {currentStep === 0 && !protocolId ? (
            <Button type="button" onClick={handleNext} disabled={isSubmitting} className="bg-primary text-primary-foreground hover:bg-primary/90 min-w-36">
              <Activity className="h-4 w-4 mr-1" />
              {isSubmitting ? "INICIANDO..." : "ABRIR AGORA"}
            </Button>
          ) : currentStep === STEPS.length - 1 ? (
            <Button type="button" onClick={handleFinalize} disabled={isSubmitting} className="min-w-36">
              <Check className="h-4 w-4 mr-1" />
              {isSubmitting ? "FINALIZANDO..." : "FINALIZAR PROTOCOLO"}
            </Button>
          ) : (
            <Button type="button" onClick={handleNext} disabled={isSubmitting} size="sm">
              PRÓXIMO
              <ArrowRight className="h-4 w-4 ml-1" />
            </Button>
          )}
        </DialogFooter>
      </DialogContent>

      {/* Deletion dialog: requires reason and respects RLS rules */}
      <DeleteSepsisProtocolDialog
        open={cancelDialogOpen}
        onOpenChange={setCancelDialogOpen}
        protocolId={protocolId}
        patientName={formData.patient_name}
        isFinalized={!!formData.outcome}
        onDeleted={handleProtocolDeleted}
      />
    </Dialog>
  );
}
