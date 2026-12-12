// green, purple e orange: terceira, quarta e quinta unidades do formato UTI/enfermaria (src/utils/utiUnits.ts).
export type SectorType = 'red' | 'yellow' | 'blue' | 'outside' | 'green' | 'purple' | 'orange';
/** Áreas do formato emergência (os cartões de UE só conhecem estas). */
export type EmergencySectorType = 'red' | 'yellow' | 'blue' | 'outside';

export type MedicalResponsibilityType = 'porta' | 'lider' | 'conjunto' | 'obstetra' | 'cirurgiao_geral' | 'traumatologista' | null;

export type PatientCategory = 'clinica_medica' | 'cirurgico' | 'psiquiatrico' | 'custom' | null;

export type BedStatus = 'available' | 'maintenance';

export interface MedicalResponsibility {
  type: MedicalResponsibilityType;
  officeNumber?: string;
  leaderNames?: string;
  portaNames?: string; // Nomes dos médicos porta
  conjuntoWith?: string[]; // Especialidades estruturadas no seguimento conjunto
  conjuntoFreeText?: string; // Campo livre para especialidades não listadas
}

export interface Patient {
  id: string;
  bedNumber: string;
  name: string;
  age: string | number;
  birthDate?: string; // DD/MM/YYYY
  sector: SectorType;
  diagnoses: string[];
  medicalHistory: string[];
  relevantExams: string[];
  pendencies: string[];
  highlightedPendencies?: number[]; // Índices dos itens destacados em Programações/Pendências
  highlightedDiagnoses?: number[]; // Índices dos itens destacados em Hipóteses/Diagnósticos
  highlightedMedicalHistory?: number[]; // Índices dos itens destacados em Antecedentes/Comorbidades
  highlightedConducts?: number[]; // Índices dos itens destacados em Plano Terapêutico
  schedule: string[];
  admissionHistory: string;
  admissionDate: string;
  medicalResponsibility?: MedicalResponsibility;
  displayOrder?: number; // For persisting patient order in sectors
  createdBy?: string; // User ID who created the patient
  // Internment status fields
  internmentStatus?: 'SOLICITACAO_PENDENTE' | 'PSM_FAVORAVEL' | 'AGUARDANDO_VAGA' | 'IR_PARA_UTI' | 'IR_PARA_ENFERMARIA' | null;
  internmentNotes?: string | null;
  // Door patient fields
  isDoorPatient?: boolean;
  allocationStatus?: 'pending' | 'approved' | 'discussing' | 'rejected' | null;
  // UTI-specific fields
  utiAdmissionDate?: string[];
  utiDischargePrediction?: string[];
  utiAllergies?: string[];
  utiDiet?: string[];
  utiAdmissionReason?: string[];
  utiCurrentStatus?: string[];
  utiDevices?: string[];
  utiCulturesAntibiotics?: string[];
  utiSpecialties?: string[];
  utiOriginSector?: string[];
  utiDailyConducts?: string[]; // Condutas instituídas do dia na UTI
  // PSM (Parecer de Solicitação Médica) status
  psmStatus?: 'favoravel' | 'aguardando' | 'desfavoravel' | 'ir_para' | null;
  /** Complemento do PSM (carência contratual, PEC 30 horas, pendência, destino do "ir para"). */
  psmDetail?: string | null;
  /** Número da solicitação de leito (só quando o PSM está em "ir para"). */
  bedRequestNumber?: string | null;
  // Clinical status for UTI patients
  clinicalStatus?: 'gravissimo' | 'grave' | 'grave_estavel' | 'potencialmente_grave' | 'regular' | 'paliativado' | null;
  // UTI bed vacancy status
  isVacant?: boolean;
  // Fixed bed operational status
  bedStatus?: BedStatus;
  bedMaintenanceReason?: string | null;
  bedMaintenanceStartedAt?: string | null;
  bedMaintenanceStartedBy?: string | null;
  // Patient category for emergency sub-segmentation
  patientCategory?: PatientCategory;
  // Administrative info (from Samweb paste)
  medicalRecordNumber?: string | null;
  attendanceNumber?: string | null;
  cpf?: string | null;
  motherName?: string | null;
  insuranceCompany?: string | null;
  insurancePlan?: string | null;
  insurancePlanType?: string | null;
  insuranceCardNumber?: string | null;
  insuranceDuration?: string | null;
}
