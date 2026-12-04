import { useDepartment } from "@/contexts/DepartmentContext";
import { useUnitSectors } from "@/hooks/useUnitSectors";
import { releaseBedForFilling } from "@/utils/releaseBed";
import { Patient, SectorType } from "@/types/patient";
import { ReactNode } from "react";
import { UtiPatientCard } from "./UtiPatientCard";
import { BedGrid } from "./BedGrid";
import { useMapView } from "@/lib/mapView";
import { EmptySectorState } from "@/components/EmptySectorState";
import { Printer, Plus, ChevronDown, ChevronsDownUp, ChevronsUpDown, DoorOpen, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Checkbox } from "@/components/ui/checkbox";
import { useState, useEffect } from "react";
import { cn } from "@/lib/utils";
import { SECTION_ICON, SECTION_ICON_BUTTON } from "@/lib/headerButtonStyles";
import { SectorBedIcon } from "@/components/SectorBedIcon";

type ColorVariant = 'blue' | 'yellow';

interface UtiSectorSectionProps {
  sector: SectorType;
  patients: Patient[];
  onUpdatePatient: (patient: Patient) => void;
  onDeletePatient?: (patientId: string) => void;
  onUndeletePatient?: (patient: Patient) => void;
  onPrintSector?: () => void;
  onAddExtraBed?: () => void;
  selectionMode?: boolean;
  selectedPatients?: Set<string>;
  onToggleSelection?: (patientId: string) => void;
  onReorderPatients?: (patients: Patient[]) => void;
  onTransfer?: (patientId: string, newSector: Patient['sector']) => void;
  onPrintPatient?: (patientId: string) => void;
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  customTitle?: string;
  customIcon?: ReactNode;
  onRefetch?: () => void;
  colorVariant?: ColorVariant;
  allPatients?: Patient[]; // All UTI patients for reallocation across units
  currentUtiUnit?: string; // "UTI 1" or "UTI 2"
  /** Extra action shown on vacant beds (e.g. receive a patient in transit). */
  renderVacantAction?: (patient: Patient) => ReactNode;
}

const sectorInfo = {
  red: {
    title: "Cuidados Intensivos",
    subtitle: "Leitos UTI",
    icon: "",
    gradientClass: "bg-primary/15 dark:bg-primary/25 border-l-4 border-l-primary"
  },
  yellow: {
    title: "Semi-Intensivo",
    subtitle: "Leitos Semi",
    icon: "",
    gradientClass: "bg-primary/15 dark:bg-primary/25 border-l-4 border-l-primary"
  },
  blue: {
    title: "Observação UTI",
    subtitle: "Aguardando vaga",
    icon: "",
    gradientClass: "bg-primary/15 dark:bg-primary/25 border-l-4 border-l-primary"
  }
};

interface UtiRowProps {
  patient: Patient;
  onUpdate: (patient: Patient) => void;
  onDelete?: (patientId: string) => void;
  onPrintPatient?: (patientId: string) => void;
  onRefetch?: () => void;
  selectionMode?: boolean;
  isSelected?: boolean;
  onToggleSelection?: (patientId: string) => void;
  colorVariant?: ColorVariant;
  forceCollapsed?: boolean;
  allPatients?: Patient[];
  currentUtiUnit?: string;
  renderVacantAction?: (patient: Patient) => ReactNode;
}

