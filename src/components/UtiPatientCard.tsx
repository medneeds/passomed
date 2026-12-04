import { useFieldSettings } from "@/hooks/useFieldSettings";
import { isWardDepartment } from "@/utils/departments";
import { useDepartment } from "@/contexts/DepartmentContext";
import { releaseBedForFilling } from "@/utils/releaseBed";
import { Patient } from "@/types/patient";
import { useState, useRef, useEffect, useMemo, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Edit, ChevronDown, ChevronRight, MoreVertical, Check, X, Plus, GripVertical, Trash2, AlertTriangle, Stethoscope, ClipboardList, Clock, FileText, FolderOpen, Pill, Activity, Heart, User, Star, Printer, TrendingUp, Skull, ArrowRightLeft, ArrowLeftRight, BedDouble, DoorOpen, UserPlus, FileEdit, FlaskConical, Info, Droplet } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

// Clinical status options with refined colors - only critical ones are vibrant
const CLINICAL_STATUS_OPTIONS = [
  { value: "gravissimo", label: "GRAVÍSSIMO", color: "bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900", borderColor: "border-slate-800 dark:border-slate-200" },
  { value: "grave", label: "GRAVE", color: "bg-slate-700 text-white dark:bg-slate-300 dark:text-slate-900", borderColor: "border-slate-700 dark:border-slate-300" },
  { value: "grave_estavel", label: "GRAVE, PORÉM ESTÁVEL", color: "bg-slate-500 text-white dark:bg-slate-400 dark:text-slate-900", borderColor: "border-slate-500 dark:border-slate-400" },
  { value: "potencialmente_grave", label: "POTENCIALMENTE GRAVE", color: "bg-slate-400 text-white dark:bg-slate-500 dark:text-slate-50", borderColor: "border-slate-400 dark:border-slate-500" },
  { value: "regular", label: "REGULAR", color: "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200", borderColor: "border-slate-300 dark:border-slate-600" },
  { value: "paliativado", label: "CUIDADOS PALIATIVOS", color: "bg-white text-slate-700 border border-slate-300 dark:bg-slate-900 dark:text-slate-200 dark:border-slate-600", borderColor: "border-slate-300 dark:border-slate-600" },
] as const;

// Helper to force uppercase on all text inputs
const toUpperCase = (value: string) => value.toUpperCase();
import { cn } from "@/lib/utils";
import { InlineEditableArray, InlineEditableField, InlineEditableTextarea, SmoothCollapse, COLLAPSIBLE_CONTENT_MOTION, COLUMN_CELL, COLUMN_HOVER } from "@/components/patient-card/InlineEditors";
import { releaseBedForFilling } from "@/utils/releaseBed";
import { calculateDetailedAge, formatDetailedAge } from "@/utils/calculateDetailedAge";
import { EditPatientDialog } from "./EditPatientDialog";
import { PatientReportDialog } from "./PatientReportDialog";
import { HemoRequestDialog } from "./HemoRequestDialog";
import { SepsisProtocolLauncher } from "./SepsisProtocolLauncher";
import { PatientInfoDialog } from "./PatientInfoDialog";
import { AdminIdentifiers } from "./patient-card/AdminIdentifiers";
import { useToast } from "@/hooks/use-toast";
import { PatientMovementDialog } from "./PatientMovementDialog";
import { UtiReallocationDialog } from "./UtiReallocationDialog";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Badge } from "@/components/ui/badge";
import { RichTextEditor } from "./RichTextEditor";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import { usePrivacy, maskName } from "@/contexts/PrivacyContext";
import { useAuth } from "@/contexts/AuthContext";

type ColorVariant = 'blue' | 'yellow';
type UtiColumn = 'diagnoses' | 'antecedentes' | 'exames' | 'condutas' | 'pendencias';

const updateClinicalGlassPointer = (event: React.PointerEvent<HTMLDivElement>) => {
  if (event.pointerType === "touch") return;
  const bounds = event.currentTarget.getBoundingClientRect();
  const x = ((event.clientX - bounds.left) / bounds.width) * 100;
  const y = ((event.clientY - bounds.top) / bounds.height) * 100;
  event.currentTarget.style.setProperty("--clinical-glass-x", `${x}%`);
  event.currentTarget.style.setProperty("--clinical-glass-y", `${y}%`);
};

const resetClinicalGlassPointer = (event: React.PointerEvent<HTMLDivElement>) => {
  event.currentTarget.style.setProperty("--clinical-glass-x", "35%");
  event.currentTarget.style.setProperty("--clinical-glass-y", "20%");
};

interface UtiPatientCardProps {
  patient: Patient;
  onUpdate: (patient: Patient) => void;
  onDelete?: (patientId: string) => void;
  onPrintPatient?: (patientId: string) => void;
  onRefetch?: () => void;
  colorVariant?: ColorVariant;
  forceCollapsed?: boolean;
  allPatients?: Patient[]; // All UTI patients for reallocation
  currentUtiUnit?: string; // "UTI 1" or "UTI 2"
  /** Extra action on a vacant bed (e.g. "Receber em trânsito"). */
  vacantAction?: React.ReactNode;
}

// Parse date robustly: prefer DD/MM/YYYY (BR), fallback ISO YYYY-MM-DD. Uses UTC to evitar shift de fuso.
function parseAdmissionDate(dateStr: string): Date | null {
  if (!dateStr) return null;
  const s = dateStr.trim();
  // DD/MM/YYYY or DD-MM-YYYY
  const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
  if (dmy) {
    let [, d, m, y] = dmy;
    let year = parseInt(y, 10);
    if (year < 100) year += 2000;
    const day = parseInt(d, 10);
    const month = parseInt(m, 10);
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    const dt = new Date(Date.UTC(year, month - 1, day));
    if (dt.getUTCDate() !== day || dt.getUTCMonth() !== month - 1) return null;
    return dt;
  }
  // ISO YYYY-MM-DD
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) {
    const dt = new Date(Date.UTC(+iso[1], +iso[2] - 1, +iso[3]));
    if (dt.getUTCDate() !== +iso[3] || dt.getUTCMonth() !== +iso[2] - 1) return null;
    return dt;
  }
  return null;
}

/** Colunas principais do cartão: a grade acompanha quantas a unidade deixou ligadas. */
const MAIN_COLUMN_GRID: Record<number, string> = {
  1: "md:grid-cols-1",
  2: "md:grid-cols-2",
  3: "md:grid-cols-3",
  4: "md:grid-cols-4",
};

