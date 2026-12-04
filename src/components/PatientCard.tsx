import { useFieldSettings } from "@/hooks/useFieldSettings";
import { isInpatientDepartment, inpatientNoun, inpatientLongName, inpatientUnitLabel } from "@/utils/departments";
import { useState, useRef, useEffect, useCallback, useMemo, memo } from "react";
import { Patient, SectorType, MedicalResponsibility } from "@/types/patient";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ChevronDown, ChevronUp, Clock, Calendar, Edit, Trash2, Copy, ArrowRightLeft, Printer, Check, X, GripVertical, MoreVertical, Maximize2, TrendingUp, Heart, Skull, Sparkles, Star, FileText, Pencil, Plus, CheckCircle2, BedDouble, Settings, Zap, AlertCircle, CircleCheck, Activity, Shuffle, FileEdit, AlertTriangle, Utensils, MessageSquare, XCircle, Stethoscope, Brain, LayoutList, ArrowUpCircle, ShieldAlert } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import { EditPatientDialog } from "./EditPatientDialog";
import { PatientMovementDialog } from "./PatientMovementDialog";
import { MedicalResponsibilityDialog } from "./MedicalResponsibilityDialog";
import { MedicalResponsibilityIndicator } from "./MedicalResponsibilityIndicator";
import { InternmentStatusDialog } from "./InternmentStatusDialog";
import { QuickTemplatesDialog } from "./QuickTemplatesDialog";

import { ExamCurvesDialog } from "./ExamCurvesDialog";
import { FEATURE_FLAGS } from "@/config/featureFlags";
import { AllocationPendingBadge } from "./AllocationPendingBadge";
import { PalliativeButterflyIcon } from "./PalliativeButterflyIcon";
import { RequestBedAllocationDialog } from "./RequestBedAllocationDialog";
import { BedSelectionDialog } from "./BedSelectionDialog";
import { BedSwapDialog } from "./BedSwapDialog";
import { DietReleaseDialog } from "./DietReleaseDialog";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useAgeCalculator } from "@/hooks/useAgeCalculator";
import { useDepartment } from "@/contexts/DepartmentContext";
import { useAuth } from "@/contexts/AuthContext";
import { useBedAllocationRequests } from "@/hooks/useBedAllocationRequests";
import { formatAgeDisplay, getPatientAgeDisplay } from "@/utils/ageDisplay";
import { differenceInDays, differenceInHours, differenceInMinutes, parseISO, isValid, parse } from "date-fns";
import { useSectorStayTimer } from "@/hooks/useSectorStayTimer";
import { usePrivacy, maskName } from "@/contexts/PrivacyContext";
import { useConductHistory } from "@/hooks/useConductHistory";
import { ConductHistoryDialog } from "./ConductHistoryDialog";

import { ScrollArea } from "@/components/ui/scroll-area";
import { whitelabel, brandHex } from "@/config/whitelabel";
import { useHospital } from "@/contexts/HospitalContext";
import { useSepsisProtocol } from "@/hooks/useSepsisProtocol";
import { useStrokeProtocol } from "@/hooks/useStrokeProtocol";
import { useChestPainProtocol } from "@/hooks/useChestPainProtocol";
import { SepsisActiveBanner } from "./SepsisActiveBanner";
import { StrokeActiveBanner } from "./StrokeActiveBanner";
import { ChestPainActiveBanner } from "./ChestPainActiveBanner";
import { SepsisProtocolWizardDialog } from "./SepsisProtocolWizardDialog";
import { StrokeProtocolWizardDialog } from "./StrokeProtocolWizardDialog";
import { ChestPainProtocolWizardDialog } from "./ChestPainProtocolWizardDialog";

import { PatientInfoDialog } from "./PatientInfoDialog";
import { Info } from "lucide-react";
import {
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
  DropdownMenuPortal,
} from "@/components/ui/dropdown-menu";
import { HeartPulse } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { PasswordConfirmDialog } from "@/components/PasswordConfirmDialog";
import { escapeHtml } from "@/utils/escapeHtml";

// Helper function to format date input as DD/MM/YYYY
const formatDateInput = (value: string): string => {
  // Remove all non-numeric characters
  const numbers = value.replace(/\D/g, '');
  
  // Format as DD/MM/YYYY
  if (numbers.length <= 2) {
    return numbers;
  } else if (numbers.length <= 4) {
    return `${numbers.slice(0, 2)}/${numbers.slice(2)}`;
  } else {
    return `${numbers.slice(0, 2)}/${numbers.slice(2, 4)}/${numbers.slice(4, 8)}`;
  }
};

// Helper function to parse text arrays (extracted to avoid duplication)
const parseTextArray = (value: string | null): string[] => {
  if (!value) return [];
  if (value.startsWith('[')) {
    try {
      return JSON.parse(value);
    } catch {
      return value.split('\n').filter(line => line.trim());
    }
  }
  return value.split('\n').filter(line => line.trim());
};

const updateClinicalGlassPointer = (event: React.PointerEvent<HTMLElement>) => {
  if (event.pointerType === "touch") return;
  const bounds = event.currentTarget.getBoundingClientRect();
  const x = ((event.clientX - bounds.left) / bounds.width) * 100;
  const y = ((event.clientY - bounds.top) / bounds.height) * 100;
  event.currentTarget.style.setProperty("--clinical-glass-x", `${x}%`);
  event.currentTarget.style.setProperty("--clinical-glass-y", `${y}%`);
};

const resetClinicalGlassPointer = (event: React.PointerEvent<HTMLElement>) => {
  event.currentTarget.style.setProperty("--clinical-glass-x", "35%");
  event.currentTarget.style.setProperty("--clinical-glass-y", "20%");
};

// Helper to extract index from drag-and-drop ID (format: "prefix-X" or "prefix-sub-X")
const extractIndexFromDragId = (id: string | number): number => {
  const parts = String(id).split('-');
  return parseInt(parts[parts.length - 1]);
};

// Helper to safely reorder array items via drag-and-drop
const handleArrayDragReorder = <T,>(
  event: DragEndEvent,
  items: T[],
  onReorder: (reordered: T[]) => void
): void => {
  const { active, over } = event;
  if (!over || active.id === over.id) return;
  
  const oldIndex = extractIndexFromDragId(active.id);
  const newIndex = extractIndexFromDragId(over.id);
  
  if (isNaN(oldIndex) || isNaN(newIndex) || oldIndex < 0 || newIndex < 0 || 
      oldIndex >= items.length || newIndex >= items.length) {
    return;
  }
  
  onReorder(arrayMove(items, oldIndex, newIndex));
};

// Auto-resize textarea component
interface AutoResizeTextareaProps {
  value: string;
  onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  onBlur?: () => void;
  placeholder?: string;
  className?: string;
  inputRef?: React.RefObject<HTMLTextAreaElement>;
}

const AutoResizeTextarea = memo(({ value, onChange, onKeyDown, onBlur, placeholder, className, inputRef }: AutoResizeTextareaProps) => {
  const internalRef = useRef<HTMLTextAreaElement>(null);
  const textareaRef = inputRef || internalRef;

  useEffect(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      // Save cursor position before resize
      const { selectionStart, selectionEnd } = textarea;
      textarea.style.height = 'auto';
      textarea.style.height = `${textarea.scrollHeight}px`;
      // Restore cursor position after resize to prevent jumping
      if (document.activeElement === textarea) {
        textarea.setSelectionRange(selectionStart, selectionEnd);
      }
    }
  }, [value]);

  return (
    <textarea
      ref={textareaRef}
      value={value}
      onChange={onChange}
      onKeyDown={onKeyDown}
      onBlur={onBlur}
      placeholder={placeholder}
      className={cn(
        "resize-none overflow-hidden w-full min-h-[20px] text-[10px] uppercase text-foreground border-0 bg-transparent p-0 focus-visible:ring-0 focus-visible:outline-none",
        className
      )}
      rows={1}
    />
  );
});

// Helper function to calculate days until discharge
const calculateDaysUntilDischarge = (dateString: string): string | null => {
  if (!dateString || dateString.trim() === '') return null;
  
  try {
    // Try parsing various date formats
    let targetDate: Date | null = null;
    
    // Try ISO format first (YYYY-MM-DD)
    targetDate = parseISO(dateString);
    
    // If invalid, try DD/MM/YYYY format
    if (!isValid(targetDate)) {
      targetDate = parse(dateString, 'dd/MM/yyyy', new Date());
    }
    
    // If still invalid, try DD-MM-YYYY format
    if (!isValid(targetDate)) {
      targetDate = parse(dateString, 'dd-MM-yyyy', new Date());
    }
    
    if (!isValid(targetDate)) return null;
    
    const today = new Date();
    today.setHours(0, 0, 0, 0); // Reset time for accurate day calculation
    targetDate.setHours(0, 0, 0, 0);
    
    const days = differenceInDays(targetDate, today);
    
    if (days < 0) {
      return `(${Math.abs(days)} dias atrás)`;
    } else if (days === 0) {
      return '(hoje)';
    } else if (days === 1) {
      return '(amanhã)';
    } else {
      return `(em ${days} dias)`;
    }
  } catch (error) {
    return null;
  }
};

interface PatientCardProps {
  patient: Patient;
  onUpdate: (updatedPatient: Patient) => void;
  onDelete?: (patientId: string) => void | Promise<void>;
  onUndelete?: (patient: Patient) => void;
  selectionMode?: boolean;
  isSelected?: boolean;
  onToggleSelection?: (patientId: string) => void;
  onTransfer?: (patientId: string, newSector: Patient['sector'], targetBedNumber?: string, vacantPlaceholderId?: string) => void;
  onPrintPatient?: (patientId: string) => void;
  onRefetch?: () => void;
}

const sectorConfig = {
  red: {
    label: "Sala Vermelha",
    color: "bg-critical/[0.04] border-critical/20 text-critical-foreground",
    badgeColor: "bg-critical text-critical-foreground hover:bg-critical/90"
  },
  yellow: {
    label: "Observação Amarela",
    color: "bg-warning/[0.04] border-warning/20 text-warning-foreground",
    badgeColor: "bg-warning text-warning-foreground hover:bg-warning/90"
  },
  blue: {
    label: "Observação Azul",
    color: "bg-stable/[0.04] border-stable/20 text-stable-foreground",
    badgeColor: "bg-stable text-stable-foreground hover:bg-stable/90"
  },
  outside: {
    label: "Fora das Alas",
    color: "bg-muted/50 border-muted-foreground/30 text-foreground",
    badgeColor: "bg-muted-foreground text-background hover:bg-muted-foreground/90"
  }
};

const sectorLabels = {
  red: "Sala Vermelha",
  yellow: "Observação Amarela",
  blue: "Observação Azul",
  outside: "Fora das Alas"
};

interface SortablePendencyItemProps {
  id: string;
  index: number;
  pendency: string;
  isHighlighted?: boolean;
  onToggleHighlight?: () => void;
  sector: Patient['sector'];
}

const SortablePendencyItem = memo(function SortablePendencyItem({ id, index, pendency, isHighlighted, onToggleHighlight, sector }: SortablePendencyItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const highlightColors = {
    red: "bg-critical/[0.05] border border-critical/40 hover:bg-critical/10 hover:border-critical/60",
    yellow: "bg-warning/[0.05] border border-warning/40 hover:bg-warning/10 hover:border-warning/60",
    blue: "bg-stable/[0.05] border border-stable/40 hover:bg-stable/10 hover:border-stable/60",
    outside: "bg-muted-foreground/[0.05] border border-muted-foreground/40 hover:bg-muted-foreground/10 hover:border-muted-foreground/60"
  };

  const sectorHoverColors = {
    red: "hover:bg-critical/[0.07]",
    yellow: "hover:bg-warning/[0.07]",
    blue: "hover:bg-stable/[0.07]",
    outside: "hover:bg-muted-foreground/[0.07]"
  };

  const highlightNumberColors = {
    red: "text-critical",
    yellow: "text-warning",
    blue: "text-stable",
    outside: "text-muted-foreground"
  };

  const starColors = {
    red: "fill-critical text-critical",
    yellow: "fill-warning text-warning",
    blue: "fill-stable text-stable",
    outside: "fill-muted-foreground text-muted-foreground"
  };

  return (
    <li
      ref={setNodeRef}
      style={style}
      className={cn(
        "text-xs text-foreground leading-tight print:text-[7.5px] print:leading-tight flex items-center gap-2 rounded px-2 -mx-1 py-1.5 group",
        isDragging ? "bg-accent/50 z-50" : sectorHoverColors[sector],
        isHighlighted && `${highlightColors[sector]} shadow-sm`
      )}
    >
      <div
        className="cursor-grab active:cursor-grabbing print:hidden"
        {...attributes}
        {...listeners}
      >
        <GripVertical className="h-3 w-3 text-muted-foreground flex-shrink-0" />
      </div>
      <span className={cn("font-semibold flex-shrink-0", isHighlighted ? highlightNumberColors[sector] : "text-muted-foreground")}>{index + 1}.</span>
      <span className={cn("flex-1", isHighlighted && "font-bold")}>{pendency}</span>
      <Button
        variant="ghost"
        size="sm"
        onClick={onToggleHighlight}
        className={cn(
          "h-5 w-5 p-0 print:hidden transition-opacity",
          isHighlighted ? "opacity-100" : "opacity-0 group-hover:opacity-100"
        )}
      >
        <Star className={cn("h-3 w-3", isHighlighted ? starColors[sector] : "text-muted-foreground")} />
      </Button>
    </li>
  );
});

// PSM status cycle configuration
const PSM_CYCLE = [
  { text: 'AGUARDANDO PSM', status: 'aguardando' as const, icon: Clock, color: 'text-amber-500', bg: 'bg-amber-50 dark:bg-amber-950/30' },
  { text: 'PSM FAVORÁVEL', status: 'favoravel' as const, icon: CircleCheck, color: 'text-green-500', bg: 'bg-green-50 dark:bg-green-950/30' },
  { text: 'PSM DESFAVORÁVEL', status: 'desfavoravel' as const, icon: AlertTriangle, color: 'text-red-500', bg: 'bg-red-50 dark:bg-red-950/30' },
  { text: 'IR PARA', status: 'ir_para' as const, icon: ArrowUpCircle, color: 'text-blue-500', bg: 'bg-blue-50 dark:bg-blue-950/30' },
];

// Terminologias equivalentes a "AGUARDANDO PSM" (reagem com o mesmo status visual)
const AGUARDANDO_ALIASES = [
  'AGUARDANDO PSM',
  'EM AUDITORIA',
  'AGUARDANDO AUTORIZAÇÃO',
  'AGUARDANDO AUTORIZACAO',
  'EM AUTORIZAÇÃO',
  'EM AUTORIZACAO',
  'SOLICITADO PROCEDIMENTO',
];

const matchesAguardandoStatus = (upper: string) =>
  AGUARDANDO_ALIASES.some(alias => upper.includes(alias));

// Map internment context to "IR PARA" destination
const INTERNMENT_TO_DESTINATION: { pattern: string; destination: string }[] = [
  { pattern: 'UTI', destination: 'IR PARA LEITO DE UTI' },
  { pattern: 'PSIQUIÁTRICA', destination: 'IR PARA O INSTITUTO VOLTA VIDA (IVV)' },
  { pattern: 'PSIQUIATRICA', destination: 'IR PARA O INSTITUTO VOLTA VIDA (IVV)' },
  { pattern: 'ENFERMARIA', destination: 'IR PARA ENFERMARIA' },
  { pattern: 'CENTRO CIRÚRGICO', destination: 'IR PARA O CENTRO CIRÚRGICO' },
  { pattern: 'CENTRO CIRURGICO', destination: 'IR PARA O CENTRO CIRÚRGICO' },
  { pattern: 'HEMODINÂMICA', destination: 'IR PARA A HEMODINÂMICA' },
  { pattern: 'HEMODINAMICA', destination: 'IR PARA A HEMODINÂMICA' },
  { pattern: 'IVV', destination: 'IR PARA O INSTITUTO VOLTA VIDA (IVV)' },
];

const getIrParaDestination = (originalText: string): string => {
  const upper = originalText.toUpperCase();
  for (const mapping of INTERNMENT_TO_DESTINATION) {
    if (upper.includes(mapping.pattern)) {
      return mapping.destination;
    }
  }
  return 'IR PARA LEITO';
};

// Extract the base context (e.g. "SOLICITADA INTERNAÇÃO EM UTI") from a pendency with PSM
const extractBaseContext = (text: string): string => {
  const upper = text.toUpperCase();
  // Remove PSM status portions including parentheses
  let base = upper
    .replace(/\s*\(?\s*(AGUARDANDO PSM|PSM FAVOR[AÁ]VEL|PSM DESFAVOR[AÁ]VEL|EM AUDITORIA|AGUARDANDO AUTORIZA[ÇC][ÃA]O|EM AUTORIZA[ÇC][ÃA]O|SOLICITADO PROCEDIMENTO)\s*\)?\s*/g, '')
    .trim();
  return base;
};

const isPsmText = (text: string) => {
  const upper = text.toUpperCase();
  return matchesAguardandoStatus(upper) || 
         upper.includes('PSM FAVORÁVEL') || upper.includes('PSM FAVORAVEL') ||
         upper.includes('PSM DESFAVORÁVEL') || upper.includes('PSM DESFAVORAVEL') ||
         upper.includes('IR PARA');
};

const getPsmCycleIndex = (text: string) => {
  const upper = text.toUpperCase();
  if (upper.includes('IR PARA')) return 3;
  if (upper.includes('PSM DESFAVORÁVEL') || upper.includes('PSM DESFAVORAVEL')) return 2;
  if (upper.includes('PSM FAVORÁVEL') || upper.includes('PSM FAVORAVEL')) return 1;
  if (matchesAguardandoStatus(upper)) return 0;
  return -1;
};

interface SortablePendencyItemCollapsedProps {
  id: string;
  index: number;
  pendency: string;
  onEdit: () => void;
  onRemove: () => void;
  isLast: boolean;
  onAddNew: () => void;
  editingField: string | null;
  isHighlighted?: boolean;
  onToggleHighlight?: () => void;
  sector: Patient['sector'];
  onCyclePsmStatus?: (index: number, newText: string, newPsmStatus: string | null) => void;
}

const SortablePendencyItemCollapsed = memo(function SortablePendencyItemCollapsed({
  id, 
  index, 
  pendency, 
  onEdit, 
  onRemove, 
  isLast, 
  onAddNew,
  editingField,
  isHighlighted,
  onToggleHighlight,
  sector,
  onCyclePsmStatus
}: SortablePendencyItemCollapsedProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const [isAnimating, setIsAnimating] = useState(false);

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const highlightColors = {
    red: "bg-critical/[0.05] border border-critical/40 hover:bg-critical/10 hover:border-critical/60",
    yellow: "bg-warning/[0.05] border border-warning/40 hover:bg-warning/10 hover:border-warning/60",
    blue: "bg-stable/[0.05] border border-stable/40 hover:bg-stable/10 hover:border-stable/60",
    outside: "bg-muted-foreground/[0.05] border border-muted-foreground/40 hover:bg-muted-foreground/10 hover:border-muted-foreground/60"
  };

  const sectorHoverColors = {
    red: "hover:bg-critical/[0.07]",
    yellow: "hover:bg-warning/[0.07]",
    blue: "hover:bg-stable/[0.07]",
    outside: "hover:bg-muted-foreground/[0.07]"
  };

  const highlightNumberColors = {
    red: "text-critical",
    yellow: "text-warning",
    blue: "text-stable",
    outside: "text-muted-foreground"
  };

  const starColors = {
    red: "fill-critical text-critical",
    yellow: "fill-warning text-warning",
    blue: "fill-stable text-stable",
    outside: "fill-muted-foreground text-muted-foreground"
  };

  const hasPsm = isPsmText(pendency);
  const currentPsmIndex = getPsmCycleIndex(pendency);
  const currentPsmConfig = currentPsmIndex >= 0 ? PSM_CYCLE[currentPsmIndex] : null;

  const handleCyclePsm = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!onCyclePsmStatus || currentPsmIndex < 0) return;
    
    setIsAnimating(true);
    setTimeout(() => setIsAnimating(false), 400);
    
    const nextIndex = (currentPsmIndex + 1) % PSM_CYCLE.length;
    const nextPsm = PSM_CYCLE[nextIndex];
    
    let newText: string;
    
    if (nextPsm.status === 'ir_para') {
      // "IR PARA" step: replace entire text with context-aware destination
      const baseContext = currentPsmIndex === 3 ? pendency : extractBaseContext(pendency);
      newText = getIrParaDestination(baseContext);
    } else if (currentPsmIndex === 3) {
      // Coming FROM "IR PARA" back to "AGUARDANDO PSM": 
      // We need to reconstruct. Use a generic format since we lost context
      newText = `AGUARDANDO PSM`;
    } else {
      // Normal cycle between AGUARDANDO/FAVORÁVEL/DESFAVORÁVEL: replace PSM portion in-place
      const upper = pendency.toUpperCase();
      newText = pendency;
      for (const psm of PSM_CYCLE) {
        if (psm.status === 'ir_para') continue; // skip IR PARA patterns for in-place replacement
        const variants = psm.status === 'aguardando'
          ? AGUARDANDO_ALIASES
          : [psm.text, psm.text.replace('Á', 'A').replace('É', 'E')];
        for (const variant of variants) {
          const idx = upper.indexOf(variant);
          if (idx >= 0) {
            newText = pendency.substring(0, idx) + nextPsm.text + pendency.substring(idx + variant.length);
            break;
          }
        }
        if (newText !== pendency) break;
      }
    }
    
    onCyclePsmStatus(index, newText.toUpperCase(), nextPsm.status);
  };

  return (
    <div 
      ref={setNodeRef}
      style={style}
      className={cn(
        "text-[10px] text-foreground leading-snug uppercase group/item rounded px-1 -mx-1 flex items-start justify-between gap-1 py-0.5",
        isDragging ? "bg-accent/50 z-50" : sectorHoverColors[sector],
        isHighlighted && `${highlightColors[sector]} shadow-sm`
      )}
    >
      <div
        className="cursor-grab active:cursor-grabbing print:hidden flex-shrink-0"
        {...attributes}
        {...listeners}
      >
        <GripVertical className="h-3 w-3 text-muted-foreground" />
      </div>
      <span 
        className="break-words flex items-start gap-1 flex-1 cursor-pointer"
        onClick={onEdit}
      >
        <span className={cn("font-semibold flex-shrink-0", isHighlighted ? highlightNumberColors[sector] : "text-muted-foreground")}>{index + 1}.</span>
        <span className={cn("break-words", isHighlighted && "font-bold")}>
          {pendency}
        </span>
      </span>
      <div className="flex items-center gap-0.5 flex-shrink-0">
        {hasPsm && currentPsmConfig && (
          <button
            onClick={handleCyclePsm}
            className={cn(
              "inline-flex items-center justify-center size-6 min-w-6 min-h-6 rounded-full border cursor-pointer print:hidden transition-all duration-300",
              sector === 'red' && "border-critical/25 bg-critical/[0.05] hover:bg-critical/10",
              sector === 'yellow' && "border-warning/25 bg-warning/[0.05] hover:bg-warning/10",
              sector === 'blue' && "border-stable/25 bg-stable/[0.05] hover:bg-stable/10",
              sector === 'outside' && "border-muted-foreground/40 bg-muted/50 hover:bg-muted",
              isAnimating && "scale-125 rotate-12"
            )}
            title={`Clique para alternar status PSM (atual: ${currentPsmConfig.text})`}
          >
            <currentPsmConfig.icon className={cn(
              "h-3 w-3 transition-all duration-300",
              currentPsmConfig.color,
              isAnimating && "scale-125"
            )} />
          </button>
        )}
        <button
          onClick={(e) => {
            e.stopPropagation();
            onToggleHighlight?.();
          }}
          className={cn(
            "hover:text-primary print:hidden transition-opacity",
            isHighlighted ? "opacity-100" : "opacity-0 group-hover/item:opacity-100"
          )}
        >
          <Star className={cn("h-3 w-3", isHighlighted ? starColors[sector] : "text-muted-foreground")} />
        </button>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          className="opacity-0 group-hover/item:opacity-100 hover:text-destructive"
        >
          <X className="h-2.5 w-2.5" />
        </button>
        {isLast && editingField !== "pendencies" && (
          <Button
            size="icon"
            variant="ghost"
            onClick={(e) => {
              e.stopPropagation();
              onAddNew();
            }}
            className="h-4 w-4 text-muted-foreground hover:text-primary print:hidden p-0"
            title="Adicionar Programação/Pendência"
          >
            <span className="text-xs">+</span>
          </Button>
        )}
      </div>
    </div>
  );
});

interface SortableDiagnosisItemCollapsedProps {
  id: string;
  index: number;
  diagnosis: string;
  isEditing: boolean;
  editValue: string;
  onEdit: () => void;
  onSave: () => void;
  onCancel: () => void;
  onRemove: () => void;
  onAddNew: () => void;
  onEditValueChange: (value: string) => void;
  onKeyDown: (e: React.KeyboardEvent) => void;
  inputRef: React.RefObject<HTMLTextAreaElement>;
  isLast: boolean;
  onGetCid?: (diagnosis: string, index: number) => void;
  loadingCid?: boolean;
  daysCalculation?: string | null;
  sector: Patient['sector'];
}

const SortableDiagnosisItemCollapsed = memo(function SortableDiagnosisItemCollapsed({
  id, 
  index, 
  diagnosis,
  isEditing,
  editValue,
  onEdit, 
  onSave,
  onCancel,
  onRemove, 
  isLast, 
  onAddNew,
  onEditValueChange,
  onKeyDown,
  inputRef,
  onGetCid,
  loadingCid,
  daysCalculation,
  sector
}: SortableDiagnosisItemCollapsedProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const sectorHoverColors = {
    red: "hover:bg-critical/[0.07]",
    yellow: "hover:bg-warning/[0.07]",
    blue: "hover:bg-stable/[0.07]",
    outside: "hover:bg-muted-foreground/[0.07]"
  };

  if (isEditing) {
    return (
      <li
        ref={setNodeRef}
        style={style}
        className="text-[10px] text-foreground leading-snug uppercase group/item rounded px-1 -mx-1 flex items-start justify-between gap-1 py-0.5 bg-accent/30 border border-primary"
      >
        <div className="flex-shrink-0 w-3" />
        <div className="flex items-start gap-1 flex-1">
          <span className="font-semibold text-muted-foreground flex-shrink-0 pt-[2px]">{index + 1}.</span>
          <AutoResizeTextarea
            inputRef={inputRef}
            value={editValue}
            onChange={(e) => onEditValueChange(e.target.value)}
            onKeyDown={onKeyDown}
            onBlur={onSave}
            className="flex-1"
          />
        </div>
        <div className="flex items-center gap-0.5 flex-shrink-0">
          {onGetCid && (
            <Button
              size="icon"
              variant="ghost"
              onClick={() => onGetCid(editValue, index)}
              disabled={loadingCid}
              className="h-4 w-4 text-amber-500 hover:bg-amber-100 hover:text-amber-600 p-0 transition-colors"
              title="Buscar código CID"
            >
              <Sparkles className={`h-2.5 w-2.5 ${loadingCid ? 'animate-pulse' : ''}`} />
            </Button>
          )}
          <Button
            size="icon"
            variant="ghost"
            onClick={onSave}
            className="h-4 w-4 text-green-600 hover:bg-green-100 p-0"
          >
            <Check className="h-2.5 w-2.5" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            onClick={onCancel}
            className="h-4 w-4 text-red-600 hover:bg-red-100 p-0"
          >
            <X className="h-2.5 w-2.5" />
          </Button>
        </div>
      </li>
    );
  }

  return (
    <li 
      ref={setNodeRef}
      style={style}
      className={cn(
        "text-[10px] text-foreground leading-snug uppercase group/item rounded px-1 -mx-1 flex items-start justify-between gap-1 py-0.5",
        isDragging ? "bg-accent/50 z-50" : sectorHoverColors[sector]
      )}
    >
      <div
        className="cursor-grab active:cursor-grabbing print:hidden flex-shrink-0"
        {...attributes}
        {...listeners}
      >
        <GripVertical className="h-3 w-3 text-muted-foreground" />
      </div>
      <span 
        className="break-words flex items-start gap-1 flex-1 cursor-pointer"
        onClick={onEdit}
      >
        <span className="font-semibold text-muted-foreground flex-shrink-0">{index + 1}.</span>
        <span className="break-words">{diagnosis}</span>
        {daysCalculation && (
          <span className="text-[9px] text-muted-foreground/70 ml-1 font-normal">{daysCalculation}</span>
        )}
      </span>
      <div className="flex items-center gap-0.5 flex-shrink-0">
        <button
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          className="opacity-0 group-hover/item:opacity-100 hover:text-destructive"
        >
          <X className="h-2.5 w-2.5" />
        </button>
        {isLast && (
          <Button
            size="icon"
            variant="ghost"
            onClick={(e) => {
              e.stopPropagation();
              onAddNew();
            }}
            className="h-4 w-4 text-muted-foreground hover:text-primary print:hidden p-0"
            title="Adicionar Hipótese/Diagnóstico"
          >
            <span className="text-xs">+</span>
          </Button>
        )}
      </div>
    </li>
  );
});