function UtiRow(props: UtiRowProps) {
  // Toggle vacancy handler
  const handleToggleVacancy = () => {
    if (props.patient.isVacant) {
      // Liberar para um novo paciente: nada do ocupante anterior pode voltar.
      props.onUpdate(releaseBedForFilling(props.patient));
      return;
    }
    props.onUpdate({
      ...props.patient,
      isVacant: true
    });
  };

  // Vacancy toggle button styles — neutral palette across both UTIs
  const vacancyButtonStyles = {
    blue: {
      vacant: "border-primary/40 text-primary dark:text-primary-glow hover:bg-primary/10 dark:hover:bg-primary/20",
      occupied: "border-muted-foreground/30 text-muted-foreground hover:bg-muted/30"
    },
    yellow: {
      vacant: "border-gold/40 text-primary dark:text-primary-glow hover:bg-gold/10 dark:hover:bg-gold/15",
      occupied: "border-muted-foreground/30 text-muted-foreground hover:bg-muted/30"
    }
  };
  const variantStyles = vacancyButtonStyles[props.colorVariant || 'blue'];

  return (
    <div 
      className={`${props.patient.isVacant ? "bed-row-vacant" : "bed-row-occupied"} flex items-center gap-1 md:gap-2`}
      data-patient-id={props.patient.id}
    >
      {props.selectionMode && (
        <Checkbox
          checked={props.isSelected}
          onCheckedChange={() => props.onToggleSelection?.(props.patient.id)}
          className={`flex-shrink-0 h-5 w-5 border-2 ${
            props.patient.sector === 'red'
              ? 'border-critical data-[state=checked]:bg-critical data-[state=checked]:border-critical'
              : props.patient.sector === 'yellow'
              ? 'border-warning data-[state=checked]:bg-warning data-[state=checked]:border-warning'
              : props.patient.sector === 'blue'
              ? 'border-stable data-[state=checked]:bg-stable data-[state=checked]:border-stable'
              : 'border-muted-foreground data-[state=checked]:bg-muted-foreground data-[state=checked]:border-muted-foreground'
          }`}
        />
      )}
      {/* Vacancy Toggle Button - replaces drag handle */}
      <Button
        variant="outline"
        size="icon"
        onClick={handleToggleVacancy}
        className={cn(
          SECTION_ICON_BUTTON, "flex-shrink-0 print:hidden hidden md:flex",
          props.patient.isVacant ? variantStyles.vacant : variantStyles.occupied
        )}
        title={props.patient.isVacant ? "Liberar para preenchimento" : "Marcar como vago"}
      >
        {props.patient.isVacant ? (
          <UserPlus className="h-4 w-4" />
        ) : (
          <DoorOpen className="h-4 w-4" />
        )}
      </Button>
      <div className="flex-1 min-w-0">
        <UtiPatientCard
          patient={props.patient}
          onUpdate={props.onUpdate}
          onDelete={props.onDelete}
          onPrintPatient={props.onPrintPatient}
          onRefetch={props.onRefetch}
          colorVariant={props.colorVariant}
          forceCollapsed={props.forceCollapsed}
          allPatients={props.allPatients}
          currentUtiUnit={props.currentUtiUnit}
          vacantAction={props.patient.isVacant ? props.renderVacantAction?.(props.patient) : undefined}
        />
      </div>
    </div>
  );
}