// Calculate days in UTI
function calculateDaysInUti(admissionDate: string[] | undefined): number {
  if (!admissionDate || admissionDate.length === 0) return 0;
  const dateStr = admissionDate[0];
  if (!dateStr) return 0;
  const parsed = parseAdmissionDate(dateStr);
  if (!parsed) return 0;
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.floor((today - parsed.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(0, diff);
}

<<<<<<< PASSOMED
// Sortable Item for drag-and-drop with optional highlight
interface SortableItemProps {
  id: string;
  index: number;
  value: string;
  onEdit: (newValue: string) => void;
  onDelete: () => void;
  showDragHandle?: boolean;
  isHighlighted?: boolean;
  onToggleHighlight?: () => void;
  onKeyDown?: (e: React.KeyboardEvent) => void;
  autoFocus?: boolean;
  highlightColorVariant?: 'blue' | 'yellow';
}

function SortableItem({ id, index, value, onEdit, onDelete, showDragHandle = true, isHighlighted, onToggleHighlight, onKeyDown, autoFocus, highlightColorVariant = 'blue' }: SortableItemProps) {
  const [isEditing, setIsEditing] = useState(autoFocus || false);
  const [localValue, setLocalValue] = useState(value);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Auto-grow textarea height to fit the full content while editing
  const autoResize = (el: HTMLTextAreaElement | null) => {
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  };
  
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

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      // place caret at end + size to content on open
      const len = inputRef.current.value.length;
      inputRef.current.setSelectionRange(len, len);
      autoResize(inputRef.current);
    }
  }, [isEditing]);

  useEffect(() => {
    setLocalValue(value);
  }, [value]);

  useEffect(() => {
    if (autoFocus) {
      setIsEditing(true);
    }
  }, [autoFocus]);

  const handleSave = () => {
    if (localValue.trim()) {
      onEdit(localValue.trim().toUpperCase());
    }
    setIsEditing(false);
  };

  const handleKeyDownInternal = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSave();
      onKeyDown?.(e);
    } else if (e.key === 'Tab') {
      e.preventDefault();
      handleSave();
      onKeyDown?.(e);
    } else if (e.key === 'Escape') {
      setIsEditing(false);
    }
  };

  // Highlight color styles — neutral, sutil, sem barulho visual
  const highlightStyles = {
    blue: {
      bg: "bg-primary/5 dark:bg-primary/10 border-l-2 border-l-primary/60 dark:border-l-primary-glow/60 pl-1.5",
      number: "text-primary dark:text-primary-glow",
      text: "text-foreground",
      star: "fill-gold text-gold"
    },
    yellow: {
      bg: "bg-primary/5 dark:bg-primary/10 border-l-2 border-l-gold/60 dark:border-l-gold/60 pl-1.5",
      number: "text-primary dark:text-primary-glow",
      text: "text-foreground",
      star: "fill-gold text-gold"
    }
  };
  const hStyles = highlightStyles[highlightColorVariant];

  return (
    <div 
      ref={setNodeRef} 
      style={style} 
      className={cn(
        "flex items-center gap-1 group py-1 rounded-sm px-1 -mx-0.5 transition-all duration-150",
        isDragging && "z-50 shadow-sm",
        isHighlighted ? hStyles.bg : "hover:bg-muted/30"
      )}
    >
      {showDragHandle && (
        <button
          className="cursor-grab active:cursor-grabbing p-0 opacity-30 hover:opacity-80 transition-opacity flex-shrink-0"
          {...attributes}
          {...listeners}
        >
          <GripVertical className="h-2.5 w-2.5 text-muted-foreground" />
        </button>
      )}
      <span className={cn(
        "font-semibold text-[10px] min-w-[14px] flex-shrink-0 tabular-nums",
        isHighlighted ? hStyles.number : "text-muted-foreground"
      )}>{index + 1}.</span>
      
      {isEditing ? (
        <div className="flex-1 flex items-start gap-1 min-w-0">
          <textarea
            ref={inputRef}
            value={localValue}
            onChange={(e) => {
              setLocalValue(e.target.value.toUpperCase());
              autoResize(e.currentTarget);
            }}
            rows={1}
            className="flex-1 min-w-0 w-full text-[12px] leading-snug bg-background border border-primary/40 rounded px-2 py-1 outline-none uppercase font-medium tracking-tight resize-none shadow-sm focus:border-primary focus:ring-2 focus:ring-primary/20 overflow-hidden whitespace-pre-wrap break-words"
            onKeyDown={handleKeyDownInternal}
            onBlur={handleSave}
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      ) : (
        <>
          <span 
            className={cn(
              "flex-1 text-[11px] break-words cursor-pointer hover:text-primary transition-colors leading-relaxed tracking-tight",
              isHighlighted ? hStyles.text : "text-foreground/90"
            )}
            onClick={(e) => {
              e.stopPropagation();
              setIsEditing(true);
            }}
          >
            {value}
          </span>
          {onToggleHighlight && (
            <Button 
              size="icon" 
              variant="ghost" 
              className="h-4 w-4 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0"
              onClick={(e) => {
                e.stopPropagation();
                onToggleHighlight();
              }}
            >
              <Star className={cn(
                "h-2.5 w-2.5 transition-colors",
                isHighlighted ? hStyles.star : "text-muted-foreground"
              )} />
            </Button>
          )}
          <Button 
            size="icon" 
            variant="ghost" 
            className="h-4 w-4 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0"
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
          >
            <Trash2 className="h-2.5 w-2.5 text-destructive" />
          </Button>
        </>
      )}
    </div>
  );
}

// Inline editable array field with full functionality
interface InlineEditableArrayProps {
  items: string[];
  onUpdate: (items: string[]) => void;
  placeholder?: string;
  showNumbers?: boolean;
  colorClass?: string;
  maxCollapsedItems?: number;
  label?: string;
  icon?: React.ReactNode;
  alwaysShowAll?: boolean;
  highlightedIndices?: number[];
  onUpdateHighlights?: (indices: number[]) => void;
  // Combined update for items + highlights (prevents race conditions on delete)
  onUpdateBoth?: (items: string[], highlights: number[]) => void;
  onEnterPress?: () => void;
  onTabPress?: () => void;
  fieldId?: string;
  isActive?: boolean;
  iconColorClass?: string;
  highlightColorVariant?: 'blue' | 'yellow';
}

function InlineEditableArray({ 
  items, 
  onUpdate, 
  placeholder = "Clique para adicionar",
  showNumbers = true,
  colorClass,
  maxCollapsedItems,
  label,
  icon,
  alwaysShowAll = false,
  highlightedIndices = [],
  onUpdateHighlights,
  onUpdateBoth,
  onEnterPress,
  onTabPress,
  fieldId,
  isActive,
  iconColorClass = "text-primary/60 hover:text-primary",
  highlightColorVariant = 'blue'
}: InlineEditableArrayProps) {
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [newItemValue, setNewItemValue] = useState("");
  const newInputRef = useRef<HTMLTextAreaElement>(null);

  // Stable IDs per item (required by dnd-kit). We keep an internal parallel array of ids
  // and reorder it together with items.
  const makeId = () => {
    const prefix = fieldId || 'item';
    return `${prefix}-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`;
  };

  const [itemIds, setItemIds] = useState<string[]>(() => items.map(() => makeId()));
  
  // Track previous items length to detect external changes vs internal changes
  const prevItemsLengthRef = useRef(items.length);
  const isInternalChangeRef = useRef(false);

  // Keep ids array length in sync with items length
  useEffect(() => {
    // If this is an internal change (we already handled it), skip
    if (isInternalChangeRef.current) {
      isInternalChangeRef.current = false;
      prevItemsLengthRef.current = items.length;
      return;
    }
    
    setItemIds((prev) => {
      if (prev.length === items.length) return prev;
      if (prev.length < items.length) {
        // Items were added externally
        const toAdd = items.length - prev.length;
        return [...prev, ...Array.from({ length: toAdd }, () => makeId())];
      }
      // Items were removed externally - trim from end
      return prev.slice(0, items.length);
    });
    
    prevItemsLengthRef.current = items.length;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items.length]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  // Activate adding mode when this column becomes active
  useEffect(() => {
    if (isActive) {
      setIsAddingNew(true);
    }
  }, [isActive]);

  useEffect(() => {
    if (isAddingNew && newInputRef.current) {
      newInputRef.current.focus();
    }
  }, [isAddingNew]);

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const oldIndex = itemIds.findIndex(id => id === active.id);
      const newIndex = itemIds.findIndex(id => id === over.id);
      
      if (oldIndex === -1 || newIndex === -1) return;
      
      const newItems = arrayMove(items, oldIndex, newIndex);
      const newIds = arrayMove(itemIds, oldIndex, newIndex);
      
      // Reorder highlights correctly: map old highlight indices to new positions
      let newHighlights: number[] = [];
      if (onUpdateHighlights && highlightedIndices.length > 0) {
        newHighlights = highlightedIndices.map(idx => {
          if (idx === oldIndex) return newIndex;
          if (oldIndex < newIndex) {
            // Item moved down: indices between shift up by 1
            if (idx > oldIndex && idx <= newIndex) return idx - 1;
          } else {
            // Item moved up: indices between shift down by 1
            if (idx >= newIndex && idx < oldIndex) return idx + 1;
          }
          return idx;
        });
      }
      
      // Update both items and highlights in a single batch
      isInternalChangeRef.current = true;
      setItemIds(newIds);
      
      // Use combined update to prevent race conditions
      if (onUpdateBoth && highlightedIndices.length > 0) {
        onUpdateBoth(newItems, newHighlights);
      } else {
        onUpdate(newItems);
        if (onUpdateHighlights && highlightedIndices.length > 0) {
          onUpdateHighlights(newHighlights);
        }
      }
    }
  };

  const handleAddItem = (continueAdding: boolean = false) => {
    if (newItemValue.trim()) {
      isInternalChangeRef.current = true;
      setItemIds((prev) => [...prev, makeId()]);
      onUpdate([...items, newItemValue.trim().toUpperCase()]);
      setNewItemValue("");
      if (!continueAdding) {
        setIsAddingNew(false);
      }
    } else {
      setIsAddingNew(false);
    }
  };

  const handleNewItemKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      // Enter: salva e continua adicionando na mesma coluna
      handleAddItem(true);
      onEnterPress?.();
    } else if (e.key === 'Tab') {
      e.preventDefault();
      // Tab: salva e move para próxima coluna
      handleAddItem(false);
      onTabPress?.();
    } else if (e.key === 'Escape') {
      setIsAddingNew(false);
      setNewItemValue("");
    }
  };

  const handleItemKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      // Enter pressed on existing item - start adding new
      setIsAddingNew(true);
    } else if (e.key === 'Tab') {
      // Tab pressed - move to next column
      onTabPress?.();
    }
  };

  const toggleHighlight = (index: number) => {
    if (!onUpdateHighlights) return;
    const isHighlighted = highlightedIndices.includes(index);
    if (isHighlighted) {
      onUpdateHighlights(highlightedIndices.filter(i => i !== index));
    } else {
      onUpdateHighlights([...highlightedIndices, index]);
    }
  };

  const displayItems = maxCollapsedItems && !alwaysShowAll ? items.slice(0, maxCollapsedItems) : items;
  const hiddenCount = maxCollapsedItems && !alwaysShowAll ? Math.max(0, items.length - maxCollapsedItems) : 0;

  return (
    <div className={cn("rounded-md p-1.5", colorClass)}>
      {label && (
        <div className="flex items-center justify-between mb-1">
          <div className="flex items-center gap-1.5">
            {icon}
            <span className="text-[10px] font-semibold text-muted-foreground tracking-wide uppercase">{label}</span>
            {items.length > 0 && (
              <Badge variant="secondary" className="h-3.5 px-1 text-[9px] font-medium">{items.length}</Badge>
            )}
          </div>
          <Button
            size="icon"
            variant="ghost"
            className={cn("h-4 w-4", iconColorClass)}
            onClick={(e) => {
              e.stopPropagation();
              setIsAddingNew(true);
            }}
          >
            <Plus className="h-3 w-3" />
          </Button>
        </div>
      )}
      
      <div className="space-y-0.5">
        {items.length > 0 ? (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={itemIds.slice(0, displayItems.length)} strategy={verticalListSortingStrategy}>
              {displayItems.map((item, displayIdx) => {
                // displayIdx is the index in displayItems, which may be limited
                // For all operations, we need the real index in the full items array
                const realIdx = displayIdx; // Since displayItems = items.slice(0, maxCollapsedItems), displayIdx === realIdx for displayed items
                
                return (
                  <SortableItem
                    key={itemIds[realIdx]}
                    id={itemIds[realIdx]}
                    index={realIdx}
                    value={item}
                    onEdit={(newValue) => {
                      const newItems = [...items];
                      newItems[realIdx] = newValue;
                      onUpdate(newItems);
                    }}
                    onDelete={() => {
                      isInternalChangeRef.current = true;
                      setItemIds((prev) => prev.filter((_, i) => i !== realIdx));
                      const newItems = items.filter((_, i) => i !== realIdx);
                      const newHighlights = highlightedIndices
                        .filter(i => i !== realIdx)
                        .map(i => i > realIdx ? i - 1 : i);
                      
                      // Use combined update to prevent race conditions
                      if (onUpdateBoth) {
                        onUpdateBoth(newItems, newHighlights);
                      } else {
                        onUpdate(newItems);
                        if (onUpdateHighlights) {
                          onUpdateHighlights(newHighlights);
                        }
                      }
                    }}
                    showDragHandle={showNumbers}
                    isHighlighted={highlightedIndices.includes(realIdx)}
                    onToggleHighlight={onUpdateHighlights ? () => toggleHighlight(realIdx) : undefined}
                    onKeyDown={handleItemKeyDown}
                    highlightColorVariant={highlightColorVariant}
                  />
                );
              })}
            </SortableContext>
          </DndContext>
        ) : !isAddingNew ? (
          <span 
            className="text-[11px] text-muted-foreground/50 cursor-pointer hover:text-muted-foreground italic pl-0.5"
            onClick={() => setIsAddingNew(true)}
          >
            {placeholder}
          </span>
        ) : null}
        
        {hiddenCount > 0 && (
          <span className="text-[10px] text-muted-foreground pl-5 italic">+{hiddenCount} mais</span>
        )}
        
        {isAddingNew && (
          <div className="flex items-start gap-1 mt-1 pt-1 border-t border-border/30">
            <textarea
              ref={newInputRef}
              value={newItemValue}
              onChange={(e) => {
                setNewItemValue(e.target.value.toUpperCase());
                const el = e.currentTarget;
                el.style.height = 'auto';
                el.style.height = `${el.scrollHeight}px`;
              }}
              placeholder="NOVO ITEM..."
              rows={1}
              className="flex-1 min-w-0 w-full text-[12px] leading-snug bg-background border border-primary/40 rounded px-2 py-1 outline-none uppercase font-medium tracking-tight resize-none shadow-sm focus:border-primary focus:ring-2 focus:ring-primary/20 overflow-hidden whitespace-pre-wrap break-words placeholder:font-normal placeholder:text-muted-foreground/50"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleAddItem(true);
                  onEnterPress?.();
                } else if (e.key === 'Tab') {
                  e.preventDefault();
                  handleAddItem(false);
                  onTabPress?.();
                } else if (e.key === 'Escape') {
                  setIsAddingNew(false);
                  setNewItemValue("");
                }
              }}
              onBlur={() => handleAddItem(false)}
            />
            <Button size="icon" variant="ghost" className="h-5 w-5" onClick={() => handleAddItem(false)}>
              <Check className="h-3 w-3 text-green-600" />
            </Button>
            <Button 
              size="icon" 
              variant="ghost" 
              className="h-5 w-5" 
              onClick={() => {
                setIsAddingNew(false);
                setNewItemValue("");
              }}
            >
              <X className="h-3 w-3 text-destructive" />
            </Button>
          </div>
        )}
        
        {!label && !isAddingNew && items.length > 0 && (
          <Button
            size="sm"
            variant="ghost"
            className={cn("h-5 text-[10px] p-0 mt-1.5", iconColorClass)}
            onClick={(e) => {
              e.stopPropagation();
              setIsAddingNew(true);
            }}
          >
            <Plus className="h-3 w-3 mr-0.5" /> Adicionar
          </Button>
        )}
      </div>
    </div>
  );
}

