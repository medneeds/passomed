import { SMART_ADMISSION_EVENT } from "@/utils/patientBank";
import { useUnitSectors } from "@/hooks/useUnitSectors";
import { useFieldSettings } from "@/hooks/useFieldSettings";
import { isMobileViewport } from "@/hooks/use-mobile";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { EmergencySectorType, MedicalResponsibility, Patient, PatientCategory } from "@/types/patient";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Activity, AlertCircle, ArrowLeftRight, ArrowRightLeft, BedDouble, ChevronDown, ChevronRight, ClipboardList,
  Edit, FileEdit, FileText, FlaskConical, FolderOpen, MoreVertical, Printer, Shuffle, Skull,
  Stethoscope, Trash2, TrendingUp, Utensils, X, Copy, Info, Zap, Clock, CircleCheck, AlertTriangle, ArrowUpCircle, Droplet,
} from "lucide-react";
import { InlineEditableArray, InlineEditableField, InlineEditableTextarea, SECTOR_FIELD_HOVER, SmoothCollapse, COLLAPSIBLE_CONTENT_MOTION, COLUMN_CELL, COLUMN_HOVER, SECTOR_INPUT } from "@/components/patient-card/InlineEditors";
import { ClinicalNotesPanel } from "@/components/clinical-notes/ClinicalNotesPanel";
import { EditPatientDialog } from "./EditPatientDialog";
import { PatientMovementDialog } from "./PatientMovementDialog";
import { PatientReportDialog } from "./PatientReportDialog";
import { PatientDocumentsDialog } from "./PatientDocumentsDialog";
import { bedDragProps } from "@/lib/bedDrag";
import { isPalliativePatient } from "@/utils/palliative";
import { BedRequestField, PsmStatusMenu } from "@/components/patient-card/PsmStatusMenu";
import { PatientMovementSheet } from "./PatientMovementSheet";
import { HemoRequestDialog } from "./HemoRequestDialog";
import { ResponsibilityPopover } from "./patient-card/ResponsibilityPopover";
import { responsibilityLabels } from "@/utils/medicalResponsibility";
import { PatientReallocationSheet } from "./PatientReallocationSheet";
import { DietReleaseDialog } from "./DietReleaseDialog";
import { RequestBedAllocationDialog } from "./RequestBedAllocationDialog";
import { PasswordConfirmDialog } from "@/components/PasswordConfirmDialog";
import { TransferToUtiDialog } from "./TransferToUtiDialog";
import { ComorbidityTemplates, CopyMini, ItemStatusButton, PatientTimelineButton, QuickTemplates, QUICK_DIAGNOSES, QUICK_EXAMS, QUICK_PLAN } from "@/components/patient-card/ColumnExtras";
import { QuickTemplatesDialog } from "./QuickTemplatesDialog";
import { ExamCurvesDialog } from "./ExamCurvesDialog";
import { PatientInfoDialog } from "./PatientInfoDialog";
import { AdminIdentifiers } from "./patient-card/AdminIdentifiers";
import { AllocationPendingBadge } from "./AllocationPendingBadge";
import { PalliativeButterflyIcon } from "./PalliativeButterflyIcon";
import { SepsisActiveBanner } from "./SepsisActiveBanner";
import { StrokeActiveBanner } from "./StrokeActiveBanner";
import { ChestPainActiveBanner } from "./ChestPainActiveBanner";
import { SepsisProtocolWizardDialog } from "./SepsisProtocolWizardDialog";
import { StrokeProtocolWizardDialog } from "./StrokeProtocolWizardDialog";
import { ChestPainProtocolWizardDialog } from "./ChestPainProtocolWizardDialog";
import { AllocationStatusBar, hasAllocationStatusBar } from "@/components/patient-card/AllocationStatusBar";
import { FEATURE_FLAGS } from "@/config/featureFlags";
import { useConductHistory } from "@/hooks/useConductHistory";
import { describeListChange } from "@/utils/conductHistory";
import { useDepartment } from "@/contexts/DepartmentContext";
import { useAuth } from "@/contexts/AuthContext";
import { usePrivacy, maskName } from "@/contexts/PrivacyContext";
import { useToast } from "@/hooks/use-toast";
import { useSectorStayTimer } from "@/hooks/useSectorStayTimer";
import { useSepsisProtocol } from "@/hooks/useSepsisProtocol";
import { useStrokeProtocol } from "@/hooks/useStrokeProtocol";
import { useChestPainProtocol } from "@/hooks/useChestPainProtocol";
import { getPatientAgeDisplay } from "@/utils/ageDisplay";
import { formatTps } from "@/utils/stayTime";
import type { PsmState } from "@/utils/psmCycle";
import { RELEASED_BED_FIELDS } from "@/utils/releaseBed";

// Cartão do formato emergência: só as quatro áreas de UE (green/purple/orange são unidades de UTI).
type Sector = EmergencySectorType;
type UeColumn = "diagnoses" | "antecedentes" | "exames" | "condutas" | "pendencias";
const COLUMN_ORDER: UeColumn[] = ["diagnoses", "antecedentes", "exames", "condutas", "pendencias"];

interface EmergencyPatientCardProps {
  patient: Patient;
  onUpdate: (updatedPatient: Patient) => void;
  onDelete?: (patientId: string) => void | Promise<void>;
  onUndelete?: (patient: Patient) => void;
  onTransfer?: (patientId: string, newSector: Patient["sector"], targetBedNumber?: string, vacantPlaceholderId?: string) => void;
  onPrintPatient?: (patientId: string) => void;
  onRefetch?: () => void;
  /** Section-level "expand/collapse all": hides or shows the 5 columns of every card. */
  forceCollapsed?: boolean;
}

const DEFAULT_SECTOR_LABELS: Record<Sector, string> = {
  red: "Sala Vermelha",
  yellow: "Observação Amarela",
  blue: "Observação Azul",
  outside: "Fora das Alas",
};

const SECTOR_HEX: Record<Sector, string> = {
  red: "#ef4444",
  yellow: "#eab308",
  blue: "#3b82f6",
  outside: "#6b7280",
};