export function PatientCard({ patient, onUpdate, onDelete, onUndelete, selectionMode = false, isSelected = false, onToggleSelection, onTransfer, onPrintPatient, onRefetch }: PatientCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [movementDialogOpen, setMovementDialogOpen] = useState(false);
  const [movementType, setMovementType] = useState<"ALTA" | "ÓBITO" | "TRANSFERÊNCIA" | null>(null);
  const [editingField, setEditingField] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [editingArrayIndex, setEditingArrayIndex] = useState<number>(-1);
  const [expandedSection, setExpandedSection] = useState<'diagnoses' | 'exams' | 'medicalHistory' | 'pendencies' | null>(null);
  
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const dateInputRef = useRef<HTMLInputElement>(null);
  const ageInputRef = useRef<HTMLInputElement>(null);
  const config = sectorConfig[patient.sector];
  const { toast: toastHook } = useToast();
  const { currentDepartment } = useDepartment();
  const { showField } = useFieldSettings();
  const isPediatric = currentDepartment === "URGÊNCIA E EMERGÊNCIA PEDIÁTRICA";
  const { calculateAge, isCalculating } = useAgeCalculator(isPediatric);
  const navigate = useNavigate();
  const [medicalResponsibilityDialogOpen, setMedicalResponsibilityDialogOpen] = useState(false);
  const [localMedicalResponsibility, setLocalMedicalResponsibility] = useState(patient.medicalResponsibility);
  const [internmentStatusDialogOpen, setInternmentStatusDialogOpen] = useState(false);
  const [quickTemplatesDialogOpen, setQuickTemplatesDialogOpen] = useState(false);
  
  const [examCurvesDialogOpen, setExamCurvesDialogOpen] = useState(false);
  const [bedAllocationDialogOpen, setBedAllocationDialogOpen] = useState(false);
  const [bedPickerSector, setBedPickerSector] = useState<Patient['sector'] | null>(null);
  const [bedSwapOpen, setBedSwapOpen] = useState(false);
  const [dietDialogOpen, setDietDialogOpen] = useState(false);
  const [conductHistoryDialogOpen, setConductHistoryDialogOpen] = useState(false);
  const [reportDialogOpen, setReportDialogOpen] = useState(false);
  const [reportText, setReportText] = useState("");
  const [sepsisWizardOpen, setSepsisWizardOpen] = useState(false);
  const [strokeWizardOpen, setStrokeWizardOpen] = useState(false);
  const [chestPainWizardOpen, setChestPainWizardOpen] = useState(false);
  
  const [infoDialogOpen, setInfoDialogOpen] = useState(false);
  const { activeProtocol: activeSepsisProtocol, isProtocolActive: hasSepsisActive, refetch: refetchSepsis } = useSepsisProtocol(patient.id);
  const { activeProtocol: activeStrokeProtocol, isProtocolActive: hasStrokeActive, refetch: refetchStroke } = useStrokeProtocol(patient.id);
  const { activeProtocol: activeChestPainProtocol, isProtocolActive: hasChestPainActive, refetch: refetchChestPain } = useChestPainProtocol(patient.id);
  const hasAnyProtocolActive = hasSepsisActive || hasStrokeActive || hasChestPainActive;
  const activeProtocolLabel = hasSepsisActive ? "Sepse" : hasStrokeActive ? "AVC" : hasChestPainActive ? "Dor Torácica" : null;
  const { history: conductHistory, isLoading: conductHistoryLoading, recordChange } = useConductHistory(patient.id);
  const { role, user } = useAuth();
  const { currentState, currentHospital } = useHospital();
  const { requests } = useBedAllocationRequests();
  const stayTimer = useSectorStayTimer(patient.admissionDate);
  const { namesHidden } = usePrivacy();
  const displayName = maskName(patient.name, namesHidden);
  
  // Find allocation request for this patient and calculate elapsed time
  const allocationTimeElapsed = useMemo(() => {
    if (!patient.allocationStatus || patient.allocationStatus === 'approved' || !patient.isDoorPatient) {
      return null;
    }
    
    const patientRequest = requests.find(r => r.patient_id === patient.id);
    if (!patientRequest?.created_at) return null;
    
    const createdAt = new Date(patientRequest.created_at);
    const now = new Date();
    
    const minutes = differenceInMinutes(now, createdAt);
    const hours = differenceInHours(now, createdAt);
    const days = differenceInDays(now, createdAt);
    
    if (days > 0) return `${days}d ${hours % 24}h`;
    if (hours > 0) return `${hours}h ${minutes % 60}min`;
    return `${minutes}min`;
  }, [patient.id, patient.allocationStatus, patient.isDoorPatient, requests]);
  
   // Check if porta or visitante user can edit this patient
   const canEdit = useMemo(() => {
     // Visitante, Recepção and Enfermagem users cannot edit any patient
     if (role === 'visitante' || role === 'recepcao' || role === 'enfermagem') return false;
     // Porta users can only edit patients they created
     if (role === 'porta') return patient.createdBy === user?.id;
     // Other roles can edit all patients
     return true;
   }, [role, user?.id, patient.createdBy]);
  
  // Sync local medical responsibility with patient prop changes
  useEffect(() => {
    setLocalMedicalResponsibility(patient.medicalResponsibility);
  }, [patient.medicalResponsibility]);
  
  const sectorColorMap = useMemo(() => ({
    red: "#ef4444",
    yellow: "#eab308",
    blue: "#3b82f6",
    outside: "#6b7280"
  }), []);

  const internmentStatusConfig = useMemo(() => ({
    SOLICITACAO_PENDENTE: {
      label: "🕐 Solicitação Pendente",
      icon: Clock,
      color: "text-amber-600",
      bgColor: "bg-amber-50",
      borderColor: "border-amber-300",
    },
    PSM_FAVORAVEL: {
      label: "✅ Solicitada Internação PSM Favorável",
      icon: CheckCircle2,
      color: "text-green-600",
      bgColor: "bg-green-50",
      borderColor: "border-green-300",
    },
    AGUARDANDO_VAGA: {
      label: "🏥 Aguardando Alocação no SIGA Vaga",
      icon: BedDouble,
      color: "text-blue-600",
      bgColor: "bg-blue-50",
      borderColor: "border-blue-300",
    },
    IR_PARA_UTI: {
      label: "🚨 IR PARA LEITO DE UTI",
      icon: BedDouble,
      color: "text-red-600",
      bgColor: "bg-red-50",
      borderColor: "border-red-300",
    },
    IR_PARA_ENFERMARIA: {
      label: "🏥 IR PARA LEITO DE ENFERMARIA",
      icon: BedDouble,
      color: "text-purple-600",
      bgColor: "bg-purple-50",
      borderColor: "border-purple-300",
    },
  }), []);

  // Get sector color based on patient sector
  const sectorColor = useMemo(() => {
    switch (patient.sector) {
      case 'red':
        return sectorColorMap.red;
      case 'yellow':
        return sectorColorMap.yellow;
      case 'blue':
        return sectorColorMap.blue;
      case 'outside':
        return sectorColorMap.outside;
      default:
        return sectorColorMap.blue;
    }
  }, [patient.sector, sectorColorMap]);

  const patientDataHover = {
    red: "hover:bg-critical/[0.07] hover:border-critical/25",
    yellow: "hover:bg-warning/[0.07] hover:border-warning/25",
    blue: "hover:bg-stable/[0.07] hover:border-stable/25",
    outside: "hover:bg-muted-foreground/[0.07] hover:border-muted-foreground/25",
  }[patient.sector];

  const patientDataDivider = {
    red: "border-l-critical/25",
    yellow: "border-l-warning/25",
    blue: "border-l-stable/25",
    outside: "border-l-muted-foreground/25",
  }[patient.sector];

  const patientSectionHover = {
    red: "clinical-glass-section clinical-glass-critical",
    yellow: "clinical-glass-section clinical-glass-warning",
    blue: "clinical-glass-section clinical-glass-stable",
    outside: "clinical-glass-section clinical-glass-neutral",
  }[patient.sector];

  const patientCardGlass = {
    red: "clinical-glass-card clinical-glass-critical",
    yellow: "clinical-glass-card clinical-glass-warning",
    blue: "clinical-glass-card clinical-glass-stable",
    outside: "clinical-glass-card clinical-glass-neutral",
  }[patient.sector];

  useEffect(() => {
    if (editingField && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editingField]);

  const handleCopyName = useCallback(async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(patient.name);
      toastHook({
        title: "Nome copiado",
        description: `"${patient.name}" foi copiado para a área de transferência.`,
      });
    } catch (err) {
      toastHook({
        title: "Erro ao copiar",
        description: "Não foi possível copiar o nome.",
        variant: "destructive",
      });
    }
  }, [patient.name, toastHook]);


  // When user picks a destination sector, we open the bed picker first
  // (the menu just toggles state; actual onTransfer happens after a specific
  //  bed is chosen in the popup).
  const handleTransfer = useCallback((newSector: Patient['sector']) => {
    if (newSector === 'outside') {
      onTransfer?.(patient.id, newSector);
      return;
    }
    setBedPickerSector(newSector);
  }, [onTransfer, patient.id]);

  const handleConfirmTransferBed = useCallback(
    (bedNumber: string, vacantPlaceholderId?: string) => {
      if (!bedPickerSector) return;
      onTransfer?.(patient.id, bedPickerSector, bedNumber, vacantPlaceholderId);
      setBedPickerSector(null);
    },
    [bedPickerSector, onTransfer, patient.id]
  );

  const startEditing = useCallback((field: string, currentValue: string, index: number = -1) => {
    // Porta users can only edit patients they created
    if (!canEdit) {
      toast.error("Você só pode editar pacientes que você criou");
      return;
    }
    setEditingField(field);
    setEditValue(currentValue);
    setEditingArrayIndex(index);
  }, [canEdit]);

  const cancelEditing = useCallback(() => {
    setEditingField(null);
    setEditValue("");
    setEditingArrayIndex(-1);
  }, []);

  const saveInlineEdit = async () => {
    if (!editingField) return;

    const updatedPatient = { ...patient };
    
    if (editingField === "name") {
      updatedPatient.name = editValue.toUpperCase();
      // Auto-set admission date when name is first added
      if (!patient.admissionDate && editValue.trim()) {
        updatedPatient.admissionDate = new Date().toISOString();
      }
    } else if (editingField === "admissionDate") {
      const val = editValue.trim();
      if (!val) {
        updatedPatient.admissionDate = new Date().toISOString();
      } else {
        // Try to parse DD/MM/YYYY HH:mm
        const parsed = parse(val, "dd/MM/yyyy HH:mm", new Date());
        if (isValid(parsed)) {
          updatedPatient.admissionDate = parsed.toISOString();
        } else {
          // Try DD/MM/YYYY
          const parsedDate = parse(val, "dd/MM/yyyy", new Date());
          if (isValid(parsedDate)) {
            updatedPatient.admissionDate = parsedDate.toISOString();
          } else {
            updatedPatient.admissionDate = val;
          }
        }
      }
    } else if (editingField === "age") {
      // Tenta formatar idade usando IA (data de nascimento ou idade simples)
      const formattedAge = await calculateAge(editValue);
      updatedPatient.age = formattedAge ?? editValue.toUpperCase();
    } else if (editingField === "diagnoses") {
      if (editingArrayIndex === -2) {
        // Adding new
        if (editValue.trim()) {
          updatedPatient.diagnoses = [...patient.diagnoses, editValue.toUpperCase()];
        }
      } else {
        // Editing existing
        updatedPatient.diagnoses = patient.diagnoses.map((d, i) => 
          i === editingArrayIndex ? editValue.toUpperCase() : d
        );
      }
    } else if (editingField === "medicalHistory") {
      if (editingArrayIndex === -2) {
        // Adding new
        if (editValue.trim()) {
          updatedPatient.medicalHistory = [...patient.medicalHistory, editValue.toUpperCase()];
        }
      } else {
        // Editing existing
        updatedPatient.medicalHistory = patient.medicalHistory.map((h, i) => 
          i === editingArrayIndex ? editValue.toUpperCase() : h
        );
      }
    } else if (editingField === "relevantExams") {
      if (editingArrayIndex === -2) {
        // Adding new
        if (editValue.trim()) {
          updatedPatient.relevantExams = [...patient.relevantExams, editValue.toUpperCase()];
        }
      } else {
        // Editing existing
        updatedPatient.relevantExams = patient.relevantExams.map((e, i) => 
          i === editingArrayIndex ? editValue.toUpperCase() : e
        );
      }
    } else if (editingField === "pendencies") {
      if (editingArrayIndex === -2) {
        // Adding new
        if (editValue.trim()) {
          updatedPatient.pendencies = [...patient.pendencies, editValue.toUpperCase()];
        }
      } else {
        // Editing existing
        updatedPatient.pendencies = patient.pendencies.map((p, i) => 
          i === editingArrayIndex ? editValue.toUpperCase() : p
        );
      }
    } else if (editingField === "utiAdmissionDate") {
      if (editingArrayIndex === -2) {
        if (editValue.trim()) {
          updatedPatient.utiAdmissionDate = [...(patient.utiAdmissionDate || []), editValue.toUpperCase()];
        }
      } else {
        updatedPatient.utiAdmissionDate = (patient.utiAdmissionDate || []).map((item, i) => 
          i === editingArrayIndex ? editValue.toUpperCase() : item
        );
      }
    } else if (editingField === "utiDischargePrediction") {
      if (editingArrayIndex === -2) {
        if (editValue.trim()) {
          updatedPatient.utiDischargePrediction = [...(patient.utiDischargePrediction || []), editValue.toUpperCase()];
        }
      } else {
        updatedPatient.utiDischargePrediction = (patient.utiDischargePrediction || []).map((item, i) => 
          i === editingArrayIndex ? editValue.toUpperCase() : item
        );
      }
    } else if (editingField === "utiAllergies") {
      if (editingArrayIndex === -2) {
        if (editValue.trim()) {
          updatedPatient.utiAllergies = [...(patient.utiAllergies || []), editValue.toUpperCase()];
        }
      } else {
        updatedPatient.utiAllergies = (patient.utiAllergies || []).map((item, i) => 
          i === editingArrayIndex ? editValue.toUpperCase() : item
        );
      }
    } else if (editingField === "utiAdmissionReason") {
      if (editingArrayIndex === -2) {
        if (editValue.trim()) {
          updatedPatient.utiAdmissionReason = [...(patient.utiAdmissionReason || []), editValue.toUpperCase()];
        }
      } else {
        updatedPatient.utiAdmissionReason = (patient.utiAdmissionReason || []).map((item, i) => 
          i === editingArrayIndex ? editValue.toUpperCase() : item
        );
      }
    } else if (editingField === "utiCurrentStatus") {
      if (editingArrayIndex === -2) {
        if (editValue.trim()) {
          updatedPatient.utiCurrentStatus = [...(patient.utiCurrentStatus || []), editValue.toUpperCase()];
        }
      } else {
        updatedPatient.utiCurrentStatus = (patient.utiCurrentStatus || []).map((item, i) => 
          i === editingArrayIndex ? editValue.toUpperCase() : item
        );
      }
    } else if (editingField === "utiDevices") {
      if (editingArrayIndex === -2) {
        if (editValue.trim()) {
          updatedPatient.utiDevices = [...(patient.utiDevices || []), editValue.toUpperCase()];
        }
      } else {
        updatedPatient.utiDevices = (patient.utiDevices || []).map((item, i) => 
          i === editingArrayIndex ? editValue.toUpperCase() : item
        );
      }
    } else if (editingField === "utiSpecialties") {
      if (editingArrayIndex === -2) {
        if (editValue.trim()) {
          updatedPatient.utiSpecialties = [...(patient.utiSpecialties || []), editValue.toUpperCase()];
        }
      } else {
        updatedPatient.utiSpecialties = (patient.utiSpecialties || []).map((item, i) => 
          i === editingArrayIndex ? editValue.toUpperCase() : item
        );
      }
    } else if (editingField === "utiCulturesAntibiotics") {
      if (editingArrayIndex === -2) {
        if (editValue.trim()) {
          updatedPatient.utiCulturesAntibiotics = [...(patient.utiCulturesAntibiotics || []), editValue.toUpperCase()];
        }
      } else {
        updatedPatient.utiCulturesAntibiotics = (patient.utiCulturesAntibiotics || []).map((item, i) => 
          i === editingArrayIndex ? editValue.toUpperCase() : item
        );
      }
    } else if (editingField === "utiOriginSector") {
      if (editingArrayIndex === -2) {
        if (editValue.trim()) {
          updatedPatient.utiOriginSector = [...(patient.utiOriginSector || []), editValue.toUpperCase()];
        }
      } else {
        updatedPatient.utiOriginSector = (patient.utiOriginSector || []).map((item, i) => 
          i === editingArrayIndex ? editValue.toUpperCase() : item
        );
      }
    } else if (editingField === "utiAdmissionReason") {
      if (editingArrayIndex === -2) {
        if (editValue.trim()) {
          updatedPatient.utiAdmissionReason = [...(patient.utiAdmissionReason || []), editValue.toUpperCase()];
        }
      } else {
        updatedPatient.utiAdmissionReason = (patient.utiAdmissionReason || []).map((item, i) => 
          i === editingArrayIndex ? editValue.toUpperCase() : item
        );
      }
    } else if (editingField === "utiCurrentStatus") {
      if (editingArrayIndex === -2) {
        if (editValue.trim()) {
          updatedPatient.utiCurrentStatus = [...(patient.utiCurrentStatus || []), editValue.toUpperCase()];
        }
      } else {
        updatedPatient.utiCurrentStatus = (patient.utiCurrentStatus || []).map((item, i) => 
          i === editingArrayIndex ? editValue.toUpperCase() : item
        );
      }
    } else if (editingField === "utiDevices") {
      if (editingArrayIndex === -2) {
        if (editValue.trim()) {
          updatedPatient.utiDevices = [...(patient.utiDevices || []), editValue.toUpperCase()];
        }
      } else {
        updatedPatient.utiDevices = (patient.utiDevices || []).map((item, i) => 
          i === editingArrayIndex ? editValue.toUpperCase() : item
        );
      }
    }

    // Record conduct history for tracked fields
    const trackedFields = ["diagnoses", "medicalHistory", "relevantExams", "pendencies", "schedule", "admissionHistory"];
    if (editingField && trackedFields.includes(editingField)) {
      const getFieldValue = (p: typeof patient, field: string): string => {
        const val = (p as any)[field];
        return Array.isArray(val) ? val.join("\n") : (val || "");
      };
      const oldVal = getFieldValue(patient, editingField);
      const newVal = getFieldValue(updatedPatient, editingField);
      if (oldVal !== newVal) {
        recordChange({ fieldName: editingField, oldValue: oldVal || null, newValue: newVal || null });
      }
    }

    onUpdate(updatedPatient);
    setEditingField(null);
    setEditValue("");
    setEditingArrayIndex(-1);
    
    toastHook({
      title: "Campo atualizado",
      description: "As alterações foram salvas com sucesso.",
    });
  };

  const saveAndContinueAdding = () => {
    if (!editingField || !editValue.trim()) return;

    const updatedPatient = { ...patient };
    
    if (editingField === "diagnoses") {
      updatedPatient.diagnoses = [...patient.diagnoses, editValue.toUpperCase()];
    } else if (editingField === "medicalHistory") {
      updatedPatient.medicalHistory = [...patient.medicalHistory, editValue.toUpperCase()];
    } else if (editingField === "relevantExams") {
      updatedPatient.relevantExams = [...patient.relevantExams, editValue.toUpperCase()];
    } else if (editingField === "pendencies") {
      updatedPatient.pendencies = [...patient.pendencies, editValue.toUpperCase()];
    }

    // Record conduct history for addition
    const trackedAddFields = ["diagnoses", "medicalHistory", "relevantExams", "pendencies", "schedule"];
    if (editingField && trackedAddFields.includes(editingField)) {
      recordChange({
        fieldName: editingField,
        oldValue: null,
        newValue: `[ADICIONADO] ${editValue.toUpperCase()}`,
      });
    }

    onUpdate(updatedPatient);
    setEditValue("");
    // Incrementa o index para refletir o novo item adicionado
    setEditingArrayIndex(-2);
    
    toastHook({
      title: "Item adicionado",
      description: "Continue adicionando ou use Tab para próxima coluna.",
    });
  };

  const removeArrayItem = (field: "diagnoses" | "medicalHistory" | "relevantExams" | "pendencies" | "utiAdmissionDate" | "utiDischargePrediction" | "utiAllergies" | "utiAdmissionReason" | "utiCurrentStatus" | "utiDevices" | "utiSpecialties" | "utiCulturesAntibiotics" | "utiOriginSector", index: number) => {
    const updatedPatient = { ...patient };
    
    if (field === "diagnoses") {
      updatedPatient.diagnoses = patient.diagnoses.filter((_, i) => i !== index);
    } else if (field === "medicalHistory") {
      updatedPatient.medicalHistory = patient.medicalHistory.filter((_, i) => i !== index);
    } else if (field === "relevantExams") {
      updatedPatient.relevantExams = patient.relevantExams.filter((_, i) => i !== index);
    } else if (field === "pendencies") {
      updatedPatient.pendencies = patient.pendencies.filter((_, i) => i !== index);
      // Atualiza os índices dos highlights após remoção
      if (updatedPatient.highlightedPendencies && updatedPatient.highlightedPendencies.length > 0) {
        updatedPatient.highlightedPendencies = updatedPatient.highlightedPendencies
          .map(idx => idx > index ? idx - 1 : idx)
          .filter(idx => idx !== index);
      }
    } else if (field === "utiAdmissionDate") {
      updatedPatient.utiAdmissionDate = (patient.utiAdmissionDate || []).filter((_, i) => i !== index);
    } else if (field === "utiDischargePrediction") {
      updatedPatient.utiDischargePrediction = (patient.utiDischargePrediction || []).filter((_, i) => i !== index);
    } else if (field === "utiAllergies") {
      updatedPatient.utiAllergies = (patient.utiAllergies || []).filter((_, i) => i !== index);
    } else if (field === "utiAdmissionReason") {
      updatedPatient.utiAdmissionReason = (patient.utiAdmissionReason || []).filter((_, i) => i !== index);
    } else if (field === "utiCurrentStatus") {
      updatedPatient.utiCurrentStatus = (patient.utiCurrentStatus || []).filter((_, i) => i !== index);
    } else if (field === "utiDevices") {
      updatedPatient.utiDevices = (patient.utiDevices || []).filter((_, i) => i !== index);
    } else if (field === "utiSpecialties") {
      updatedPatient.utiSpecialties = (patient.utiSpecialties || []).filter((_, i) => i !== index);
    } else if (field === "utiCulturesAntibiotics") {
      updatedPatient.utiCulturesAntibiotics = (patient.utiCulturesAntibiotics || []).filter((_, i) => i !== index);
    } else if (field === "utiOriginSector") {
      updatedPatient.utiOriginSector = (patient.utiOriginSector || []).filter((_, i) => i !== index);
    }

    // Record conduct history for removal
    const trackedRemoveFields = ["diagnoses", "medicalHistory", "relevantExams", "pendencies", "schedule"];
    if (trackedRemoveFields.includes(field)) {
      const removedItem = (patient as any)[field]?.[index];
      if (removedItem) {
        recordChange({
          fieldName: field,
          oldValue: `[REMOVIDO] ${removedItem}`,
          newValue: null,
        });
      }
    }

    onUpdate(updatedPatient);
    toastHook({
      title: "Item removido",
      description: "O item foi removido com sucesso.",
    });
  };

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      // Extract index from ID (format: "pendency-X")
      const activeIdParts = String(active.id).split('-');
      const overIdParts = String(over.id).split('-');
      const oldIndex = parseInt(activeIdParts[activeIdParts.length - 1]);
      const newIndex = parseInt(overIdParts[overIdParts.length - 1]);

      if (isNaN(oldIndex) || isNaN(newIndex) || oldIndex < 0 || newIndex < 0 || 
          oldIndex >= patient.pendencies.length || newIndex >= patient.pendencies.length) {
        return;
      }

      // Atualiza os índices dos highlights após reordenação
      let updatedHighlights = [...(patient.highlightedPendencies || [])];
      if (updatedHighlights.length > 0) {
        updatedHighlights = updatedHighlights.map(idx => {
          if (idx === oldIndex) return newIndex;
          if (oldIndex < newIndex && idx > oldIndex && idx <= newIndex) return idx - 1;
          if (oldIndex > newIndex && idx >= newIndex && idx < oldIndex) return idx + 1;
          return idx;
        });
      }

      const updatedPatient = {
        ...patient,
        pendencies: arrayMove(patient.pendencies, oldIndex, newIndex),
        highlightedPendencies: updatedHighlights,
      };

      onUpdate(updatedPatient);
      toastHook({
        title: "Ordem atualizada",
        description: "A ordem das programações foi reorganizada.",
      });
    }
  };

  const handleDragEndDiagnoses = (event: DragEndEvent) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      // Extract index from ID (format: "diagnosis-X")
      const activeIdParts = String(active.id).split('-');
      const overIdParts = String(over.id).split('-');
      const oldIndex = parseInt(activeIdParts[activeIdParts.length - 1]);
      const newIndex = parseInt(overIdParts[overIdParts.length - 1]);

      if (isNaN(oldIndex) || isNaN(newIndex) || oldIndex < 0 || newIndex < 0 || 
          oldIndex >= patient.diagnoses.length || newIndex >= patient.diagnoses.length) {
        return;
      }

      const updatedPatient = {
        ...patient,
        diagnoses: arrayMove(patient.diagnoses, oldIndex, newIndex),
      };

      onUpdate(updatedPatient);
      toastHook({
        title: "Ordem atualizada",
        description: "A ordem das hipóteses foi reorganizada.",
      });
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      // Enter: salva e continua na mesma coluna (próximo item do array ou apenas salva)
      if (editingArrayIndex === -2 && (editingField === "diagnoses" || editingField === "medicalHistory" || editingField === "relevantExams" || editingField === "pendencies")) {
        saveAndContinueAdding();
      } else {
        saveInlineEdit();
      }
    } else if (e.key === "Tab") {
      e.preventDefault();
      // Tab: salva e move para a próxima coluna
      saveInlineEdit();
      
      // Determina qual é a próxima coluna
      setTimeout(() => {
        if (editingField === "name") {
          startEditing("age", patient.age.toString());
        } else if (editingField === "age") {
          if (patient.diagnoses.length > 0) {
            startEditing("diagnoses", patient.diagnoses[0], 0);
          } else {
            startEditing("diagnoses", "", -2);
          }
        } else if (editingField === "diagnoses") {
          if (patient.medicalHistory.length > 0) {
            startEditing("medicalHistory", patient.medicalHistory[0], 0);
          } else {
            startEditing("medicalHistory", "", -2);
          }
        } else if (editingField === "medicalHistory") {
          if (patient.relevantExams.length > 0) {
            startEditing("relevantExams", patient.relevantExams[0], 0);
          } else {
            startEditing("relevantExams", "", -2);
          }
        } else if (editingField === "relevantExams") {
          if (patient.pendencies.length > 0) {
            startEditing("pendencies", patient.pendencies[0], 0);
          } else {
            startEditing("pendencies", "", -2);
          }
        }
      }, 50);
    } else if (e.key === "Escape") {
      cancelEditing();
    }
  };

  const checkboxColor = {
    red: "!border-critical data-[state=checked]:!bg-critical data-[state=checked]:!border-critical",
    yellow: "!border-warning data-[state=checked]:!bg-warning data-[state=checked]:!border-warning",
    blue: "!border-stable data-[state=checked]:!bg-stable data-[state=checked]:!border-stable",
    outside: "!border-muted-foreground data-[state=checked]:!bg-muted-foreground data-[state=checked]:!border-muted-foreground"
  }[patient.sector];

  const selectionRingColor = {
    red: "ring-1 ring-critical/60",
    yellow: "ring-1 ring-warning/60",
    blue: "ring-1 ring-stable/60",
    outside: "ring-1 ring-muted-foreground/60"
  }[patient.sector];

  // Allocation Status Bar configuration
  const allocationStatusBarConfig = useMemo(() => {
    if (!patient.allocationStatus || patient.allocationStatus === 'approved' || !patient.isDoorPatient) {
      return null;
    }
    
    // Find the allocation request to get the requested sector
    const patientRequest = requests.find(r => r.patient_id === patient.id);
    const requestedSector = patientRequest?.requested_sector || '';
    
    // Map sector to color class
    const sectorColorClass = {
      'red': 'sector-red',
      'yellow': 'sector-yellow', 
      'blue': 'sector-blue',
      'Sala Vermelha': 'sector-red',
      'Observação Amarela': 'sector-yellow',
      'Observação Azul': 'sector-blue',
    }[requestedSector] || 'sector-blue';
    
    // Map sector to display name
    const sectorDisplayName = {
      'red': 'SALA VERMELHA',
      'yellow': 'OBSERVAÇÃO AMARELA',
      'blue': 'OBSERVAÇÃO AZUL',
      'Sala Vermelha': 'SALA VERMELHA',
      'Observação Amarela': 'OBSERVAÇÃO AMARELA',
      'Observação Azul': 'OBSERVAÇÃO AZUL',
    }[requestedSector] || requestedSector.toUpperCase();
    
    const statusConfigs = {
      pending: {
        label: "AGUARDANDO",
        statusClass: "status-pending",
        iconClass: "icon-pending",
        icon: Clock,
      },
      discussing: {
        label: "EM DISCUSSÃO",
        statusClass: "status-discussing",
        iconClass: "icon-discussing",
        icon: MessageSquare,
      },
      rejected: {
        label: "NEGADO",
        statusClass: "status-rejected",
        iconClass: "icon-rejected",
        icon: XCircle,
      },
    };
    
    const statusConfig = statusConfigs[patient.allocationStatus as keyof typeof statusConfigs];
    if (!statusConfig) return null;
    
    return {
      ...statusConfig,
      sectorColorClass,
      sectorDisplayName,
    };
  }, [patient.allocationStatus, patient.isDoorPatient, patient.id, requests]);

  return (
    <>
      <div className="relative">
        {/* Allocation Status Bar - Above Card */}
        {allocationStatusBarConfig && (
          <div 
            className={cn(
              "allocation-status-bar py-1 px-3 flex items-center justify-center gap-2 cursor-pointer transition-all print:hidden",
              allocationStatusBarConfig.sectorColorClass
            )}
            onClick={() => {
              // Trigger the same dialog as AllocationPendingBadge
              const badge = document.querySelector(`[data-patient-id="${patient.id}"] .allocation-badge-trigger`);
              if (badge) (badge as HTMLElement).click();
            }}
          >
            {/* Status */}
            {allocationStatusBarConfig.icon === Clock && <Clock className={cn("h-3.5 w-3.5 relative z-10", allocationStatusBarConfig.iconClass)} />}
            {allocationStatusBarConfig.icon === MessageSquare && <MessageSquare className={cn("h-3.5 w-3.5 relative z-10", allocationStatusBarConfig.iconClass)} />}
            {allocationStatusBarConfig.icon === XCircle && <XCircle className={cn("h-3.5 w-3.5 relative z-10", allocationStatusBarConfig.iconClass)} />}
            <span className={cn("text-xs font-semibold relative z-10 uppercase", allocationStatusBarConfig.statusClass)}>
              {allocationStatusBarConfig.label}
            </span>
            
            {/* Separator */}
            <span className="separator relative z-10">•</span>
            
            {/* Destination */}
            <span className="text-xs font-semibold relative z-10 status-destination uppercase">
              PARA: {allocationStatusBarConfig.sectorDisplayName}
            </span>
            
            {/* Time */}
            {allocationTimeElapsed && (
              <>
                <span className="separator relative z-10">•</span>
                <span className="text-xs font-semibold relative z-10 status-time uppercase">
                  HÁ {allocationTimeElapsed.toUpperCase()}
                </span>
              </>
            )}
          </div>
        )}

        {/* Sepsis Protocol Active Banner */}
        {hasSepsisActive && activeSepsisProtocol?.outcome == null && (
          <SepsisActiveBanner
            protocolCreatedAt={activeSepsisProtocol.created_at}
            openingDate={activeSepsisProtocol.opening_date}
            openingTime={activeSepsisProtocol.opening_time}
            outcome={activeSepsisProtocol.outcome}
            sector={patient.sector as any}
            hasCultures={!!(activeSepsisProtocol.blood_culture_date && activeSepsisProtocol.blood_culture_time)}
            hasAntibiotic={!!(activeSepsisProtocol.antibiotic_administration_date && activeSepsisProtocol.antibiotic_administration_time)}
            antibioticDate={activeSepsisProtocol.antibiotic_administration_date}
            antibioticTime={activeSepsisProtocol.antibiotic_administration_time}
            bloodCultureTime={activeSepsisProtocol.blood_culture_time}
            onClick={() => setSepsisWizardOpen(true)}
          />
        )}

        {/* Stroke Protocol Active Banner */}
        {hasStrokeActive && activeStrokeProtocol?.outcome == null && (
          <StrokeActiveBanner
            protocolCreatedAt={activeStrokeProtocol.created_at}
            openingDate={activeStrokeProtocol.opening_date}
            openingTime={activeStrokeProtocol.opening_time}
            outcome={activeStrokeProtocol.outcome}
            sector={patient.sector as any}
            hasCt={!!(activeStrokeProtocol.ct_date && activeStrokeProtocol.ct_time)}
            hasThrombolysis={!!(activeStrokeProtocol.thrombolysis_date && activeStrokeProtocol.thrombolysis_time)}
            ctTime={activeStrokeProtocol.ct_time}
            thrombolysisTime={activeStrokeProtocol.thrombolysis_time}
            nihssTotal={activeStrokeProtocol.nihss_total}
            onClick={() => setStrokeWizardOpen(true)}
          />
        )}

        {/* Chest Pain Protocol Active Banner */}
        {hasChestPainActive && activeChestPainProtocol?.outcome == null && (
          <ChestPainActiveBanner
            protocolCreatedAt={activeChestPainProtocol.created_at}
            openingDate={activeChestPainProtocol.opening_date}
            openingTime={activeChestPainProtocol.opening_time}
            outcome={activeChestPainProtocol.outcome}
            sector={patient.sector as any}
            hasEcg={!!(activeChestPainProtocol.ecg_date && activeChestPainProtocol.ecg_time)}
            ecgTime={activeChestPainProtocol.ecg_time}
            isStemi={activeChestPainProtocol.is_stemi}
            heartScore={activeChestPainProtocol.heart_total}
            heartRiskLevel={activeChestPainProtocol.heart_risk_level}
            hasBalloon={!!(activeChestPainProtocol.balloon_date && activeChestPainProtocol.balloon_time)}
            balloonTime={activeChestPainProtocol.balloon_time}
            onClick={() => setChestPainWizardOpen(true)}
          />
        )}

        <Card 
          data-patient-id={patient.id}
          onPointerMove={updateClinicalGlassPointer}
          onPointerLeave={resetClinicalGlassPointer}
          className={cn(
            "overflow-hidden transition-all duration-200 hover:shadow-lg print:shadow-none print:break-inside-avoid print:mb-0 print:w-full [&_li]:transition-colors",
            config.color,
            patientCardGlass,
            patient.sector === "red" && "[&_li:hover]:bg-critical/[0.07]",
            patient.sector === "yellow" && "[&_li:hover]:bg-warning/[0.07]",
            patient.sector === "blue" && "[&_li:hover]:bg-stable/[0.07]",
            patient.sector === "outside" && "[&_li:hover]:bg-muted-foreground/[0.07]",
            isSelected && selectionRingColor,
            isDeleting && "animate-[slide-out-left_0.3s_ease-out_forwards]",
            (allocationStatusBarConfig
              || (hasSepsisActive && activeSepsisProtocol?.outcome == null)
              || (hasStrokeActive && activeStrokeProtocol?.outcome == null)
              || (hasChestPainActive && activeChestPainProtocol?.outcome == null)) && "rounded-t-none"
          )}
        >
        <div className="p-3 md:p-2 print:p-1.5">
          <div className="flex items-start justify-between gap-3 md:gap-2 print:gap-1">
            {selectionMode && onToggleSelection && (
              <div className="flex items-center justify-center print:hidden flex-shrink-0">
                <Checkbox
                  checked={isSelected}
                  onCheckedChange={() => onToggleSelection(patient.id)}
                  className={cn("h-6 w-6 md:h-5 md:w-5", checkboxColor)}
                />
              </div>
            )}
            <div className="flex-1 flex flex-col gap-3 md:grid md:grid-cols-19 md:gap-1.5 md:items-start">
              {/* Mobile: Leito + Paciente na mesma linha */}
              <div className={cn(
                "flex items-start gap-3 pl-1.5 md:col-span-5 md:grid md:grid-cols-5 md:gap-1.5"
              )}>
                {/* Leito - chip alinhado ao slot compacto "Leito disponível" */}
                <div className="flex flex-col shrink-0 md:col-span-1">
                  <span className="text-xs md:text-[9px] font-medium text-muted-foreground mb-0.5">Leito</span>
                  {/* Bed chip + Medical responsibility badge compartilham a largura (w-fit no wrapper, w-full nos filhos) para as bordas ficarem alinhadas */}
                  <div className="w-fit flex flex-col items-stretch">
                    {(() => {
                      const bedChipTokens =
                        patient.sector === 'red'
                          ? 'bg-critical/[0.07] border-critical/25 text-critical'
                          : patient.sector === 'yellow'
                          ? 'bg-warning/[0.07] border-warning/25 text-warning'
                          : patient.sector === 'blue'
                          ? 'bg-stable/[0.07] border-stable/25 text-stable'
                          : 'bg-muted/60 border-border text-muted-foreground';
                      return (
                        <div
                          className={cn(
                            'w-full shrink-0 rounded border px-1.5 py-0.5 text-center',
                            bedChipTokens,
                          )}
                        >
                          <span className="text-xs font-bold tabular-nums leading-none">
                            {patient.bedNumber}
                          </span>
                        </div>
                      );
                    })()}
                    {/* Medical Responsibility Badge - discreto, alinhado ao quadrado do leito */}
                    {(() => {
                      const respType = localMedicalResponsibility?.type;
                      const sColor = sectorColorMap[patient.sector] || sectorColorMap.blue;
                      if (!respType) {
                        return (
                          <button
                            onClick={(e) => { e.stopPropagation(); setMedicalResponsibilityDialogOpen(true); }}
                            className="inline-flex items-center justify-center rounded border border-dashed border-muted-foreground/25 px-1 py-0.5 text-[9px] font-medium leading-none text-muted-foreground/40 hover:border-muted-foreground/50 hover:text-muted-foreground/70 transition-colors cursor-pointer print:hidden mt-1 w-full"
                            title="Definir responsabilidade médica"
                          >
                            <span>+</span>
                          </button>
                        );
                      }

                      const respConfig: Record<string, { label: string }> = {
                        porta: { label: 'PRT' },
                        lider: { label: 'LDR' },
                        conjunto: { label: 'CONJUNTO' },
                        obstetra: { label: 'OBS' },
                        cirurgiao_geral: { label: 'CIR' },
                        traumatologista: { label: 'ORTOP' },
                      };

                      const cfg = respConfig[respType] || { label: respType.toUpperCase() };

                      // For "conjunto", render stacked pills separated by "+"
                      if (respType === 'conjunto' && localMedicalResponsibility?.conjuntoWith?.length) {
                        const specConfig: Record<string, { label: string }> = {
                          porta: { label: 'PRT' },
                          lider: { label: 'LDR' },
                          obstetra: { label: 'OBS' },
                          cirurgiao_geral: { label: 'CIR' },
                          traumatologista: { label: 'ORTOP' },
                        };
                        const officeText = localMedicalResponsibility?.officeNumber ? `C${localMedicalResponsibility.officeNumber}` : '';

                        return (
                          <div
                            className="flex flex-col items-center gap-0.5 mt-1 cursor-pointer print:hidden w-full"
                            onClick={(e) => { e.stopPropagation(); setMedicalResponsibilityDialogOpen(true); }}
                            title="Seguimento Conjunto — Clique para alterar"
                          >
                            {localMedicalResponsibility.conjuntoWith.map((specType, idx) => {
                              const spec = specConfig[specType] || { label: specType.toUpperCase() };
                              return (
                                <div key={specType} className="flex flex-col items-center w-full">
                                  {idx > 0 && (
                                    <Plus className="h-2.5 w-2.5 my-0" style={{ color: sColor }} strokeWidth={3} />
                                  )}
                                  <div
                                    className="inline-flex flex-col items-center gap-0 rounded border px-1 py-0.5 text-[9px] font-semibold uppercase tracking-wide transition-colors duration-200 w-full"
                                    style={{
                                      color: sColor,
                                      backgroundColor: 'transparent',
                                      borderColor: `${sColor}40`,
                                    }}
                                    onMouseEnter={(e) => {
                                      e.currentTarget.style.borderColor = `${sColor}80`;
                                    }}
                                    onMouseLeave={(e) => {
                                      e.currentTarget.style.borderColor = `${sColor}40`;
                                    }}
                                  >
                                    <span className="leading-none">{spec.label}</span>
                                    {idx === 0 && officeText && <span className="opacity-60 text-[8px] leading-none mt-0.5">{officeText}</span>}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        );
                      }

                      const displayText = cfg.label;
                      const officeText = localMedicalResponsibility?.officeNumber ? `C${localMedicalResponsibility.officeNumber}` : '';

                      return (
                        <button
                          onClick={(e) => { e.stopPropagation(); setMedicalResponsibilityDialogOpen(true); }}
                          className="inline-flex flex-col items-center gap-0 rounded border px-1 py-0.5 text-[9px] font-semibold uppercase tracking-wide leading-none cursor-pointer transition-colors duration-200 print:hidden mt-1 w-full"
                          style={{
                            color: sColor,
                            backgroundColor: 'transparent',
                            borderColor: `${sColor}40`,
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.borderColor = `${sColor}80`;
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.borderColor = `${sColor}40`;
                          }}
                          title={`Responsabilidade: ${displayText}${officeText ? ` • ${officeText}` : ''} — Clique para alterar`}
                        >
                          <span className="leading-none">{displayText}</span>
                          {officeText && <span className="opacity-60 text-[8px] leading-none mt-0.5">{officeText}</span>}
                        </button>
                      );
                    })()}
                  </div>
                </div>

                {/* Nome e Idade - mais espaço para nome completo */}
                <div className="flex flex-col flex-1 min-w-0 md:col-span-4">
                <div className="flex items-center gap-1.5 mb-0.5">
                  <span className="text-xs md:text-[10px] font-medium text-muted-foreground">Paciente</span>
                  {stayTimer && !isInpatientDepartment(currentDepartment) && (
                    <div 
                      className={cn(
                        "inline-flex items-center gap-0.5 px-1.5 py-0 rounded-full text-[8px] font-semibold border print:hidden",
                        stayTimer.level !== "normal" && stayTimer.colorClasses
                      )}
                      style={stayTimer.level === "normal" ? {
                        color: sectorColorMap[patient.sector],
                        backgroundColor: `${sectorColorMap[patient.sector]}15`,
                        borderColor: `${sectorColorMap[patient.sector]}40`,
                      } : undefined}
                      title={`Permanência no setor: ${stayTimer.display}${stayTimer.level === "warning" ? " ⚠️ >24h" : stayTimer.level === "orange" ? " ⚠️ >48h" : stayTimer.level === "critical" || stayTimer.level === "pulsing" ? " 🚨 >72h" : ""}`}
                    >
                      <Clock className="h-2 w-2" />
                      <span>{stayTimer.displayShort}</span>
                    </div>
                  )}
                  {/* Info dialog icon */}
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); setInfoDialogOpen(true); }}
                    className="inline-flex items-center justify-center h-4 w-4 rounded text-muted-foreground/70 hover:text-primary hover:bg-primary/10 transition-colors print:hidden"
                    title="Ver informações administrativas"
                  >
                    <Info className="h-3 w-3" />
                  </button>
                </div>
                <div className="group/name relative">
                  <div className="flex items-start gap-0.5">
                    <div className="flex-1 min-w-0">
                      {editingField === "name" ? (
                        <div className="flex items-start gap-1">
                          <AutoResizeTextarea
                            inputRef={inputRef}
                            value={editValue}
                            onChange={(e) => {
                              const target = e.target as HTMLTextAreaElement;
                              const start = target.selectionStart ?? 0;
                              const end = target.selectionEnd ?? 0;
                              setEditValue(e.target.value.toUpperCase());
                              requestAnimationFrame(() => {
                                target.setSelectionRange(start, end);
                              });
                            }}
                            onKeyDown={handleKeyDown}
                            onBlur={saveInlineEdit}
                            className="h-6 text-sm font-semibold uppercase"
                          />
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={saveInlineEdit}
                            className="h-6 w-6 text-green-600 hover:bg-green-100"
                          >
                            <Check className="h-3 w-3" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={cancelEditing}
                            className="h-6 w-6 text-red-600 hover:bg-red-100"
                          >
                            <X className="h-3 w-3" />
                          </Button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {/* Internment Status Icon - Based on Pendencies Content (à esquerda do nome) */}
                          {(() => {
                            const pendenciesText = patient.pendencies?.join(' ').toUpperCase() || '';
                            
                            // Check for IR PARA - show blue arrow icon (audit approved, waiting transfer)
                            if (pendenciesText.includes('IR PARA')) {
                              return (
                                <div title="Auditoria aprovou — Aguardando transferência">
                                  <ArrowUpCircle className="h-4 w-4 text-blue-500 flex-shrink-0" />
                                </div>
                              );
                            }
                            
                            // Check for AGUARDANDO PSM (e terminologias equivalentes) - show clock icon
                            if (matchesAguardandoStatus(pendenciesText)) {
                              return (
                                <div title="Aguardando PSM">
                                  <Clock className="h-4 w-4 text-amber-500 flex-shrink-0" />
                                </div>
                              );
                            }
                            
                            // Check for approved internment statuses - show green check
                            if (pendenciesText.includes('PSM FAVORÁVEL') || 
                                pendenciesText.includes('PSM FAVORAVEL')) {
                              return (
                                <div title="PSM Favorável">
                                  <CircleCheck className="h-4 w-4 text-green-500 flex-shrink-0" />
                                </div>
                              );
                            }
                            
                            return null;
                          })()}
                          
                          {/* PSM Desfavorável Alert Icon - Manual or Auto-detected */}
                          {(patient.psmStatus === 'desfavoravel' || 
                            patient.pendencies.some(p => 
                              p.toUpperCase().includes('PSM DESFAVORAVEL') || 
                              p.toUpperCase().includes('PSM DESFAVORÁVEL')
                            )
                          ) && (
                            <div 
                              title="PSM Desfavorável: Auditoria não indica internação no momento"
                              className="flex items-center"
                            >
                              <AlertTriangle className="h-4 w-4 text-red-500 flex-shrink-0 animate-pulse" />
                            </div>
                          )}

                          {/* Palliative Care Butterfly Icon */}
{(String(patient.pendencies || '')).toUpperCase().includes('CUIDADOS PALIATIVOS') && (
                            <PalliativeButterflyIcon />
                          )}

                           <p 
                            className={cn(
                              "font-semibold text-base md:text-sm text-foreground leading-tight break-words rounded px-1 -mx-1 inline",
                              canEdit && cn("cursor-pointer", patientDataHover)
                            )}
                            onClick={() => canEdit && startEditing("name", patient.name)}
                            title={canEdit ? "Clique para editar" : undefined}
                          >
                            {namesHidden ? (
                              <span className="tracking-widest opacity-70 transition-all duration-300">{displayName}</span>
                            ) : patient.name ? patient.name : <span className="text-muted-foreground italic">Clique para adicionar nome</span>}
                          </p>
                          
                          {/* Allocation Pending Badge - Hidden when status bar is visible, kept for dialog functionality */}
                          <div className={cn(allocationStatusBarConfig && "sr-only")}>
                            <AllocationPendingBadge patient={patient} onStatusChange={onRefetch} />
                          </div>
                        </div>
                      )}
                      
                      {editingField === "age" ? (
                        <div className="flex items-center gap-1 mt-0.5">
                          <Input
                            ref={ageInputRef}
                            type="text"
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            onKeyDown={handleKeyDown}
                            onBlur={saveInlineEdit}
                            className="h-5 text-[11px] w-32"
                            placeholder="Idade ou data nasc."
                            disabled={isCalculating}
                          />
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={saveInlineEdit}
                            className="h-5 w-5 text-green-600 hover:bg-green-100"
                            disabled={isCalculating}
                          >
                            <Check className={cn("h-2.5 w-2.5", isCalculating && "animate-spin")} />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={cancelEditing}
                            className="h-5 w-5 text-red-600 hover:bg-red-100"
                            disabled={isCalculating}
                          >
                            <X className="h-2.5 w-2.5" />
                          </Button>
                        </div>
                      ) : !patient.age ? (
                        <p 
                          className={cn(
                            "text-sm md:text-[11px] text-muted-foreground mt-0.5 rounded px-1 -mx-1 italic",
                            canEdit && cn("cursor-pointer", patientDataHover)
                          )}
                          onClick={() => canEdit && startEditing("age", "")}
                          title={canEdit ? "Clique para adicionar idade" : undefined}
                        >
                          Clique para adicionar idade
                        </p>
                      ) : (
                        <p
                          className={cn(
                            "text-sm md:text-[11px] text-muted-foreground mt-0.5 rounded px-1 -mx-1",
                            canEdit && cn("cursor-pointer", patientDataHover)
                          )}
                          onClick={() => canEdit && startEditing("age", typeof patient.age === 'number' ? patient.age.toString() : patient.age)}
                          title={canEdit ? "Clique para editar idade" : undefined}
                        >
                          {getPatientAgeDisplay(patient)}
                        </p>
                      )}

                      {/* PRONT. / ATEND. discrete italic line */}
                      {(patient.medicalRecordNumber || patient.attendanceNumber) && (
                        <p className="text-[10px] md:text-[11px] italic text-muted-foreground/80 mt-0.5 flex flex-wrap gap-x-2 gap-y-0">
                          {patient.medicalRecordNumber && (
                            <span
                              className="cursor-pointer hover:text-primary transition-colors"
                              title="Copiar prontuário"
                              onClick={(e) => {
                                e.stopPropagation();
                                navigator.clipboard.writeText(patient.medicalRecordNumber!);
                                toast.success("Prontuário copiado");
                              }}
                            >
                              <span className="font-semibold not-italic">PRONT.</span> {patient.medicalRecordNumber}
                            </span>
                          )}
                          {patient.medicalRecordNumber && patient.attendanceNumber && (
                            <span className="text-muted-foreground/50">·</span>
                          )}
                          {patient.attendanceNumber && (
                            <span
                              className="cursor-pointer hover:text-primary transition-colors"
                              title="Copiar atendimento"
                              onClick={(e) => {
                                e.stopPropagation();
                                navigator.clipboard.writeText(patient.attendanceNumber!);
                                toast.success("Atendimento copiado");
                              }}
                            >
                              <span className="font-semibold not-italic">ATEND.</span> {patient.attendanceNumber}
                            </span>
                          )}
                        </p>
                      )}
                    </div>
                    {!editingField && (
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={handleCopyName}
                        className="h-5 w-5 opacity-60 group-hover/name:opacity-100 transition-opacity print:hidden hover:bg-primary/10 hover:text-primary flex-shrink-0 text-muted-foreground"
                        title="Copiar nome"
                      >
                        <Copy className="h-3 w-3" />
                      </Button>
                    )}
                  </div>
                </div>
              </div>
              </div>
              {/* Fim do wrapper mobile Leito+Paciente */}

            {/* UTI - Campos específicos logo após nome do paciente */}
            {isInpatientDepartment(currentDepartment) && (
              <>
                {/* Bloco Administrativo - Linha 1 */}
                <div className="w-full md:col-span-12 border-l border-primary/20 pl-3 py-2 bg-muted/5 rounded-r">
                  <div className="flex flex-col gap-3 md:grid md:grid-cols-12 md:gap-2">
                    {/* Setor de Origem */}
                    <div className="flex flex-col md:col-span-4">
                  <span className="text-xs md:text-[9px] font-medium text-muted-foreground mb-0">Setor de Origem</span>
                  <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={(event: DragEndEvent) => {
                      const { active, over } = event;
                      if (over && active.id !== over.id) {
                        const oldIndex = (patient.utiOriginSector || []).findIndex((_, i) => `uti-origin-${i}` === active.id);
                        const newIndex = (patient.utiOriginSector || []).findIndex((_, i) => `uti-origin-${i}` === over.id);
                        const reordered = arrayMove(patient.utiOriginSector || [], oldIndex, newIndex);
                        onUpdate({ ...patient, utiOriginSector: reordered });
                      }
                    }}
                  >
                    <SortableContext
                      items={(patient.utiOriginSector || []).map((_, i) => `uti-origin-${i}`)}
                      strategy={verticalListSortingStrategy}
                    >
                      <ol className="text-xs text-foreground space-y-0 print:text-[7.5px] list-none pl-0">
                        {(patient.utiOriginSector || []).map((item, idx) => (
                          <SortableDiagnosisItemCollapsed
                            key={`uti-origin-${idx}`}
                            id={`uti-origin-${idx}`}
                            index={idx}
                            diagnosis={item}
                            isEditing={editingField === "utiOriginSector" && editingArrayIndex === idx}
                            editValue={editValue}
                            onEdit={() => startEditing("utiOriginSector", item, idx)}
                            onSave={saveInlineEdit}
                            onCancel={cancelEditing}
                            onRemove={() => removeArrayItem("utiOriginSector", idx)}
                            onAddNew={() => startEditing("utiOriginSector", "", -2)}
                            onEditValueChange={(val) => setEditValue(val.toUpperCase())}
                            onKeyDown={handleKeyDown}
                            inputRef={inputRef}
                            isLast={idx === (patient.utiOriginSector || []).length - 1}
                            sector={patient.sector}
                          />
                        ))}
                      </ol>
                    </SortableContext>
                    {editingField === "utiOriginSector" && editingArrayIndex === -2 ? (
                      <li className="text-[10px] text-foreground leading-snug uppercase rounded px-1 -mx-1 flex items-start justify-between gap-1 py-0.5 bg-accent/30 border border-primary">
                        <div className="flex-shrink-0 w-3" />
                        <div className="flex items-center gap-1 flex-1">
                          <span className="font-semibold text-muted-foreground flex-shrink-0">{(patient.utiOriginSector || []).length + 1}.</span>
                          <AutoResizeTextarea
                            inputRef={inputRef}
                            value={editValue}
                            onChange={(e) => {
                              const target = e.target as HTMLTextAreaElement;
                              const start = target.selectionStart ?? 0;
                              const end = target.selectionEnd ?? 0;
                              setEditValue(e.target.value.toUpperCase());
                              requestAnimationFrame(() => {
                                target.setSelectionRange(start, end);
                              });
                            }}
                            onKeyDown={handleKeyDown}
                            onBlur={saveInlineEdit}
                            className="text-[10px] uppercase text-foreground flex-1 border-0 bg-transparent p-0 focus-visible:ring-0 resize-none"
                            placeholder="NOVO SETOR"
                          />
                        </div>
                        <div className="flex items-center gap-0.5 flex-shrink-0">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={saveInlineEdit}
                            className="h-4 w-4 text-green-600 hover:bg-green-100 p-0"
                          >
                            <Check className="h-2.5 w-2.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={cancelEditing}
                            className="h-4 w-4 text-red-600 hover:bg-red-100 p-0"
                          >
                            <X className="h-2.5 w-2.5" />
                          </Button>
                        </div>
                      </li>
                    ) : null}
                    {(patient.utiOriginSector || []).length === 0 && editingField !== "utiOriginSector" && (
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => startEditing("utiOriginSector", "", -2)}
                        className="h-5 w-5 text-muted-foreground hover:text-primary print:hidden"
                        title="Adicionar Setor de Origem"
                      >
                        <span className="text-xs">+</span>
                      </Button>
                    )}
                    </DndContext>
                  </div>

                  {/* Admissão UTI */}
                  <div className="flex flex-col md:col-span-2">
                  <span className="text-xs md:text-[9px] font-medium text-muted-foreground mb-0">Admissão UTI</span>
                      <ol className="text-xs text-foreground space-y-0 print:text-[7.5px] list-none pl-0">
                        {(patient.utiAdmissionDate || []).map((item, idx) => (
                          <li key={`uti-admission-date-${idx}`} className="text-[10px] text-foreground leading-snug uppercase rounded px-1 -mx-1 flex items-start justify-between gap-1 py-0.5">
                            {editingField === "utiAdmissionDate" && editingArrayIndex === idx ? (
                              <>
                                <div className="flex items-center gap-1 flex-1">
                                  <span className="font-semibold text-muted-foreground flex-shrink-0">{idx + 1}.</span>
                                  <Input
                                    ref={dateInputRef}
                                    value={editValue}
                                    onChange={(e) => setEditValue(formatDateInput(e.target.value))}
                                    onKeyDown={handleKeyDown}
                                    className="h-5 text-[10px] text-foreground flex-1 border-0 bg-transparent p-0 focus-visible:ring-0"
                                    placeholder="DD/MM/AAAA"
                                    maxLength={10}
                                  />
                                </div>
                                <div className="flex items-center gap-0.5 flex-shrink-0">
                                  <Button size="icon" variant="ghost" onClick={saveInlineEdit} className="h-4 w-4 text-green-600 hover:bg-green-100 p-0">
                                    <Check className="h-2.5 w-2.5" />
                                  </Button>
                                  <Button size="icon" variant="ghost" onClick={cancelEditing} className="h-4 w-4 text-red-600 hover:bg-red-100 p-0">
                                    <X className="h-2.5 w-2.5" />
                                  </Button>
                                </div>
                              </>
                            ) : (
                              <>
                                <div className="flex items-center gap-1 flex-1">
                                  <span className="font-semibold text-muted-foreground flex-shrink-0">{idx + 1}.</span>
                                  <span className="break-words">{item}</span>
                                </div>
                                <div className="flex items-center gap-0.5 flex-shrink-0">
                                  <Button size="icon" variant="ghost" onClick={() => startEditing("utiAdmissionDate", item, idx)} className="h-4 w-4 text-primary hover:bg-primary/10 print:hidden p-0">
                                    <Pencil className="h-2.5 w-2.5" />
                                  </Button>
                                  <Button size="icon" variant="ghost" onClick={() => removeArrayItem("utiAdmissionDate", idx)} className="h-4 w-4 text-destructive hover:bg-destructive/10 print:hidden p-0">
                                    <X className="h-2.5 w-2.5" />
                                  </Button>
                                  {idx === (patient.utiAdmissionDate || []).length - 1 && (
                                    <Button size="icon" variant="ghost" onClick={() => startEditing("utiAdmissionDate", "", -2)} className="h-4 w-4 text-primary hover:bg-primary/10 print:hidden p-0">
                                      <Plus className="h-2.5 w-2.5" />
                                    </Button>
                                  )}
                                </div>
                              </>
                            )}
                          </li>
                        ))}
                      </ol>
                    {editingField === "utiAdmissionDate" && editingArrayIndex === -2 && (
                      <li className="text-[10px] text-foreground leading-snug uppercase rounded px-1 -mx-1 flex items-start justify-between gap-1 py-0.5 bg-accent/30 border border-primary">
                        <div className="flex items-center gap-1 flex-1">
                          <span className="font-semibold text-muted-foreground flex-shrink-0">{(patient.utiAdmissionDate || []).length + 1}.</span>
                          <Input
                            ref={dateInputRef}
                            value={editValue}
                            onChange={(e) => {
                              const formatted = formatDateInput(e.target.value);
                              setEditValue(formatted);
                            }}
                            onKeyDown={handleKeyDown}
                            className="h-5 text-[10px] text-foreground flex-1 border-0 bg-transparent p-0 focus-visible:ring-0"
                            placeholder="DD/MM/AAAA"
                            maxLength={10}
                          />
                        </div>
                        <div className="flex items-center gap-0.5 flex-shrink-0">
                          <Button size="icon" variant="ghost" onClick={saveInlineEdit} className="h-4 w-4 text-green-600 hover:bg-green-100 p-0">
                            <Check className="h-2.5 w-2.5" />
                          </Button>
                          <Button size="icon" variant="ghost" onClick={cancelEditing} className="h-4 w-4 text-red-600 hover:bg-red-100 p-0">
                            <X className="h-2.5 w-2.5" />
                          </Button>
                        </div>
                      </li>
                    )}
                    {(patient.utiAdmissionDate || []).length === 0 && editingField !== "utiAdmissionDate" && (
                      <Button size="icon" variant="ghost" onClick={() => startEditing("utiAdmissionDate", "", -2)} className="h-5 w-5 text-muted-foreground hover:text-primary print:hidden" title="Adicionar">
                        <span className="text-xs">+</span>
                      </Button>
                    )}
                  </div>

                  {/* Previsão de Alta */}
                  <div className="flex flex-col md:col-span-4">
                  <span className="text-xs md:text-[9px] font-medium text-muted-foreground mb-0">Previsão de Alta</span>
                      <ol className="text-xs text-foreground space-y-0 print:text-[7.5px] list-none pl-0">
                        {(patient.utiDischargePrediction || []).map((item, idx) => {
                          const daysCalculation = calculateDaysUntilDischarge(item);
                          return (
                            <li key={`uti-discharge-${idx}`} className="text-[10px] text-foreground leading-snug uppercase rounded px-1 -mx-1 flex items-start justify-between gap-1 py-0.5">
                              {editingField === "utiDischargePrediction" && editingArrayIndex === idx ? (
                                <>
                                  <div className="flex items-center gap-1 flex-1">
                                    <span className="font-semibold text-muted-foreground flex-shrink-0">{idx + 1}.</span>
                                    <Input
                                      ref={dateInputRef}
                                      value={editValue}
                                      onChange={(e) => setEditValue(formatDateInput(e.target.value))}
                                      onKeyDown={handleKeyDown}
                                      className="h-5 text-[10px] text-foreground flex-1 border-0 bg-transparent p-0 focus-visible:ring-0"
                                      placeholder="DD/MM/AAAA"
                                      maxLength={10}
                                    />
                                  </div>
                                  <div className="flex items-center gap-0.5 flex-shrink-0">
                                    <Button size="icon" variant="ghost" onClick={saveInlineEdit} className="h-4 w-4 text-green-600 hover:bg-green-100 p-0">
                                      <Check className="h-2.5 w-2.5" />
                                    </Button>
                                    <Button size="icon" variant="ghost" onClick={cancelEditing} className="h-4 w-4 text-red-600 hover:bg-red-100 p-0">
                                      <X className="h-2.5 w-2.5" />
                                    </Button>
                                  </div>
                                </>
                              ) : (
                                <>
                                  <div className="flex items-center gap-1 flex-1">
                                    <span className="font-semibold text-muted-foreground flex-shrink-0">{idx + 1}.</span>
                                    <span className="break-words">
                                      {item}
                                      {daysCalculation && (
                                        <span className="ml-1 text-muted-foreground">{daysCalculation}</span>
                                      )}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-0.5 flex-shrink-0">
                                    <Button size="icon" variant="ghost" onClick={() => startEditing("utiDischargePrediction", item, idx)} className="h-4 w-4 text-primary hover:bg-primary/10 print:hidden p-0">
                                      <Pencil className="h-2.5 w-2.5" />
                                    </Button>
                                    <Button size="icon" variant="ghost" onClick={() => removeArrayItem("utiDischargePrediction", idx)} className="h-4 w-4 text-destructive hover:bg-destructive/10 print:hidden p-0">
                                      <X className="h-2.5 w-2.5" />
                                    </Button>
                                    {idx === (patient.utiDischargePrediction || []).length - 1 && (
                                      <Button size="icon" variant="ghost" onClick={() => startEditing("utiDischargePrediction", "", -2)} className="h-4 w-4 text-primary hover:bg-primary/10 print:hidden p-0">
                                        <Plus className="h-2.5 w-2.5" />
                                      </Button>
                                    )}
                                  </div>
                                </>
                              )}
                            </li>
                          );
                        })}
                      </ol>
                    {editingField === "utiDischargePrediction" && editingArrayIndex === -2 && (
                      <li className="text-[10px] text-foreground leading-snug uppercase rounded px-1 -mx-1 flex items-start justify-between gap-1 py-0.5 bg-accent/30 border border-primary">
                        <div className="flex items-center gap-1 flex-1">
                          <span className="font-semibold text-muted-foreground flex-shrink-0">{(patient.utiDischargePrediction || []).length + 1}.</span>
                          <Input
                            ref={dateInputRef}
                            value={editValue}
                            onChange={(e) => {
                              const formatted = formatDateInput(e.target.value);
                              setEditValue(formatted);
                            }}
                            onKeyDown={handleKeyDown}
                            className="h-5 text-[10px] text-foreground flex-1 border-0 bg-transparent p-0 focus-visible:ring-0"
                            placeholder="DD/MM/AAAA"
                            maxLength={10}
                          />
                        </div>
                        <div className="flex items-center gap-0.5 flex-shrink-0">
                          <Button size="icon" variant="ghost" onClick={saveInlineEdit} className="h-4 w-4 text-green-600 hover:bg-green-100 p-0">
                            <Check className="h-2.5 w-2.5" />
                          </Button>
                          <Button size="icon" variant="ghost" onClick={cancelEditing} className="h-4 w-4 text-red-600 hover:bg-red-100 p-0">
                            <X className="h-2.5 w-2.5" />
                          </Button>
                        </div>
                      </li>
                    )}
                    {(patient.utiDischargePrediction || []).length === 0 && editingField !== "utiDischargePrediction" && (
                      <Button size="icon" variant="ghost" onClick={() => startEditing("utiDischargePrediction", "", -2)} className="h-5 w-5 text-muted-foreground hover:text-primary print:hidden" title="Adicionar">
                        <span className="text-xs">+</span>
                      </Button>
                    )}
                  </div>

                  {/* Alergias */}
                  <div className="flex flex-col md:col-span-2">
                  <span className="text-xs md:text-[9px] font-medium text-muted-foreground mb-0">Alergias</span>
                  <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={(event: DragEndEvent) => {
                      const { active, over } = event;
                      if (over && active.id !== over.id) {
                        const oldIndex = (patient.utiAllergies || []).findIndex((_, i) => `uti-allergies-${i}` === active.id);
                        const newIndex = (patient.utiAllergies || []).findIndex((_, i) => `uti-allergies-${i}` === over.id);
                        const reordered = arrayMove(patient.utiAllergies || [], oldIndex, newIndex);
                        onUpdate({ ...patient, utiAllergies: reordered });
                      }
                    }}
                  >
                    <SortableContext
                      items={(patient.utiAllergies || []).map((_, i) => `uti-allergies-${i}`)}
                      strategy={verticalListSortingStrategy}
                    >
                      <ol className="text-xs text-foreground space-y-0 print:text-[7.5px] list-none pl-0">
                        {(patient.utiAllergies || []).map((item, idx) => (
                          <SortableDiagnosisItemCollapsed
                            key={`uti-allergies-${idx}`}
                            id={`uti-allergies-${idx}`}
                            index={idx}
                            diagnosis={item}
                            isEditing={editingField === "utiAllergies" && editingArrayIndex === idx}
                            editValue={editValue}
                            onEdit={() => startEditing("utiAllergies", item, idx)}
                            onSave={saveInlineEdit}
                            onCancel={cancelEditing}
                            onRemove={() => removeArrayItem("utiAllergies", idx)}
                            onAddNew={() => startEditing("utiAllergies", "", -2)}
                            onEditValueChange={(val) => setEditValue(val.toUpperCase())}
                            onKeyDown={handleKeyDown}
                            inputRef={inputRef}
                            isLast={idx === (patient.utiAllergies || []).length - 1}
                            sector={patient.sector}
                          />
                        ))}
                      </ol>
                    </SortableContext>
                    {editingField === "utiAllergies" && editingArrayIndex === -2 && (
                      <li className="text-[10px] text-foreground leading-snug uppercase rounded px-1 -mx-1 flex items-start justify-between gap-1 py-0.5 bg-accent/30 border border-primary">
                        <div className="flex-shrink-0 w-3" />
                        <div className="flex items-center gap-1 flex-1">
                          <span className="font-semibold text-muted-foreground flex-shrink-0">{(patient.utiAllergies || []).length + 1}.</span>
                          <AutoResizeTextarea
                            inputRef={inputRef}
                            value={editValue}
                            onChange={(e) => {
                              const target = e.target as HTMLTextAreaElement;
                              const start = target.selectionStart ?? 0;
                              const end = target.selectionEnd ?? 0;
                              setEditValue(e.target.value.toUpperCase());
                              requestAnimationFrame(() => {
                                target.setSelectionRange(start, end);
                              });
                            }}
                            onKeyDown={handleKeyDown}
                            onBlur={saveInlineEdit}
                            className="text-[10px] uppercase text-foreground flex-1 border-0 bg-transparent p-0 focus-visible:ring-0 resize-none"
                            placeholder="NOVA ALERGIA"
                          />
                        </div>
                        <div className="flex items-center gap-0.5 flex-shrink-0">
                          <Button size="icon" variant="ghost" onClick={saveInlineEdit} className="h-4 w-4 text-green-600 hover:bg-green-100 p-0">
                            <Check className="h-2.5 w-2.5" />
                          </Button>
                          <Button size="icon" variant="ghost" onClick={cancelEditing} className="h-4 w-4 text-red-600 hover:bg-red-100 p-0">
                            <X className="h-2.5 w-2.5" />
                          </Button>
                        </div>
                      </li>
                    )}
                    {(patient.utiAllergies || []).length === 0 && editingField !== "utiAllergies" && (
                      <Button size="icon" variant="ghost" onClick={() => startEditing("utiAllergies", "", -2)} className="h-5 w-5 text-muted-foreground hover:text-primary print:hidden" title="Adicionar">
                        <span className="text-xs">+</span>
                      </Button>
                    )}
                    </DndContext>
                  </div>
                  </div>
                </div>

                {/* Bloco Investigação - Linha 2 */}
                <div className="w-full md:col-span-12 border-l border-muted-foreground/20 pl-3 py-2 bg-muted/10 rounded-r">
                  <div className="flex flex-col gap-3 md:grid md:grid-cols-12 md:gap-2">
                    {/* Motivo da Admissão */}
                    <div className="flex flex-col md:col-span-2">
                  <span className="text-[10px] font-medium text-muted-foreground mb-0.5">Motivo da Admissão</span>
                  <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={(event: DragEndEvent) => {
                      const { active, over } = event;
                      if (over && active.id !== over.id) {
                        const oldIndex = (patient.utiAdmissionReason || []).findIndex((_, i) => `uti-admission-${i}` === active.id);
                        const newIndex = (patient.utiAdmissionReason || []).findIndex((_, i) => `uti-admission-${i}` === over.id);
                        const reordered = arrayMove(patient.utiAdmissionReason || [], oldIndex, newIndex);
                        onUpdate({ ...patient, utiAdmissionReason: reordered });
                      }
                    }}
                  >
                    <SortableContext
                      items={(patient.utiAdmissionReason || []).map((_, i) => `uti-admission-${i}`)}
                      strategy={verticalListSortingStrategy}
                    >
                      <ol className="text-xs text-foreground space-y-0.5 print:text-[7.5px] list-none pl-0">
                        {(patient.utiAdmissionReason || []).map((item, idx) => (
                          <SortableDiagnosisItemCollapsed
                            key={`uti-admission-${idx}`}
                            id={`uti-admission-${idx}`}
                            index={idx}
                            diagnosis={item}
                            isEditing={editingField === "utiAdmissionReason" && editingArrayIndex === idx}
                            editValue={editValue}
                            onEdit={() => startEditing("utiAdmissionReason", item, idx)}
                            onSave={saveInlineEdit}
                            onCancel={cancelEditing}
                            onRemove={() => removeArrayItem("utiAdmissionReason", idx)}
                            onAddNew={() => startEditing("utiAdmissionReason", "", -2)}
                            onEditValueChange={(val) => setEditValue(val.toUpperCase())}
                            onKeyDown={handleKeyDown}
                            inputRef={inputRef}
                            isLast={idx === (patient.utiAdmissionReason || []).length - 1}
                            sector={patient.sector}
                          />
                        ))}
                      </ol>
                    </SortableContext>
                    {editingField === "utiAdmissionReason" && editingArrayIndex === -2 && (
                      <li className="text-[10px] text-foreground leading-snug uppercase rounded px-1 -mx-1 flex items-start justify-between gap-1 py-0.5 bg-accent/30 border border-primary">
                        <div className="flex-shrink-0 w-3" />
                        <div className="flex items-center gap-1 flex-1">
                          <span className="font-semibold text-muted-foreground flex-shrink-0">{(patient.utiAdmissionReason || []).length + 1}.</span>
                          <AutoResizeTextarea
                            inputRef={inputRef}
                            value={editValue}
                            onChange={(e) => {
                              const target = e.target as HTMLTextAreaElement;
                              const start = target.selectionStart ?? 0;
                              const end = target.selectionEnd ?? 0;
                              setEditValue(e.target.value.toUpperCase());
                              requestAnimationFrame(() => {
                                target.setSelectionRange(start, end);
                              });
                            }}
                            onKeyDown={handleKeyDown}
                            onBlur={saveInlineEdit}
                            className="text-[10px] uppercase text-foreground flex-1 border-0 bg-transparent p-0 focus-visible:ring-0 resize-none"
                            placeholder="NOVO MOTIVO"
                          />
                        </div>
                        <div className="flex items-center gap-0.5 flex-shrink-0">
                          <Button size="icon" variant="ghost" onClick={saveInlineEdit} className="h-4 w-4 text-green-600 hover:bg-green-100 p-0">
                            <Check className="h-2.5 w-2.5" />
                          </Button>
                          <Button size="icon" variant="ghost" onClick={cancelEditing} className="h-4 w-4 text-red-600 hover:bg-red-100 p-0">
                            <X className="h-2.5 w-2.5" />
                          </Button>
                        </div>
                      </li>
                    )}
                    {(patient.utiAdmissionReason || []).length === 0 && editingField !== "utiAdmissionReason" && (
                      <Button size="icon" variant="ghost" onClick={() => startEditing("utiAdmissionReason", "", -2)} className="h-5 w-5 text-muted-foreground hover:text-primary print:hidden" title="Adicionar Motivo">
                        <span className="text-xs">+</span>
                      </Button>
                    )}
                    </DndContext>
                  </div>

                  {/* Hipóteses / Diagnósticos */}
                  <div className="flex flex-col md:col-span-5 relative">
                  <div className="flex items-center gap-1 mb-0.5">
                    <span className="text-[10px] font-medium text-muted-foreground">Hipóteses / Diagnósticos</span>
                  </div>
                  <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={handleDragEndDiagnoses}
                  >
                    <SortableContext
                      items={patient.diagnoses.map((_, i) => `diagnosis-${i}`)}
                      strategy={verticalListSortingStrategy}
                    >
                      <ol className="text-xs text-foreground space-y-0.5 print:text-[7.5px] list-none pl-0">
                        {patient.diagnoses.map((diagnosis, idx) => (
                          <SortableDiagnosisItemCollapsed
                            key={`diagnosis-${idx}`}
                            id={`diagnosis-${idx}`}
                            index={idx}
                            diagnosis={diagnosis}
                            isEditing={editingField === "diagnoses" && editingArrayIndex === idx}
                            editValue={editValue}
                            onEdit={() => startEditing("diagnoses", diagnosis, idx)}
                            onSave={saveInlineEdit}
                            onCancel={cancelEditing}
                            onRemove={() => removeArrayItem("diagnoses", idx)}
                            onAddNew={() => startEditing("diagnoses", "", -2)}
                            onEditValueChange={(val) => setEditValue(val.toUpperCase())}
                            onKeyDown={handleKeyDown}
                            inputRef={inputRef}
                            isLast={idx === patient.diagnoses.length - 1}
                            sector={patient.sector}
                          />
                        ))}
                      </ol>
                    </SortableContext>

                    {editingField === "diagnoses" && editingArrayIndex === -2 ? (
                      <li className="text-[10px] text-foreground leading-snug uppercase rounded px-1 -mx-1 flex items-start justify-between gap-1 py-0.5 bg-accent/30 border border-primary">
                        <div className="flex-shrink-0 w-3" />
                        <div className="flex items-center gap-1 flex-1">
                          <span className="font-semibold text-muted-foreground flex-shrink-0">{patient.diagnoses.length + 1}.</span>
                          <AutoResizeTextarea
                            inputRef={inputRef}
                            value={editValue}
                            onChange={(e) => {
                              const target = e.target as HTMLTextAreaElement;
                              const start = target.selectionStart ?? 0;
                              const end = target.selectionEnd ?? 0;
                              setEditValue(e.target.value.toUpperCase());
                              requestAnimationFrame(() => {
                                target.setSelectionRange(start, end);
                              });
                            }}
                            onKeyDown={handleKeyDown}
                            onBlur={saveInlineEdit}
                            className="text-[10px] uppercase text-foreground flex-1 border-0 bg-transparent p-0 focus-visible:ring-0 resize-none"
                            placeholder="NOVA HIPÓTESE/DIAGNÓSTICO"
                          />
                        </div>
                        <div className="flex items-center gap-0.5 flex-shrink-0">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={saveInlineEdit}
                            className="h-4 w-4 text-green-600 hover:bg-green-100 p-0"
                          >
                            <Check className="h-2.5 w-2.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={cancelEditing}
                            className="h-4 w-4 text-red-600 hover:bg-red-100 p-0"
                          >
                            <X className="h-2.5 w-2.5" />
                          </Button>
                        </div>
                      </li>
                    ) : null}
                    
                    {patient.diagnoses.length === 0 && editingField !== "diagnoses" && (
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => startEditing("diagnoses", "", -2)}
                        className="h-5 w-5 text-muted-foreground hover:text-primary print:hidden"
                        title="Adicionar Hipótese/Diagnóstico"
                      >
                        <span className="text-xs">+</span>
                      </Button>
                    )}
                    </DndContext>
                  </div>

                  {/* Quadro Atual */}
                  <div className="flex flex-col md:col-span-3">
                  <span className="text-[10px] font-medium text-muted-foreground mb-0.5">Quadro Atual</span>
                  <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={(event: DragEndEvent) => {
                      const { active, over } = event;
                      if (over && active.id !== over.id) {
                        const oldIndex = (patient.utiCurrentStatus || []).findIndex((_, i) => `uti-status-${i}` === active.id);
                        const newIndex = (patient.utiCurrentStatus || []).findIndex((_, i) => `uti-status-${i}` === over.id);
                        const reordered = arrayMove(patient.utiCurrentStatus || [], oldIndex, newIndex);
                        onUpdate({ ...patient, utiCurrentStatus: reordered });
                      }
                    }}
                  >
                    <SortableContext
                      items={(patient.utiCurrentStatus || []).map((_, i) => `uti-status-${i}`)}
                      strategy={verticalListSortingStrategy}
                    >
                      <ol className="text-xs text-foreground space-y-0.5 print:text-[7.5px] list-none pl-0">
                        {(patient.utiCurrentStatus || []).map((item, idx) => (
                          <SortableDiagnosisItemCollapsed
                            key={`uti-status-${idx}`}
                            id={`uti-status-${idx}`}
                            index={idx}
                            diagnosis={item}
                            isEditing={editingField === "utiCurrentStatus" && editingArrayIndex === idx}
                            editValue={editValue}
                            onEdit={() => startEditing("utiCurrentStatus", item, idx)}
                            onSave={saveInlineEdit}
                            onCancel={cancelEditing}
                            onRemove={() => removeArrayItem("utiCurrentStatus", idx)}
                            onAddNew={() => startEditing("utiCurrentStatus", "", -2)}
                            onEditValueChange={(val) => setEditValue(val.toUpperCase())}
                            onKeyDown={handleKeyDown}
                            inputRef={inputRef}
                            isLast={idx === (patient.utiCurrentStatus || []).length - 1}
                            sector={patient.sector}
                          />
                        ))}
                      </ol>
                    </SortableContext>
                    {editingField === "utiCurrentStatus" && editingArrayIndex === -2 ? (
                      <li className="text-[10px] text-foreground leading-snug uppercase rounded px-1 -mx-1 flex items-start justify-between gap-1 py-0.5 bg-accent/30 border border-primary">
                        <div className="flex-shrink-0 w-3" />
                        <div className="flex items-center gap-1 flex-1">
                          <span className="font-semibold text-muted-foreground flex-shrink-0">{(patient.utiCurrentStatus || []).length + 1}.</span>
                          <AutoResizeTextarea
                            inputRef={inputRef}
                            value={editValue}
                            onChange={(e) => {
                              const target = e.target as HTMLTextAreaElement;
                              const start = target.selectionStart ?? 0;
                              const end = target.selectionEnd ?? 0;
                              setEditValue(e.target.value.toUpperCase());
                              requestAnimationFrame(() => {
                                target.setSelectionRange(start, end);
                              });
                            }}
                            onKeyDown={handleKeyDown}
                            onBlur={saveInlineEdit}
                            className="text-[10px] uppercase text-foreground flex-1 border-0 bg-transparent p-0 focus-visible:ring-0 resize-none"
                            placeholder="NOVO STATUS"
                          />
                        </div>
                        <div className="flex items-center gap-0.5 flex-shrink-0">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={saveInlineEdit}
                            className="h-4 w-4 text-green-600 hover:bg-green-100 p-0"
                          >
                            <Check className="h-2.5 w-2.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={cancelEditing}
                            className="h-4 w-4 text-red-600 hover:bg-red-100 p-0"
                          >
                            <X className="h-2.5 w-2.5" />
                          </Button>
                        </div>
                      </li>
                    ) : null}
                    {(patient.utiCurrentStatus || []).length === 0 && editingField !== "utiCurrentStatus" && (
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => startEditing("utiCurrentStatus", "", -2)}
                        className="h-5 w-5 text-muted-foreground hover:text-primary print:hidden"
                        title="Adicionar Quadro Atual"
                      >
                        <span className="text-xs">+</span>
                      </Button>
                    )}
                    </DndContext>
                  </div>

                  {/* Especialidades */}
                  <div className="flex flex-col md:col-span-2">
                  <span className="text-[10px] font-medium text-muted-foreground mb-0.5">Especialidades</span>
                  <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={(event: DragEndEvent) => {
                      const { active, over } = event;
                      if (over && active.id !== over.id) {
                        const oldIndex = (patient.utiSpecialties || []).findIndex((_, i) => `uti-specialties-${i}` === active.id);
                        const newIndex = (patient.utiSpecialties || []).findIndex((_, i) => `uti-specialties-${i}` === over.id);
                        const reordered = arrayMove(patient.utiSpecialties || [], oldIndex, newIndex);
                        onUpdate({ ...patient, utiSpecialties: reordered });
                      }
                    }}
                  >
                    <SortableContext
                      items={(patient.utiSpecialties || []).map((_, i) => `uti-specialties-${i}`)}
                      strategy={verticalListSortingStrategy}
                    >
                      <ol className="text-xs text-foreground space-y-0.5 print:text-[7.5px] list-none pl-0">
                        {(patient.utiSpecialties || []).map((item, idx) => (
                          <SortableDiagnosisItemCollapsed
                            key={`uti-specialties-${idx}`}
                            id={`uti-specialties-${idx}`}
                            index={idx}
                            diagnosis={item}
                            isEditing={editingField === "utiSpecialties" && editingArrayIndex === idx}
                            editValue={editValue}
                            onEdit={() => startEditing("utiSpecialties", item, idx)}
                            onSave={saveInlineEdit}
                            onCancel={cancelEditing}
                            onRemove={() => removeArrayItem("utiSpecialties", idx)}
                            onAddNew={() => startEditing("utiSpecialties", "", -2)}
                            onEditValueChange={(val) => setEditValue(val.toUpperCase())}
                            onKeyDown={handleKeyDown}
                            inputRef={inputRef}
                            isLast={idx === (patient.utiSpecialties || []).length - 1}
                            sector={patient.sector}
                          />
                        ))}
                      </ol>
                    </SortableContext>
                    {editingField === "utiSpecialties" && editingArrayIndex === -2 ? (
                      <li className="text-[10px] text-foreground leading-snug uppercase rounded px-1 -mx-1 flex items-start justify-between gap-1 py-0.5 bg-accent/30 border border-primary">
                        <div className="flex-shrink-0 w-3" />
                        <div className="flex items-center gap-1 flex-1">
                          <span className="font-semibold text-muted-foreground flex-shrink-0">{(patient.utiSpecialties || []).length + 1}.</span>
                          <AutoResizeTextarea
                            inputRef={inputRef}
                            value={editValue}
                            onChange={(e) => {
                              const target = e.target as HTMLTextAreaElement;
                              const start = target.selectionStart ?? 0;
                              const end = target.selectionEnd ?? 0;
                              setEditValue(e.target.value.toUpperCase());
                              requestAnimationFrame(() => {
                                target.setSelectionRange(start, end);
                              });
                            }}
                            onKeyDown={handleKeyDown}
                            onBlur={saveInlineEdit}
                            className="text-[10px] uppercase text-foreground flex-1 border-0 bg-transparent p-0 focus-visible:ring-0 resize-none"
                            placeholder="NOVA ESPECIALIDADE"
                          />
                        </div>
                        <div className="flex items-center gap-0.5 flex-shrink-0">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={saveInlineEdit}
                            className="h-4 w-4 text-green-600 hover:bg-green-100 p-0"
                          >
                            <Check className="h-2.5 w-2.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={cancelEditing}
                            className="h-4 w-4 text-red-600 hover:bg-red-100 p-0"
                          >
                            <X className="h-2.5 w-2.5" />
                          </Button>
                        </div>
                      </li>
                    ) : null}
                    {(patient.utiSpecialties || []).length === 0 && editingField !== "utiSpecialties" && (
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => startEditing("utiSpecialties", "", -2)}
                        className="h-5 w-5 text-muted-foreground hover:text-primary print:hidden"
                        title="Adicionar Especialidade"
                      >
                        <span className="text-xs">+</span>
                      </Button>
                    )}
                    </DndContext>
                  </div>
                  </div>
                </div>

                {/* Bloco Clínico - Linha 3 */}
                <div className="w-full md:col-span-12 border-l border-accent/30 pl-3 py-2 bg-accent/5 rounded-r">
                  <div className="flex flex-col gap-3 md:grid md:grid-cols-12 md:gap-2">
                    {/* Dispositivos */}
                    <div className="flex flex-col md:col-span-2">
                  <span className="text-[10px] font-medium text-muted-foreground mb-0.5">Dispositivos</span>
                  <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={(event: DragEndEvent) => {
                      const { active, over } = event;
                      if (over && active.id !== over.id) {
                        const oldIndex = (patient.utiDevices || []).findIndex((_, i) => `uti-device-${i}` === active.id);
                        const newIndex = (patient.utiDevices || []).findIndex((_, i) => `uti-device-${i}` === over.id);
                        const reordered = arrayMove(patient.utiDevices || [], oldIndex, newIndex);
                        onUpdate({ ...patient, utiDevices: reordered });
                      }
                    }}
                  >
                    <SortableContext
                      items={(patient.utiDevices || []).map((_, i) => `uti-device-${i}`)}
                      strategy={verticalListSortingStrategy}
                    >
                      <ol className="text-xs text-foreground space-y-0.5 print:text-[7.5px] list-none pl-0">
                        {(patient.utiDevices || []).map((item, idx) => (
                          <SortableDiagnosisItemCollapsed
                            key={`uti-device-${idx}`}
                            id={`uti-device-${idx}`}
                            index={idx}
                            diagnosis={item}
                            isEditing={editingField === "utiDevices" && editingArrayIndex === idx}
                            editValue={editValue}
                            onEdit={() => startEditing("utiDevices", item, idx)}
                            onSave={saveInlineEdit}
                            onCancel={cancelEditing}
                            onRemove={() => removeArrayItem("utiDevices", idx)}
                            onAddNew={() => startEditing("utiDevices", "", -2)}
                            onEditValueChange={(val) => setEditValue(val.toUpperCase())}
                            onKeyDown={handleKeyDown}
                            inputRef={inputRef}
                            isLast={idx === (patient.utiDevices || []).length - 1}
                            sector={patient.sector}
                          />
                        ))}
                      </ol>
                    </SortableContext>
                    {editingField === "utiDevices" && editingArrayIndex === -2 ? (
                      <li className="text-[10px] text-foreground leading-snug uppercase rounded px-1 -mx-1 flex items-start justify-between gap-1 py-0.5 bg-accent/30 border border-primary">
                        <div className="flex-shrink-0 w-3" />
                        <div className="flex items-center gap-1 flex-1">
                          <span className="font-semibold text-muted-foreground flex-shrink-0">{(patient.utiDevices || []).length + 1}.</span>
                          <AutoResizeTextarea
                            inputRef={inputRef}
                            value={editValue}
                            onChange={(e) => {
                              const target = e.target as HTMLTextAreaElement;
                              const start = target.selectionStart ?? 0;
                              const end = target.selectionEnd ?? 0;
                              setEditValue(e.target.value.toUpperCase());
                              requestAnimationFrame(() => {
                                target.setSelectionRange(start, end);
                              });
                            }}
                            onKeyDown={handleKeyDown}
                            onBlur={saveInlineEdit}
                            className="text-[10px] uppercase text-foreground flex-1 border-0 bg-transparent p-0 focus-visible:ring-0 resize-none"
                            placeholder="NOVO DISPOSITIVO"
                          />
                        </div>
                        <div className="flex items-center gap-0.5 flex-shrink-0">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={saveInlineEdit}
                            className="h-4 w-4 text-green-600 hover:bg-green-100 p-0"
                          >
                            <Check className="h-2.5 w-2.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={cancelEditing}
                            className="h-4 w-4 text-red-600 hover:bg-red-100 p-0"
                          >
                            <X className="h-2.5 w-2.5" />
                          </Button>
                        </div>
                      </li>
                    ) : null}
                    {(patient.utiDevices || []).length === 0 && editingField !== "utiDevices" && (
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => startEditing("utiDevices", "", -2)}
                        className="h-5 w-5 text-muted-foreground hover:text-primary print:hidden"
                        title="Adicionar Dispositivo"
                      >
                        <span className="text-xs">+</span>
                      </Button>
                    )}
                    </DndContext>
                  </div>

                  {/* Exames */}
                  <div className="flex flex-col md:col-span-3 relative">
                  <div className="flex items-center gap-1 mb-0.5">
                    <span className="text-[10px] font-medium text-muted-foreground">Exames</span>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => setExpandedSection('exams')}
                      className="h-2.5 w-2.5 p-0 text-muted-foreground/40 hover:text-primary opacity-50 hover:opacity-100 transition-opacity print:hidden"
                      title="Visualizar expandido"
                    >
                      <Maximize2 className="h-[2.5px] w-[2.5px]" />
                    </Button>
                  </div>
                  <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={(event: DragEndEvent) => {
                      const { active, over } = event;
                      if (over && active.id !== over.id) {
                        const oldIndex = patient.relevantExams.findIndex((_, i) => `exam-${i}` === active.id);
                        const newIndex = patient.relevantExams.findIndex((_, i) => `exam-${i}` === over.id);
                        const reordered = arrayMove(patient.relevantExams, oldIndex, newIndex);
                        onUpdate({ ...patient, relevantExams: reordered });
                      }
                    }}
                  >
                    <SortableContext
                      items={patient.relevantExams.map((_, i) => `exam-${i}`)}
                      strategy={verticalListSortingStrategy}
                    >
                      <ol className="text-xs text-foreground space-y-0.5 print:text-[7.5px] list-none pl-0">
                        {patient.relevantExams.map((exam, idx) => (
                          <SortableDiagnosisItemCollapsed
                            key={`exam-${idx}`}
                            id={`exam-${idx}`}
                            index={idx}
                            diagnosis={exam}
                            isEditing={editingField === "relevantExams" && editingArrayIndex === idx}
                            editValue={editValue}
                            onEdit={() => startEditing("relevantExams", exam, idx)}
                            onSave={saveInlineEdit}
                            onCancel={cancelEditing}
                            onRemove={() => removeArrayItem("relevantExams", idx)}
                            onAddNew={() => startEditing("relevantExams", "", -2)}
                            onEditValueChange={(val) => setEditValue(val.toUpperCase())}
                            onKeyDown={handleKeyDown}
                            inputRef={inputRef}
                            isLast={idx === patient.relevantExams.length - 1}
                            sector={patient.sector}
                          />
                        ))}
                      </ol>
                    </SortableContext>

                    {editingField === "relevantExams" && editingArrayIndex === -2 ? (
                      <li className="text-[10px] text-foreground leading-snug uppercase rounded px-1 -mx-1 flex items-start justify-between gap-1 py-0.5 bg-accent/30 border border-primary">
                        <div className="flex-shrink-0 w-3" />
                        <div className="flex items-center gap-1 flex-1">
                          <span className="font-semibold text-muted-foreground flex-shrink-0">{patient.relevantExams.length + 1}.</span>
                          <AutoResizeTextarea
                            inputRef={inputRef}
                            value={editValue}
                            onChange={(e) => {
                              const target = e.target as HTMLTextAreaElement;
                              const start = target.selectionStart ?? 0;
                              const end = target.selectionEnd ?? 0;
                              setEditValue(e.target.value.toUpperCase());
                              requestAnimationFrame(() => {
                                target.setSelectionRange(start, end);
                              });
                            }}
                            onKeyDown={handleKeyDown}
                            onBlur={saveInlineEdit}
                            className="text-[10px] uppercase text-foreground flex-1 border-0 bg-transparent p-0 focus-visible:ring-0 resize-none"
                            placeholder="NOVO EXAME"
                          />
                        </div>
                        <div className="flex items-center gap-0.5 flex-shrink-0">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={saveInlineEdit}
                            className="h-4 w-4 text-green-600 hover:bg-green-100 p-0"
                          >
                            <Check className="h-2.5 w-2.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={cancelEditing}
                            className="h-4 w-4 text-red-600 hover:bg-red-100 p-0"
                          >
                            <X className="h-2.5 w-2.5" />
                          </Button>
                        </div>
                      </li>
                    ) : null}
                    
                    {patient.relevantExams.length === 0 && editingField !== "relevantExams" && (
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => startEditing("relevantExams", "", -2)}
                        className="h-5 w-5 text-muted-foreground hover:text-primary print:hidden"
                        title="Adicionar Exame"
                      >
                        <span className="text-xs">+</span>
                      </Button>
                    )}
                    </DndContext>
                  </div>

                  {/* Culturas / ATB */}
                  <div className="flex flex-col md:col-span-3">
                  <span className="text-[10px] font-medium text-muted-foreground mb-0.5">Culturas / ATB</span>
                  <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={(event: DragEndEvent) => {
                      const { active, over } = event;
                      if (over && active.id !== over.id) {
                        const oldIndex = (patient.utiCulturesAntibiotics || []).findIndex((_, i) => `uti-cultures-${i}` === active.id);
                        const newIndex = (patient.utiCulturesAntibiotics || []).findIndex((_, i) => `uti-cultures-${i}` === over.id);
                        const reordered = arrayMove(patient.utiCulturesAntibiotics || [], oldIndex, newIndex);
                        onUpdate({ ...patient, utiCulturesAntibiotics: reordered });
                      }
                    }}
                  >
                    <SortableContext
                      items={(patient.utiCulturesAntibiotics || []).map((_, i) => `uti-cultures-${i}`)}
                      strategy={verticalListSortingStrategy}
                    >
                      <ol className="text-xs text-foreground space-y-0.5 print:text-[7.5px] list-none pl-0">
                        {(patient.utiCulturesAntibiotics || []).map((item, idx) => (
                          <SortableDiagnosisItemCollapsed
                            key={`uti-cultures-${idx}`}
                            id={`uti-cultures-${idx}`}
                            index={idx}
                            diagnosis={item}
                            isEditing={editingField === "utiCulturesAntibiotics" && editingArrayIndex === idx}
                            editValue={editValue}
                            onEdit={() => startEditing("utiCulturesAntibiotics", item, idx)}
                            onSave={saveInlineEdit}
                            onCancel={cancelEditing}
                            onRemove={() => removeArrayItem("utiCulturesAntibiotics", idx)}
                            onAddNew={() => startEditing("utiCulturesAntibiotics", "", -2)}
                            onEditValueChange={(val) => setEditValue(val.toUpperCase())}
                            onKeyDown={handleKeyDown}
                            inputRef={inputRef}
                            isLast={idx === (patient.utiCulturesAntibiotics || []).length - 1}
                            sector={patient.sector}
                          />
                        ))}
                      </ol>
                    </SortableContext>
                    {editingField === "utiCulturesAntibiotics" && editingArrayIndex === -2 ? (
                      <li className="text-[10px] text-foreground leading-snug uppercase rounded px-1 -mx-1 flex items-start justify-between gap-1 py-0.5 bg-accent/30 border border-primary">
                        <div className="flex-shrink-0 w-3" />
                        <div className="flex items-center gap-1 flex-1">
                          <span className="font-semibold text-muted-foreground flex-shrink-0">{(patient.utiCulturesAntibiotics || []).length + 1}.</span>
                          <AutoResizeTextarea
                            inputRef={inputRef}
                            value={editValue}
                            onChange={(e) => {
                              const target = e.target as HTMLTextAreaElement;
                              const start = target.selectionStart ?? 0;
                              const end = target.selectionEnd ?? 0;
                              setEditValue(e.target.value.toUpperCase());
                              requestAnimationFrame(() => {
                                target.setSelectionRange(start, end);
                              });
                            }}
                            onKeyDown={handleKeyDown}
                            onBlur={saveInlineEdit}
                            className="text-[10px] uppercase text-foreground flex-1 border-0 bg-transparent p-0 focus-visible:ring-0 resize-none"
                            placeholder="NOVA CULTURA/ATB"
                          />
                        </div>
                        <div className="flex items-center gap-0.5 flex-shrink-0">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={saveInlineEdit}
                            className="h-4 w-4 text-green-600 hover:bg-green-100 p-0"
                          >
                            <Check className="h-2.5 w-2.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={cancelEditing}
                            className="h-4 w-4 text-red-600 hover:bg-red-100 p-0"
                          >
                            <X className="h-2.5 w-2.5" />
                          </Button>
                        </div>
                      </li>
                    ) : null}
                    {(patient.utiCulturesAntibiotics || []).length === 0 && editingField !== "utiCulturesAntibiotics" && (
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => startEditing("utiCulturesAntibiotics", "", -2)}
                        className="h-5 w-5 text-muted-foreground hover:text-primary print:hidden"
                        title="Adicionar Cultura/ATB"
                      >
                        <span className="text-xs">+</span>
                      </Button>
                    )}
                  </DndContext>
                </div>

                  {/* Programações / Pendências */}
                  <div className="flex flex-col md:col-span-5 relative">
                  <div className="flex items-center gap-1 mb-0.5 flex-wrap">
                    <span className="text-[10px] font-medium text-muted-foreground">Programações / Pendências</span>
                    
                    {/* Internment Status Badge */}
                    {patient.internmentStatus && internmentStatusConfig[patient.internmentStatus as keyof typeof internmentStatusConfig] && (
                      <Badge 
                        variant="outline" 
                        className={cn(
                          "h-4 px-1.5 text-[8px] font-semibold uppercase gap-0.5 print:hidden",
                          internmentStatusConfig[patient.internmentStatus as keyof typeof internmentStatusConfig].color,
                          internmentStatusConfig[patient.internmentStatus as keyof typeof internmentStatusConfig].bgColor,
                          internmentStatusConfig[patient.internmentStatus as keyof typeof internmentStatusConfig].borderColor
                        )}
                      >
                        {(() => {
                          const Icon = internmentStatusConfig[patient.internmentStatus as keyof typeof internmentStatusConfig].icon;
                          return <Icon className="h-2.5 w-2.5" />;
                        })()}
                        {internmentStatusConfig[patient.internmentStatus as keyof typeof internmentStatusConfig].label}
                      </Badge>
                    )}
                    
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => setInternmentStatusDialogOpen(true)}
                      className="h-5 w-5 p-0 text-muted-foreground hover:text-primary hover:bg-accent transition-all print:hidden"
                      title="Gerenciar Status de Internação"
                    >
                      <Settings className="h-4 w-4" />
                    </Button>
                  </div>
                  <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={handleDragEnd}
                  >
                    <div className="space-y-0.5 max-h-[200px] overflow-y-auto px-1 scrollbar-thin scrollbar-thumb-muted-foreground/20 scrollbar-track-transparent">
                      <SortableContext
                        items={patient.pendencies.map((_, i) => `pendency-${i}`)}
                        strategy={verticalListSortingStrategy}
                      >
                        {patient.pendencies.map((pendency, idx) => (
                          editingField === "pendencies" && editingArrayIndex === idx ? (
                            <div key={idx} className="text-[10px] text-foreground leading-snug uppercase rounded px-1 -mx-1 flex items-start justify-between gap-1 py-0.5 bg-accent/30 border border-primary">
                              <div className="flex-shrink-0 w-3" />
                              <div className="flex items-start gap-1 flex-1">
                                <span className="font-semibold text-muted-foreground flex-shrink-0 mt-0.5">{idx + 1}.</span>
                                <textarea
                                  ref={inputRef as any}
                                  value={editValue}
                                  onChange={(e) => {
                                    const target = e.target as HTMLTextAreaElement;
                                    const start = target.selectionStart;
                                    const end = target.selectionEnd;
                                    setEditValue(e.target.value.toUpperCase());
                                    requestAnimationFrame(() => {
                                      target.setSelectionRange(start, end);
                                    });
                                  }}
                                  onKeyDown={(e) => {
                                    if ((e.key === 'Enter' || e.key === 'Tab') && !e.shiftKey) {
                                      e.preventDefault();
                                      if (editingArrayIndex === -2) {
                                        saveAndContinueAdding();
                                      } else {
                                        saveInlineEdit();
                                      }
                                    } else if (e.key === 'Escape') {
                                      cancelEditing();
                                    }
                                  }}
                                  onBlur={saveInlineEdit}
                                  className="min-h-[40px] text-[10px] flex-1 uppercase text-foreground resize-y border-0 bg-transparent p-0 focus-visible:ring-0"
                                  rows={2}
                                />
                              </div>
                              <div className="flex items-start gap-0.5 flex-shrink-0 mt-0.5">
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  onClick={saveInlineEdit}
                                  className="h-4 w-4 text-green-600 hover:bg-green-100 p-0"
                                >
                                  <Check className="h-2.5 w-2.5" />
                                </Button>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  onClick={cancelEditing}
                                  className="h-4 w-4 text-red-600 hover:bg-red-100 p-0"
                                >
                                  <X className="h-2.5 w-2.5" />
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <SortablePendencyItemCollapsed
                              key={`pendency-${idx}`}
                              id={`pendency-${idx}`}
                              index={idx}
                              pendency={pendency}
                              onEdit={() => startEditing("pendencies", pendency, idx)}
                              onRemove={() => removeArrayItem("pendencies", idx)}
                              isLast={idx === patient.pendencies.length - 1}
                              onAddNew={() => startEditing("pendencies", "", -2)}
                              editingField={editingField}
                              isHighlighted={patient.highlightedPendencies?.includes(idx)}
                              sector={patient.sector}
                              onToggleHighlight={() => {
                                const highlighted = patient.highlightedPendencies || [];
                                const updatedHighlighted = highlighted.includes(idx)
                                  ? highlighted.filter(i => i !== idx)
                                  : [...highlighted, idx];
                                onUpdate({ ...patient, highlightedPendencies: updatedHighlighted });
                              }}
                              onCyclePsmStatus={(pendencyIdx, newText, newPsmStatus) => {
                                const updatedPendencies = [...patient.pendencies];
                                updatedPendencies[pendencyIdx] = newText;
                                onUpdate({ ...patient, pendencies: updatedPendencies, psmStatus: newPsmStatus as any });
                              }}
                            />
                          )
                        ))}
                      </SortableContext>
                      
                      {editingField === "pendencies" && editingArrayIndex === -2 ? (
                        <div className="text-[10px] text-foreground leading-snug uppercase rounded px-1 -mx-1 flex items-start justify-between gap-1 py-0.5 bg-accent/30 border border-primary">
                          <div className="flex-shrink-0 w-3" />
                          <div className="flex items-start gap-1 flex-1">
                            <span className="font-semibold text-muted-foreground flex-shrink-0 mt-0.5">{patient.pendencies.length + 1}.</span>
                            <AutoResizeTextarea
                              inputRef={inputRef}
                              value={editValue}
                              onChange={(e) => {
                                const target = e.target as HTMLTextAreaElement;
                                const start = target.selectionStart ?? 0;
                                const end = target.selectionEnd ?? 0;
                                setEditValue(e.target.value.toUpperCase());
                                requestAnimationFrame(() => {
                                  target.setSelectionRange(start, end);
                                });
                              }}
                              onKeyDown={handleKeyDown}
                              onBlur={saveInlineEdit}
                              className="text-[10px] uppercase text-foreground flex-1 border-0 bg-transparent p-0 focus-visible:ring-0 resize-none"
                              placeholder="NOVA PENDÊNCIA"
                            />
                          </div>
                          <div className="flex items-start gap-0.5 flex-shrink-0">
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={saveInlineEdit}
                              className="h-4 w-4 text-green-600 hover:bg-green-100 p-0"
                            >
                              <Check className="h-2.5 w-2.5" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={cancelEditing}
                              className="h-4 w-4 text-red-600 hover:bg-red-100 p-0"
                            >
                              <X className="h-2.5 w-2.5" />
                            </Button>
                          </div>
                        </div>
                      ) : null}
                      
                      {patient.pendencies.length === 0 && editingField !== "pendencies" && (
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => startEditing("pendencies", "", -2)}
                          className="h-5 w-5 text-muted-foreground hover:text-primary print:hidden"
                          title="Adicionar Programação/Pendência"
                        >
                          <span className="text-xs">+</span>
                        </Button>
                      )}
                    </div>
                    </DndContext>
                  </div>
                  </div>
                </div>
              </>
            )}

            {/* Hipóteses / Diagnósticos - apenas para outros departamentos */}