// Single value inline editable field
interface InlineEditableFieldProps {
  value: string;
  onUpdate: (value: string) => void;
  placeholder?: string;
  className?: string;
}

function InlineEditableField({ value, onUpdate, placeholder = "-", className }: InlineEditableFieldProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [localValue, setLocalValue] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isEditing]);

  useEffect(() => {
    setLocalValue(value);
  }, [value]);

  const handleSave = () => {
    onUpdate(localValue.toUpperCase());
    setIsEditing(false);
  };

  if (isEditing) {
    return (
      <input
        ref={inputRef}
        type="text"
        value={localValue}
        onChange={(e) => setLocalValue(e.target.value.toUpperCase())}
        className={cn("bg-background border border-primary/30 rounded px-1.5 py-0.5 outline-none text-sm w-full uppercase", className)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') handleSave();
          if (e.key === 'Escape') setIsEditing(false);
        }}
        onBlur={handleSave}
      />
    );
  }

  return (
    <span 
      className={cn("cursor-pointer hover:text-primary transition-colors", className)}
      onClick={(e) => {
        e.stopPropagation();
        setIsEditing(true);
      }}
    >
      {value || <span className="text-muted-foreground/50">{placeholder}</span>}
    </span>
  );
}

// Collapsible inline editable textarea for longer text - optimized for space
interface InlineEditableTextareaProps {
  value: string;
  onUpdate: (value: string) => void;
  placeholder?: string;
}

function InlineEditableTextarea({ value, onUpdate, placeholder = "-" }: InlineEditableTextareaProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [isTextExpanded, setIsTextExpanded] = useState(false);
  const [localValue, setLocalValue] = useState(value);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  // Check if content overflows the collapsed height
  const [hasOverflow, setHasOverflow] = useState(false);
  
  useEffect(() => {
    if (contentRef.current && !isEditing) {
      const element = contentRef.current;
      // Check if content height exceeds collapsed max height (48px = ~3 lines)
      setHasOverflow(element.scrollHeight > 48);
    }
  }, [value, isEditing]);

  useEffect(() => {
    if (isEditing && textareaRef.current) {
      textareaRef.current.focus();
      textareaRef.current.setSelectionRange(textareaRef.current.value.length, textareaRef.current.value.length);
    }
  }, [isEditing]);

  useEffect(() => {
    setLocalValue(value);
  }, [value]);

  const handleSave = () => {
    onUpdate(localValue.toUpperCase());
    setIsEditing(false);
  };

  if (isEditing) {
    return (
      <textarea
        ref={textareaRef}
        value={localValue}
        onChange={(e) => {
          setLocalValue(e.target.value.toUpperCase());
        }}
        className="w-full bg-background border border-primary/30 rounded px-2 py-1.5 outline-none text-xs uppercase min-h-[120px] max-h-[800px] resize-y overflow-auto"
        onKeyDown={(e) => {
          if (e.key === 'Escape') setIsEditing(false);
        }}
        onBlur={handleSave}
        onClick={(e) => e.stopPropagation()}
        style={{ resize: 'vertical' }}
      />
    );
  }

  return (
    <div className="relative">
      <div 
        ref={contentRef}
        className={cn(
          "cursor-pointer hover:text-primary transition-all duration-200 text-xs whitespace-pre-wrap overflow-hidden",
          !isTextExpanded && hasOverflow ? "max-h-[48px]" : "max-h-none"
        )}
        onClick={(e) => {
          e.stopPropagation();
          setIsEditing(true);
        }}
      >
        {value || <span className="text-muted-foreground/50 italic text-xs">{placeholder}</span>}
      </div>
      
      {/* Gradient fade when collapsed with overflow */}
      {hasOverflow && !isTextExpanded && !isEditing && (
        <div className="absolute bottom-5 left-0 right-0 h-4 bg-gradient-to-t from-muted/30 to-transparent pointer-events-none" />
      )}
      
      {/* Expand/Collapse button - only show if content overflows */}
      {hasOverflow && !isEditing && (
        <Button
          variant="ghost"
          size="sm"
          className="h-5 px-1.5 text-[10px] font-medium text-muted-foreground hover:text-primary mt-0.5"
          onClick={(e) => {
            e.stopPropagation();
            setIsTextExpanded(!isTextExpanded);
          }}
        >
          {isTextExpanded ? (
            <>
              <ChevronDown className="h-3 w-3 mr-0.5 rotate-180" />
              Retrair
            </>
          ) : (
            <>
              <ChevronDown className="h-3 w-3 mr-0.5" />
              Expandir
            </>
          )}
        </Button>
      )}
    </div>
  );
}