const CARD_TONE: Record<Sector, { card: string; glass: string; bed: string; divider: string; chip: string }> = {
  red: {
    card: "bg-card border-border/70 border-l-2 border-l-critical/60",
    glass: "clinical-glass-card clinical-glass-critical",
    bed: "bg-critical/[0.07] border-critical/25 text-critical",
    divider: "border-l-critical/25",
    chip: "hover:bg-critical/[0.07] hover:border-critical/25",
  },
  yellow: {
    card: "bg-card border-border/70 border-l-2 border-l-warning/60",
    glass: "clinical-glass-card clinical-glass-warning",
    bed: "bg-warning/[0.07] border-warning/25 text-warning",
    divider: "border-l-warning/25",
    chip: "hover:bg-warning/[0.07] hover:border-warning/25",
  },
  blue: {
    card: "bg-card border-border/70 border-l-2 border-l-stable/60",
    glass: "clinical-glass-card clinical-glass-stable",
    bed: "bg-stable/[0.07] border-stable/25 text-stable",
    divider: "border-l-stable/25",
    chip: "hover:bg-stable/[0.07] hover:border-stable/25",
  },
  outside: {
    card: "bg-card border-border/70 border-l-2 border-l-muted-foreground/40",
    glass: "clinical-glass-card clinical-glass-neutral",
    bed: "bg-muted/60 border-border text-muted-foreground",
    divider: "border-l-muted-foreground/25",
    chip: "hover:bg-muted-foreground/[0.07] hover:border-muted-foreground/25",
  },
};

const SECTION_GLASS: Record<Sector, string> = {
  red: "clinical-glass-section clinical-glass-critical",
  yellow: "clinical-glass-section clinical-glass-warning",
  blue: "clinical-glass-section clinical-glass-stable",
  outside: "clinical-glass-section clinical-glass-neutral",
};



/** Fields whose changes are written to the conduct history (same set as before). */
const TRACKED_LIST_FIELDS = ["diagnoses", "medicalHistory", "relevantExams", "pendencies", "schedule"] as const;

const updateClinicalGlassPointer = (event: React.PointerEvent<HTMLDivElement>) => {
  if (event.pointerType === "touch") return;
  const bounds = event.currentTarget.getBoundingClientRect();
  event.currentTarget.style.setProperty("--clinical-glass-x", `${((event.clientX - bounds.left) / bounds.width) * 100}%`);
  event.currentTarget.style.setProperty("--clinical-glass-y", `${((event.clientY - bounds.top) / bounds.height) * 100}%`);
};

const resetClinicalGlassPointer = (event: React.PointerEvent<HTMLDivElement>) => {
  event.currentTarget.style.setProperty("--clinical-glass-x", "35%");
  event.currentTarget.style.setProperty("--clinical-glass-y", "20%");
};

/** ISO / "YYYY-MM-DD HH:mm" → Date, or null. */
function parseAdmission(value?: string | null): Date | null {
  if (!value) return null;
  const d = new Date(value.includes("T") || value.endsWith("Z") ? value : value.replace(" ", "T"));
  return isNaN(d.getTime()) ? null : d;
}