<<<<<<< PASSOMED
            {!isInpatientDepartment(currentDepartment) && showField(currentDepartment, "diagnoses") && (
              <div className="flex flex-col md:col-span-3 relative">
=======
            {currentDepartment !== "UTI" && (
              <div className={cn("flex flex-col md:col-span-3 relative border-t md:border-t-0 md:border-l rounded-none md:rounded-r pt-1.5 md:pt-0 px-1.5 -mx-1", patientSectionHover)}>
>>>>>>> HAPMAP
                <div className="flex items-center gap-1 mb-0.5">
                  <span className="text-[10px] font-medium text-muted-foreground">Hipóteses / Diagnósticos</span>
              </div>
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleDragEndDiagnoses}
              >
                <SortableContext
                  items={patient.diagnoses.map((_, i) => `diagnosis-${i}`)}
                  strategy={verticalListSortingStrategy}
                >
                  <ol className="text-xs text-foreground space-y-0.5 print:text-[7.5px] list-none pl-0">
                    {patient.diagnoses.map((diagnosis, idx) => (
                      <SortableDiagnosisItemCollapsed
                        key={`diagnosis-${idx}`}
                        id={`diagnosis-${idx}`}
                        index={idx}
                        diagnosis={diagnosis}
                        isEditing={editingField === "diagnoses" && editingArrayIndex === idx}
                        editValue={editValue}
                        onEdit={() => startEditing("diagnoses", diagnosis, idx)}
                        onSave={saveInlineEdit}
                        onCancel={cancelEditing}
                        onRemove={() => removeArrayItem("diagnoses", idx)}
                        onAddNew={() => startEditing("diagnoses", "", -2)}
                        onEditValueChange={(val) => setEditValue(val.toUpperCase())}
                        onKeyDown={handleKeyDown}
                        inputRef={inputRef}
                        isLast={idx === patient.diagnoses.length - 1}
                        sector={patient.sector}
                          />
                    ))}
                  </ol>
                </SortableContext>

                {editingField === "diagnoses" && editingArrayIndex === -2 ? (
                  <li className="text-[10px] text-foreground leading-snug uppercase rounded px-1 -mx-1 flex items-start justify-between gap-1 py-0.5 bg-accent/30 border border-primary">
                    <div className="flex-shrink-0 w-3" />
                    <div className="flex items-center gap-1 flex-1">
                      <span className="font-semibold text-muted-foreground flex-shrink-0">{patient.diagnoses.length + 1}.</span>
                      <AutoResizeTextarea
                        inputRef={inputRef}
                        value={editValue}
                        onChange={(e) => {
                          const target = e.target as HTMLTextAreaElement;
                          const start = target.selectionStart ?? 0;
                          const end = target.selectionEnd ?? 0;
                          setEditValue(e.target.value.toUpperCase());
                          requestAnimationFrame(() => {
                            target.setSelectionRange(start, end);
                          });
                        }}
                        onKeyDown={handleKeyDown}
                        className="text-[10px] uppercase text-foreground flex-1 border-0 bg-transparent p-0 focus-visible:ring-0 resize-none"
                        placeholder="NOVA HIPÓTESE"
                      />
                    </div>
                    <div className="flex items-center gap-0.5 flex-shrink-0">
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={saveInlineEdit}
                        className="h-4 w-4 text-green-600 hover:bg-green-100 p-0"
                      >
                        <Check className="h-2.5 w-2.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={cancelEditing}
                        className="h-4 w-4 text-red-600 hover:bg-red-100 p-0"
                      >
                        <X className="h-2.5 w-2.5" />
                      </Button>
                    </div>
                  </li>
                ) : null}
                
                {patient.diagnoses.length === 0 && editingField !== "diagnoses" && (
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => startEditing("diagnoses", "", -2)}
                    className="h-5 w-5 text-muted-foreground hover:text-primary print:hidden"
                    title="Adicionar Hipótese/Diagnóstico"
                  >
                    <span className="text-xs">+</span>
                  </Button>
                )}
              </DndContext>
              </div>
            )}

            {/* Antecedentes - apenas para outros departamentos */}