=======
>>>>>>> HAPMAP
export function UtiPatientCard({ 
  patient, 
  onUpdate, 
  onDelete,
  onPrintPatient,
  onRefetch,
  colorVariant = 'blue',
  forceCollapsed,
  allPatients = [],
  currentUtiUnit,
  vacantAction
}: UtiPatientCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const { toast } = useToast();
  const [isCollapsed, setIsCollapsed] = useState(true);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  
  // Movement dialog states
  const [movementType, setMovementType] = useState<"ALTA" | "ÓBITO" | "TRANSFERÊNCIA" | null>(null);
  const [isMovementDialogOpen, setIsMovementDialogOpen] = useState(false);
  const [isReallocationDialogOpen, setIsReallocationDialogOpen] = useState(false);

  // Derive current UTI unit from colorVariant if not provided
  const { currentDepartment: cardDepartment } = useDepartment();
  const isWard = isWardDepartment(cardDepartment);
  const { showField } = useFieldSettings();
  const show = (key: string) => showField(cardDepartment, key);
  const visibleMainColumns = ['diagnoses', 'medicalHistory', 'dailyConducts', 'pendencies'].filter(show).length;
  const derivedUtiUnit = currentUtiUnit || (colorVariant === 'blue' ? 'UTI 1' : 'UTI 2');
  const { namesHidden } = usePrivacy();
  const { role } = useAuth();
  const canMove = role === 'medico' || role === 'admin';
  const displayName = maskName(patient.name, namesHidden);
  const [reportDialogOpen, setReportDialogOpen] = useState(false);
  const [hemoOpen, setHemoOpen] = useState(false);
  const [sepsisOpen, setSepsisOpen] = useState(false);

  // Sync with forceCollapsed prop when it changes
  useEffect(() => {
    if (forceCollapsed !== undefined) {
      setIsCollapsed(forceCollapsed);
    }
  }, [forceCollapsed]);
  const [activeColumn, setActiveColumn] = useState<UtiColumn | null>(null);

  // SAFEGUARD C: Stabilize patient identity for async handlers so concurrent
  // realtime updates can't make handleMovementSuccess target a different bed.
  const patientIdRef = useRef(patient.id);
  const patientBedRef = useRef({ bedNumber: patient.bedNumber, sector: patient.sector });
  useEffect(() => {
    patientIdRef.current = patient.id;
    patientBedRef.current = { bedNumber: patient.bedNumber, sector: patient.sector };
  }, [patient.id, patient.bedNumber, patient.sector]);

  // Movement handlers
  const handleMovement = (type: "ALTA" | "ÓBITO" | "TRANSFERÊNCIA") => {
    setMovementType(type);
    setIsMovementDialogOpen(true);
  };

  const handleMovementSuccess = async () => {
    // Clear patient data after discharge/death/transfer (but keep the bed slot)
    // Mark the bed as vacant after movement.
    // Use the stable refs to guarantee we vacate the bed the user acted on,
    // not whatever the latest realtime snapshot mutated `patient` into.
    const emptyPatient: Patient = {
      ...patient,
      id: patientIdRef.current,
      bedNumber: patientBedRef.current.bedNumber,
      sector: patientBedRef.current.sector,
      name: "",
      age: "",
      // Dados pessoais do paciente anterior não podem passar para o próximo ocupante do leito
      birthDate: "",
      medicalRecordNumber: null,
      attendanceNumber: null,
      cpf: null,
      motherName: null,
      insuranceCompany: null,
      insurancePlan: null,
      insurancePlanType: null,
      insuranceCardNumber: null,
      insuranceDuration: null,
      diagnoses: [],
      medicalHistory: [],
      pendencies: [],
      relevantExams: [],
      schedule: [],
      admissionHistory: "",
      admissionDate: "",
      internmentNotes: null,
      internmentStatus: null,
      utiOriginSector: [],
      utiAdmissionDate: [],
      utiAdmissionReason: [],
      utiAllergies: [],
      utiDiet: [],
      utiCurrentStatus: [],
      utiDevices: [],
      utiSpecialties: [],
      utiCulturesAntibiotics: [],
      utiDailyConducts: [],
      utiDischargePrediction: [],
      highlightedDiagnoses: [],
      highlightedMedicalHistory: [],
      highlightedPendencies: [],
      highlightedConducts: [],
      medicalResponsibility: undefined,
      clinicalStatus: null,
      psmStatus: null,
      isVacant: true,
    };

    await onUpdate(emptyPatient);

    setIsMovementDialogOpen(false);
    setMovementType(null);
  };

  const handleReallocationSuccess = () => {
    setIsReallocationDialogOpen(false);
    onRefetch?.();
  };

  // Color schemes — paleta Esmeralda Prestige + identidade discreta por UTI
  const colorSchemes = {
    blue: {
<<<<<<< PASSOMED
      card: "bg-gradient-to-r from-primary/5 via-background to-background dark:from-primary/10 dark:via-card dark:to-card border-primary/15 dark:border-primary/25 border-l-[3px] border-l-primary/70 dark:border-l-primary-glow/70 hover:shadow-gold transition-shadow",
      bedBg: "bg-primary dark:bg-primary/10 border border-gold/60 dark:border-gold/80 shadow-sm dark:shadow-[0_0_0_1px_hsl(var(--gold)/0.25)]",
      bedText: "text-gold dark:text-[hsl(var(--gold))] font-extrabold tracking-wider dark:[text-shadow:0_0_8px_hsl(var(--gold)/0.45)]",
      col1: "bg-primary/5 dark:bg-primary/10 border-primary/15 dark:border-primary/25",
      col1Icon: "text-primary/70 dark:text-primary-glow/80",
      col2: "bg-primary/5 dark:bg-primary/10 border-primary/15 dark:border-primary/25",
      col2Icon: "text-primary/70 dark:text-primary-glow/80",
      col3: "bg-primary/5 dark:bg-primary/10 border-primary/15 dark:border-primary/25",
      col3Icon: "text-primary/70 dark:text-primary-glow/80",
      col4: "bg-primary/5 dark:bg-primary/10 border-primary/15 dark:border-primary/25",
      col4Icon: "text-primary/70 dark:text-primary-glow/80",
    },
    yellow: {
      card: "bg-gradient-to-r from-primary/5 via-background to-background dark:from-primary/10 dark:via-card dark:to-card border-primary/15 dark:border-primary/25 border-l-[3px] border-l-gold/80 dark:border-l-gold/80 hover:shadow-gold transition-shadow",
      bedBg: "bg-primary dark:bg-amber-950 border border-gold/70 dark:border-gold/85 shadow-sm dark:shadow-[0_0_0_1px_hsl(var(--gold)/0.3)]",
      bedText: "text-gold dark:text-[hsl(var(--gold))] font-extrabold tracking-wider dark:[text-shadow:0_0_8px_hsl(var(--gold)/0.5)]",
      col1: "bg-primary/5 dark:bg-primary/10 border-primary/15 dark:border-primary/25",
      col1Icon: "text-primary/70 dark:text-primary-glow/80",
      col2: "bg-primary/5 dark:bg-primary/10 border-primary/15 dark:border-primary/25",
      col2Icon: "text-primary/70 dark:text-primary-glow/80",
      col3: "bg-primary/5 dark:bg-primary/10 border-primary/15 dark:border-primary/25",
      col3Icon: "text-primary/70 dark:text-primary-glow/80",
      col4: "bg-primary/5 dark:bg-primary/10 border-primary/15 dark:border-primary/25",
      col4Icon: "text-primary/70 dark:text-primary-glow/80",
=======
      card: "bg-white dark:bg-slate-900/60 border-slate-200/80 dark:border-slate-700/60 border-l border-l-blue-500/60",
      bedBg: "bg-blue-50 dark:bg-blue-950/40 border-blue-200/70 dark:border-blue-800/40",
      bedText: "text-blue-700 dark:text-blue-300",
      col1: "bg-slate-50/80 dark:bg-slate-800/30 border-slate-200/70 dark:border-slate-700/40",
      col1Icon: "text-slate-500 dark:text-slate-400",
      col2: "bg-slate-50/80 dark:bg-slate-800/30 border-slate-200/70 dark:border-slate-700/40",
      col2Icon: "text-slate-500 dark:text-slate-400",
      col3: "bg-slate-50/80 dark:bg-slate-800/30 border-slate-200/70 dark:border-slate-700/40",
      col3Icon: "text-slate-500 dark:text-slate-400",
      col4: "bg-slate-50/80 dark:bg-slate-800/30 border-slate-200/70 dark:border-slate-700/40",
      col4Icon: "text-slate-500 dark:text-slate-400",
    },
    yellow: {
      card: "bg-white dark:bg-slate-900/60 border-slate-200/80 dark:border-slate-700/60 border-l border-l-slate-500/60",
      bedBg: "bg-slate-100 dark:bg-slate-800/50 border-slate-300/60 dark:border-slate-600/50",
      bedText: "text-slate-700 dark:text-slate-200",
      col1: "bg-slate-50/80 dark:bg-slate-800/30 border-slate-200/70 dark:border-slate-700/40",
      col1Icon: "text-slate-500 dark:text-slate-400",
      col2: "bg-slate-50/80 dark:bg-slate-800/30 border-slate-200/70 dark:border-slate-700/40",
      col2Icon: "text-slate-500 dark:text-slate-400",
      col3: "bg-slate-50/80 dark:bg-slate-800/30 border-slate-200/70 dark:border-slate-700/40",
      col3Icon: "text-slate-500 dark:text-slate-400",
      col4: "bg-slate-50/80 dark:bg-slate-800/30 border-slate-200/70 dark:border-slate-700/40",
      col4Icon: "text-slate-500 dark:text-slate-400",
>>>>>>> HAPMAP
    }
  };

  const colors = colorSchemes[colorVariant];
  const patientDataHover = colorVariant === 'yellow'
    ? "hover:bg-warning/[0.07] hover:border-warning/25"
    : "hover:bg-stable/[0.07] hover:border-stable/25";
  const patientDataDivider = colorVariant === 'yellow'
    ? "border-l-warning/25"
    : "border-l-stable/25";
  const patientSectionHover = colorVariant === 'yellow'
    ? "clinical-glass-section clinical-glass-warning"
    : "clinical-glass-section clinical-glass-stable";
  const columnHover = COLUMN_HOVER[colorVariant];
  const patientCardGlass = colorVariant === 'yellow'
    ? "clinical-glass-card clinical-glass-warning"
    : "clinical-glass-card clinical-glass-stable";

  const daysInUti = useMemo(() => calculateDaysInUti(patient.utiAdmissionDate), [patient.utiAdmissionDate]);

  const getFieldArray = (key: keyof Patient): string[] => {
    const value = patient[key];
    if (Array.isArray(value)) {
      return value.filter((v): v is string => typeof v === 'string');
    }
    if (typeof value === 'string' && value.includes('\n')) {
      return value.split('\n').filter(v => v.trim() !== '');
    }
    return value ? [value as string] : [];
  };

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: "Copiado", description: `${label} copiado.` });
    } catch { /* ignora */ }
  };

  const handleUpdateField = (key: keyof Patient, value: string | string[] | number[]) => {
    onUpdate({
      ...patient,
      [key]: value
    });
  };

  // Toggle bed vacancy status. Releasing a vacant bed always starts clean
  // (no birth date, admission dates or lists left from the previous patient).
  const handleToggleVacancy = (isVacant: boolean) => {
<<<<<<< PASSOMED
    // Liberar um leito vago sempre começa limpo (sem data de nascimento,
    // datas de admissão ou listas do paciente anterior).
=======
>>>>>>> HAPMAP
    if (!isVacant && patient.isVacant) {
      onUpdate(releaseBedForFilling(patient));
      return;
    }
    onUpdate({
      ...patient,
      isVacant
    });
  };

  // Combined update for items + highlights to prevent race conditions on delete/drag
  const handleUpdateBothFields = (
    itemsKey: keyof Patient, 
    items: string[], 
    highlightsKey: keyof Patient, 
    highlights: number[]
  ) => {
    onUpdate({
      ...patient,
      [itemsKey]: items,
      [highlightsKey]: highlights
    });
  };

  // Tab navigation between columns: diagnoses → antecedentes → condutas → pendencias
  const handleTabFromColumn = (column: UtiColumn) => {
    const columnOrder: UtiColumn[] = ['diagnoses', 'antecedentes', 'exames', 'condutas', 'pendencias'];
    const currentIndex = columnOrder.indexOf(column);
    const nextIndex = (currentIndex + 1) % columnOrder.length;
    setActiveColumn(columnOrder[nextIndex]);
  };

  // Field data
  const antecedentes = getFieldArray("medicalHistory");
  const pendencias = getFieldArray("pendencies");
  const previsaoAlta = getFieldArray("utiDischargePrediction");
  const condutasDia = getFieldArray("utiDailyConducts");
  const dispositivos = getFieldArray("utiDevices");
  const culturasAtb = getFieldArray("utiCulturesAntibiotics");
  const alergias = getFieldArray("utiAllergies");
  const dieta = getFieldArray("utiDiet");
  const diagnosticos = getFieldArray("diagnoses");
  const especialidades = getFieldArray("utiSpecialties");
  const exames = getFieldArray("relevantExams");
  const setorOrigem = getFieldArray("utiOriginSector");
  const motivoAdmissao = getFieldArray("utiAdmissionReason");

  // Count critical items for badge
  const criticalCount = dispositivos.length + culturasAtb.length + alergias.length;

  // Ações do paciente: renderizadas na coluna lateral (tablet/computador)
  // e no canto da linha do paciente (celular).
  const actionControls = (
    <>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setIsEditDialogOpen(true)}
                className="h-6 w-6 text-muted-foreground hover:text-primary"
                title="Edição avançada"
              >
                <Edit className="h-3 w-3" />
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-6 w-6 text-muted-foreground hover:text-foreground">
                    <MoreVertical className="h-3 w-3" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="bg-popover border shadow-lg z-50 w-48">
                  {/* Print option */}
                  {onPrintPatient && (
                    <DropdownMenuItem onClick={() => onPrintPatient(patient.id)}>
                      <Printer className="h-4 w-4 mr-2" />
                      Imprimir Caso
                    </DropdownMenuItem>
                  )}
                  {patient.name && (
                    <DropdownMenuItem onClick={() => setReportDialogOpen(true)}>
                      <FileEdit className="h-4 w-4 mr-2 text-primary" />
                      Emitir Relatório
                    </DropdownMenuItem>
                  )}
                  {patient.name && (
                    <DropdownMenuItem onClick={() => setHemoOpen(true)}>
                      <Droplet className="h-4 w-4 mr-2 text-critical" />
                      Solicitar Hemocomponentes
                    </DropdownMenuItem>
                  )}
                  {patient.name && (
                    <DropdownMenuItem onClick={() => setSepsisOpen(true)}>
                      <Activity className="h-4 w-4 mr-2 text-critical" />
                      Abrir Protocolo Sepse
                    </DropdownMenuItem>
                  )}

                  {/* Mark as vacant - always visible for occupied beds */}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => handleToggleVacancy(true)}>
                    <DoorOpen className="h-4 w-4 mr-2 text-muted-foreground" />
                    Marcar como Vago
                  </DropdownMenuItem>
                  
                  {/* Only show movement options if patient has data */}
                  {patient.name && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuLabel className="text-xs text-muted-foreground">Realocação</DropdownMenuLabel>
                      
                      <DropdownMenuItem onClick={() => setIsReallocationDialogOpen(true)}>
                        <BedDouble className="h-4 w-4 mr-2 text-blue-500" />
                        Realocar Leito/UTI
                      </DropdownMenuItem>
                      
                      {canMove && (
                        <>
                          <DropdownMenuSeparator />
                          <DropdownMenuLabel className="text-xs text-muted-foreground">Movimentações</DropdownMenuLabel>

                          <DropdownMenuItem onClick={() => handleMovement("ALTA")}>
                            <TrendingUp className="h-4 w-4 mr-2 text-green-500" />
                            Alta
                          </DropdownMenuItem>

                          <DropdownMenuItem onClick={() => handleMovement("TRANSFERÊNCIA")}>
                            <ArrowLeftRight className="h-4 w-4 mr-2 text-blue-500" />
                            Transferência
                          </DropdownMenuItem>

                          <DropdownMenuItem onClick={() => handleMovement("ÓBITO")}>
                            <Skull className="h-4 w-4 mr-2 text-red-500" />
                            Óbito
                          </DropdownMenuItem>
                        </>
                      )}
                    </>
                  )}
                  
                </DropdownMenuContent>
              </DropdownMenu>
              <CollapsibleTrigger asChild>
                <Button 
                  variant="ghost" 
                  size="icon"
                  className="h-6 w-6 text-muted-foreground hover:text-foreground"
                >
                  <ChevronDown className={cn("h-4 w-4 transition-transform", isExpanded && "rotate-180")} />
                </Button>
              </CollapsibleTrigger>
    </>
  );

  return (
    <>
      <div 
        className={cn("border rounded-lg shadow-md overflow-hidden hover:shadow-lg transition-all duration-200", colors.card, patientCardGlass)}
        data-patient-id={patient.id}
        onPointerMove={updateClinicalGlassPointer}
        onPointerLeave={resetClinicalGlassPointer}
      >
        {/* VACANT BED VIEW */}
        {patient.isVacant ? (
          <div className="flex items-center justify-between p-2 md:p-3">
            <div className="flex items-center gap-2">
              {/* Bed Number */}
              <div className={cn("shrink-0 px-1.5 py-0.5 rounded border", colors.bedBg)}>
                <span className={cn("text-xs font-bold", colors.bedText)}>{patient.bedNumber}</span>
              </div>
              {/* Vacant Message */}
              <div className="flex items-center gap-2 text-muted-foreground">
                <DoorOpen className="h-4 w-4" />
                <span className="text-sm font-medium italic">Leito Vago</span>
              </div>
            </div>
            {/* Actions for vacant bed */}
            <div className="flex flex-wrap items-center justify-end gap-1">
              {vacantAction}
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleToggleVacancy(false)}
                className={cn(
                  "h-7 text-xs gap-1.5",
                  colorVariant === 'blue'
                    ? "border-primary/40 text-primary dark:text-primary-glow hover:bg-primary/10 dark:hover:bg-primary/20"
                    : "border-gold/40 text-primary dark:text-primary-glow hover:bg-gold/10 dark:hover:bg-gold/15"
                )}
              >
                <UserPlus className="h-3.5 w-3.5" />
                Liberar para Preenchimento
              </Button>
            </div>
          </div>
        ) : (
          /* OCCUPIED BED VIEW - Normal card */
          <Collapsible open={isExpanded} onOpenChange={setIsExpanded}>
          {/* Header - Collapsed View - FULLY EDITABLE */}
          <div className="flex items-stretch">
            {/* Main Content - Collapsed View */}
            <div className="flex-1 p-1.5 md:p-1.5 space-y-1.5 md:space-y-1 min-w-0">
              {/* Row 1: Identification Header - Mobile optimized */}
              <div className={cn(
                "flex flex-wrap items-center gap-1 md:gap-1.5 border-l rounded-r pl-1.5",
                patientDataDivider
              )}>
                {/* Collapse/Expand Toggle Button */}
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setIsCollapsed(!isCollapsed)}
                  className="shrink-0 h-5 w-5 p-0 text-muted-foreground hover:text-foreground transition-colors"
                  title={isCollapsed ? "Expandir subseções" : "Retrair subseções"}
                >
                  {isCollapsed ? (
                    <ChevronRight className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </Button>
                
                {/* Bed Number - Compact */}
                <div className={cn("shrink-0 px-1.5 py-0.5 rounded border", colors.bedBg)}>
                  <span className={cn("text-xs font-bold w-8 md:w-10 text-center inline-block", colors.bedText)}>
                    {patient.bedNumber}
                  </span>
                </div>
                
                {/* Patient Name + Birth Date + Age - Flexible grow */}
                <div className="flex-1 max-md:basis-full max-md:order-1 flex items-baseline gap-x-2 gap-y-0.5 md:gap-3 min-w-0 flex-wrap">
                  {namesHidden ? (
                    <span className="text-xs md:text-sm font-semibold break-words basis-full md:basis-auto tracking-widest opacity-70">{displayName}</span>
                  ) : (
                    <InlineEditableField
                      value={patient.name}
                      onUpdate={(v) => handleUpdateField("name", v)}
                      placeholder="NOME DO PACIENTE"
                      className="text-xs md:text-sm font-semibold break-words basis-full md:basis-auto"
                    colorVariant={colorVariant}
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => setInfoOpen(true)}
                    className="shrink-0 -ml-1 h-5 w-5 inline-flex items-center justify-center rounded text-muted-foreground/70 hover:text-primary hover:bg-primary/10 transition-colors print:hidden"
                    title="Ver informações administrativas"
                  >
                    <Info className="h-3 w-3" />
                  </button>
                  {/* Birth date (DN) */}
                  <div className="shrink-0 flex items-center gap-1 text-[10px] md:text-xs text-muted-foreground">
                    <span className="font-semibold opacity-70">DN:</span>
                    <InlineEditableField
                      value={patient.birthDate || ""}
                      onUpdate={(v) => handleUpdateField("birthDate", v)}
                      placeholder="DD/MM/AAAA"
                      className="w-[78px] text-center"
                    colorVariant={colorVariant}
                    />
                  </div>
                  {/* Age - auto-calculated when birthDate exists */}
                  <div className="shrink-0 flex items-center gap-1 text-[10px] md:text-xs text-muted-foreground">
                    {patient.birthDate ? (
                      (() => {
                        const detailed = calculateDetailedAge(patient.birthDate);
                        const formatted = formatDetailedAge(detailed);
                        return formatted ? (
                          <span className="font-semibold tabular-nums">{formatted}</span>
                        ) : (
                          <span className="opacity-50">—</span>
                        );
                      })()
                    ) : (
                      <>
                        <InlineEditableField
                          value={String(patient.age || "").replace(/\s*anos?\s*$/i, "")}
                          onUpdate={(v) => handleUpdateField("age", v)}
                          placeholder="IDADE"
                          className="w-8 text-center"
                        colorVariant={colorVariant}
                        />
                        {patient.age && <span>anos</span>}
                      </>
                    )}
                  </div>
                  {/* PRONT. / ATEND. — logo após a idade */}
                  <AdminIdentifiers patient={patient} onCopy={copyText} />
                </div>
                {/* Ações (celular): no canto da linha do paciente */}
                <div className="md:hidden ml-auto flex items-center gap-0.5 shrink-0 print:hidden">
                  {actionControls}
                </div>

                {/* Mobile: Chips wrap to second line */}
                <div className="max-md:order-2 flex items-center gap-1 flex-wrap md:flex-nowrap w-full md:w-auto mt-0.5 md:mt-0">
                  {/* Clinical Status indicator removido a pedido do usuário */}


                  {/* Days in UTI - Fixed width for consistent alignment */}
                  <div className={cn(
                    "shrink-0 flex items-center justify-center gap-1 w-[70px] md:w-[80px] px-2 py-0.5 rounded-md border",
                    daysInUti > 4
                      ? "bg-red-50 dark:bg-red-950/30 border-red-300/60 dark:border-red-700/50"
                      : colorVariant === 'yellow'
                        ? "bg-primary/5 dark:bg-primary/10 border-gold/40 dark:border-gold/40"
                        : "bg-primary/5 dark:bg-primary/10 border-primary/30 dark:border-primary/40"
                  )}>
                    <span className={cn(
                      "text-[9px] font-bold",
                      daysInUti > 4
                        ? "text-red-700 dark:text-red-300"
                        : colorVariant === 'yellow'
                          ? "text-primary dark:text-primary-glow"
                          : "text-primary dark:text-primary-glow"
                    )}>
                      DIH:
                    </span>
                    <span className={cn(
                      "text-xs font-bold min-w-[20px] text-center",
                      daysInUti > 4
                        ? "text-red-700 dark:text-red-300"
                        : colorVariant === 'yellow'
                          ? "text-primary dark:text-primary-glow"
                          : "text-primary dark:text-primary-glow"
                    )}>
                      {daysInUti}
                    </span>
                    {daysInUti > 4 ? (
                      <span title="Longa permanência">
                        <AlertTriangle className="h-3 w-3 text-red-600 dark:text-red-400" />
                      </span>
                    ) : (
                      <span className="w-3" /> 
                    )}
                  </div>

                  {/* UTI Admission Date */}
<<<<<<< PASSOMED
                  <div className="hidden md:flex shrink-0 items-center gap-1 text-muted-foreground bg-muted/50 px-1.5 py-0.5 rounded">
                    <span className="text-[9px]">{isWard ? "Admissão:" : "Admissão UTI:"}</span>
=======
                  <div className={cn("flex shrink-0 items-center gap-1 text-muted-foreground bg-muted/50 px-1.5 py-0.5 rounded border border-transparent transition-colors", patientDataHover)}>
                    <span className="text-[9px]">Admissão UTI:</span>
>>>>>>> HAPMAP
                    <InlineEditableField
                      value={patient.utiAdmissionDate?.[0] || ""}
                      onUpdate={(v) => handleUpdateField("utiAdmissionDate", v ? [v] : [])}
                      placeholder="DD/MM/AAAA"
                      className="text-[10px] font-medium w-20"
                    colorVariant={colorVariant}
                    />
                  </div>

                  {/* Discharge Prediction */}
<<<<<<< PASSOMED
                  <div className={cn(show("dischargePrediction") ? "hidden md:flex" : "hidden", "shrink-0 items-center gap-1 text-muted-foreground bg-muted/50 px-1.5 py-0.5 rounded")}>
=======
                  <div className={cn("flex shrink-0 items-center gap-1 text-muted-foreground bg-muted/50 px-1.5 py-0.5 rounded border border-transparent transition-colors", patientDataHover)}>
>>>>>>> HAPMAP
                    <span className="text-[9px]">Previsão de Alta:</span>
                    <InlineEditableField
                      value={previsaoAlta[0] || ""}
                      onUpdate={(v) => handleUpdateField("utiDischargePrediction", v ? [v] : [])}
                      placeholder="DD/MM/AAAA"
                      className="text-[10px] font-medium w-20"
                    colorVariant={colorVariant}
                    />
                  </div>

                  {/* Critical badge - Only alert when needed */}
                  {criticalCount > 0 && (
                    <Badge variant="destructive" className="shrink-0 h-4 gap-0.5 text-[8px] md:text-[9px] px-1">
                      <AlertTriangle className="h-2 w-2" />
                      {criticalCount}
                    </Badge>
                  )}
                </div>
              </div>

<<<<<<< PASSOMED
              {/* Row 2: 4 columns on desktop, 2x2 grid on mobile - Collapsible */}
              {!isCollapsed && (
                <div className={cn("grid grid-cols-2 gap-1 md:gap-1.5 animate-in fade-in slide-in-from-top-1 duration-200", MAIN_COLUMN_GRID[visibleMainColumns] ?? "md:grid-cols-4")}>
                  <div className={cn("rounded-lg p-1 md:p-1.5 shadow-sm border backdrop-blur-sm hover:shadow-md transition-shadow", colors.col1, !show("diagnoses") && "hidden")}>
=======
              {/* Row 2: 5 columns on desktop (Hipóteses · Antecedentes · Exames · Plano · Pendências), 2 per row on mobile */}
              <SmoothCollapse open={!isCollapsed} className="!mt-0">
                <div className="grid grid-cols-1 md:grid-cols-[1.15fr_1fr_1fr_1.15fr_1.5fr] gap-y-0 pt-1">
                  <div className={cn(COLUMN_CELL, columnHover)}>
>>>>>>> HAPMAP
                    <InlineEditableArray
                      items={diagnosticos}
                      onUpdate={(items) => handleUpdateField("diagnoses", items)}
                      label="Hipóteses / Diagnósticos"
                      icon={<Stethoscope className={cn("h-2.5 w-2.5", colors.col1Icon)} />}
                      iconColorClass={colors.col1Icon}
                      alwaysShowAll
                      compact
                      highlightedIndices={patient.highlightedDiagnoses || []}
                      onUpdateHighlights={(indices) => handleUpdateField("highlightedDiagnoses", indices)}
                      onUpdateBoth={(items, highlights) => handleUpdateBothFields("diagnoses", items, "highlightedDiagnoses", highlights)}
                      fieldId="diagnoses"
                      isActive={activeColumn === 'diagnoses'}
                      onTabPress={() => handleTabFromColumn('diagnoses')}
                      onEnterPress={() => setActiveColumn('diagnoses')}
                      highlightColorVariant={colorVariant}
                    />
                  </div>
<<<<<<< PASSOMED
                  <div className={cn("rounded-lg p-1 md:p-1.5 shadow-sm border backdrop-blur-sm hover:shadow-md transition-shadow", colors.col2, !show("medicalHistory") && "hidden")}>
=======
                  <div className={cn(COLUMN_CELL, columnHover)}>
>>>>>>> HAPMAP
                    <InlineEditableArray
                      items={antecedentes}
                      onUpdate={(items) => handleUpdateField("medicalHistory", items)}
                      label="Antecedentes / Comorbidades"
                      icon={<Activity className={cn("h-2.5 w-2.5", colors.col2Icon)} />}
                      iconColorClass={colors.col2Icon}
                      alwaysShowAll
                      compact
                      highlightedIndices={patient.highlightedMedicalHistory || []}
                      onUpdateHighlights={(indices) => handleUpdateField("highlightedMedicalHistory", indices)}
                      onUpdateBoth={(items, highlights) => handleUpdateBothFields("medicalHistory", items, "highlightedMedicalHistory", highlights)}
                      fieldId="antecedentes"
                      isActive={activeColumn === 'antecedentes'}
                      onTabPress={() => handleTabFromColumn('antecedentes')}
                      onEnterPress={() => setActiveColumn('antecedentes')}
                      highlightColorVariant={colorVariant}
                    />
                  </div>
<<<<<<< PASSOMED
                  <div className={cn("rounded-lg p-1 md:p-1.5 shadow-sm border backdrop-blur-sm hover:shadow-md transition-shadow", colors.col3, !show("dailyConducts") && "hidden")}>
=======
                  <div className={cn(COLUMN_CELL, columnHover)}>
                    <InlineEditableArray
                      items={exames}
                      onUpdate={(items) => handleUpdateField("relevantExams", items)}
                      label="Exames"
                      icon={<FlaskConical className={cn("h-2.5 w-2.5", colors.col2Icon)} />}
                      iconColorClass={colors.col2Icon}
                      alwaysShowAll
                      compact
                      fieldId="exames"
                      isActive={activeColumn === 'exames'}
                      onTabPress={() => handleTabFromColumn('exames')}
                      onEnterPress={() => setActiveColumn('exames')}
                      highlightColorVariant={colorVariant}
                    />
                  </div>
                  <div className={cn(COLUMN_CELL, columnHover)}>
>>>>>>> HAPMAP
                    <InlineEditableArray
                      items={condutasDia}
                      onUpdate={(items) => handleUpdateField("utiDailyConducts", items)}
                      label="Plano Terapêutico"
                      icon={<FileText className={cn("h-2.5 w-2.5", colors.col3Icon)} />}
                      iconColorClass={colors.col3Icon}
                      alwaysShowAll
                      compact
                      highlightedIndices={patient.highlightedConducts || []}
                      onUpdateHighlights={(indices) => handleUpdateField("highlightedConducts", indices)}
                      onUpdateBoth={(items, highlights) => handleUpdateBothFields("utiDailyConducts", items, "highlightedConducts", highlights)}
                      fieldId="condutas"
                      isActive={activeColumn === 'condutas'}
                      onTabPress={() => handleTabFromColumn('condutas')}
                      onEnterPress={() => setActiveColumn('condutas')}
                      highlightColorVariant={colorVariant}
                    />
                  </div>
<<<<<<< PASSOMED
                  <div className={cn("rounded-lg p-1 md:p-1.5 shadow-sm border backdrop-blur-sm hover:shadow-md transition-all", colors.col4, !show("pendencies") && "hidden")}>
=======
                  <div className={cn(COLUMN_CELL, columnHover)}>
>>>>>>> HAPMAP
                    <InlineEditableArray
                      items={pendencias}
                      onUpdate={(items) => handleUpdateField("pendencies", items)}
                      label="Programações / Pendências"
                      icon={<ClipboardList className={cn("h-2.5 w-2.5", colors.col4Icon)} />}
                      iconColorClass={colors.col4Icon}
                      alwaysShowAll
                      compact
                      highlightedIndices={patient.highlightedPendencies || []}
                      onUpdateHighlights={(indices) => handleUpdateField("highlightedPendencies", indices)}
                      onUpdateBoth={(items, highlights) => handleUpdateBothFields("pendencies", items, "highlightedPendencies", highlights)}
                      fieldId="pendencias"
                      isActive={activeColumn === 'pendencias'}
                      onTabPress={() => handleTabFromColumn('pendencias')}
                      onEnterPress={() => setActiveColumn('pendencias')}
                      highlightColorVariant={colorVariant}
                    />
                  </div>
                </div>
              </SmoothCollapse>
            </div>

            {/* Ações (tablet/computador) */}
            <div className={cn(
              "hidden md:flex items-center justify-center gap-0.5 px-1 py-1 border-l border-border/30 bg-muted/20 transition-all",
              isCollapsed ? "flex-row" : "flex-col"
            )}>
<<<<<<< PASSOMED
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setIsEditDialogOpen(true)}
                className="h-6 w-6 text-muted-foreground hover:text-primary"
                title="Edição avançada"
              >
                <Edit className="h-3 w-3" />
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-6 w-6 text-muted-foreground hover:text-foreground">
                    <MoreVertical className="h-3 w-3" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="bg-popover border shadow-lg z-50 w-48">
                  {/* Print option */}
                  {onPrintPatient && (
                    <DropdownMenuItem onClick={() => onPrintPatient(patient.id)}>
                      <Printer className="h-4 w-4 mr-2" />
                      Imprimir Caso
                    </DropdownMenuItem>
                  )}

                  {/* Mark as vacant - always visible for occupied beds */}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => handleToggleVacancy(true)}>
                    <DoorOpen className="h-4 w-4 mr-2 text-muted-foreground" />
                    Marcar como Vago
                  </DropdownMenuItem>
                  
                  {/* Only show movement options if patient has data */}
                  {patient.name && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuLabel className="text-xs text-muted-foreground">Realocação</DropdownMenuLabel>
                      
                      <DropdownMenuItem onClick={() => setIsReallocationDialogOpen(true)}>
                        <BedDouble className="h-4 w-4 mr-2 text-primary" />
                        {isWard ? "Realocar Leito/Enfermaria" : "Realocar Leito/UTI"}
                      </DropdownMenuItem>
                      
                      <DropdownMenuSeparator />
                      <DropdownMenuLabel className="text-xs text-muted-foreground">Movimentações</DropdownMenuLabel>
                      
                      <DropdownMenuItem onClick={() => handleMovement("ALTA")}>
                        <TrendingUp className="h-4 w-4 mr-2 text-green-500" />
                        Alta
                      </DropdownMenuItem>
                      
                      <DropdownMenuItem onClick={() => handleMovement("TRANSFERÊNCIA")}>
                        <ArrowLeftRight className="h-4 w-4 mr-2 text-primary" />
                        Transferência
                      </DropdownMenuItem>
                      
                      <DropdownMenuItem onClick={() => handleMovement("ÓBITO")}>
                        <Skull className="h-4 w-4 mr-2 text-red-500" />
                        Óbito
                      </DropdownMenuItem>
                    </>
                  )}
                  
                </DropdownMenuContent>
              </DropdownMenu>
              <CollapsibleTrigger asChild>
                <Button 
                  variant="ghost" 
                  size="icon"
                  className="h-6 w-6 text-muted-foreground hover:text-foreground"
                >
                  <ChevronDown className={cn("h-4 w-4 transition-transform", isExpanded && "rotate-180")} />
                </Button>
              </CollapsibleTrigger>
=======
              {actionControls}
>>>>>>> HAPMAP
            </div>
          </div>

          {/* Expanded Content - Complete UTI fields */}
          <CollapsibleContent className={COLLAPSIBLE_CONTENT_MOTION}>
            <div className="border-t border-border/30 p-3 space-y-3 bg-muted/5">
              
              {/* MOTIVO DE ADMISSÃO | ANAMNESE | EVOLUÇÕES RELEVANTES */}
              <div className="bg-muted/50 border border-border/50 rounded-md p-2 space-y-1">
                <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide block">
                  MOTIVO DE ADMISSÃO | ANAMNESE | EVOLUÇÕES RELEVANTES
                </span>
                <RichTextEditor
                  value={patient.admissionHistory || ""}
                  onUpdate={(v) => handleUpdateField("admissionHistory", v)}
                  placeholder="Clique para adicionar"
                />
              </div>

              {/* Patient safety items */}
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2">
                <InlineEditableArray
                  items={dispositivos}
                  onUpdate={(items) => handleUpdateField("utiDevices", items)}
                  label="DISPOSITIVOS"
                  colorClass={cn("bg-muted/50 border border-border/50", !show("devices") && "hidden")}
                  alwaysShowAll
                />
                <InlineEditableArray
                  items={alergias}
                  onUpdate={(items) => handleUpdateField("utiAllergies", items)}
                  label="ALERGIAS"
                  colorClass={cn("bg-muted/50 border border-border/50", !show("allergies") && "hidden")}
                  alwaysShowAll
                />
                <InlineEditableArray
                  items={culturasAtb}
                  onUpdate={(items) => handleUpdateField("utiCulturesAntibiotics", items)}
                  label="CULTURAS / ATB"
                  colorClass={cn("bg-muted/50 border border-border/50", !show("cultures") && "hidden")}
                  alwaysShowAll
                />
                <InlineEditableArray
                  items={dieta}
                  onUpdate={(items) => handleUpdateField("utiDiet", items)}
                  label="DIETA"
                  colorClass={cn("bg-muted/50 border border-border/50", !show("diet") && "hidden")}
                  alwaysShowAll
                />
              </div>

              {/* 🔵 CLÍNICO - Clinical evolution */}
              <div className="space-y-2">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                  <InlineEditableArray
<<<<<<< PASSOMED
                    items={setorOrigem}
                    onUpdate={(items) => handleUpdateField("utiOriginSector", items)}
                    label="SETOR DE ORIGEM"
                    colorClass={cn("bg-muted/50 border border-border/50", !show("originSector") && "hidden")}
=======
                    items={dispositivos}
                    onUpdate={(items) => handleUpdateField("utiDevices", items)}
                    label="DISPOSITIVOS"
                    colorClass="bg-red-50/50 dark:bg-red-900/10 border border-red-200/30 dark:border-red-800/20"
                    alwaysShowAll
                    highlightColorVariant={colorVariant}
                  />
                  <InlineEditableArray
                    items={alergias}
                    onUpdate={(items) => handleUpdateField("utiAllergies", items)}
                    label="ALERGIAS"
                    colorClass="bg-red-50/50 dark:bg-red-900/10 border border-red-200/30 dark:border-red-800/20"
                    alwaysShowAll
                    highlightColorVariant={colorVariant}
                  />
                  <InlineEditableArray
                    items={culturasAtb}
                    onUpdate={(items) => handleUpdateField("utiCulturesAntibiotics", items)}
                    label="CULTURAS / ATB"
                    icon={<Pill className="h-3 w-3 text-red-400" />}
                    colorClass="bg-red-50/50 dark:bg-red-900/10 border border-red-200/30 dark:border-red-800/20"
>>>>>>> HAPMAP
                    alwaysShowAll
                    highlightColorVariant={colorVariant}
                  />
<<<<<<< PASSOMED
=======
                </div>
              </div>

              {/* 🔵 CLÍNICO - Clinical evolution */}
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Stethoscope className="h-3.5 w-3.5 text-slate-500" />
                  <span className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">CLÍNICO</span>
                </div>
                <div className="grid grid-cols-1 gap-2">
>>>>>>> HAPMAP
                  <InlineEditableArray
                    items={especialidades}
                    onUpdate={(items) => handleUpdateField("utiSpecialties", items)}
                    label="ESPECIALIDADES ENVOLVIDAS"
                    colorClass={cn("bg-muted/50 border border-border/50", !show("specialties") && "hidden")}
                    alwaysShowAll
                    highlightColorVariant={colorVariant}
                  />
<<<<<<< PASSOMED
                  <InlineEditableArray
                    items={exames}
                    onUpdate={(items) => handleUpdateField("relevantExams", items)}
                    label="EXAMES"
                    colorClass={cn("bg-muted/50 border border-border/50", !show("relevantExams") && "hidden")}
                    alwaysShowAll
                  />
                </div>
              </div>

=======
                  {/* EXAMES agora é a 3ª coluna do cartão (após Antecedentes) */}
                </div>
              </div>

              {/* 📝 HISTÓRIA - Admission history */}
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <FileText className="h-3.5 w-3.5 text-slate-400" />
                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-500 uppercase tracking-wider">HISTÓRIA ADMISSIONAL</span>
                </div>
                <div className="bg-muted/30 border border-border/30 rounded-md p-2">
                  <InlineEditableTextarea
                    value={patient.admissionHistory || ""}
                    onUpdate={(v) => handleUpdateField("admissionHistory", v)}
                    placeholder="HISTÓRIA ADMISSIONAL / ANAMNESE..."
                    colorVariant={colorVariant}
                  />
                </div>
              </div>

              {/* 📁 ADMINISTRATIVO */}
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <FolderOpen className="h-3.5 w-3.5 text-slate-400" />
                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-500 uppercase tracking-wider">ADMINISTRATIVO</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
                  <InlineEditableArray
                    items={setorOrigem}
                    onUpdate={(items) => handleUpdateField("utiOriginSector", items)}
                    label="SETOR DE ORIGEM"
                    colorClass="bg-muted/30 border border-border/30"
                    alwaysShowAll
                    highlightColorVariant={colorVariant}
                  />
                  <InlineEditableArray
                    items={motivoAdmissao}
                    onUpdate={(items) => handleUpdateField("utiAdmissionReason", items)}
                    label="MOTIVO DA ADMISSÃO"
                    colorClass="bg-muted/30 border border-border/30"
                    alwaysShowAll
                    highlightColorVariant={colorVariant}
                  />
                  <div className="bg-muted/30 border border-border/30 rounded-md p-2">
                    <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide block mb-1">ADMISSÃO UTI</span>
                    <InlineEditableField
                      value={getFieldArray("utiAdmissionDate")[0] || ""}
                      onUpdate={(v) => handleUpdateField("utiAdmissionDate", v ? [v] : [])}
                      placeholder="DD/MM/AAAA"
                      className="text-sm"
                      colorVariant={colorVariant}
                    />
                  </div>
                  <div className="bg-muted/30 border border-border/30 rounded-md p-2">
                    <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide block mb-1">PREVISÃO DE ALTA</span>
                    <InlineEditableField
                      value={previsaoAlta[0] || ""}
                      onUpdate={(v) => handleUpdateField("utiDischargePrediction", v ? [v] : [])}
                      placeholder="DD/MM/AAAA"
                      className="text-sm"
                      colorVariant={colorVariant}
                    />
                  </div>
                </div>
              </div>
>>>>>>> HAPMAP
            </div>
          </CollapsibleContent>
        </Collapsible>
        )}
      </div>

      <EditPatientDialog
        patient={patient}
        open={isEditDialogOpen}
        onOpenChange={setIsEditDialogOpen}
        onSave={(updatedPatient) => {
          onUpdate(updatedPatient);
          setIsEditDialogOpen(false);
        }}
      />

      {/* Movement Dialog */}
      <PatientMovementDialog
        patient={patient}
        movementType={movementType}
        isOpen={isMovementDialogOpen}
        onClose={() => {
          setIsMovementDialogOpen(false);
          setMovementType(null);
        }}
        onSuccess={handleMovementSuccess}
      />

      {/* Reallocation Dialog */}
      <UtiReallocationDialog
        patient={patient}
        isOpen={isReallocationDialogOpen}
        onClose={() => setIsReallocationDialogOpen(false)}
        onSuccess={handleReallocationSuccess}
        currentUtiUnit={derivedUtiUnit}
        allPatients={allPatients}
      />
      <PatientInfoDialog
        open={infoOpen}
        onOpenChange={setInfoOpen}
        patient={patient}
        onApply={async (changes) => { await onUpdate({ ...patient, ...changes }); }}
      />
      {patient.name && (
        <PatientReportDialog patient={patient} open={reportDialogOpen} onOpenChange={setReportDialogOpen} />
      )}
      {patient.name && <HemoRequestDialog patient={patient} open={hemoOpen} onOpenChange={setHemoOpen} />}
      {patient.name && <SepsisProtocolLauncher patient={patient} open={sepsisOpen} onOpenChange={setSepsisOpen} />}
    </>
  );
}