const pad = (n: number) => String(n).padStart(2, "0");
const toLocalInput = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const formatAdmission = (d: Date) => `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;

/** Bed square + doctor-responsible pill sharing the same width (pill without icon). */
function BedResponsibilityChip({ patient, canEdit, onSave }: {
  patient: Patient;
  canEdit: boolean;
  onSave: (value: MedicalResponsibility, suggested: PatientCategory) => void;
}) {
  const tone = CARD_TONE[patient.sector] || CARD_TONE.blue;
  const color = SECTOR_HEX[patient.sector] || SECTOR_HEX.blue;
  const glassTone = ({ red: "var(--critical)", yellow: "var(--warning)", blue: "var(--stable)" } as Record<string, string>)[patient.sector] || "var(--primary)";
  const resp = patient.medicalResponsibility;
  const office = resp?.officeNumber ? `C${resp.officeNumber}` : "";
  const labels = responsibilityLabels(resp);

  return (
    <div className="flex items-stretch gap-1 shrink-0">
      <div
        {...bedDragProps(patient.id, !!patient.name && !patient.isVacant)}
        title={patient.name ? "Arraste para outro leito para mudar ou trocar" : undefined}
        className={cn("bed-drag-handle flex items-center justify-center rounded border px-1.5 py-0.5 text-center", tone.bed)}
      >
        <span className="text-xs font-bold tabular-nums leading-none inline-block min-w-8">{patient.bedNumber}</span>
      </div>
      <ResponsibilityPopover value={resp} tone={glassTone} disabled={!canEdit} onSave={onSave}>
        {labels.length === 0 ? (
          <button
            type="button"
            onClick={(e) => e.stopPropagation()}
            className="min-w-[22px] inline-flex items-center justify-center rounded border border-dashed border-muted-foreground/25 px-1 py-0.5 text-[9px] font-medium leading-none text-muted-foreground/60 hover:border-muted-foreground/50 hover:text-muted-foreground transition-colors print:hidden"
            title="Definir responsabilidade médica"
            aria-label="Definir responsabilidade médica"
          >
            +
          </button>
        ) : (
          <button
            type="button"
            onClick={(e) => e.stopPropagation()}
            className="inline-flex flex-col items-center justify-center rounded border px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide leading-none transition-colors print:hidden"
            style={{ color, borderColor: `${color}40` }}
            title={`Responsabilidade: ${labels.join(" + ")}${office ? ` • ${office}` : ""} — clique para alterar`}
          >
            <span className="leading-none">{labels.join(" + ")}</span>
            {office && <span className="opacity-60 text-[8px] leading-none mt-0.5">{office}</span>}
          </button>
        )}
      </ResponsibilityPopover>
    </div>
  );
}

export function EmergencyPatientCard({
  patient,
  onUpdate,
  onDelete,
  onUndelete,
  onTransfer,
  onPrintPatient,
  onRefetch,
  forceCollapsed,
}: EmergencyPatientCardProps) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { currentDepartment } = useDepartment();
  // Campos que a gestão da unidade ligou para este setor (Gestão › Instituição › Campos do leito).
  const { showField } = useFieldSettings();
  const { subsectorName } = useUnitSectors();
  const SECTOR_LABELS: Record<Sector, string> = {
    ...DEFAULT_SECTOR_LABELS,
    red: subsectorName(currentDepartment, "red"),
    yellow: subsectorName(currentDepartment, "yellow"),
    blue: subsectorName(currentDepartment, "blue"),
    outside: subsectorName(currentDepartment, "outside"),
  };
  const show = (key: string) => showField(currentDepartment, key);
  const cardColumns = ([["diagnoses", "1.15fr"], ["medicalHistory", "1fr"], ["relevantExams", "1fr"], ["dailyConducts", "1.15fr"], ["pendencies", "1.5fr"]] as const)
    .filter(([key]) => showField(currentDepartment, key)).map(([, width]) => width).join(" ");
  const { role, user } = useAuth();
  const { namesHidden } = usePrivacy();
  const isPediatric = currentDepartment === "URGÊNCIA E EMERGÊNCIA PEDIÁTRICA";
  const isAdultUe = currentDepartment === "URGÊNCIA E EMERGÊNCIA ADULTO";
  const sector: Sector = patient.sector === "green" || patient.sector === "purple" || patient.sector === "orange" ? "blue" : patient.sector || "blue";
  const tone = CARD_TONE[sector] || CARD_TONE.blue;

  const [isCollapsed, setIsCollapsed] = useState(() => forceCollapsed ?? isMobileViewport());
  const [isExpanded, setIsExpanded] = useState(false);
  const [activeColumn, setActiveColumn] = useState<UeColumn | null>(null);
  const [editingAdmission, setEditingAdmission] = useState(false);

  const [editOpen, setEditOpen] = useState(false);
  const [movementType, setMovementType] = useState<"ALTA" | "ÓBITO" | "TRANSFERÊNCIA" | null>(null);
  const [movementOpen, setMovementOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [hemoOpen, setHemoOpen] = useState(false);
  const [docsOpen, setDocsOpen] = useState(false);
  const [movementSheetOpen, setMovementSheetOpen] = useState(false);
  const [reallocationOpen, setReallocationOpen] = useState(false);
  const [dietOpen, setDietOpen] = useState(false);
  const [bedRequestOpen, setBedRequestOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [utiTransferOpen, setUtiTransferOpen] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [examCurvesOpen, setExamCurvesOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  // Alocação vinda do banco de pacientes pode pedir a admissão inteligente deste leito.
  useEffect(() => {
    const onOpen = (e: Event) => { if ((e as CustomEvent<{ patientId: string }>).detail?.patientId === patient.id) setInfoOpen(true); };
    window.addEventListener(SMART_ADMISSION_EVENT, onOpen);
    return () => window.removeEventListener(SMART_ADMISSION_EVENT, onOpen);
  }, [patient.id]);
  const [sepsisWizardOpen, setSepsisWizardOpen] = useState(false);
  const [strokeWizardOpen, setStrokeWizardOpen] = useState(false);
  const [chestPainWizardOpen, setChestPainWizardOpen] = useState(false);

  const { activeProtocol: sepsisProtocol, isProtocolActive: hasSepsis, refetch: refetchSepsis } = useSepsisProtocol(patient.id);
  const { activeProtocol: strokeProtocol, isProtocolActive: hasStroke, refetch: refetchStroke } = useStrokeProtocol(patient.id);
  const { activeProtocol: chestPainProtocol, isProtocolActive: hasChestPain, refetch: refetchChestPain } = useChestPainProtocol(patient.id);
  const { recordChange } = useConductHistory(patient.id);
  const activeProtocol = hasSepsis ? "Sepse" : hasStroke ? "AVC" : hasChestPain ? "Dor Torácica" : null;

  const stayTimer = useSectorStayTimer(patient.admissionDate);
  const admission = useMemo(() => parseAdmission(patient.admissionDate), [patient.admissionDate]);
  // O selo do PSM vem só do que foi escolhido no próprio selo; o texto das pendências não o altera.
  const psmState = (patient.psmStatus as PsmState | null | undefined) ?? null;

  // Visitante, Recepção e Enfermagem: somente leitura. Porta: só os pacientes que criou.
  const canEdit = useMemo(() => {
    if (role === "visitante" || role === "recepcao" || role === "enfermagem") return false;
    if (role === "porta") return patient.createdBy === user?.id;
    return true;
  }, [role, user?.id, patient.createdBy]);
  const canMove = role === "medico" || role === "admin";

  useEffect(() => {
    if (forceCollapsed !== undefined) setIsCollapsed(forceCollapsed);
  }, [forceCollapsed]);

  useEffect(() => {
    if (!isExpanded) setEditingAdmission(false);
  }, [isExpanded]);

  const update = (changes: Partial<Patient>) => {
    // Histórico de condutas: registra inclusões, remoções e edições nos campos clínicos
    for (const field of TRACKED_LIST_FIELDS) {
      const next = changes[field] as string[] | undefined;
      if (next === undefined) continue;
      describeListChange((patient[field] as string[]) || [], next).forEach((c) => recordChange({ fieldName: field, ...c }));
    }
    if (changes.admissionHistory !== undefined && (changes.admissionHistory || "") !== (patient.admissionHistory || "")) {
      recordChange({ fieldName: "admissionHistory", oldValue: patient.admissionHistory || null, newValue: changes.admissionHistory || null });
    }
    onUpdate({ ...patient, ...changes });
  };

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: `${label} copiado`, description: text });
    } catch {
      toast({ title: "Não foi possível copiar", variant: "destructive" });
    }
  };

  const handleTab = (column: UeColumn) => {
    const idx = COLUMN_ORDER.indexOf(column);
    setActiveColumn(COLUMN_ORDER[(idx + 1) % COLUMN_ORDER.length]);
  };

  const guardMovement = (action: () => void) => {
    if (activeProtocol) {
      toast({
        title: `Protocolo ${activeProtocol} ativo`,
        description: `Finalize o protocolo de ${activeProtocol} antes de realizar movimentações.`,
        variant: "destructive",
      });
      return;
    }
    action();
  };

  const openMovement = (type: "ALTA" | "ÓBITO" | "TRANSFERÊNCIA") =>
    guardMovement(() => { setMovementType(type); setMovementOpen(true); });

  const handleSaveAdmission = (value: string) => {
    setEditingAdmission(false);
    if (!value) return;
    const d = new Date(value);
    if (!isNaN(d.getTime())) update({ admissionDate: d.toISOString() });
  };

  const isFixedSlot = ["red", "yellow", "blue"].includes(sector) && /^[VAZ]\d{2}$/.test(patient.bedNumber);
  const displayName = maskName(patient.name, namesHidden);
  const showAllocationBar = hasAllocationStatusBar(patient);
  const showSepsisBanner = hasSepsis && sepsisProtocol?.outcome == null;
  const showStrokeBanner = hasStroke && strokeProtocol?.outcome == null;
  const showChestPainBanner = hasChestPain && chestPainProtocol?.outcome == null;
  const hasTopBar = showAllocationBar || showSepsisBanner || showStrokeBanner || showChestPainBanner;
  const isPalliative = isPalliativePatient(patient);

  // Ações do paciente: renderizadas na coluna lateral (tablet/computador)
  // e no canto da linha do paciente (celular).
  const actionControls = (
    <>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-6 w-6 text-muted-foreground hover:text-foreground" title="Ações do paciente">
                    <MoreVertical className="h-3 w-3" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="sector-menu bg-popover border shadow-lg z-50 w-60" style={{ ["--clinical-glass-tone" as string]: ({ red: "var(--critical)", yellow: "var(--warning)", blue: "var(--stable)" } as Record<string, string>)[sector] || "var(--primary)" }}>
                  {role === "porta" && sector === "outside" && (
                    <DropdownMenuItem onClick={() => setBedRequestOpen(true)}>
                      <BedDouble className="h-4 w-4 mr-2 text-muted-foreground" />
                      Solicitar leito
                    </DropdownMenuItem>
                  )}

                  {role !== "porta" && (
                    <>
                      {onPrintPatient && show("printCase") && (
                        <DropdownMenuItem onClick={() => onPrintPatient(patient.id)}>
                          <Printer className="h-4 w-4 mr-2 text-muted-foreground" />
                          Imprimir caso
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuSeparator />
                      {onTransfer && canEdit && show("reallocation") && (
                        <DropdownMenuItem onClick={() => setReallocationOpen(true)}>
                          <Shuffle className="h-4 w-4 mr-2 text-muted-foreground" />
                          Realocação
                        </DropdownMenuItem>
                      )}

                      {canMove && patient.name && show("movement") && (
                        <DropdownMenuItem onClick={() => setMovementSheetOpen(true)}>
                          <ArrowLeftRight className="h-4 w-4 mr-2 text-muted-foreground" />
                          Movimentação
                          {activeProtocol && <AlertCircle className="h-3 w-3 ml-auto text-warning" />}
                        </DropdownMenuItem>
                      )}

                      {patient.name && (
                        <>
                          <DropdownMenuSeparator />
                          {show("documents") && <DropdownMenuItem onClick={() => setDocsOpen(true)}>
                            <FolderOpen className="h-4 w-4 mr-2 text-muted-foreground" />
                            Documentos e solicitações
                          </DropdownMenuItem>}
                          {show("sepsis") && <DropdownMenuItem onClick={() => setSepsisWizardOpen(true)}>
                            <Activity className={cn("h-4 w-4 mr-2 text-muted-foreground", hasSepsis && "animate-pulse")} />
                            {hasSepsis ? "Protocolo Sepse (ativo)" : "Protocolo Sepse"}
                          </DropdownMenuItem>}
                        </>
                      )}

                      {isFixedSlot && canEdit && show("emptyBed") && (
                        <>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={() => {
                              onUpdate({ ...patient, ...RELEASED_BED_FIELDS, isVacant: true, bedStatus: "available" });
                              toast({ title: "Leito esvaziado", description: `${patient.bedNumber} voltou para o estado disponível.` });
                            }}
                          >
                            <BedDouble className="h-4 w-4 mr-2 text-muted-foreground" />
                            Esvaziar leito
                          </DropdownMenuItem>
                        </>
                      )}

                      {onDelete && canEdit && (
                        <>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onClick={() => setDeleteOpen(true)} className="text-destructive focus:text-destructive">
                            <Trash2 className="h-4 w-4 mr-2" />
                            Excluir paciente
                          </DropdownMenuItem>
                        </>
                      )}
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
              <CollapsibleTrigger asChild>
                <Button variant="ghost" size="icon" className="h-6 w-6 text-muted-foreground hover:text-foreground" title={isExpanded ? "Retrair detalhes" : "Expandir detalhes"}>
                  <ChevronDown className={cn("h-4 w-4 transition-transform", isExpanded && "rotate-180")} />
                </Button>
              </CollapsibleTrigger>
    </>
  );

  return (
    <>
      <div className="relative">
      <AllocationStatusBar patient={patient} />
      {showSepsisBanner && sepsisProtocol && (
        <SepsisActiveBanner
          protocolCreatedAt={sepsisProtocol.created_at}
          openingDate={sepsisProtocol.opening_date}
          openingTime={sepsisProtocol.opening_time}
          outcome={sepsisProtocol.outcome}
          sector={sector as any}
          hasCultures={!!(sepsisProtocol.blood_culture_date && sepsisProtocol.blood_culture_time)}
          hasAntibiotic={!!(sepsisProtocol.antibiotic_administration_date && sepsisProtocol.antibiotic_administration_time)}
          antibioticDate={sepsisProtocol.antibiotic_administration_date}
          antibioticTime={sepsisProtocol.antibiotic_administration_time}
          bloodCultureTime={sepsisProtocol.blood_culture_time}
          onClick={() => setSepsisWizardOpen(true)}
        />
      )}
      {showStrokeBanner && strokeProtocol && (
        <StrokeActiveBanner
          protocolCreatedAt={strokeProtocol.created_at}
          openingDate={strokeProtocol.opening_date}
          openingTime={strokeProtocol.opening_time}
          outcome={strokeProtocol.outcome}
          sector={sector as any}
          hasCt={!!(strokeProtocol.ct_date && strokeProtocol.ct_time)}
          hasThrombolysis={!!(strokeProtocol.thrombolysis_date && strokeProtocol.thrombolysis_time)}
          ctTime={strokeProtocol.ct_time}
          thrombolysisTime={strokeProtocol.thrombolysis_time}
          nihssTotal={strokeProtocol.nihss_total}
          onClick={() => setStrokeWizardOpen(true)}
        />
      )}
      {showChestPainBanner && chestPainProtocol && (
        <ChestPainActiveBanner
          protocolCreatedAt={chestPainProtocol.created_at}
          openingDate={chestPainProtocol.opening_date}
          openingTime={chestPainProtocol.opening_time}
          outcome={chestPainProtocol.outcome}
          sector={sector as any}
          hasEcg={!!(chestPainProtocol.ecg_date && chestPainProtocol.ecg_time)}
          ecgTime={chestPainProtocol.ecg_time}
          isStemi={chestPainProtocol.is_stemi}
          heartScore={chestPainProtocol.heart_total}
          heartRiskLevel={chestPainProtocol.heart_risk_level}
          hasBalloon={!!(chestPainProtocol.balloon_date && chestPainProtocol.balloon_time)}
          balloonTime={chestPainProtocol.balloon_time}
          onClick={() => setChestPainWizardOpen(true)}
        />
      )}
      <div
        className={cn("border rounded-lg shadow-md overflow-hidden hover:shadow-lg transition-all duration-200", tone.card, tone.glass, hasTopBar && "rounded-t-none")}
        data-patient-id={patient.id}
        onPointerMove={updateClinicalGlassPointer}
        onPointerLeave={resetClinicalGlassPointer}
      >
        <Collapsible open={isExpanded} onOpenChange={setIsExpanded}>
          <div className="flex items-stretch">
            <div className={cn("flex-1 p-1.5 space-y-1.5 md:space-y-1 min-w-0", !canEdit && "[&_.cursor-pointer]:pointer-events-none")}>
              {/* Linha de identificação */}
              <div className={cn("flex flex-wrap items-center gap-1 md:gap-1.5 border-l rounded-r pl-1.5", tone.divider)}>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setIsCollapsed(!isCollapsed)}
                  className="shrink-0 h-5 w-5 p-0 text-muted-foreground hover:text-foreground"
                  title={isCollapsed ? "Expandir colunas" : "Retrair colunas"}
                >
                  {isCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </Button>

                {show("responsibility") && <BedResponsibilityChip
                  patient={patient}
                  canEdit={canEdit}
                  onSave={(responsibility, suggested) => {
                    const changes: Partial<Patient> = { medicalResponsibility: responsibility };
                    if (suggested && !patient.patientCategory) changes.patientCategory = suggested;
                    update(changes);
                  }}
                />}

                {/* Nome + DN + idade */}
                <div className="flex-1 max-md:basis-full max-md:order-1 flex items-center gap-x-2 gap-y-0.5 md:gap-3 min-w-0 flex-wrap">
                  {/* Celular: nome ocupa a linha inteira; no computador o wrapper some (md:contents) */}
                  <div className="flex w-full min-w-0 items-center gap-1 md:contents">
                  {isPalliative && <PalliativeButterflyIcon />}
                  {namesHidden ? (
                    <span className="text-xs md:text-sm font-semibold tracking-widest opacity-70">{displayName}</span>
                  ) : (
                    <InlineEditableField
                      value={patient.name}
                      onUpdate={(v) => update({
                        name: v,
                        // Primeira identificação do paciente marca a entrada na emergência
                        ...(!patient.admissionDate && v.trim() ? { admissionDate: new Date().toISOString() } : {}),
                      })}
                      placeholder="NOME DO PACIENTE"
                      className="text-xs md:text-sm font-semibold break-words"
                      colorVariant={sector}
                    />
                  )}
                  <div className="shrink-0 flex items-center gap-0.5 -ml-1 print:hidden">
                    {patient.name && !namesHidden && (
                      <button
                        type="button"
                        onClick={() => copyText(patient.name, "Nome")}
                        className="h-5 w-5 inline-flex items-center justify-center rounded card-mini-action text-muted-foreground/70 transition-colors"
                        title="Copiar nome"
                      >
                        <Copy className="h-3 w-3" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setInfoOpen(true)}
                      className="h-5 w-5 inline-flex items-center justify-center rounded card-mini-action text-muted-foreground/70 transition-colors"
                      title="Admissão inteligente e dados administrativos"
                    >
                      <Info className="h-3 w-3" />
                    </button>
                    <div className={cn(showAllocationBar && "sr-only")}>
                      <AllocationPendingBadge patient={patient} onStatusChange={onRefetch} />
                    </div>
                  </div>
                  </div>
                  {/* DN, idade, PRONT. e ATEND. andam juntos: ou cabem na linha do nome, ou descem inteiros
                      para uma segunda linha (nunca metade em cada), para o cabeçalho não quebrar torto. */}
                  <div className="flex max-w-full min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 md:gap-x-3">
  <div className="shrink-0 flex items-center gap-1 text-[10px] md:text-xs text-muted-foreground">
                      <span className="font-semibold opacity-70">DN:</span>
                      <InlineEditableField
                        value={patient.birthDate || ""}
                        onUpdate={(v) => update({ birthDate: v })}
                        placeholder="DD/MM/AAAA"
                        className="w-[78px] text-center"
                        colorVariant={sector}
                      />
                      <CopyMini text={patient.birthDate || ""} label="Data de nascimento" onCopy={copyText} />
                    </div>
                    <div className="shrink-0 flex items-center gap-1 text-[10px] md:text-xs text-muted-foreground">
                      {patient.birthDate ? (
                        <span className="font-semibold tabular-nums">{getPatientAgeDisplay(patient)}</span>
                      ) : (
                        <>
                          <InlineEditableField
                            value={String(patient.age || "").replace(/\s*anos?\s*$/i, "")}
                            onUpdate={(v) => update({ age: v })}
                            placeholder="IDADE"
                            className="w-10 text-center"
                            colorVariant={sector}
                          />
                          {/^\d+$/.test(String(patient.age || "").replace(/\s*anos?\s*$/i, "").trim()) && <span>anos</span>}
                        </>
                      )}
                      <CopyMini text={getPatientAgeDisplay(patient)} label="Idade" onCopy={copyText} />
                    </div>
                    {/* PRONT. / ATEND. — logo após a idade, clique para copiar */}
                    <AdminIdentifiers patient={patient} onCopy={copyText} />
                  </div>
                </div>
                {/* Ações (celular): no canto da linha do paciente */}
                <div className="md:hidden ml-auto flex items-center gap-0.5 shrink-0 print:hidden">
                  {actionControls}
                </div>

                {/* TPS · ADM emergência · PSM */}
                <div className="max-md:order-2 flex items-center gap-1 flex-wrap md:flex-nowrap w-full md:w-auto mt-0.5 md:mt-0">
                  <div
                    className={cn(
                      "shrink-0 flex items-center justify-center gap-1 min-w-[84px] px-2 py-0.5 rounded-md border",
                      !show("stayTime") && "hidden",
                      stayTimer ? stayTimer.colorClasses : "text-muted-foreground bg-muted/50 border-transparent",
                      stayTimer?.level === "pulsing" && "animate-pulse"
                    )}
                    title="Tempo de permanência no setor (desde a entrada na emergência)"
                  >
                    <span className="text-[9px] font-bold">TPS:</span>
                    <span className="text-xs font-bold tabular-nums">{stayTimer ? formatTps(stayTimer.totalMinutes) : "—"}</span>
                  </div>

                  <div className={cn(!show("admissionDate") && "hidden", "shrink-0 flex items-center gap-1 text-muted-foreground bg-muted/50 px-1.5 py-0.5 rounded border border-transparent transition-colors", tone.chip)}>
                    <span className="text-[9px]">ADM emergência:</span>
                    {editingAdmission && canEdit ? (
                      <input
                        type="datetime-local"
                        autoFocus
                        defaultValue={admission ? toLocalInput(admission) : toLocalInput(new Date())}
                        className={cn("bg-background text-foreground border rounded px-1 text-[10px] h-5 outline-none", SECTOR_INPUT[sector])}
                        onBlur={(e) => handleSaveAdmission(e.currentTarget.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleSaveAdmission(e.currentTarget.value);
                          if (e.key === "Escape") setEditingAdmission(false);
                        }}
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => canEdit && setEditingAdmission(true)}
                        className={cn("text-[10px] font-medium tabular-nums rounded-sm px-0.5", SECTOR_FIELD_HOVER[sector])}
                        title="Data e hora de entrada na emergência"
                      >
                        {admission ? formatAdmission(admission) : "DD/MM HH:MM"}
                      </button>
                    )}
                  </div>

                  {show("psm") && psmState === "ir_para" && (
                    <BedRequestField
                      value={patient.bedRequestNumber || null}
                      canEdit={canEdit}
                      onChange={(n) => update({ psmStatus: "ir_para", psmDetail: patient.psmDetail ?? null, bedRequestNumber: n })}
                      onCopy={copyText}
                    />
                  )}
                  <div className={cn("shrink-0 flex items-center", !show("psm") && "hidden")}>
                    <PsmStatusMenu
                      state={psmState}
                      detail={patient.psmStatus ? patient.psmDetail ?? null : null}
                      canEdit={canEdit}
                      onChange={(next) => update({
                        psmStatus: next.psmStatus ?? null,
                        psmDetail: next.psmDetail ?? null,
                        bedRequestNumber: next.psmStatus === "ir_para" ? (next.bedRequestNumber !== undefined ? next.bedRequestNumber : patient.bedRequestNumber ?? null) : null,
                      })}
                    />
                  </div>
                </div>
              </div>

              {/* 5 colunas */}
              <SmoothCollapse open={!isCollapsed} className="!mt-0">
                <div className="grid grid-cols-1 md:[grid-template-columns:var(--card-cols)] gap-y-0 pt-1" style={{ ["--card-cols" as string]: cardColumns }}>
                  <div className={cn(COLUMN_CELL, COLUMN_HOVER[sector], !show("diagnoses") && "hidden")}>
                    <InlineEditableArray
                      items={patient.diagnoses || []}
                      onUpdate={(items) => update({ diagnoses: items })}
                      label="Hipóteses | Diagnósticos"
                      headerActions={<>{canEdit && <QuickTemplates title="Hipóteses frequentes" groups={QUICK_DIAGNOSES} items={patient.diagnoses || []} onChange={(items) => update({ diagnoses: items })} wide />}</>}
                      icon={<Stethoscope className="h-2.5 w-2.5 text-muted-foreground" />}
                      iconColorClass="text-muted-foreground hover:text-foreground"
                      alwaysShowAll
                      compact
                      highlightedIndices={patient.highlightedDiagnoses || []}
                      onUpdateHighlights={(indices) => update({ highlightedDiagnoses: indices })}
                      onUpdateBoth={(items, highlights) => update({ diagnoses: items, highlightedDiagnoses: highlights })}
                      fieldId="diagnoses"
                      isActive={activeColumn === "diagnoses"}
                      onTabPress={() => handleTab("diagnoses")}
                      onEnterPress={() => setActiveColumn("diagnoses")}
                      highlightColorVariant={sector}
                    />
                  </div>
                  <div className={cn(COLUMN_CELL, COLUMN_HOVER[sector], !show("medicalHistory") && "hidden")}>
                    <InlineEditableArray
                      items={patient.medicalHistory || []}
                      onUpdate={(items) => update({ medicalHistory: items })}
                      label="Antecedentes | Comorbidades"
                      headerActions={canEdit ? (
                        <ComorbidityTemplates items={patient.medicalHistory || []} onChange={(items) => update({ medicalHistory: items })} />
                      ) : undefined}
                      icon={<Activity className="h-2.5 w-2.5 text-muted-foreground" />}
                      iconColorClass="text-muted-foreground hover:text-foreground"
                      alwaysShowAll
                      compact
                      highlightedIndices={patient.highlightedMedicalHistory || []}
                      onUpdateHighlights={(indices) => update({ highlightedMedicalHistory: indices })}
                      onUpdateBoth={(items, highlights) => update({ medicalHistory: items, highlightedMedicalHistory: highlights })}
                      fieldId="antecedentes"
                      isActive={activeColumn === "antecedentes"}
                      onTabPress={() => handleTab("antecedentes")}
                      onEnterPress={() => setActiveColumn("antecedentes")}
                      highlightColorVariant={sector}
                    />
                  </div>
                  <div className={cn(COLUMN_CELL, COLUMN_HOVER[sector], !show("relevantExams") && "hidden")}>
                    <InlineEditableArray
                      items={patient.relevantExams || []}
                      onUpdate={(items) => update({ relevantExams: items })}
                      label="Exames Complementares"
                      renderItemActions={(item, index) => (
                        <ItemStatusButton item={item} disabled={!canEdit} pendingLabel="Solicitado" doneLabel="Realizado"
                          onChange={(next) => update({ relevantExams: (patient.relevantExams || []).map((it, i) => (i === index ? next : it)) })} />
                      )}
                      icon={<FlaskConical className="h-2.5 w-2.5 text-muted-foreground" />}
                      iconColorClass="text-muted-foreground hover:text-foreground"
                      headerActions={canEdit ? (
                        <>
                          <QuickTemplates title="Exames frequentes" groups={QUICK_EXAMS} items={patient.relevantExams || []} onChange={(items) => update({ relevantExams: items })} />
                          {FEATURE_FLAGS.EXAMINUS_AI_ENABLED && (
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-4 w-4 text-muted-foreground hover:text-foreground"
                              onClick={(e) => { e.stopPropagation(); setExamCurvesOpen(true); }}
                              title="Adicionar curva de exames"
                            >
                              <TrendingUp className="h-3 w-3" />
                            </Button>
                          )}
                        </>
                      ) : undefined}
                      alwaysShowAll
                      compact
                      fieldId="exames"
                      isActive={activeColumn === "exames"}
                      onTabPress={() => handleTab("exames")}
                      onEnterPress={() => setActiveColumn("exames")}
                      highlightColorVariant={sector}
                    />
                  </div>
                  <div className={cn(COLUMN_CELL, COLUMN_HOVER[sector], !show("dailyConducts") && "hidden")}>
                    <InlineEditableArray
                      items={patient.utiDailyConducts || []}
                      onUpdate={(items) => update({ utiDailyConducts: items })}
                      label="Plano Terapêutico"
                      headerActions={<>{canEdit && <QuickTemplates title="Condutas frequentes" groups={QUICK_PLAN} items={patient.utiDailyConducts || []} onChange={(items) => update({ utiDailyConducts: items })} />}</>}
                      renderItemActions={(item, index) => (
                        <ItemStatusButton item={item} disabled={!canEdit} doneLabel="Feito"
                          onChange={(next) => update({ utiDailyConducts: (patient.utiDailyConducts || []).map((it, i) => (i === index ? next : it)) })} />
                      )}
                      icon={<FileText className="h-2.5 w-2.5 text-muted-foreground" />}
                      iconColorClass="text-muted-foreground hover:text-foreground"
                      alwaysShowAll
                      compact
                      highlightedIndices={patient.highlightedConducts || []}
                      onUpdateHighlights={(indices) => update({ highlightedConducts: indices })}
                      onUpdateBoth={(items, highlights) => update({ utiDailyConducts: items, highlightedConducts: highlights })}
                      fieldId="condutas"
                      isActive={activeColumn === "condutas"}
                      onTabPress={() => handleTab("condutas")}
                      onEnterPress={() => setActiveColumn("condutas")}
                      highlightColorVariant={sector}
                    />
                  </div>
                  <div className={cn(COLUMN_CELL, COLUMN_HOVER[sector], !show("pendencies") && "hidden")}>
                    <InlineEditableArray
                      items={patient.pendencies || []}
                      onUpdate={(items) => update({ pendencies: items })}
                      label="Programações | Pendências"
                      icon={<ClipboardList className="h-2.5 w-2.5 text-muted-foreground" />}
                      iconColorClass="text-muted-foreground hover:text-foreground"
                      headerActions={
                        <>
                          <PatientTimelineButton patientId={patient.id} patientName={patient.name} tracked={[
                            { label: "Pendências", items: patient.pendencies || [] },
                            { label: "Plano terapêutico", items: patient.utiDailyConducts || [], doneLabel: "Feito" },
                            { label: "Exames complementares", items: patient.relevantExams || [], pendingLabel: "Solicitado", doneLabel: "Realizado" },
                          ]} />
                          {canEdit && (
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-4 w-4 text-muted-foreground hover:text-foreground"
                              onClick={(e) => { e.stopPropagation(); setTemplatesOpen(true); }}
                              title="Templates rápidos"
                            >
                              <Zap className="h-3 w-3" />
                            </Button>
                          )}
                        </>
                      }
                      renderItemActions={(item, index) => (
                        <ItemStatusButton item={item} disabled={!canEdit}
                          onChange={(next) => update({ pendencies: (patient.pendencies || []).map((it, i) => (i === index ? next : it)) })} />
                      )}
                      alwaysShowAll
                      compact
                      highlightedIndices={patient.highlightedPendencies || []}
                      onUpdateHighlights={(indices) => update({ highlightedPendencies: indices })}
                      onUpdateBoth={(items, highlights) => update({ pendencies: items, highlightedPendencies: highlights })}
                      fieldId="pendencias"
                      isActive={activeColumn === "pendencias"}
                      onTabPress={() => handleTab("pendencias")}
                      onEnterPress={() => setActiveColumn("pendencias")}
                      highlightColorVariant={sector}
                    />
                  </div>
                </div>
              </SmoothCollapse>
            </div>

            {/* Ações (tablet/computador) */}
            <div className={cn(
              "hidden md:flex items-center justify-center gap-0.5 px-1 py-1 border-l border-border/30 bg-muted/20",
              isCollapsed ? "flex-row" : "flex-col"
            )}>
              {actionControls}
            </div>
          </div>

          {/* Área expandida: notas clínicas + administrativo */}
          <CollapsibleContent className={COLLAPSIBLE_CONTENT_MOTION}>
            <div className={cn("border-t border-border/30 p-3 space-y-3 bg-muted/5", !canEdit && "[&_.cursor-pointer]:pointer-events-none")}>
              {/* Notas clínicas (substituem o campo único de história admissional) */}
              {show("clinicalNotes") && <ClinicalNotesPanel
                patientId={patient.id}
                isVacant={!!patient.isVacant || !String(patient.name ?? "").trim()}
                canEdit={canEdit}
                legacyAdmission={patient.admissionHistory}
              />}

              <div className={cn("space-y-2", !show("medicalRecord") && !show("attendance") && !show("insurance") && "hidden")}>
                <div className="flex items-center gap-2">
                  <FolderOpen className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Administrativo</span>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                  {([
                    ["PRONTUÁRIO", "medicalRecordNumber"],
                    ["ATENDIMENTO", "attendanceNumber"],
                    ["CONVÊNIO", "insuranceCompany"],
                    ["PLANO", "insurancePlan"],
                  ] as const).filter(([, key]) => show(key === "medicalRecordNumber" ? "medicalRecord" : key === "attendanceNumber" ? "attendance" : "insurance")).map(([label, key]) => (
                    <div key={key} className="bg-muted/30 border border-border/30 rounded-md p-2">
                      <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide block mb-1">{label}</span>
                      <InlineEditableField
                        value={(patient[key] as string) || ""}
                        onUpdate={(v) => update({ [key]: v || null } as Partial<Patient>)}
                        placeholder="—"
                        className="text-sm"
                        colorVariant={sector}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </CollapsibleContent>
        </Collapsible>
      </div>
      </div>

      <EditPatientDialog patient={patient} open={editOpen} onOpenChange={setEditOpen} onSave={(p) => { onUpdate(p); setEditOpen(false); }} />

      <PatientInfoDialog
        open={infoOpen}
        onOpenChange={setInfoOpen}
        patient={patient}
        canEdit={canEdit}
        onApply={async (changes) => update({
          ...changes,
          // Primeira identificação do paciente (inclusive pela admissão inteligente) marca a entrada
          ...(!patient.admissionDate && changes.name?.trim() ? { admissionDate: new Date().toISOString() } : {}),
        })}
      />

      <QuickTemplatesDialog
        open={templatesOpen}
        onOpenChange={setTemplatesOpen}
        patientName={patient.name}
        onAddTemplates={(templates) => {
          if (!templates?.length) return;
          update({ pendencies: [...(patient.pendencies || []), ...templates.map((t) => t.toUpperCase())] });
          toast({ title: `${templates.length} template(s) adicionado(s)` });
        }}
      />

      {FEATURE_FLAGS.EXAMINUS_AI_ENABLED && (
        <ExamCurvesDialog
          open={examCurvesOpen}
          onOpenChange={setExamCurvesOpen}
          patientName={patient.name}
          onAddCurves={async (curves: string[]) => {
            if (!curves?.length) return;
            update({ relevantExams: [...(patient.relevantExams || []), ...curves.map((c) => c.toUpperCase())] });
          }}
        />
      )}

      <SepsisProtocolWizardDialog
        patient={patient}
        isOpen={sepsisWizardOpen}
        onClose={() => setSepsisWizardOpen(false)}
        onSuccess={() => refetchSepsis()}
        existingProtocolId={sepsisProtocol?.id || null}
      />
      <StrokeProtocolWizardDialog
        patient={patient}
        isOpen={strokeWizardOpen}
        onClose={() => setStrokeWizardOpen(false)}
        onSuccess={() => refetchStroke()}
        existingProtocolId={strokeProtocol?.id || null}
      />
      <ChestPainProtocolWizardDialog
        patient={patient}
        isOpen={chestPainWizardOpen}
        onClose={() => setChestPainWizardOpen(false)}
        onSuccess={() => refetchChestPain()}
        existingProtocolId={chestPainProtocol?.id || null}
      />

      <PatientMovementDialog
        patient={patient}
        movementType={movementType}
        isOpen={movementOpen}
        onClose={() => { setMovementOpen(false); setMovementType(null); }}
        onSuccess={() => {
          if (onDelete) return onDelete(patient.id);
        }}
      />

      {patient.name && <PatientReportDialog patient={patient} open={reportOpen} onOpenChange={setReportOpen} />}
      {patient.name && <HemoRequestDialog patient={patient} open={hemoOpen} onOpenChange={setHemoOpen} />}
      {patient.name && docsOpen && (
        <PatientDocumentsDialog patient={patient} open={docsOpen} onOpenChange={setDocsOpen} onOpenHemo={() => setHemoOpen(true)} onOpenSepsis={() => setSepsisWizardOpen(true)} onOpenReport={() => setReportOpen(true)} onOpenDiet={() => setDietOpen(true)} />
      )}
      {movementSheetOpen && (
        <PatientMovementSheet
          patient={patient}
          open={movementSheetOpen}
          onOpenChange={setMovementSheetOpen}
          department={currentDepartment}
          utiTransit={isAdultUe}
          canProceed={() => { let ok = false; guardMovement(() => { ok = true; }); return ok; }}
          onMovementSuccess={() => { if (onDelete) return onDelete(patient.id); }}
          onTransferred={onRefetch}
        />
      )}

      {onTransfer && canEdit && (
        <PatientReallocationSheet open={reallocationOpen} onOpenChange={setReallocationOpen} patient={patient} sectorLabels={SECTOR_LABELS} onTransfer={onTransfer} onRefetch={onRefetch} />
      )}
      <DietReleaseDialog isOpen={dietOpen} onClose={() => setDietOpen(false)} patient={patient} onBirthDateChange={canEdit ? (v) => update({ birthDate: v }) : undefined} />
      <RequestBedAllocationDialog open={bedRequestOpen} onOpenChange={setBedRequestOpen} patient={patient} />

      {isAdultUe && (
        <TransferToUtiDialog
          open={utiTransferOpen}
          onOpenChange={setUtiTransferOpen}
          patient={patient}
          department={currentDepartment}
          onTransferred={onRefetch}
        />
      )}

      <PasswordConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Excluir paciente permanentemente"
        confirmLabel="Excluir definitivamente"
        description={
          <>
            Você está prestes a excluir o leito <strong className="font-bold">{patient.bedNumber}</strong> do paciente{" "}
            <strong className="font-bold">{patient.name}</strong>.
          </>
        }
        onConfirmed={async () => {
          if (!onDelete) return;
          const deleted = { ...patient };
          await onDelete(patient.id);
          toast({
            title: "Paciente excluído",
            description: `Leito ${patient.bedNumber} - ${patient.name} foi removido.`,
            action: onUndelete ? (
              <Button variant="outline" size="sm" onClick={() => onUndelete(deleted)} className="ml-auto">
                Desfazer
              </Button>
            ) : undefined,
          });
        }}
      />
    </>
  );
}