function UtiSectorSectionInner({ 
  sector, 
  patients, 
  onUpdatePatient, 
  onDeletePatient,
  onUndeletePatient, 
  onPrintSector, 
  onAddExtraBed, 
  selectionMode = false, 
  selectedPatients = new Set(), 
  onToggleSelection, 
  onReorderPatients, 
  onTransfer, 
  onPrintPatient,
  isOpen: controlledIsOpen,
  onOpenChange,
  customTitle,
  customIcon,
  onRefetch,
  colorVariant = 'blue',
  allPatients = [],
  currentUtiUnit,
  renderVacantAction
}: UtiSectorSectionProps) {
  const info = sectorInfo[sector];
  const displayTitle = customTitle || info.title;
  const displayIcon = customIcon || info.icon;
  const [internalIsOpen, setInternalIsOpen] = useState(patients.length > 0);
  const [allCardsCollapsed, setAllCardsCollapsed] = useState(true);

  // Header color schemes — neutra com discreta identidade por UTI (UTI 1 azul, UTI 2 âmbar)
  const headerStyles = {
    blue: {
      bg: "bg-gradient-to-r from-primary/5 via-background to-transparent dark:from-primary/10 dark:via-background dark:to-transparent border-l-[3px] border-l-primary/70 dark:border-l-primary-glow/70",
      title: "text-foreground",
      button: "border-primary/30 text-primary dark:text-primary-glow hover:bg-primary/10 dark:hover:bg-primary/20 hover:border-primary/50",
      chevron: "text-primary/70 dark:text-primary-glow/80",
      counter: "border-primary/30 bg-background/80 dark:bg-primary/10 text-primary dark:text-primary-glow"
    },
    yellow: {
      bg: "bg-gradient-to-r from-primary/5 via-background to-transparent dark:from-primary/10 dark:via-background dark:to-transparent border-l-[3px] border-l-gold/80 dark:border-l-gold/80",
      title: "text-foreground",
      button: "border-gold/40 text-primary dark:text-primary-glow hover:bg-gold/10 dark:hover:bg-gold/15 hover:border-gold/60",
      chevron: "text-primary/70 dark:text-primary-glow/80",
      counter: "border-gold/40 bg-background/80 dark:bg-primary/10 text-primary dark:text-primary-glow"
    }
  };
  const headerClass = headerStyles[colorVariant].bg;
  const titleClass = headerStyles[colorVariant].title;
  const buttonClass = headerStyles[colorVariant].button;
  const chevronClass = headerStyles[colorVariant].chevron;
  const counterClass = headerStyles[colorVariant].counter;
  
  useEffect(() => {
    if (controlledIsOpen === undefined) {
      setInternalIsOpen(patients.length > 0);
    }
  }, [patients.length, controlledIsOpen]);
  
  const isOpen = controlledIsOpen !== undefined ? controlledIsOpen : internalIsOpen;
  const setIsOpen = onOpenChange || setInternalIsOpen;
  
  const displayPatients = patients;
  const mapView = useMapView();

  const allPatientsSelected = patients.length > 0 && patients.every(p => selectedPatients.has(p.id));

  const handleSelectAllSection = () => {
    if (!onToggleSelection) return;
    
    if (allPatientsSelected) {
      patients.forEach(p => onToggleSelection(p.id));
    } else {
      patients.forEach(p => {
        if (!selectedPatients.has(p.id)) {
          onToggleSelection(p.id);
        }
      });
    }
  };

  // Drag-and-drop for beds removed - beds are fixed, vacancy toggle used instead

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen} className={`sector-tone ${sector === "yellow" ? "clinical-glass-warning" : sector === "red" ? "clinical-glass-critical" : "clinical-glass-stable"} space-y-2 print:space-y-0.5 print:break-inside-avoid`}>
      <div className={`${headerClass} clinical-glass-bar rounded-xl p-1.5 md:p-2 border border-border/50 shadow-md print:p-1 print:mb-0.5 print:rounded-md transition-all duration-200 min-h-[44px] md:min-h-[48px] print:h-auto flex items-center`}>
        <div className="flex items-center justify-between w-full gap-2 md:gap-3">
          {selectionMode && patients.length > 0 && (
            <div className="flex items-center print:hidden" onClick={(e) => e.stopPropagation()}>
              <Checkbox
                checked={allPatientsSelected}
                onCheckedChange={handleSelectAllSection}
                className={`h-5 w-5 border-2 ${
                  sector === 'red' 
                    ? 'border-critical data-[state=checked]:bg-critical data-[state=checked]:border-critical' 
                    : sector === 'yellow' 
                    ? 'border-warning data-[state=checked]:bg-warning data-[state=checked]:border-warning' 
                    : 'border-stable data-[state=checked]:bg-stable data-[state=checked]:border-stable'
                }`}
                aria-label={`Selecionar todos os pacientes de ${info.title}`}
              />
            </div>
          )}
          <CollapsibleTrigger asChild>
            <button className="flex items-center gap-1.5 md:gap-2 hover:opacity-80 transition-opacity print:pointer-events-none flex-1 min-w-0">
              <ChevronDown className={`h-4 w-4 md:h-5 md:w-5 shrink-0 transition-transform print:hidden ${chevronClass} ${isOpen ? '' : '-rotate-90'}`} />
              <h2 className={`text-sm md:text-lg font-bold print:text-[10px] uppercase text-left leading-tight truncate md:whitespace-normal md:overflow-visible ${titleClass}`}>
                <span className="md:hidden print:hidden">{String(displayTitle).replace(/UNIDADE DE TERAPIA INTENSIVA/i, "UTI")}</span>
                <span className="hidden md:inline print:inline">{displayTitle}</span>
              </h2>
            </button>
          </CollapsibleTrigger>
          <div className="flex items-center gap-1.5 md:gap-2 shrink-0">
            {patients.length > 0 && (
              <Button
                variant="outline"
                size="icon"
                onClick={() => setAllCardsCollapsed(!allCardsCollapsed)}
                className={cn(SECTION_ICON_BUTTON, "max-md:h-8 max-md:w-8 print:hidden", buttonClass)}
                title={allCardsCollapsed ? "Expandir todos os pacientes" : "Retrair todos os pacientes"}
              >
                {allCardsCollapsed ? (
                  <ChevronsUpDown className={SECTION_ICON} />
                ) : (
                  <ChevronsDownUp className={SECTION_ICON} />
                )}
              </Button>
            )}
            {onAddExtraBed && (
              <Button
                variant="outline"
                size="icon"
                onClick={onAddExtraBed}
                className={cn(SECTION_ICON_BUTTON, "max-md:h-8 max-md:w-8 print:hidden", buttonClass)}
                title="Adicionar leito extra"
              >
                <Plus className={SECTION_ICON} />
              </Button>
            )}
            {onPrintSector && (
              <Button
                variant="outline"
                size="icon"
                onClick={onPrintSector}
                className={cn(SECTION_ICON_BUTTON, "max-md:h-8 max-md:w-8 print:hidden")}
                title="Imprimir setor"
              >
                <Printer className={SECTION_ICON} />
              </Button>
            )}
            <div className={`flex items-center justify-center h-9 w-9 backdrop-blur-sm rounded-lg border print:h-6 print:w-6 ${counterClass}`}>
              <p className={`text-base font-bold print:text-[10px] ${titleClass}`}>{patients.length}</p>
            </div>
          </div>
        </div>
      </div>

      <CollapsibleContent className="space-y-2 print:space-y-0.5">

        {displayPatients.length === 0 ? (
          <EmptySectorState
            sectorName={displayTitle}
            sectorIcon={typeof customIcon === 'string' ? customIcon : "🏥"}
            onAddBed={onAddExtraBed}
          />
        ) : mapView === "grid" ? (
          <BedGrid patients={displayPatients} />
        ) : (
          <div className="space-y-2">
            {displayPatients.map((patient) => (
              <UtiRow
                key={patient.id}
                patient={patient}
                onUpdate={onUpdatePatient}
                onDelete={onDeletePatient}
                onPrintPatient={onPrintPatient}
                onRefetch={onRefetch}
                selectionMode={selectionMode}
                isSelected={selectedPatients.has(patient.id)}
                onToggleSelection={onToggleSelection}
                colorVariant={colorVariant}
                forceCollapsed={allCardsCollapsed}
                allPatients={allPatients}
                currentUtiUnit={currentUtiUnit}
                renderVacantAction={renderVacantAction}
              />
            ))}
          </div>
        )}
      </CollapsibleContent>
    </Collapsible>
  );
}

/** Mostra a área só se a instituição a usa (ou se ainda há paciente nela) e com o nome que ela deu. */
export function UtiSectorSection(props: UtiSectorSectionProps) {
  const { currentDepartment } = useDepartment();
  const { isSubsectorEnabled, subsectorCustomName } = useUnitSectors();
  const configurable = true;
  const occupied = props.patients.some((patient) => !patient.isVacant && String(patient.name ?? "").trim());
  if (configurable && !isSubsectorEnabled(currentDepartment, props.sector) && !occupied) return null;
  const custom = configurable ? subsectorCustomName(currentDepartment, props.sector) : null;
  return <UtiSectorSectionInner {...props} customTitle={custom ?? props.customTitle} />;
}
