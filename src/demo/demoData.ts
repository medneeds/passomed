import { DEMO_STATE_ID, DEMO_UNIT_ID, DEMO_USER_ID } from "./demoMode";

/**
 * Hospital Modelo: dados 100% fictícios (iniciais, idades e prontuários inventados) para mostrar
 * ao gestor como o mapa fica preenchido no dia a dia. Emergência adulto e UTI com duas unidades.
 */
export type Row = Record<string, unknown>;
export type Store = Record<string, Row[]>;

const UE = "URGÊNCIA E EMERGÊNCIA ADULTO";
const two = (n: number) => String(n).padStart(2, "0");
const ago = (hours: number) => new Date(Date.now() - hours * 3_600_000);
const stamp = (d: Date) => `${two(d.getDate())}/${two(d.getMonth() + 1)} ${two(d.getHours())}:${two(d.getMinutes())}`;
const ymdhm = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`;
const dmy = (d: Date) => `${two(d.getDate())}/${two(d.getMonth() + 1)}/${d.getFullYear()}`;
const pend = (h: number, text: string) => `◷ ${stamp(ago(h))} · ${text}`;
const done = (h1: number, h2: number, text: string) => `✓ ${stamp(ago(h1))} → ${stamp(ago(h2))} · ${text}`;
const lines = (...items: string[]) => items.join("\n");

let seq = 0;
const id = () => `00000000-0000-4000-9000-${String(++seq).padStart(12, "0")}`;

function bed(department: string, sector: string, bedNumber: string, order: number, data: Row): Row {
  const now = new Date().toISOString();
  return {
    id: id(), hospital_unit_id: DEMO_UNIT_ID, state_id: DEMO_STATE_ID, department, sector, bed_number: bedNumber,
    display_order: order, is_vacant: false, bed_status: "available", patient_category: "clinica_medica",
    created_at: now, updated_at: now, deleted_at: null, ...data,
  };
}

export function buildDemoStore(): Store {
  seq = 0;
  const patients: Row[] = [
    // ── Emergência · Sala Vermelha
    bed(UE, "red", "V01", 1, {
      name: "J.S.M.", age: "67", birth_date: "1959-03-12", medical_record_number: "100231", attendance_number: "88412",
      admission_date: ymdhm(ago(7.5)), psm_status: "aguardando",
      diagnoses: lines("SEPSE DE FOCO PULMONAR", "INSUFICIÊNCIA RESPIRATÓRIA AGUDA"),
      medical_history: lines("HAS", "DM2", "DPOC"),
      relevant_exams: lines("LACTATO 3,8 → 2,1", "RX DE TÓRAX: CONSOLIDAÇÃO EM BASE DIREITA", pend(2, "GASOMETRIA DE CONTROLE")),
      uti_daily_conducts: lines("CEFTRIAXONA + AZITROMICINA (D1)", "NORADRENALINA 0,15 MCG/KG/MIN", "VNI INTERMITENTE"),
      pendencies: lines(pend(6, "VAGA DE UTI SOLICITADA"), done(7, 6, "HEMOCULTURAS 2 AMOSTRAS"), pend(1, "REAVALIAR DESMAME DE NORA")),
    }),
    bed(UE, "red", "V02", 2, {
      name: "A.P.R.", age: "54", birth_date: "1972-08-02", medical_record_number: "100877",
      admission_date: ymdhm(ago(3)), psm_status: "favoravel",
      diagnoses: lines("IAM COM SUPRA DE ST (PAREDE INFERIOR)"),
      medical_history: lines("TABAGISMO", "DISLIPIDEMIA"),
      relevant_exams: lines("ECG: SUPRA DE ST EM D2, D3 E AVF", "TROPONINA 1ª: 2.430"),
      uti_daily_conducts: lines("AAS 300 MG + CLOPIDOGREL 600 MG", "HEPARINA PLENA"),
      pendencies: lines(pend(2.5, "HEMODINÂMICA ACIONADA"), pend(1, "ECO TRANSTORÁCICO")),
    }),
    bed(UE, "red", "V03", 3, {
      name: "F.C.O.", age: "38", birth_date: "1988-01-21", medical_record_number: "101902",
      admission_date: ymdhm(ago(1.2)),
      diagnoses: lines("POLITRAUMA (COLISÃO MOTO × CARRO)", "TCE LEVE"),
      medical_history: lines("SEM COMORBIDADES"),
      relevant_exams: lines(pend(1, "TC DE CRÂNIO"), pend(1, "FAST")),
      uti_daily_conducts: lines("ANALGESIA", "COLAR CERVICAL"),
      pendencies: lines(pend(1, "AVALIAÇÃO DA CIRURGIA GERAL")),
    }),
    // ── Emergência · Observação Amarela
    bed(UE, "yellow", "A01", 1, {
      name: "M.A.L.", age: "45", birth_date: "1981-07-01", medical_record_number: "102310",
      admission_date: ymdhm(ago(5.5)), psm_status: "aguardando",
      diagnoses: lines("DOR TORÁCICA A ESCLARECER"),
      medical_history: lines("HAS"),
      relevant_exams: lines("TROPONINA 1ª: NEGATIVA", pend(2, "TROPONINA 2ª")),
      uti_daily_conducts: lines("AAS 300 MG", "SINTOMÁTICOS"),
      pendencies: lines(pend(2, "REPETIR ECG")),
    }),
    bed(UE, "yellow", "A02", 2, {
      name: "R.B.S.", age: "72", birth_date: "1954-11-09", medical_record_number: "102544",
      admission_date: ymdhm(ago(20)), psm_status: "ir_para|sol=55821",
      diagnoses: lines("PNEUMONIA COMUNITÁRIA", "DRC NÃO DIALÍTICO AGUDIZADA"),
      medical_history: lines("DRC NÃO DIALÍTICO", "ICC FE REDUZIDA"),
      relevant_exams: lines("CREATININA 3,2 (BASAL 2,0)", "K 5,4"),
      uti_daily_conducts: lines("AMOXICILINA + CLAVULANATO (D2)", "HIDRATAÇÃO CAUTELOSA"),
      pendencies: lines(pend(10, "LEITO DE ENFERMARIA (CLÍNICA MÉDICA)"), done(12, 9, "ULTRASSOM DE RINS")),
    }),
    bed(UE, "yellow", "A03", 3, {
      name: "L.F.T.", age: "29", birth_date: "1997-04-17", medical_record_number: "102801",
      admission_date: ymdhm(ago(2)),
      diagnoses: lines("CRISE ASMÁTICA MODERADA"),
      medical_history: lines("ASMA"),
      relevant_exams: lines("SATO2 93% EM AR AMBIENTE"),
      uti_daily_conducts: lines("SALBUTAMOL + IPRATRÓPIO", "HIDROCORTISONA 200 MG"),
      pendencies: lines(pend(1, "REAVALIAR EM 1 H")),
    }),
    bed(UE, "yellow", "A05", 5, {
      name: "S.M.N.", age: "61", birth_date: "1965-09-30", medical_record_number: "103090",
      admission_date: ymdhm(ago(9)), psm_status: "desfavoravel",
      diagnoses: lines("AVC ISQUÊMICO (FORA DE JANELA)"),
      medical_history: lines("FA PERMANENTE", "HAS"),
      relevant_exams: lines("TC DE CRÂNIO: HIPODENSIDADE EM TERRITÓRIO DA ACM ESQUERDA"),
      uti_daily_conducts: lines("AAS 100 MG", "CONTROLE PRESSÓRICO"),
      pendencies: lines(pend(8, "AVALIAÇÃO DA NEUROLOGIA"), pend(3, "FONOAUDIOLOGIA")),
    }),
    // ── Emergência · Observação Azul
    bed(UE, "blue", "Z01", 1, {
      name: "C.R.A.", age: "50", birth_date: "1976-02-14", medical_record_number: "103455",
      admission_date: ymdhm(ago(4)), psm_status: "favoravel",
      diagnoses: lines("CÓLICA NEFRÉTICA"),
      medical_history: lines("NEFROLITÍASE"),
      relevant_exams: lines("TC DE ABDOME: CÁLCULO DE 4 MM EM URETER DISTAL"),
      uti_daily_conducts: lines("ANALGESIA", "TANSULOSINA"),
      pendencies: lines(pend(1, "ALTA SE SEM DOR")),
    }),
    // ── UTI 1
    bed("UTI", "blue", "U01", 1, {
      name: "E.G.P.", age: "71", birth_date: "1955-05-05", medical_record_number: "090112",
      uti_admission_date: dmy(ago(96)), uti_origin_sector: "EMERGÊNCIA ADULTO",
      diagnoses: lines("CHOQUE SÉPTICO DE FOCO ABDOMINAL", "PÓS-OPERATÓRIO DE LAPAROTOMIA (D3)"),
      medical_history: lines("HAS", "DM2"),
      relevant_exams: lines("LACTATO 1,9", "PCR EM QUEDA"),
      uti_daily_conducts: lines("MEROPENEM (D4)", "NORADRENALINA EM DESMAME", "DIETA ENTERAL 20 ML/H"),
      uti_devices: lines("CVC JUGULAR DIREITA (D4)", "TOT (D3)", "SVD"),
      uti_cultures_antibiotics: lines("HEMOCULTURA: E. COLI SENSÍVEL A MEROPENEM"),
      uti_specialties: lines("CIRURGIA GERAL"),
      uti_allergies: lines("DIPIRONA"),
      pendencies: lines(pend(4, "TESTE DE RESPIRAÇÃO ESPONTÂNEA"), done(30, 20, "TC DE ABDOME DE CONTROLE")),
    }),
    bed("UTI", "blue", "U02", 2, {
      name: "H.J.B.", age: "58", birth_date: "1968-12-01", medical_record_number: "090455",
      uti_admission_date: dmy(ago(30)), uti_origin_sector: "HEMODINÂMICA",
      diagnoses: lines("IAM SEM SUPRA DE ST", "PÓS-ANGIOPLASTIA DE DA"),
      medical_history: lines("TABAGISMO", "HAS"),
      relevant_exams: lines("ECO: FE 45%"),
      uti_daily_conducts: lines("DUPLA ANTIAGREGAÇÃO", "ESTATINA EM DOSE ALTA"),
      uti_devices: lines("INTRODUTOR RADIAL RETIRADO"),
      uti_specialties: lines("CARDIOLOGIA"),
      pendencies: lines(pend(2, "ALTA PARA ENFERMARIA AMANHÃ")),
    }),
    bed("UTI", "blue", "U04", 4, {
      name: "V.L.C.", age: "34", birth_date: "1992-06-22", medical_record_number: "090870",
      uti_admission_date: dmy(ago(10)), uti_origin_sector: "CENTRO CIRÚRGICO",
      diagnoses: lines("CETOACIDOSE DIABÉTICA GRAVE"),
      medical_history: lines("DM1"),
      relevant_exams: lines("PH 7,08 → 7,29", "GLICEMIA 520 → 210"),
      uti_daily_conducts: lines("INSULINA REGULAR EM BIC", "REPOSIÇÃO DE POTÁSSIO"),
      uti_devices: lines("AVP × 2"),
      pendencies: lines(pend(3, "TRANSIÇÃO PARA INSULINA SC")),
    }),
    // ── UTI 2
    bed("UTI", "yellow", "U01", 1, {
      name: "N.T.D.", age: "80", birth_date: "1946-10-03", medical_record_number: "091003",
      uti_admission_date: dmy(ago(150)), uti_origin_sector: "ENFERMARIA",
      diagnoses: lines("PNEUMONIA ASSOCIADA À VENTILAÇÃO", "DESMAME DIFÍCIL"),
      medical_history: lines("DPOC", "ICC"),
      relevant_exams: lines("SECREÇÃO TRAQUEAL: P. AERUGINOSA"),
      uti_daily_conducts: lines("PIPERACILINA + TAZOBACTAM (D5)", "FISIOTERAPIA RESPIRATÓRIA"),
      uti_devices: lines("TQT (D2)", "SNE", "CVC SUBCLÁVIA ESQUERDA (D6)"),
      uti_specialties: lines("PNEUMOLOGIA", "CUIDADOS PALIATIVOS"),
      pendencies: lines(pend(20, "CONFERÊNCIA FAMILIAR"), pend(5, "TROCA DE CVC")),
    }),
    bed("UTI", "yellow", "U03", 3, {
      name: "P.H.M.", age: "46", birth_date: "1980-03-28", medical_record_number: "091300",
      uti_admission_date: dmy(ago(40)), uti_origin_sector: "EMERGÊNCIA ADULTO",
      diagnoses: lines("AVC HEMORRÁGICO (NÚCLEOS DA BASE)"),
      medical_history: lines("HAS NÃO TRATADA"),
      relevant_exams: lines("TC DE CONTROLE: SEM EXPANSÃO DO HEMATOMA"),
      uti_daily_conducts: lines("ANLODIPINO + LOSARTANA", "PROFILAXIA DE CONVULSÃO"),
      uti_devices: lines("PAI RADIAL", "SVD"),
      uti_specialties: lines("NEUROCIRURGIA", "TELENEUROLOGIA"),
      pendencies: lines(pend(6, "RM DE CRÂNIO")),
    }),
  ];

  const caps: Row[] = [
    ["URGÊNCIA E EMERGÊNCIA ADULTO", "red", "V", 5], [UE, "yellow", "A", 10], [UE, "blue", "Z", 6],
    ["UTI", "blue", "U", 10], ["UTI", "yellow", "U", 10],
  ].map(([department, sector, bed_prefix, fixed_bed_count]) => ({
    id: id(), hospital_unit_id: DEMO_UNIT_ID, state_id: DEMO_STATE_ID, department, sector, bed_prefix, fixed_bed_count,
  }));

  const v1 = patients[0];
  const notes: Row[] = [
    { id: id(), patient_id: v1.id, note_type: "admissao", author_name: "Dra. Demonstração", author_role: "medico", rectifies_id: null, archived_at: null, created_at: ago(7.4).toISOString(),
      content: "Paciente de 67 anos, hipertenso, diabético e com DPOC, trazido pelo SAMU com febre há 3 dias, tosse produtiva e dispneia. Na admissão: PA 82/48, FC 118, SatO2 86% em ar ambiente. Iniciados antibiótico, expansão volêmica e noradrenalina." },
    { id: id(), patient_id: v1.id, note_type: "evolucao", author_name: "Dr. Demonstração", author_role: "medico", rectifies_id: null, archived_at: null, created_at: ago(2).toISOString(),
      content: "Melhora hemodinâmica, lactato em queda (3,8 → 2,1). Mantém VNI intermitente. Aguarda vaga de UTI." },
  ];

  const mv = (hours: number, type: string, destination: string, name: string, bedNumber: string, snap: Row): Row => ({
    id: id(), hospital_unit_id: DEMO_UNIT_ID, state_id: DEMO_STATE_ID, department: UE, created_at: ago(hours).toISOString(),
    movement_type: type, destination, notes: null, patient_bed: bedNumber, patient_sector: "yellow", patient_name: name,
    responsible_doctor: "Dr. Demonstração", created_by: DEMO_USER_ID, patient_snapshot: { name, ...snap },
  });
  const movements: Row[] = [
    mv(30, "ALTA", "DOMICÍLIO", "T.R.G.", "A04", { birthDate: "15/02/1960", medicalRecordNumber: "099120", medicalHistory: ["HAS", "DM2"], diagnoses: ["CRISE HIPERTENSIVA"], keepInBank: true }),
    mv(52, "TRANSFERÊNCIA", "HOSPITAL DE REFERÊNCIA", "I.S.F.", "A07", { birthDate: "02/09/1949", medicalRecordNumber: "098771", medicalHistory: ["DRC DIALÍTICO"], diagnoses: ["HIPERCALEMIA"], keepInBank: true }),
    mv(70, "ALTA", "DOMICÍLIO", "K.M.P.", "Z03", { birthDate: "11/11/1990", medicalRecordNumber: "097002", medicalHistory: [], diagnoses: ["GASTROENTERITE"] }),
  ];

  return {
    states: [{ id: DEMO_STATE_ID, name: "Maranhão", abbreviation: "MA", created_at: new Date().toISOString() }],
    hospital_units: [{ id: DEMO_UNIT_ID, name: "Hospital Modelo", state_id: DEMO_STATE_ID, address: "Unidade de demonstração · dados fictícios", created_at: new Date().toISOString() }],
    institution_branding: [{ id: id(), hospital_unit_id: DEMO_UNIT_ID, abbreviation: "HM", display_name: "Hospital Modelo", slug: "demo", tagline: null, logo_url: null, primary_color: null, accent_color: null }],
    unit_field_settings: [{ hospital_unit_id: DEMO_UNIT_ID, department: "SETORES", hidden_fields: ["URGÊNCIA E EMERGÊNCIA PEDIÁTRICA", "ENFERMARIA"] }],
    sector_bed_capacities: caps,
    patients,
    clinical_notes: notes,
    patient_movements: movements,
    profiles: [{ id: DEMO_USER_ID, full_name: "Gestor Demonstração", username: "DEMONSTRACAO", status: "approved", terms_version: "1.0.0", terms_accepted_at: new Date().toISOString(), crm: "00000", crm_state: "MA" }],
    user_roles: [{ id: id(), user_id: DEMO_USER_ID, role: "admin" }],
    user_departments: [{ user_id: DEMO_USER_ID, department: UE }, { user_id: DEMO_USER_ID, department: "UTI" }],
  };
}