<<<<<<< PASSOMED
            {!isInpatientDepartment(currentDepartment) && showField(currentDepartment, "medicalHistory") && (
              <div className="flex flex-col md:col-span-3 relative">
=======
            {currentDepartment !== "UTI" && (
              <div className={cn("flex flex-col md:col-span-3 relative border-t md:border-t-0 md:border-l rounded-none md:rounded-r pt-1.5 md:pt-0 px-1.5 -mx-1", patientSectionHover)}>
>>>>>>> HAPMAP
                <div className="flex items-center gap-1 mb-0.5">
                  <span className="text-[10px] font-medium text-muted-foreground">Antecedentes</span>
              </div>
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={(event: DragEndEvent) => {
                  const { active, over } = event;
                  if (over && active.id !== over.id) {
                    const oldIndex = patient.medicalHistory.findIndex((_, i) => `history-${i}` === active.id);
                    const newIndex = patient.medicalHistory.findIndex((_, i) => `history-${i}` === over.id);
                    const reordered = arrayMove(patient.medicalHistory, oldIndex, newIndex);
                    onUpdate({ ...patient, medicalHistory: reordered });
                  }
                }}
              >
                <SortableContext
                  items={patient.medicalHistory.map((_, i) => `history-${i}`)}
                  strategy={verticalListSortingStrategy}
                >
                  <ol className="text-xs text-foreground space-y-0.5 print:text-[7.5px] list-none pl-0">
                    {patient.medicalHistory.map((history, idx) => (
                      <SortableDiagnosisItemCollapsed
                        key={`history-${idx}`}
                        id={`history-${idx}`}
                        index={idx}
                        diagnosis={history}
                        isEditing={editingField === "medicalHistory" && editingArrayIndex === idx}
                        editValue={editValue}
                        onEdit={() => startEditing("medicalHistory", history, idx)}
                        onSave={saveInlineEdit}
                        onCancel={cancelEditing}
                        onRemove={() => removeArrayItem("medicalHistory", idx)}
                        onAddNew={() => startEditing("medicalHistory", "", -2)}
                        onEditValueChange={(val) => setEditValue(val.toUpperCase())}
                        onKeyDown={handleKeyDown}
                        inputRef={inputRef}
                        isLast={idx === patient.medicalHistory.length - 1}
                        sector={patient.sector}
                          />
                    ))}
                  </ol>
                </SortableContext>

                {editingField === "medicalHistory" && editingArrayIndex === -2 ? (
                  <li className="text-[10px] text-foreground leading-snug uppercase rounded px-1 -mx-1 flex items-start justify-between gap-1 py-0.5 bg-accent/30 border border-primary">
                    <div className="flex-shrink-0 w-3" />
                    <div className="flex items-center gap-1 flex-1">
                      <span className="font-semibold text-muted-foreground flex-shrink-0">{patient.medicalHistory.length + 1}.</span>
                      <AutoResizeTextarea
                        inputRef={inputRef}
                        value={editValue}
                        onChange={(e) => {
                          const target = e.target as HTMLTextAreaElement;
                          const start = target.selectionStart ?? 0;
                          const end = target.selectionEnd ?? 0;
                          setEditValue(e.target.value.toUpperCase());
                          requestAnimationFrame(() => {
                            target.setSelectionRange(start, end);
                          });
                        }}
                        onKeyDown={handleKeyDown}
                        className="text-[10px] uppercase text-foreground flex-1 border-0 bg-transparent p-0 focus-visible:ring-0 resize-none"
                        placeholder="NOVO ANTECEDENTE"
                      />
                    </div>
                    <div className="flex items-center gap-0.5 flex-shrink-0">
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={saveInlineEdit}
                        className="h-4 w-4 text-green-600 hover:bg-green-100 p-0"
                      >
                        <Check className="h-2.5 w-2.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={cancelEditing}
                        className="h-4 w-4 text-red-600 hover:bg-red-100 p-0"
                      >
                        <X className="h-2.5 w-2.5" />
                      </Button>
                    </div>
                  </li>
                ) : null}
                
                {patient.medicalHistory.length === 0 && editingField !== "medicalHistory" && (
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => startEditing("medicalHistory", "", -2)}
                    className="h-5 w-5 text-muted-foreground hover:text-primary print:hidden"
                    title="Adicionar Antecedente Mórbido"
                  >
                    <span className="text-xs">+</span>
                  </Button>
                )}
              </DndContext>
              </div>
            )}

            {/* Exames - apenas para outros departamentos */}
<<<<<<< PASSOMED
            {!isInpatientDepartment(currentDepartment) && showField(currentDepartment, "relevantExams") && (
              <div className="flex flex-col md:col-span-3 relative">
=======
            {currentDepartment !== "UTI" && (
              <div className={cn("flex flex-col md:col-span-3 relative border-t md:border-t-0 md:border-l rounded-none md:rounded-r pt-1.5 md:pt-0 px-1.5 -mx-1", patientSectionHover)}>
>>>>>>> HAPMAP
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="text-[10px] font-medium text-muted-foreground">Exames</span>
                {FEATURE_FLAGS.EXAMINUS_AI_ENABLED && (
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => setExamCurvesDialogOpen(true)}
                    className="h-4 w-4 p-0.5 opacity-60 hover:opacity-100 transition-all duration-300 hover:scale-110 hover:shadow-lg print:hidden group"
                    title="Adicionar Curva de Exames"
                    style={{ color: sectorColorMap[patient.sector] }}
                  >
                    <TrendingUp
                      className="h-3.5 w-3.5 transition-all duration-300"
                      style={{
                        filter: 'drop-shadow(0 0 0px transparent)',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.filter = `drop-shadow(0 0 8px ${sectorColorMap[patient.sector]})`;
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.filter = 'drop-shadow(0 0 0px transparent)';
                      }}
                    />
                  </Button>
                )}
              </div>
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={(event: DragEndEvent) => {
                  const { active, over } = event;
                  if (over && active.id !== over.id) {
                    const oldIndex = patient.relevantExams.findIndex((_, i) => `exam-${i}` === active.id);
                    const newIndex = patient.relevantExams.findIndex((_, i) => `exam-${i}` === over.id);
                    const reordered = arrayMove(patient.relevantExams, oldIndex, newIndex);
                    onUpdate({ ...patient, relevantExams: reordered });
                  }
                }}
              >
                <SortableContext
                  items={patient.relevantExams.map((_, i) => `exam-${i}`)}
                  strategy={verticalListSortingStrategy}
                >
                  <ol className="text-xs text-foreground space-y-0.5 print:text-[7.5px] list-none pl-0">
                    {patient.relevantExams.map((exam, idx) => (
                      <SortableDiagnosisItemCollapsed
                        key={`exam-${idx}`}
                        id={`exam-${idx}`}
                        index={idx}
                        diagnosis={exam}
                        isEditing={editingField === "relevantExams" && editingArrayIndex === idx}
                        editValue={editValue}
                        onEdit={() => startEditing("relevantExams", exam, idx)}
                        onSave={saveInlineEdit}
                        onCancel={cancelEditing}
                        onRemove={() => removeArrayItem("relevantExams", idx)}
                        onAddNew={() => startEditing("relevantExams", "", -2)}
                        onEditValueChange={(val) => setEditValue(val.toUpperCase())}
                        onKeyDown={handleKeyDown}
                        inputRef={inputRef}
                        isLast={idx === patient.relevantExams.length - 1}
                        sector={patient.sector}
                          />
                    ))}
                  </ol>
                </SortableContext>

                {editingField === "relevantExams" && editingArrayIndex === -2 ? (
                  <li className="text-[10px] text-foreground leading-snug uppercase rounded px-1 -mx-1 flex items-start justify-between gap-1 py-0.5 bg-accent/30 border border-primary">
                    <div className="flex-shrink-0 w-3" />
                    <div className="flex items-center gap-1 flex-1">
                      <span className="font-semibold text-muted-foreground flex-shrink-0">{patient.relevantExams.length + 1}.</span>
                      <AutoResizeTextarea
                        inputRef={inputRef}
                        value={editValue}
                        onChange={(e) => {
                          const target = e.target as HTMLTextAreaElement;
                          const start = target.selectionStart ?? 0;
                          const end = target.selectionEnd ?? 0;
                          setEditValue(e.target.value.toUpperCase());
                          requestAnimationFrame(() => {
                            target.setSelectionRange(start, end);
                          });
                        }}
                        onKeyDown={handleKeyDown}
                        className="text-[10px] uppercase text-foreground flex-1 border-0 bg-transparent p-0 focus-visible:ring-0 resize-none"
                        placeholder="NOVO EXAME"
                      />
                    </div>
                    <div className="flex items-center gap-0.5 flex-shrink-0">
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={saveInlineEdit}
                        className="h-4 w-4 text-green-600 hover:bg-green-100 p-0"
                      >
                        <Check className="h-2.5 w-2.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={cancelEditing}
                        className="h-4 w-4 text-red-600 hover:bg-red-100 p-0"
                      >
                        <X className="h-2.5 w-2.5" />
                      </Button>
                    </div>
                  </li>
                ) : null}
                
                {patient.relevantExams.length === 0 && editingField !== "relevantExams" && (
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => startEditing("relevantExams", "", -2)}
                    className="h-5 w-5 text-muted-foreground hover:text-primary print:hidden"
                    title="Adicionar Exame Complementar"
                  >
                    <span className="text-xs">+</span>
                  </Button>
                )}
              </DndContext>
              </div>
            )}

            {/* Programações / Pendências - apenas para outros departamentos */}
<<<<<<< PASSOMED
            {!isInpatientDepartment(currentDepartment) && showField(currentDepartment, "pendencies") && (
              <div className="flex flex-col md:col-span-5 relative">
=======
            {currentDepartment !== "UTI" && (
              <div className={cn("flex flex-col md:col-span-5 relative border-t md:border-t-0 md:border-l rounded-none md:rounded-r pt-1.5 md:pt-0 px-1.5 -mx-1", patientSectionHover)}>
>>>>>>> HAPMAP
                <div className="flex items-center gap-3 mb-0.5">
                  <span className="text-[10px] font-medium text-muted-foreground">Programações / Pendências</span>
                  
                   <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => setQuickTemplatesDialogOpen(true)}
                    className="h-4 w-4 p-0 hover:bg-accent transition-all print:hidden"
                    style={{ color: sectorColorMap[patient.sector] }}
                    title="Templates Rápidos"
                   >
                    <Zap className="h-1.5 w-1.5" />
                  </Button>
              </div>
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleDragEnd}
              >
                <div className="space-y-0.5 max-h-[200px] overflow-y-auto px-1 scrollbar-thin scrollbar-thumb-muted-foreground/20 scrollbar-track-transparent">
                  <SortableContext
                    items={patient.pendencies.map((_, i) => `pendency-${i}`)}
                    strategy={verticalListSortingStrategy}
                  >
                    {patient.pendencies.map((pendency, idx) => (
                      editingField === "pendencies" && editingArrayIndex === idx ? (
                        <div key={idx} className="text-[10px] text-foreground leading-snug uppercase rounded px-1 -mx-1 flex items-start justify-between gap-1 py-0.5 bg-accent/30 border border-primary">
                          <div className="flex-shrink-0 w-3" />
                          <div className="flex items-start gap-1 flex-1">
                            <span className="font-semibold text-muted-foreground flex-shrink-0 mt-0.5">{idx + 1}.</span>
                            <textarea
                              ref={inputRef as any}
                              value={editValue}
                              onChange={(e) => {
                                const target = e.target as HTMLTextAreaElement;
                                const start = target.selectionStart;
                                const end = target.selectionEnd;
                                setEditValue(e.target.value.toUpperCase());
                                // Restaura a posição do cursor após a atualização
                                requestAnimationFrame(() => {
                                  target.setSelectionRange(start, end);
                                });
                              }}
                              onKeyDown={(e) => {
                                if ((e.key === 'Enter' || e.key === 'Tab') && !e.shiftKey) {
                                  e.preventDefault();
                                  if (editingArrayIndex === -2) {
                                    saveAndContinueAdding();
                                  } else {
                                    saveInlineEdit();
                                  }
                                } else if (e.key === 'Escape') {
                                  cancelEditing();
                                }
                              }}
                              onBlur={saveInlineEdit}
                              className="min-h-[40px] text-[10px] flex-1 uppercase text-foreground resize-y border-0 bg-transparent p-0 focus-visible:ring-0"
                              rows={2}
                            />
                          </div>
                          <div className="flex items-start gap-0.5 flex-shrink-0 mt-0.5">
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={saveInlineEdit}
                              className="h-4 w-4 text-green-600 hover:bg-green-100 p-0"
                            >
                              <Check className="h-2.5 w-2.5" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={cancelEditing}
                              className="h-4 w-4 text-red-600 hover:bg-red-100 p-0"
                            >
                              <X className="h-2.5 w-2.5" />
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <SortablePendencyItemCollapsed
                          key={`pendency-${idx}`}
                          id={`pendency-${idx}`}
                          index={idx}
                          pendency={pendency}
                          onEdit={() => startEditing("pendencies", pendency, idx)}
                          onRemove={() => removeArrayItem("pendencies", idx)}
                          isLast={idx === patient.pendencies.length - 1}
                          onAddNew={() => startEditing("pendencies", "", -2)}
                          editingField={editingField}
                          isHighlighted={patient.highlightedPendencies?.includes(idx)}
                          sector={patient.sector}
                          onToggleHighlight={() => {
                            const highlighted = patient.highlightedPendencies || [];
                            const updatedHighlighted = highlighted.includes(idx)
                              ? highlighted.filter(i => i !== idx)
                              : [...highlighted, idx];
                            onUpdate({ ...patient, highlightedPendencies: updatedHighlighted });
                          }}
                          onCyclePsmStatus={(pendencyIdx, newText, newPsmStatus) => {
                            const updatedPendencies = [...patient.pendencies];
                            updatedPendencies[pendencyIdx] = newText;
                            onUpdate({ ...patient, pendencies: updatedPendencies, psmStatus: newPsmStatus as any });
                          }}
                        />
                      )
                    ))}
                  </SortableContext>
                  
                  {editingField === "pendencies" && editingArrayIndex === -2 ? (
                    <div className="text-[10px] text-foreground leading-snug uppercase rounded px-1 -mx-1 flex items-start justify-between gap-1 py-0.5 bg-accent/30 border border-primary">
                      <div className="flex-shrink-0 w-3" />
                      <div className="flex items-start gap-1 flex-1">
                        <span className="font-semibold text-muted-foreground flex-shrink-0 mt-0.5">{patient.pendencies.length + 1}.</span>
                        <AutoResizeTextarea
                          inputRef={inputRef}
                          value={editValue}
                          onChange={(e) => {
                            const target = e.target as HTMLTextAreaElement;
                            const start = target.selectionStart ?? 0;
                            const end = target.selectionEnd ?? 0;
                            setEditValue(e.target.value.toUpperCase());
                            // Restaura a posição do cursor após a atualização
                            requestAnimationFrame(() => {
                              target.setSelectionRange(start, end);
                            });
                          }}
                          onKeyDown={handleKeyDown}
                          onBlur={saveInlineEdit}
                          className="text-[10px] uppercase text-foreground flex-1 border-0 bg-transparent p-0 focus-visible:ring-0 resize-none"
                          placeholder="NOVA PENDÊNCIA"
                        />
                      </div>
                      <div className="flex items-start gap-0.5 flex-shrink-0">
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={saveInlineEdit}
                          className="h-4 w-4 text-green-600 hover:bg-green-100 p-0"
                        >
                          <Check className="h-2.5 w-2.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={cancelEditing}
                          className="h-4 w-4 text-red-600 hover:bg-red-100 p-0"
                        >
                          <X className="h-2.5 w-2.5" />
                        </Button>
                      </div>
                    </div>
                  ) : null}
                  
                  {patient.pendencies.length === 0 && editingField !== "pendencies" && (
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => startEditing("pendencies", "", -2)}
                      className="h-5 w-5 text-muted-foreground hover:text-primary print:hidden"
                      title="Adicionar Programação/Pendência"
                    >
                      <span className="text-xs">+</span>
                    </Button>
                  )}
                </div>
              </DndContext>
              </div>
            )}
            </div>

          {/* Action Buttons Column - Integrated Design */}
          <div className="flex-shrink-0 flex flex-col gap-2 md:gap-1.5 print:hidden items-center">
            {/* Edição Avançada - Primary Action with Sector Identity */}
            {canEdit && (
            <Button
              size="icon"
              variant="ghost"
              onClick={(e) => {
                e.stopPropagation();
                setIsEditDialogOpen(true);
              }}
              className={cn(
                "h-10 w-10 md:h-8 md:w-8 rounded-lg transition-all duration-300 hover:scale-110 shadow-sm",
                "border border-transparent hover:border-current",
                "relative overflow-hidden group"
              )}
              style={{
                backgroundColor: `${sectorColor}15`,
                color: sectorColor,
              }}
              title="Edição Avançada"
            >
              <div 
                className="absolute inset-0 opacity-0 group-hover:opacity-20 transition-opacity duration-300"
                style={{ backgroundColor: sectorColor }}
              />
              <Edit className="h-5 w-5 md:h-4 md:w-4 relative z-10" />
            </Button>
            )}

            {/* Actions Menu - Secondary Action */}
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <Button
                  size="icon"
                  variant="ghost"
                  className={cn(
                    "h-10 w-10 md:h-8 md:w-8 rounded-lg transition-all duration-300 hover:scale-110 shadow-sm",
                    "border border-transparent hover:border-current",
                    "relative overflow-hidden group"
                  )}
                  style={{
                    backgroundColor: `${sectorColor}10`,
                    color: sectorColor,
                  }}
                  title="Ações do Paciente"
                >
                  <div 
                    className="absolute inset-0 opacity-0 group-hover:opacity-15 transition-opacity duration-300"
                    style={{ backgroundColor: sectorColor }}
                  />
                  <MoreVertical className="h-5 w-5 md:h-4 md:w-4 relative z-10" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent 
                align="end" 
                side="bottom"
                alignOffset={-5}
                sideOffset={8}
                className="w-[280px] max-h-[min(75vh,600px)] p-0 bg-background/95 backdrop-blur-sm dark:bg-gray-900/95 border border-border/50 shadow-2xl rounded-lg overflow-hidden"
              >
                <div className="p-2 space-y-1 overflow-y-auto max-h-[min(75vh,600px)] overscroll-contain">
                  
                    {/* SOLICITAR LEITO - Porta Users Only (Primary for porta) */}
                    {role === 'porta' && patient.sector === 'outside' && (
                      <DropdownMenuItem
                        onClick={(e) => {
                          e.stopPropagation();
                          setBedAllocationDialogOpen(true);
                        }}
                        className="flex items-center gap-2 rounded-md px-3 py-2.5 text-sm font-semibold bg-gradient-to-r from-purple-50 to-transparent dark:from-purple-950/30 hover:from-purple-100 dark:hover:from-purple-950/50 transition-colors cursor-pointer"
                      >
                        <BedDouble className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                        <span className="text-purple-700 dark:text-purple-300">Solicitar Leito</span>
                      </DropdownMenuItem>
                    )}

                    {/* Non-porta users see regular menu */}
                    {role !== 'porta' && (
                      <>
                    {/* REALOCAÇÃO - Priority Category */}
                    {onTransfer && (
                      <Collapsible className="group">
                        <CollapsibleTrigger className="flex w-full items-center gap-2 rounded-md px-3 py-2.5 text-sm font-semibold hover:bg-accent/60 transition-all duration-200 group-data-[state=open]:bg-accent/40">
                          <Shuffle className="h-4 w-4 text-teal-500 dark:text-teal-400" />
                          <span className="flex-1 text-left text-foreground">Realocação</span>
                          <ChevronDown className="h-4 w-4 text-muted-foreground transition-transform duration-300 group-data-[state=open]:rotate-180" />
                        </CollapsibleTrigger>
                        <CollapsibleContent className="mt-1 space-y-0.5 overflow-hidden data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down">
                          {(Object.keys(sectorLabels) as Array<Patient['sector']>).map((sector) => (
                            sector !== patient.sector && (
                              <DropdownMenuItem
                                key={sector}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleTransfer(sector);
                                }}
                                className="ml-6 flex items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-teal-50 dark:hover:bg-teal-950/30 transition-colors cursor-pointer"
                              >
                                <ArrowRightLeft className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                                <span>{sectorLabels[sector]}</span>
                              </DropdownMenuItem>
                            )
                          ))}
                          {patient.sector !== 'outside' && (
                            <DropdownMenuItem
                              onClick={(e) => {
                                e.stopPropagation();
                                setBedPickerSector(patient.sector);
                              }}
                              className="ml-6 flex items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-teal-50 dark:hover:bg-teal-950/30 transition-colors cursor-pointer border-t border-border/40 mt-1 pt-2"
                            >
                              <ArrowRightLeft className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                              <span className="font-medium">Trocar de leito (mesmo setor)</span>
                            </DropdownMenuItem>
                          )}
                          {patient.sector !== 'outside' && (
                            <DropdownMenuItem
                              onClick={(e) => {
                                e.stopPropagation();
                                setBedSwapOpen(true);
                              }}
                              className="ml-6 flex items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-teal-50 dark:hover:bg-teal-950/30 transition-colors cursor-pointer"
                            >
                              <ArrowRightLeft className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400 rotate-90" />
                              <span className="font-medium">Permutar com outro paciente</span>
                            </DropdownMenuItem>
                          )}
                        </CollapsibleContent>
                      </Collapsible>
                    )}


                    {/* MOVIMENTAÇÕES - somente médicos com CRM (e admin de gestão) */}
                    {(role === 'medico' || role === 'admin') && (
                    <>
                    {/* MOVIMENTAÇÕES - Priority Category with Gradient Accent */}
                    <Collapsible className="group">
                      <CollapsibleTrigger className="flex w-full items-center gap-2 rounded-md px-3 py-2.5 text-sm font-semibold hover:bg-accent/60 transition-all duration-200 group-data-[state=open]:bg-accent/40">
                        <Activity className="h-4 w-4 text-blue-500 dark:text-blue-400" />
                        <span className="flex-1 text-left text-foreground">Movimentações</span>
                        <ChevronDown className="h-4 w-4 text-muted-foreground transition-transform duration-300 group-data-[state=open]:rotate-180" />
                      </CollapsibleTrigger>
                      <CollapsibleContent className="mt-1 space-y-0.5 overflow-hidden data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down">
                        <DropdownMenuItem
                          onClick={(e) => {
                            e.stopPropagation();
                            if (hasAnyProtocolActive) {
                              toastHook({ title: `Protocolo ${activeProtocolLabel} ativo`, description: `Finalize o protocolo de ${activeProtocolLabel} antes de realizar movimentações.`, variant: "destructive" });
                              return;
                            }
                            setMovementType("TRANSFERÊNCIA");
                            setMovementDialogOpen(true);
                          }}
                          className="ml-6 flex items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-blue-50 dark:hover:bg-blue-950/30 transition-colors cursor-pointer"
                        >
                          <ArrowRightLeft className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                          <span>Transferir</span>
                          {hasAnyProtocolActive && <AlertCircle className="h-3 w-3 text-orange-500 ml-auto" />}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={(e) => {
                            e.stopPropagation();
                            if (hasAnyProtocolActive) {
                              toastHook({ title: `Protocolo ${activeProtocolLabel} ativo`, description: `Finalize o protocolo de ${activeProtocolLabel} antes de realizar movimentações.`, variant: "destructive" });
                              return;
                            }
                            setMovementType("ALTA");
                            setMovementDialogOpen(true);
                          }}
                          className="ml-6 flex items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-green-50 dark:hover:bg-green-950/30 transition-colors cursor-pointer"
                        >
                          <TrendingUp className="h-3.5 w-3.5 text-green-600 dark:text-green-400" />
                          <span>Alta</span>
                          {hasAnyProtocolActive && <AlertCircle className="h-3 w-3 text-orange-500 ml-auto" />}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={(e) => {
                            e.stopPropagation();
                            if (hasAnyProtocolActive) {
                              toastHook({ title: `Protocolo ${activeProtocolLabel} ativo`, description: `Finalize o protocolo de ${activeProtocolLabel} antes de realizar movimentações.`, variant: "destructive" });
                              return;
                            }
                            setMovementType("ÓBITO");
                            setMovementDialogOpen(true);
                          }}
                          className="ml-6 flex items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-800/50 transition-colors cursor-pointer"
                        >
                          <Skull className="h-3.5 w-3.5 text-gray-600 dark:text-gray-400" />
                          <span>Óbito</span>
                          {hasAnyProtocolActive && <AlertCircle className="h-3 w-3 text-orange-500 ml-auto" />}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/resources?patientId=${patient.id}`);
                          }}
                          className="ml-6 flex items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-amber-50 dark:hover:bg-amber-950/30 transition-colors cursor-pointer"
                        >
                          <FileText className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                          <span>Solicitar Internação</span>
                        </DropdownMenuItem>
                      </CollapsibleContent>
                    </Collapsible>

                    </>
                    )}

                    {/* Elegant Divider */}
                    <div className="h-px bg-gradient-to-r from-transparent via-border to-transparent my-2" />

                    {/* HISTÓRICO DE CONDUTAS — funcionalidade oculta (código preservado)
                    <DropdownMenuItem
                      onClick={(e) => {
                        e.stopPropagation();
                        setConductHistoryDialogOpen(true);
                      }}
                      className="flex items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-accent transition-colors cursor-pointer"
                    >
                      <Clock className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                      <span>Histórico de Condutas</span>
                    </DropdownMenuItem>
                    */}

                    {/* IMPRIMIR CASO - Independent Action */}
                    {onPrintPatient && (
                      <DropdownMenuItem
                        onClick={(e) => {
                          e.stopPropagation();
                          onPrintPatient(patient.id);
                        }}
                        className="flex items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-accent transition-colors cursor-pointer"
                      >
                        <Printer className="h-4 w-4 text-muted-foreground" />
                        <span>Imprimir Caso</span>
                      </DropdownMenuItem>
                    )}

                    {/* EMITIR RELATÓRIO */}
                    <DropdownMenuItem
                      onClick={(e) => {
                        e.stopPropagation();
                        setReportText("");
                        setReportDialogOpen(true);
                      }}
                      className="flex items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-accent transition-colors cursor-pointer"
                    >
                      <FileEdit className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                      <span>Emitir Relatório</span>
                    </DropdownMenuItem>

                    {/* LIBERAR DIETA - Diet Authorization */}
                    <DropdownMenuItem
                      onClick={(e) => {
                        e.stopPropagation();
                        setDietDialogOpen(true);
                      }}
                      className="flex items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-accent transition-colors cursor-pointer"
                    >
                      <Utensils className="h-4 w-4 text-green-600 dark:text-green-400" />
                      <span>Liberar Dieta</span>
                    </DropdownMenuItem>

                    {/* PROTOCOLOS — menu unificado — funcionalidade oculta (código preservado)
                    <DropdownMenuSub>
                      <DropdownMenuSubTrigger className="flex items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-accent transition-colors cursor-pointer">
                        <ShieldAlert className={cn("h-4 w-4", hasAnyProtocolActive ? "text-orange-500 animate-pulse" : "text-red-600 dark:text-red-400")} />
                        <span>{hasAnyProtocolActive ? `Protocolos (${activeProtocolLabel} ativo)` : "Protocolos"}</span>
                      </DropdownMenuSubTrigger>
                      <DropdownMenuPortal>
                        <DropdownMenuSubContent className="min-w-[220px]">
                          <DropdownMenuItem
                            onSelect={(e) => { e.preventDefault(); setTimeout(() => setSepsisWizardOpen(true), 100); }}
                            className="flex items-center gap-2 rounded-md px-3 py-2 text-sm cursor-pointer"
                          >
                            <Activity className={cn("h-4 w-4", hasSepsisActive ? "text-orange-500 animate-pulse" : "text-red-600")} />
                            <span>{hasSepsisActive ? "Sepse (Ativo)" : "Protocolo Sepse"}</span>
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onSelect={(e) => { e.preventDefault(); setTimeout(() => setStrokeWizardOpen(true), 100); }}
                            className="flex items-center gap-2 rounded-md px-3 py-2 text-sm cursor-pointer"
                          >
                            <Brain className={cn("h-4 w-4", hasStrokeActive ? "text-orange-500 animate-pulse" : "text-purple-600")} />
                            <span>{hasStrokeActive ? "AVC (Ativo)" : "Protocolo AVC"}</span>
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onSelect={(e) => { e.preventDefault(); setTimeout(() => setChestPainWizardOpen(true), 100); }}
                            className="flex items-center gap-2 rounded-md px-3 py-2 text-sm cursor-pointer"
                          >
                            <HeartPulse className={cn("h-4 w-4", hasChestPainActive ? "text-orange-500 animate-pulse" : "text-red-600")} />
                            <span>{hasChestPainActive ? "Dor Torácica (Ativo)" : "Protocolo Dor Torácica"}</span>
                          </DropdownMenuItem>
                        </DropdownMenuSubContent>
                      </DropdownMenuPortal>
                    </DropdownMenuSub>
                    */}


                    {/* PSM STATUS - Collapsible with three options */}
                    <Collapsible className="group">
                      <CollapsibleTrigger className="flex w-full items-center gap-2 rounded-md px-3 py-2.5 text-sm font-semibold hover:bg-accent/60 transition-all duration-200 group-data-[state=open]:bg-accent/40">
                        <FileText className="h-4 w-4 text-indigo-500 dark:text-indigo-400" />
                        <span className="flex-1 text-left text-foreground">Status do PSM</span>
                        {patient.psmStatus && (
                          <span className={cn(
                            "text-xs font-medium px-1.5 py-0.5 rounded",
                            patient.psmStatus === 'favoravel' && "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300",
                            patient.psmStatus === 'aguardando' && "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
                            patient.psmStatus === 'desfavoravel' && "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300"
                          )}>
                            {patient.psmStatus === 'favoravel' ? 'Favorável' : patient.psmStatus === 'aguardando' ? 'Aguardando' : 'Desfavorável'}
                          </span>
                        )}
                        <ChevronDown className="h-4 w-4 text-muted-foreground transition-transform duration-300 group-data-[state=open]:rotate-180" />
                      </CollapsibleTrigger>
                      <CollapsibleContent className="mt-1 space-y-0.5 overflow-hidden data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down">
                        <DropdownMenuItem
                          onClick={(e) => {
                            e.stopPropagation();
                            const newStatus = patient.psmStatus === 'favoravel' ? null : 'favoravel';
                            onUpdate({ ...patient, psmStatus: newStatus });
                            toast.success(newStatus === 'favoravel' 
                              ? 'PSM marcado como favorável' 
                              : 'Status PSM removido');
                          }}
                          className={cn(
                            "ml-6 flex items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-green-50 dark:hover:bg-green-950/30 transition-colors cursor-pointer",
                            patient.psmStatus === 'favoravel' && "bg-green-50 dark:bg-green-950/30"
                          )}
                        >
                          <CheckCircle2 className={cn(
                            "h-3.5 w-3.5",
                            patient.psmStatus === 'favoravel' 
                              ? "text-green-500" 
                              : "text-green-600 dark:text-green-400"
                          )} />
                          <span className={cn(
                            patient.psmStatus === 'favoravel' && "text-green-600 dark:text-green-400 font-medium"
                          )}>
                            Favorável
                          </span>
                          {patient.psmStatus === 'favoravel' && <Check className="h-4 w-4 ml-auto text-green-500" />}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={(e) => {
                            e.stopPropagation();
                            const newStatus = patient.psmStatus === 'aguardando' ? null : 'aguardando';
                            onUpdate({ ...patient, psmStatus: newStatus });
                            toast.success(newStatus === 'aguardando' 
                              ? 'PSM marcado como aguardando' 
                              : 'Status PSM removido');
                          }}
                          className={cn(
                            "ml-6 flex items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-amber-50 dark:hover:bg-amber-950/30 transition-colors cursor-pointer",
                            patient.psmStatus === 'aguardando' && "bg-amber-50 dark:bg-amber-950/30"
                          )}
                        >
                          <Clock className={cn(
                            "h-3.5 w-3.5",
                            patient.psmStatus === 'aguardando' 
                              ? "text-amber-500" 
                              : "text-amber-600 dark:text-amber-400"
                          )} />
                          <span className={cn(
                            patient.psmStatus === 'aguardando' && "text-amber-600 dark:text-amber-400 font-medium"
                          )}>
                            Aguardando
                          </span>
                          {patient.psmStatus === 'aguardando' && <Check className="h-4 w-4 ml-auto text-amber-500" />}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={(e) => {
                            e.stopPropagation();
                            const newStatus = patient.psmStatus === 'desfavoravel' ? null : 'desfavoravel';
                            onUpdate({ ...patient, psmStatus: newStatus });
                            toast.success(newStatus === 'desfavoravel' 
                              ? 'PSM marcado como desfavorável' 
                              : 'Status PSM removido');
                          }}
                          className={cn(
                            "ml-6 flex items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer",
                            patient.psmStatus === 'desfavoravel' && "bg-red-50 dark:bg-red-950/30"
                          )}
                        >
                          <XCircle className={cn(
                            "h-3.5 w-3.5",
                            patient.psmStatus === 'desfavoravel' 
                              ? "text-red-500" 
                              : "text-red-600 dark:text-red-400"
                          )} />
                          <span className={cn(
                            patient.psmStatus === 'desfavoravel' && "text-red-600 dark:text-red-400 font-medium"
                          )}>
                            Desfavorável
                          </span>
                          {patient.psmStatus === 'desfavoravel' && <Check className="h-4 w-4 ml-auto text-red-500" />}
                        </DropdownMenuItem>
                      </CollapsibleContent>
                    </Collapsible>

                    {/* ESVAZIAR LEITO — gestão operacional do leito (V/A/Z fixos) */}
                    {(['red', 'yellow', 'blue'].includes(patient.sector) && /^[VAZ]\d{2}$/.test(patient.bedNumber)) && (
                      <>
                        <div className="h-px bg-gradient-to-r from-transparent via-amber-200 dark:via-amber-900/50 to-transparent my-2" />
                        <DropdownMenuItem
                          onClick={(e) => {
                            e.stopPropagation();
                            onUpdate({
                              ...patient,
                              name: '',
                              age: 0,
                              birthDate: undefined,
                              diagnoses: [],
                              pendencies: [],
                              medicalHistory: [],
                              relevantExams: [],
                              schedule: [],
                              admissionHistory: '',
                              clinicalStatus: undefined,
                              patientCategory: undefined,
                              psmStatus: undefined,
                              admissionDate: undefined,
                              medicalResponsibility: undefined,
                              highlightedDiagnoses: [],
                              highlightedPendencies: [],
                              highlightedConducts: [],
                              highlightedMedicalHistory: [],
                              isVacant: true,
                            } as any);
                            toastHook({
                              title: 'Leito esvaziado',
                              description: `${patient.bedNumber} voltou para o estado disponível.`,
                            });
                          }}
                          className="flex items-center gap-2 rounded-md px-3 py-2.5 text-sm font-semibold text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/30 transition-colors cursor-pointer"
                        >
                          <BedDouble className="h-4 w-4" />
                          <span className="flex-1 text-left">Esvaziar Leito</span>
                          <span className="text-[10px] font-normal uppercase tracking-wide text-amber-600/70 dark:text-amber-500/70">
                            Disponível
                          </span>
                        </DropdownMenuItem>
                      </>
                    )}

                    {onDelete && (
                      <>
                        <div className="h-px bg-gradient-to-r from-transparent via-red-200 dark:via-red-900/50 to-transparent my-2" />
                        <Collapsible className="group">
                          <CollapsibleTrigger className="flex w-full items-center gap-2 rounded-md px-3 py-2.5 text-sm font-semibold hover:bg-red-50 dark:hover:bg-red-950/30 transition-all duration-200 group-data-[state=open]:bg-red-50/70 dark:group-data-[state=open]:bg-red-950/40">
                            <AlertTriangle className="h-4 w-4 text-red-500 dark:text-red-400" />
                            <span className="flex-1 text-left text-red-600 dark:text-red-400">Ações Críticas</span>
                            <ChevronDown className="h-4 w-4 text-red-500 transition-transform duration-300 group-data-[state=open]:rotate-180" />
                          </CollapsibleTrigger>
                          <CollapsibleContent className="mt-1 overflow-hidden data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down">
                            {/* Esvaziar Leito removido — usar fluxos de alta/transfer\u00eancia/\u00f3bito */}
                            <DropdownMenuItem
                              onClick={(e) => {
                                e.stopPropagation();
                                setIsDeleteDialogOpen(true);
                              }}
                              className="ml-6 flex items-center gap-2 rounded-md px-3 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-950/50 transition-colors cursor-pointer font-semibold"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Excluir Paciente</span>
                            </DropdownMenuItem>
                          </CollapsibleContent>
                        </Collapsible>
                      </>
                    )}
                      </>
                    )}
                    
                  </div>
              </DropdownMenuContent>
            </DropdownMenu>
            
            {/* Expand/Collapse Button - Tertiary Action */}
            <button 
              className={cn(
                "flex-shrink-0 h-10 w-10 md:h-7 md:w-7 rounded-lg flex items-center justify-center",
                "transition-all duration-300 hover:scale-110",
                "border border-transparent hover:border-current shadow-sm",
                "relative overflow-hidden group"
              )}
              style={{
                backgroundColor: `${sectorColor}08`,
                color: sectorColor,
              }}
              onClick={() => setIsExpanded(!isExpanded)}
              title={isExpanded ? "Retrair" : "Expandir"}
            >
              <div 
                className="absolute inset-0 opacity-0 group-hover:opacity-10 transition-opacity duration-300"
                style={{ backgroundColor: sectorColor }}
              />
              {isExpanded ? (
                <ChevronUp className="h-4 w-4 relative z-10" />
              ) : (
                <ChevronDown className="h-4 w-4 relative z-10" />
              )}
            </button>
          </div>
          </div>
        </div>

      {/* Expanded Content */}
      {isExpanded && (
        <div className="px-2.5 pb-2.5 space-y-2 border-t border-border/50 pt-2 bg-card/50">
          <div className="flex items-center gap-3 text-xs text-muted-foreground print:text-[8px] print:gap-1">
            <div className="flex items-center gap-1.5">
              <Calendar className="h-3 w-3 print:h-2 print:w-2" />
              {editingField === "admissionDate" ? (
                <div className="flex items-center gap-1">
                  <Input
                    autoFocus
                    type="date"
                    className="h-5 text-[10px] w-[110px] px-1 py-0 text-gray-900"
                    value={(() => {
                      // Extract date part from editValue (DD/MM/YYYY HH:mm -> YYYY-MM-DD)
                      const parts = editValue.split(/[\s,]+/);
                      const datePart = parts[0] || '';
                      const dParts = datePart.split('/');
                      if (dParts.length === 3) return `${dParts[2]}-${dParts[1]}-${dParts[0]}`;
                      return '';
                    })()}
                    onChange={(e) => {
                      const dateVal = e.target.value; // YYYY-MM-DD
                      const timePart = editValue.split(/[\s,]+/)[1] || '00:00';
                      if (dateVal) {
                        const [y, m, d] = dateVal.split('-');
                        setEditValue(`${d}/${m}/${y} ${timePart}`);
                      }
                    }}
                    onBlur={(e) => {
                      // Only save if not focusing the sibling time input
                      const related = e.relatedTarget as HTMLElement;
                      if (!related || !related.closest('[data-admission-edit]')) {
                        saveInlineEdit();
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") cancelEditing();
                    }}
                    data-admission-edit
                  />
                  <Input
                    type="time"
                    className="h-5 text-[10px] w-[80px] px-1 py-0 text-gray-900"
                    value={editValue.split(/[\s,]+/)[1] || '00:00'}
                    onChange={(e) => {
                      const timeVal = e.target.value; // HH:mm
                      const datePart = editValue.split(/[\s,]+/)[0] || '';
                      setEditValue(`${datePart} ${timeVal}`);
                    }}
                    onBlur={(e) => {
                      const related = e.relatedTarget as HTMLElement;
                      if (!related || !related.closest('[data-admission-edit]')) {
                        saveInlineEdit();
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") cancelEditing();
                    }}
                    data-admission-edit
                  />
                </div>
              ) : (
                <span
                  className={cn("cursor-pointer hover:underline", canEdit && "hover:text-foreground")}
                  onClick={() => {
                    if (!canEdit) return;
                    const d = patient.admissionDate ? new Date(patient.admissionDate) : null;
                    const formatted = d
                      ? `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}/${d.getFullYear()} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`
                      : '';
                    startEditing("admissionDate", formatted);
                  }}
                  title={canEdit ? "Clique para editar" : undefined}
                >
                  Admissão: {patient.admissionDate ? new Date(patient.admissionDate).toLocaleString('pt-BR') : '—'}
                </span>
              )}
            </div>
            {/* Detailed Stay Timer in Expanded View */}
            {stayTimer && (
              <div 
                className={cn(
                  "inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-semibold border",
                  stayTimer.level !== "normal" && stayTimer.colorClasses
                )}
                style={stayTimer.level === "normal" ? {
                  color: sectorColorMap[patient.sector],
                  backgroundColor: `${sectorColorMap[patient.sector]}15`,
                  borderColor: `${sectorColorMap[patient.sector]}40`,
                } : undefined}
                title={`Permanência total: ${stayTimer.display}${stayTimer.level === "warning" ? " ⚠️ >24h" : stayTimer.level === "orange" ? " ⚠️ >48h" : stayTimer.level === "critical" || stayTimer.level === "pulsing" ? " 🚨 >72h" : ""}`}
              >
                <Clock className="h-3 w-3" />
                <span>Permanência: {stayTimer.display}</span>
              </div>
            )}
          </div>

          {/* História Admissional | Anamnese | Evoluções - Collapsible */}
          <Collapsible defaultOpen={false}>
            <div className="pt-2 border-t border-border/50 print:pt-1">
              <CollapsibleTrigger asChild>
                <button className="w-full flex items-center justify-between group cursor-pointer">
                  <h4 className="font-semibold text-xs text-foreground uppercase print:text-[8.5px] flex items-center gap-1.5">
                    <Stethoscope className="h-3 w-3 text-primary" />
                    História Admissional | Anamnese | Evoluções
                  </h4>
                  <ChevronDown className="h-3.5 w-3.5 text-muted-foreground group-hover:text-foreground transition-transform print:hidden data-[state=open]:rotate-180" />
                </button>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <p className="text-xs leading-snug text-foreground whitespace-pre-wrap uppercase print:text-[7.5px] print:leading-tight mt-1">
                  {patient.admissionHistory}
                </p>
              </CollapsibleContent>
            </div>
          </Collapsible>
        </div>
      )}
      </Card>
      </div>

      <EditPatientDialog
        patient={patient}
        open={isEditDialogOpen}
        onOpenChange={setIsEditDialogOpen}
        onSave={onUpdate}
      />

      <PatientMovementDialog
        patient={patient}
        movementType={movementType}
        isOpen={movementDialogOpen}
        onClose={() => {
          setMovementDialogOpen(false);
          setMovementType(null);
        }}
        onSuccess={() => {
          if (onDelete) {
            return onDelete(patient.id);
          }
        }}
      />

      <SepsisProtocolWizardDialog
        patient={patient}
        isOpen={sepsisWizardOpen}
        onClose={() => setSepsisWizardOpen(false)}
        onSuccess={() => refetchSepsis()}
        existingProtocolId={activeSepsisProtocol?.id || null}
      />

      <StrokeProtocolWizardDialog
        patient={patient}
        isOpen={strokeWizardOpen}
        onClose={() => setStrokeWizardOpen(false)}
        onSuccess={() => refetchStroke()}
        existingProtocolId={activeStrokeProtocol?.id || null}
      />


      <PatientInfoDialog
        open={infoDialogOpen}
        onOpenChange={setInfoDialogOpen}
        patient={patient}
        canEdit={canEdit}
        onApply={async (updates) => {
          onUpdate({ ...patient, ...updates });
        }}
      />
      <ChestPainProtocolWizardDialog
        patient={patient}
        isOpen={chestPainWizardOpen}
        onClose={() => setChestPainWizardOpen(false)}
        onSuccess={() => refetchChestPain()}
        existingProtocolId={activeChestPainProtocol?.id || null}
      />

      <PasswordConfirmDialog
        open={isDeleteDialogOpen}
        onOpenChange={setIsDeleteDialogOpen}
        title="Excluir paciente permanentemente"
        confirmLabel="Excluir definitivamente"
        description={
          <>
            Você está prestes a excluir o leito{" "}
            <strong className="dark:text-white font-bold">{patient.bedNumber}</strong> do paciente{" "}
            <strong className="dark:text-white font-bold">{patient.name}</strong>.
          </>
        }
        onConfirmed={async () => {
          if (onDelete) {
            const deletedPatient = { ...patient };
            setIsDeleting(true);
            setTimeout(() => {
              onDelete(patient.id);
              toastHook({
                title: "Paciente excluído",
                description: `Leito ${patient.bedNumber} - ${patient.name} foi removido.`,
                action: onUndelete ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onUndelete(deletedPatient)}
                    className="ml-auto"
                  >
                    Desfazer
                  </Button>
                ) : undefined,
              });
            }, 300);
          }
        }}
      />



      {/* Dialog expandido para Hipóteses / Diagnósticos */}
      <Dialog open={expandedSection === 'diagnoses'} onOpenChange={() => setExpandedSection(null)}>
        <DialogContent className="max-w-5xl max-h-[90vh] overflow-hidden flex flex-col bg-gradient-to-br from-background via-background to-accent/5 border-2">
          <DialogHeader className="border-b border-border/50 pb-5 flex-shrink-0 bg-gradient-to-r from-primary/5 to-transparent -m-6 p-6 mb-0">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className={cn(
                  "w-14 h-14 rounded-xl flex items-center justify-center font-bold text-xl shadow-lg",
                  config.badgeColor
                )}>
                  {patient.bedNumber}
                </div>
                <div className="flex flex-col">
                  <span className="text-2xl font-bold uppercase tracking-tight bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent">
                    {displayName}
                  </span>
                  <span className="text-sm text-muted-foreground mt-1 flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                    {getPatientAgeDisplay(patient)}
                  </span>
                  <span className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                    <Calendar className="h-3 w-3" />
                    Admissão: {new Date(patient.admissionDate).toLocaleString('pt-BR')}
                  </span>
                </div>
              </div>
            </div>
            <div className="mt-4 pt-4 border-t border-border/30">
              <h3 className="text-xl font-bold text-primary uppercase tracking-wide flex items-center gap-2">
                <div className="w-1 h-6 bg-gradient-to-b from-primary to-primary/50 rounded-full" />
                Hipóteses / Diagnósticos
              </h3>
            </div>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto py-6 pr-2 px-6">
            {patient.diagnoses.length > 0 ? (
              <div className="space-y-3">
                {patient.diagnoses.map((diagnosis, idx) => (
                  <div 
                    key={idx} 
                    className="flex gap-4 items-start group animate-fade-in hover-scale"
                    style={{ animationDelay: `${idx * 50}ms` }}
                  >
                    <div className="flex-shrink-0 w-12 h-12 rounded-xl bg-gradient-to-br from-primary to-primary/80 text-primary-foreground flex items-center justify-center font-bold text-lg shadow-lg group-hover:shadow-xl transition-all">
                      {idx + 1}
                    </div>
                    <div className="flex-1 bg-card/50 backdrop-blur-sm border border-border/50 rounded-xl p-5 shadow-sm hover:shadow-lg hover:border-primary/30 transition-all group-hover:bg-card">
                      {editingField === "diagnoses" && editingArrayIndex === idx ? (
                        <div className="flex items-center gap-2">
                          <AutoResizeTextarea
                            inputRef={inputRef}
                            value={editValue}
                            onChange={(e) => {
                              const target = e.target as HTMLTextAreaElement;
                              const start = target.selectionStart ?? 0;
                              const end = target.selectionEnd ?? 0;
                              setEditValue(e.target.value.toUpperCase());
                              requestAnimationFrame(() => {
                                target.setSelectionRange(start, end);
                              });
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === 'Tab') {
                                e.preventDefault();
                                saveInlineEdit();
                              } else if (e.key === 'Escape') {
                                cancelEditing();
                              }
                            }}
                            className="text-base uppercase font-medium bg-background/50 border-primary/50 resize-none"
                          />
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={saveInlineEdit}
                            className="h-9 w-9 text-green-600 hover:bg-green-100 hover:text-green-700 flex-shrink-0"
                          >
                            <Check className="h-5 w-5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={cancelEditing}
                            className="h-9 w-9 text-red-600 hover:bg-red-100 hover:text-red-700 flex-shrink-0"
                          >
                            <X className="h-5 w-5" />
                          </Button>
                        </div>
                      ) : (
                        <div className="flex items-start justify-between gap-3">
                          <p className="text-base text-foreground leading-relaxed uppercase font-medium flex-1">
                            {diagnosis}
                          </p>
                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => startEditing("diagnoses", diagnosis, idx)}
                              className="h-8 w-8 text-primary hover:bg-primary/10"
                              title="Editar"
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => removeArrayItem("diagnoses", idx)}
                              className="h-8 w-8 text-destructive hover:bg-destructive/10"
                              title="Remover"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
                <div className="w-20 h-20 rounded-full bg-muted/30 flex items-center justify-center mb-4">
                  <span className="text-4xl">📋</span>
                </div>
                <p className="text-lg font-medium">Nenhuma hipótese ou diagnóstico registrado</p>
                <p className="text-sm mt-2">Adicione a primeira hipótese diagnóstica</p>
              </div>
            )}
            <Button
              onClick={() => startEditing("diagnoses", "", patient.diagnoses.length)}
              className="mt-4 w-full bg-gradient-to-r from-primary to-primary/80 hover:from-primary/90 hover:to-primary/70 shadow-md hover:shadow-lg transition-all"
              size="lg"
            >
              <span className="text-lg mr-2">+</span>
              Adicionar Nova Hipótese / Diagnóstico
            </Button>
            
            {/* História Admissional | Anamnese | Evoluções */}
            {patient.admissionHistory && (
              <div className="mt-6 pt-6 border-t border-border/30">
                <h4 className="text-lg font-bold text-primary uppercase mb-3 flex items-center gap-2">
                  <div className="w-1 h-5 bg-gradient-to-b from-primary to-primary/50 rounded-full" />
                  História Admissional | Anamnese | Evoluções
                </h4>
                <div className="bg-card/50 backdrop-blur-sm border border-border/50 rounded-xl p-5 shadow-sm">
                  <p className="text-sm text-foreground leading-relaxed uppercase whitespace-pre-wrap">
                    {patient.admissionHistory}
                  </p>
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog expandido para Exames */}
      <Dialog open={expandedSection === 'exams'} onOpenChange={() => setExpandedSection(null)}>
        <DialogContent className="max-w-5xl max-h-[90vh] overflow-hidden flex flex-col bg-gradient-to-br from-background via-background to-accent/5 border-2">
          <DialogHeader className="border-b border-border/50 pb-5 flex-shrink-0 bg-gradient-to-r from-primary/5 to-transparent -m-6 p-6 mb-0">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className={cn(
                  "w-14 h-14 rounded-xl flex items-center justify-center font-bold text-xl shadow-lg",
                  config.badgeColor
                )}>
                  {patient.bedNumber}
                </div>
                <div className="flex flex-col">
                  <span className="text-2xl font-bold uppercase tracking-tight bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent">
                    {displayName}
                  </span>
                  <span className="text-sm text-muted-foreground mt-1 flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                    {getPatientAgeDisplay(patient)}
                  </span>
                  <span className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                    <Calendar className="h-3 w-3" />
                    Admissão: {new Date(patient.admissionDate).toLocaleString('pt-BR')}
                  </span>
                </div>
              </div>
            </div>
            <div className="mt-4 pt-4 border-t border-border/30">
              <h3 className="text-xl font-bold text-primary uppercase tracking-wide flex items-center gap-2">
                <div className="w-1 h-6 bg-gradient-to-b from-primary to-primary/50 rounded-full" />
                Exames
              </h3>
            </div>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto py-6 pr-2 px-6">
            {patient.relevantExams.length > 0 ? (
              <div className="space-y-3">
                {patient.relevantExams.map((exam, idx) => (
                  <div 
                    key={idx} 
                    className="flex gap-4 items-start group animate-fade-in hover-scale"
                    style={{ animationDelay: `${idx * 50}ms` }}
                  >
                    <div className="flex-shrink-0 w-12 h-12 rounded-xl bg-gradient-to-br from-primary to-primary/80 text-primary-foreground flex items-center justify-center font-bold text-lg shadow-lg group-hover:shadow-xl transition-all">
                      {idx + 1}
                    </div>
                    <div className="flex-1 bg-card/50 backdrop-blur-sm border border-border/50 rounded-xl p-5 shadow-sm hover:shadow-lg hover:border-primary/30 transition-all group-hover:bg-card">
                      {editingField === "relevantExams" && editingArrayIndex === idx ? (
                        <div className="flex items-center gap-2">
                          <AutoResizeTextarea
                            inputRef={inputRef}
                            value={editValue}
                            onChange={(e) => {
                              const target = e.target as HTMLTextAreaElement;
                              const start = target.selectionStart ?? 0;
                              const end = target.selectionEnd ?? 0;
                              setEditValue(e.target.value.toUpperCase());
                              requestAnimationFrame(() => {
                                target.setSelectionRange(start, end);
                              });
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === 'Tab') {
                                e.preventDefault();
                                saveInlineEdit();
                              } else if (e.key === 'Escape') {
                                cancelEditing();
                              }
                            }}
                            className="text-base uppercase font-medium bg-background/50 border-primary/50 resize-none"
                          />
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={saveInlineEdit}
                            className="h-9 w-9 text-green-600 hover:bg-green-100 hover:text-green-700 flex-shrink-0"
                          >
                            <Check className="h-5 w-5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={cancelEditing}
                            className="h-9 w-9 text-red-600 hover:bg-red-100 hover:text-red-700 flex-shrink-0"
                          >
                            <X className="h-5 w-5" />
                          </Button>
                        </div>
                      ) : (
                        <div className="flex items-start justify-between gap-3">
                          <p className="text-base text-foreground leading-relaxed uppercase font-medium flex-1">
                            {exam}
                          </p>
                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => startEditing("relevantExams", exam, idx)}
                              className="h-8 w-8 text-primary hover:bg-primary/10"
                              title="Editar"
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => removeArrayItem("relevantExams", idx)}
                              className="h-8 w-8 text-destructive hover:bg-destructive/10"
                              title="Remover"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
                <div className="w-20 h-20 rounded-full bg-muted/30 flex items-center justify-center mb-4">
                  <span className="text-4xl">🔬</span>
                </div>
                <p className="text-lg font-medium">Nenhum exame registrado</p>
                <p className="text-sm mt-2">Adicione o primeiro exame complementar</p>
              </div>
            )}
            <Button
              onClick={() => startEditing("relevantExams", "", patient.relevantExams.length)}
              className="mt-4 w-full bg-gradient-to-r from-primary to-primary/80 hover:from-primary/90 hover:to-primary/70 shadow-md hover:shadow-lg transition-all"
              size="lg"
            >
              <span className="text-lg mr-2">+</span>
              Adicionar Novo Exame
            </Button>
            
            {/* História Admissional | Anamnese | Evoluções */}
            {patient.admissionHistory && (
              <div className="mt-6 pt-6 border-t border-border/30">
                <h4 className="text-lg font-bold text-primary uppercase mb-3 flex items-center gap-2">
                  <div className="w-1 h-5 bg-gradient-to-b from-primary to-primary/50 rounded-full" />
                  História Admissional | Anamnese | Evoluções
                </h4>
                <div className="bg-card/50 backdrop-blur-sm border border-border/50 rounded-xl p-5 shadow-sm">
                  <p className="text-sm text-foreground leading-relaxed uppercase whitespace-pre-wrap">
                    {patient.admissionHistory}
                  </p>
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog expandido para Antecedentes */}
      <Dialog open={expandedSection === 'medicalHistory'} onOpenChange={() => setExpandedSection(null)}>
        <DialogContent className="max-w-5xl max-h-[90vh] overflow-hidden flex flex-col bg-gradient-to-br from-background via-background to-accent/5 border-2">
          <DialogHeader className="border-b border-border/50 pb-5 flex-shrink-0 bg-gradient-to-r from-primary/5 to-transparent -m-6 p-6 mb-0">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className={cn(
                  "w-14 h-14 rounded-xl flex items-center justify-center font-bold text-xl shadow-lg",
                  config.badgeColor
                )}>
                  {patient.bedNumber}
                </div>
                <div className="flex flex-col">
                  <span className="text-2xl font-bold uppercase tracking-tight bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent">
                    {displayName}
                  </span>
                  <span className="text-sm text-muted-foreground mt-1 flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                    {getPatientAgeDisplay(patient)}
                  </span>
                  <span className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                    <Calendar className="h-3 w-3" />
                    Admissão: {new Date(patient.admissionDate).toLocaleString('pt-BR')}
                  </span>
                </div>
              </div>
            </div>
            <div className="mt-4 pt-4 border-t border-border/30">
              <h3 className="text-xl font-bold text-primary uppercase tracking-wide flex items-center gap-2">
                <div className="w-1 h-6 bg-gradient-to-b from-primary to-primary/50 rounded-full" />
                Antecedentes
              </h3>
            </div>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto py-6 pr-2 px-6">
            {patient.medicalHistory.length > 0 ? (
              <div className="space-y-3">
                {patient.medicalHistory.map((history, idx) => (
                  <div 
                    key={idx} 
                    className="flex gap-4 items-start group animate-fade-in hover-scale"
                    style={{ animationDelay: `${idx * 50}ms` }}
                  >
                    <div className="flex-shrink-0 w-12 h-12 rounded-xl bg-gradient-to-br from-primary to-primary/80 text-primary-foreground flex items-center justify-center font-bold text-lg shadow-lg group-hover:shadow-xl transition-all">
                      {idx + 1}
                    </div>
                    <div className="flex-1 bg-card/50 backdrop-blur-sm border border-border/50 rounded-xl p-5 shadow-sm hover:shadow-lg hover:border-primary/30 transition-all group-hover:bg-card">
                      {editingField === "medicalHistory" && editingArrayIndex === idx ? (
                        <div className="flex items-center gap-2">
                          <AutoResizeTextarea
                            inputRef={inputRef}
                            value={editValue}
                            onChange={(e) => {
                              const target = e.target as HTMLTextAreaElement;
                              const start = target.selectionStart ?? 0;
                              const end = target.selectionEnd ?? 0;
                              setEditValue(e.target.value.toUpperCase());
                              requestAnimationFrame(() => {
                                target.setSelectionRange(start, end);
                              });
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === 'Tab') {
                                e.preventDefault();
                                saveInlineEdit();
                              } else if (e.key === 'Escape') {
                                cancelEditing();
                              }
                            }}
                            className="text-base uppercase font-medium bg-background/50 border-primary/50 resize-none"
                          />
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={saveInlineEdit}
                            className="h-9 w-9 text-green-600 hover:bg-green-100 hover:text-green-700 flex-shrink-0"
                          >
                            <Check className="h-5 w-5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={cancelEditing}
                            className="h-9 w-9 text-red-600 hover:bg-red-100 hover:text-red-700 flex-shrink-0"
                          >
                            <X className="h-5 w-5" />
                          </Button>
                        </div>
                      ) : (
                        <div className="flex items-start justify-between gap-3">
                          <p className="text-base text-foreground leading-relaxed uppercase font-medium flex-1">
                            {history}
                          </p>
                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => startEditing("medicalHistory", history, idx)}
                              className="h-8 w-8 text-primary hover:bg-primary/10"
                              title="Editar"
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => removeArrayItem("medicalHistory", idx)}
                              className="h-8 w-8 text-destructive hover:bg-destructive/10"
                              title="Remover"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
                <div className="w-20 h-20 rounded-full bg-muted/30 flex items-center justify-center mb-4">
                  <span className="text-4xl">📋</span>
                </div>
                <p className="text-lg font-medium">Nenhum antecedente registrado</p>
                <p className="text-sm mt-2">Adicione o primeiro antecedente mórbido</p>
              </div>
            )}
            <Button
              onClick={() => startEditing("medicalHistory", "", patient.medicalHistory.length)}
              className="mt-4 w-full bg-gradient-to-r from-primary to-primary/80 hover:from-primary/90 hover:to-primary/70 shadow-md hover:shadow-lg transition-all"
              size="lg"
            >
              <span className="text-lg mr-2">+</span>
              Adicionar Novo Antecedente
            </Button>
            
            {/* História Admissional | Anamnese | Evoluções */}
            {patient.admissionHistory && (
              <div className="mt-6 pt-6 border-t border-border/30">
                <h4 className="text-lg font-bold text-primary uppercase mb-3 flex items-center gap-2">
                  <div className="w-1 h-5 bg-gradient-to-b from-primary to-primary/50 rounded-full" />
                  História Admissional | Anamnese | Evoluções
                </h4>
                <div className="bg-card/50 backdrop-blur-sm border border-border/50 rounded-xl p-5 shadow-sm">
                  <p className="text-sm text-foreground leading-relaxed uppercase whitespace-pre-wrap">
                    {patient.admissionHistory}
                  </p>
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog expandido para Programações / Pendências */}
      <Dialog open={expandedSection === 'pendencies'} onOpenChange={() => setExpandedSection(null)}>
        <DialogContent className="max-w-5xl max-h-[90vh] overflow-hidden flex flex-col bg-gradient-to-br from-background via-background to-accent/5 border-2">
          <DialogHeader className="border-b border-border/50 pb-5 flex-shrink-0 bg-gradient-to-r from-primary/5 to-transparent -m-6 p-6 mb-0">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className={cn(
                  "w-14 h-14 rounded-xl flex items-center justify-center font-bold text-xl shadow-lg",
                  config.badgeColor
                )}>
                  {patient.bedNumber}
                </div>
                <div className="flex flex-col">
                  <span className="text-2xl font-bold uppercase tracking-tight bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent">
                    {displayName}
                  </span>
                  <span className="text-sm text-muted-foreground mt-1 flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                    {getPatientAgeDisplay(patient)}
                  </span>
                  <span className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                    <Calendar className="h-3 w-3" />
                    Admissão: {new Date(patient.admissionDate).toLocaleString('pt-BR')}
                  </span>
                </div>
              </div>
            </div>
            <div className="mt-4 pt-4 border-t border-border/30">
              <h3 className="text-xl font-bold text-primary uppercase tracking-wide flex items-center gap-2">
                <div className="w-1 h-6 bg-gradient-to-b from-primary to-primary/50 rounded-full" />
                Programações / Pendências
              </h3>
            </div>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto py-6 pr-2 px-6">
            {patient.pendencies.length > 0 ? (
              <div className="space-y-3">
                {patient.pendencies.map((pendency, idx) => (
                  <div 
                    key={idx} 
                    className="flex gap-4 items-start group animate-fade-in hover-scale"
                    style={{ animationDelay: `${idx * 50}ms` }}
                  >
                    <div className="flex-shrink-0 w-12 h-12 rounded-xl bg-gradient-to-br from-primary to-primary/80 text-primary-foreground flex items-center justify-center font-bold text-lg shadow-lg group-hover:shadow-xl transition-all">
                      {idx + 1}
                    </div>
                    <div className="flex-1 bg-card/50 backdrop-blur-sm border border-border/50 rounded-xl p-5 shadow-sm hover:shadow-lg hover:border-primary/30 transition-all group-hover:bg-card">
                      {editingField === "pendencies" && editingArrayIndex === idx ? (
                        <div className="flex items-center gap-2">
                          <AutoResizeTextarea
                            inputRef={inputRef}
                            value={editValue}
                            onChange={(e) => {
                              const target = e.target as HTMLTextAreaElement;
                              const start = target.selectionStart ?? 0;
                              const end = target.selectionEnd ?? 0;
                              setEditValue(e.target.value.toUpperCase());
                              requestAnimationFrame(() => {
                                target.setSelectionRange(start, end);
                              });
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === 'Tab') {
                                e.preventDefault();
                                saveInlineEdit();
                              } else if (e.key === 'Escape') {
                                cancelEditing();
                              }
                            }}
                            className="text-base uppercase font-medium bg-background/50 border-primary/50 resize-none"
                          />
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={saveInlineEdit}
                            className="h-9 w-9 text-green-600 hover:bg-green-100 hover:text-green-700 flex-shrink-0"
                          >
                            <Check className="h-5 w-5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={cancelEditing}
                            className="h-9 w-9 text-red-600 hover:bg-red-100 hover:text-red-700 flex-shrink-0"
                          >
                            <X className="h-5 w-5" />
                          </Button>
                        </div>
                      ) : (
                        <div className="flex items-start justify-between gap-3">
                          <p className="text-base text-foreground leading-relaxed uppercase font-medium flex-1">
                            {pendency}
                          </p>
                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => startEditing("pendencies", pendency, idx)}
                              className="h-8 w-8 text-primary hover:bg-primary/10"
                              title="Editar"
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => removeArrayItem("pendencies", idx)}
                              className="h-8 w-8 text-destructive hover:bg-destructive/10"
                              title="Remover"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
                <div className="w-20 h-20 rounded-full bg-muted/30 flex items-center justify-center mb-4">
                  <span className="text-4xl">📝</span>
                </div>
                <p className="text-lg font-medium">Nenhuma programação ou pendência registrada</p>
                <p className="text-sm mt-2">Adicione a primeira programação ou pendência</p>
              </div>
            )}
            <Button
              onClick={() => startEditing("pendencies", "", patient.pendencies.length)}
              className="mt-4 w-full bg-gradient-to-r from-primary to-primary/80 hover:from-primary/90 hover:to-primary/70 shadow-md hover:shadow-lg transition-all"
              size="lg"
            >
              <span className="text-lg mr-2">+</span>
              Adicionar Nova Programação / Pendência
            </Button>
            
            {/* História Admissional | Anamnese | Evoluções */}
            {patient.admissionHistory && (
              <div className="mt-6 pt-6 border-t border-border/30">
                <h4 className="text-lg font-bold text-primary uppercase mb-3 flex items-center gap-2">
                  <div className="w-1 h-5 bg-gradient-to-b from-primary to-primary/50 rounded-full" />
                  História Admissional | Anamnese | Evoluções
                </h4>
                <div className="bg-card/50 backdrop-blur-sm border border-border/50 rounded-xl p-5 shadow-sm">
                  <p className="text-sm text-foreground leading-relaxed uppercase whitespace-pre-wrap">
                    {patient.admissionHistory}
                  </p>
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
      
      {/* Medical Responsibility Dialog */}
      <MedicalResponsibilityDialog
        open={medicalResponsibilityDialogOpen}
        onOpenChange={setMedicalResponsibilityDialogOpen}
        currentResponsibility={localMedicalResponsibility}
        onSave={(responsibility, suggestedCategory) => {
          setLocalMedicalResponsibility(responsibility);
          const updates: Partial<Patient> = { medicalResponsibility: responsibility };
          // Auto-suggest category if not already set
          if (suggestedCategory && !patient.patientCategory) {
            updates.patientCategory = suggestedCategory;
          }
          onUpdate({ ...patient, ...updates });
          toastHook({
            title: "Responsabilidade atualizada",
            description: "As informações de responsabilidade médica foram salvas.",
          });
        }}
        sectorColor={sectorColorMap[patient.sector]}
      />

      {/* Internment Status Dialog */}
      <InternmentStatusDialog
        isOpen={internmentStatusDialogOpen}
        onClose={() => setInternmentStatusDialogOpen(false)}
        patientId={patient.id}
        patientName={patient.name}
        currentStatus={patient.internmentStatus || null}
        currentNotes={patient.internmentNotes || null}
        onSuccess={() => {
          // Reload patient data
          onUpdate(patient);
        }}
      />


      {/* Quick Templates Dialog */}
      <QuickTemplatesDialog
        open={quickTemplatesDialogOpen}
        onOpenChange={setQuickTemplatesDialogOpen}
        patientName={patient.name}
        onAddTemplates={async (templates: string[]) => {
          if (!templates || templates.length === 0) return;

          try {
            // Get current pendencies and add new templates
            const currentPendencies = patient.pendencies || [];
            const updatedPendencies = [...currentPendencies, ...templates];
            const pendenciesString = updatedPendencies.join('\n');

            // Update database
            const { error } = await supabase
              .from('patients')
              .update({ 
                pendencies: pendenciesString,
                updated_at: new Date().toISOString()
              })
              .eq('id', patient.id);

            if (error) throw error;

            // Fetch the updated patient data
            const { data: updatedPatient, error: fetchError } = await supabase
              .from('patients')
              .select('*')
              .eq('id', patient.id)
              .maybeSingle();

            if (fetchError) throw fetchError;

            toast.success(`${templates.length} template(s) adicionado(s)`);
            
            // Update UI with fresh data - map database fields to Patient type
            if (updatedPatient) {
              const mappedPatient: Patient = {
                id: updatedPatient.id,
                bedNumber: updatedPatient.bed_number,
                name: updatedPatient.name,
                age: updatedPatient.age,
                sector: updatedPatient.sector as SectorType,
                diagnoses: parseTextArray(updatedPatient.diagnoses),
                medicalHistory: parseTextArray(updatedPatient.medical_history),
                relevantExams: parseTextArray(updatedPatient.relevant_exams),
                pendencies: parseTextArray(updatedPatient.pendencies),
                schedule: parseTextArray(updatedPatient.schedule),
                admissionHistory: updatedPatient.admission_history || '',
                admissionDate: updatedPatient.admission_date || '',
                internmentStatus: updatedPatient.internment_status as 'SOLICITACAO_PENDENTE' | 'PSM_FAVORAVEL' | 'AGUARDANDO_VAGA' | 'IR_PARA_UTI' | 'IR_PARA_ENFERMARIA' | null,
                internmentNotes: updatedPatient.internment_notes,
                medicalResponsibility: updatedPatient.medical_responsibility as unknown as MedicalResponsibility | undefined,
                highlightedPendencies: updatedPatient.highlighted_pendencies || [],
                utiAdmissionDate: parseTextArray(updatedPatient.uti_admission_date),
                utiAdmissionReason: parseTextArray(updatedPatient.uti_admission_reason),
                utiDischargePrediction: parseTextArray(updatedPatient.uti_discharge_prediction),
                utiAllergies: parseTextArray(updatedPatient.uti_allergies),
                utiCurrentStatus: parseTextArray(updatedPatient.uti_current_status),
                utiDevices: parseTextArray(updatedPatient.uti_devices),
                utiSpecialties: parseTextArray(updatedPatient.uti_specialties),
                utiCulturesAntibiotics: parseTextArray(updatedPatient.uti_cultures_antibiotics),
                utiOriginSector: parseTextArray(updatedPatient.uti_origin_sector)
              };
              onUpdate(mappedPatient);
            }
          } catch (error) {
            console.error('Error:', error);
            toast.error('Erro ao adicionar templates');
          }
        }}
      />

      {/* Exam Curves Dialog */}
      <ExamCurvesDialog
        open={examCurvesDialogOpen}
        onOpenChange={setExamCurvesDialogOpen}
        patientName={patient.name}
        onAddCurves={async (curves: string[]) => {
          if (!curves || curves.length === 0) return;

          try {
            // Get current exams and add new curves
            const currentExams = patient.relevantExams || [];
            const updatedExams = [...currentExams, ...curves];
            const examsString = updatedExams.join('\n');

            // Update database
            const { error } = await supabase
              .from('patients')
              .update({ 
                relevant_exams: examsString,
                updated_at: new Date().toISOString()
              })
              .eq('id', patient.id);

            if (error) throw error;

            // Fetch the updated patient data
            const { data: updatedPatient, error: fetchError } = await supabase
              .from('patients')
              .select('*')
              .eq('id', patient.id)
              .maybeSingle();

            if (fetchError) throw fetchError;

            toast.success(`${curves.length} curva(s) adicionada(s)`);
            
            // Update UI with fresh data
            if (updatedPatient) {
              const mappedPatient: Patient = {
                id: updatedPatient.id,
                bedNumber: updatedPatient.bed_number,
                name: updatedPatient.name,
                age: updatedPatient.age,
                sector: updatedPatient.sector as SectorType,
                diagnoses: parseTextArray(updatedPatient.diagnoses),
                medicalHistory: parseTextArray(updatedPatient.medical_history),
                relevantExams: parseTextArray(updatedPatient.relevant_exams),
                pendencies: parseTextArray(updatedPatient.pendencies),
                schedule: parseTextArray(updatedPatient.schedule),
                admissionHistory: updatedPatient.admission_history || '',
                admissionDate: updatedPatient.admission_date || '',
                internmentStatus: updatedPatient.internment_status as 'SOLICITACAO_PENDENTE' | 'PSM_FAVORAVEL' | 'AGUARDANDO_VAGA' | 'IR_PARA_UTI' | 'IR_PARA_ENFERMARIA' | null,
                internmentNotes: updatedPatient.internment_notes,
                medicalResponsibility: updatedPatient.medical_responsibility as unknown as MedicalResponsibility | undefined,
                highlightedPendencies: updatedPatient.highlighted_pendencies || [],
                utiAdmissionDate: parseTextArray(updatedPatient.uti_admission_date),
                utiAdmissionReason: parseTextArray(updatedPatient.uti_admission_reason),
                utiDischargePrediction: parseTextArray(updatedPatient.uti_discharge_prediction),
                utiAllergies: parseTextArray(updatedPatient.uti_allergies),
                utiCurrentStatus: parseTextArray(updatedPatient.uti_current_status),
                utiDevices: parseTextArray(updatedPatient.uti_devices),
                utiSpecialties: parseTextArray(updatedPatient.uti_specialties),
                utiCulturesAntibiotics: parseTextArray(updatedPatient.uti_cultures_antibiotics),
                utiOriginSector: parseTextArray(updatedPatient.uti_origin_sector)
              };
              onUpdate(mappedPatient);
            }
          } catch (error) {
            console.error('Error:', error);
            toast.error('Erro ao adicionar curvas de exames');
          }
        }}
      />

      <RequestBedAllocationDialog
        open={bedAllocationDialogOpen}
        onOpenChange={setBedAllocationDialogOpen}
        patient={patient}
      />

      {bedPickerSector && (
        <BedSelectionDialog
          open={!!bedPickerSector}
          onOpenChange={(o) => !o && setBedPickerSector(null)}
          sector={bedPickerSector}
          title="Realocar — Escolher Leito"
          description={`Selecione o leito de destino para ${patient.name}.`}
          patientName={patient.name}
          onSelect={handleConfirmTransferBed}
        />
      )}

      <BedSwapDialog
        open={bedSwapOpen}
        onOpenChange={setBedSwapOpen}
        patient={patient}
        onSwapped={onRefetch}
      />

      <DietReleaseDialog
        isOpen={dietDialogOpen}
        onClose={() => setDietDialogOpen(false)}
        patient={patient}
      />

      <ConductHistoryDialog
        open={conductHistoryDialogOpen}
        onOpenChange={setConductHistoryDialogOpen}
        history={conductHistory}
        isLoading={conductHistoryLoading}
        patientName={patient.name}
      />
      {/* Emitir Relatório Dialog */}
      <Dialog open={reportDialogOpen} onOpenChange={setReportDialogOpen}>
        <DialogContent className="max-w-2xl w-[95vw] max-h-[90vh] flex flex-col">
          <DialogHeader className="pb-3 border-b">
            <DialogTitle className="text-lg font-bold flex items-center gap-2">
              <FileEdit className="h-5 w-5 text-primary" />
              Emitir Relatório
            </DialogTitle>
            <div className="flex items-center gap-3 mt-2">
              <Badge variant="outline" className="text-sm font-semibold">{namesHidden ? maskName(patient.name, namesHidden) : patient.name}</Badge>
              {patient.age && <Badge variant="secondary" className="text-sm">{patient.age}</Badge>}
              <Badge variant="secondary" className="text-xs">Leito {patient.bedNumber}</Badge>
            </div>
          </DialogHeader>
          
          <div className="flex-1 overflow-auto py-4 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-foreground">Conteúdo do Relatório</label>
              <Button
                variant="outline"
                size="sm"
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  const admissionText = patient.admissionHistory || '';
                  if (!admissionText.trim()) {
                    toast.error('Nenhuma história admissional disponível');
                    return;
                  }
                  setReportText(prev => prev ? prev + '\n\n' + admissionText : admissionText);
                  toast.success('História admissional copiada para o relatório');
                }}
                className="flex items-center gap-1.5 text-xs"
              >
                <Copy className="h-3 w-3" />
                Copiar História Admissional
              </Button>
            </div>
            <textarea
              value={reportText}
              onChange={(e) => setReportText(e.target.value)}
              placeholder="Digite ou cole o conteúdo do relatório aqui..."
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 resize-y"
              style={{ minHeight: '200px', maxHeight: '60vh' }}
            />
          </div>

          <div className="flex items-center justify-between pt-3 border-t gap-2">
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  navigator.clipboard.writeText(reportText);
                  toast.success('Relatório copiado!');
                }}
                disabled={!reportText.trim()}
                className="flex items-center gap-1.5"
              >
                <Copy className="h-3.5 w-3.5" />
                Copiar
              </Button>
            </div>
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={() => setReportDialogOpen(false)}>
                Fechar
              </Button>
              <Button
                size="sm"
                disabled={!reportText.trim()}
                onClick={() => {
                  const networkLogoUrl = new URL(whitelabel.logos.networkFull, window.location.origin).href;
                   const platformLogoUrl = new URL(whitelabel.logos.platform, window.location.origin).href;
                   const hospitalLogoUrl = new URL(whitelabel.logos.hospital, window.location.origin).href;
                  const now = new Date();
                  const dateStr = now.toLocaleDateString('pt-BR');
                  const timeStr = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
                  const escapedContent = escapeHtml(reportText).replace(/\n/g, '<br/>');

                  const printWindow = window.open('', '_blank');
                  if (!printWindow) return;
                  printWindow.document.write(`<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>Relatório - ${escapeHtml(patient.name)}</title>
<style>
  @page { size: A4 portrait; margin: 18mm 15mm 15mm 15mm; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'Segoe UI', 'Helvetica Neue', Arial, sans-serif; color: #1a1a2e; background: #fff; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; padding: 0 !important; }
  .page { width: 100%; margin: 0 auto; position: relative; }

  .header {
    background: linear-gradient(135deg, #002b80 0%, ${brandHex.deep} 40%, ${brandHex.bright} 100%);
    padding: 20px 36px 16px; display: flex; align-items: center; justify-content: center;
    position: relative;
  }
  .header::after {
    content: ''; position: absolute; bottom: 0; left: 0; right: 0; height: 4px;
    background: linear-gradient(90deg, #fbbf24, #f59e0b, #fbbf24);
  }
  .header .logo-main img { height: 48px; filter: brightness(0) invert(1); }

  .title-bar {
    background: #f8fafc; border-bottom: 1px solid #e2e8f0;
    padding: 10px 36px; display: flex; align-items: center; justify-content: space-between;
  }
  .title-bar h1 { font-size: 10pt; font-weight: 700; color: ${brandHex.deep}; text-transform: uppercase; letter-spacing: 2px; }
  .title-bar .hospital-name { font-size: 7.5pt; color: #64748b; font-weight: 500; }

  .patient-strip {
    background: #eef2ff; border-bottom: 1px solid #ddd6fe;
    padding: 10px 36px; display: flex; align-items: center; gap: 20px; flex-wrap: wrap;
  }
  .patient-strip .field { display: flex; flex-direction: column; }
  .patient-strip .field-label { font-size: 5.5pt; color: #6b7280; text-transform: uppercase; letter-spacing: 1px; font-weight: 700; }
  .patient-strip .field-value { font-size: 8.5pt; color: #111827; font-weight: 600; margin-top: 1px; }
  .patient-strip .divider { width: 1px; height: 24px; background: #c7d2fe; }

  .body-content {
    padding: 24px 36px 20px; font-size: 9pt; line-height: 1.7; color: #334155;
  }
  .body-content .section-title {
    font-size: 7pt; text-transform: uppercase; letter-spacing: 1.5px; font-weight: 800;
    color: ${brandHex.deep}; margin-bottom: 10px; padding-bottom: 5px;
    border-bottom: 1.5px solid #dbeafe; display: flex; align-items: center; gap: 6px;
  }
  .body-content .section-title::before { content: ''; width: 3px; height: 12px; background: ${brandHex.deep}; border-radius: 2px; }
  .body-text { text-align: justify; word-break: break-word; }

   .watermark {
    position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%) rotate(-25deg);
    opacity: 0.06; z-index: 0; pointer-events: none;
  }
  .watermark img { width: 320px; }

  .footer { position: fixed; bottom: 0; left: 0; right: 0; background: #fff; }
  .footer-accent { height: 2px; background: linear-gradient(90deg, ${brandHex.deep}, ${brandHex.bright}, #38bdf8, ${brandHex.bright}, ${brandHex.deep}); }
  .footer-content { padding: 8px 36px; display: flex; align-items: center; justify-content: space-between; }
  .footer-content .address { font-size: 6pt; color: #94a3b8; line-height: 1.4; max-width: 55%; }
  .footer-content .meta { font-size: 6pt; color: #94a3b8; text-align: right; line-height: 1.4; }
  .footer-content .meta .brand { font-weight: 600; color: #cbd5e1; }

  @media print { html, body { margin: 0 !important; padding: 0 !important; } .page { margin: 0; width: 100%; } }
  @media screen { .page { box-shadow: 0 8px 32px rgba(0,0,0,0.10); margin: 20px auto; border-radius: 3px; max-width: 210mm; min-height: 297mm; } }
</style></head><body>
<div class="page">
  <div class="watermark"><img src="${networkLogoUrl}" alt="" /></div>
  <div class="header"><div class="logo-main"><img src="${networkLogoUrl}" alt="PassoMed" /></div></div>
  <div class="title-bar"><h1>Relatório Médico</h1><span class="hospital-name">${whitelabel.institution.hospitalName}</span></div>
  <div class="patient-strip">
    <div class="field"><span class="field-label">Paciente</span><span class="field-value">${escapeHtml(patient.name)}</span></div>
    <div class="divider"></div>
    ${patient.age ? `<div class="field"><span class="field-label">Idade</span><span class="field-value">${escapeHtml(patient.age)}</span></div><div class="divider"></div>` : ''}
    <div class="field"><span class="field-label">Leito</span><span class="field-value">${escapeHtml(patient.bedNumber)}</span></div>
    <div class="divider"></div>
    <div class="field"><span class="field-label">Setor</span><span class="field-value">${patient.sector === 'red' ? 'Vermelho' : patient.sector === 'yellow' ? 'Amarelo' : patient.sector === 'blue' ? 'Azul' : patient.sector}</span></div>
    <div class="divider"></div>
    <div class="field"><span class="field-label">Emissão</span><span class="field-value">${dateStr} às ${timeStr}</span></div>
  </div>
  <div class="body-content">
    <div class="section-title">Conteúdo do Relatório</div>
    <div class="body-text">${escapedContent}</div>
  </div>
  <div class="footer">
    <div class="footer-accent"></div>
    <div class="footer-content">
      <div class="address">${whitelabel.institution.hospitalName}<br/>Rua Armando Vieira da Silva, S/N — Bairro Fátima, São Luís/MA — CEP 65.030-130</div>
      <div class="meta"><span class="brand">${whitelabel.credits.footerText}</span><br/>${dateStr} às ${timeStr}</div>
    </div>
  </div>
</div>
</body></html>`);
                  printWindow.document.close();
                   // Save report to history
                   if (currentHospital && currentState) {
                     (supabase.from as any)('medical_reports').insert({
                       patient_id: patient.id,
                       patient_name: patient.name,
                       patient_age: patient.age || null,
                       patient_bed: patient.bedNumber,
                       patient_sector: patient.sector,
                       report_content: reportText,
                       created_by: user?.id || null,
                       created_by_email: user?.email || null,
                       hospital_unit_id: currentHospital.id,
                       state_id: currentState.id,
                       department: currentDepartment,
                     }).then(({ error: saveError }: any) => {
                       if (saveError) console.error('Erro ao salvar relatório:', saveError);
                     });
                   }
                   // Wait for all images to load before printing
                   const images = printWindow.document.querySelectorAll('img');
                   const imagePromises = Array.from(images).map(img => {
                     if (img.complete) return Promise.resolve();
                     return new Promise<void>((resolve) => {
                       img.onload = () => resolve();
                       img.onerror = () => resolve();
                     });
                   });
                   Promise.all(imagePromises).then(() => {
                     setTimeout(() => printWindow.print(), 200);
                   });
                }}
                className="flex items-center gap-1.5"
              >
                <Printer className="h-3.5 w-3.5" />
                Imprimir Relatório
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
