/**
 * Planilha padrão do PassoMed para importar a equipe de uma unidade.
 * O modelo é gerado aqui, e a leitura aceita .xlsx e .csv.
 */
import { DEPARTMENTS, DEPARTMENT_LABELS, type Department } from "@/contexts/DepartmentContext";

export const IMPORT_COLUMNS = [
  "Nome completo",
  "CPF",
  "Data de nascimento",
  "E-mail",
  "Telefone",
  "CRM",
  "UF do CRM",
  "Hospital",
  "Papel",
  "Setores",
] as const;

/** Papel escrito na planilha → papel do sistema. */
export const ROLE_OPTIONS: { value: string; label: string; aliases: string[] }[] = [
  { value: "medico", label: "Médico assistente", aliases: ["medico", "medico assistente", "assistente", "lider", "plantonista", "medico plantonista"] },
  { value: "porta", label: "Médico da porta", aliases: ["porta", "medico da porta", "medico porta"] },
  { value: "prescritor", label: "Prescritor", aliases: ["prescritor", "medico prescritor"] },
  { value: "uti", label: "Médico da UTI", aliases: ["uti", "medico da uti", "medico uti", "intensivista"] },
  { value: "enfermagem", label: "Enfermagem", aliases: ["enfermagem", "enfermeiro", "enfermeira"] },
  { value: "fisioterapia", label: "Fisioterapia", aliases: ["fisioterapia", "fisioterapeuta"] },
  { value: "recepcao", label: "Recepção", aliases: ["recepcao", "administrativo"] },
  { value: "visitante", label: "Visitante", aliases: ["visitante", "somente leitura"] },
  { value: "admin", label: "Coordenador médico", aliases: ["admin", "coordenador", "coordenador medico", "coordenadora", "coordenacao"] },
];

const UFS = new Set("AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" "));

export interface ImportRow {
  full_name: string;
  cpf: string;
  birth_date: string; // AAAA-MM-DD
  email: string;
  phone: string;
  crm: string;
  crm_state: string;
  role: string;
  departments: string[];
}

export interface ParsedRow {
  /** Linha da planilha (a 1 é o cabeçalho). */
  line: number;
  data: ImportRow;
  hospital: string;
  roleLabel: string;
  errors: string[];
}

export function fold(text: string): string {
  return String(text ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}

export function onlyDigits(text: string): string {
  return String(text ?? "").replace(/\D/g, "");
}

export function isValidCpf(value: string): boolean {
  const d = onlyDigits(value);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const digit = (length: number) => {
    let sum = 0;
    for (let i = 0; i < length; i++) sum += Number(d[i]) * (length + 1 - i);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };
  return digit(9) === Number(d[9]) && digit(10) === Number(d[10]);
}

export function formatCpf(value: string): string {
  const d = onlyDigits(value).slice(0, 11);
  return d.replace(/^(\d{3})(\d)/, "$1.$2").replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3").replace(/\.(\d{3})(\d)/, ".$1-$2");
}

/** Aceita 17/05/1988, 17-05-1988, 1988-05-17, data do Excel (número de série) ou Date. */
export function parseBirthDate(value: unknown): string | null {
  if (value == null || value === "") return null;
  const iso = (y: number, m: number, d: number) => {
    const date = new Date(Date.UTC(y, m - 1, d));
    if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
    return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  };
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return iso(value.getUTCFullYear(), value.getUTCMonth() + 1, value.getUTCDate());
  }
  if (typeof value === "number" && Number.isFinite(value) && value > 3000 && value < 80000) {
    const date = new Date(Date.UTC(1899, 11, 30) + Math.round(value) * 86400000);
    return iso(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
  }
  const text = String(value).trim();
  let match = text.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (match) return iso(Number(match[3]), Number(match[2]), Number(match[1]));
  match = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (match) return iso(Number(match[1]), Number(match[2]), Number(match[3]));
  return null;
}

export function resolveRole(text: string): { value: string; label: string } | null {
  const key = fold(text);
  if (!key) return null;
  const found = ROLE_OPTIONS.find((role) => role.value === key || fold(role.label) === key || role.aliases.includes(key));
  return found ? { value: found.value, label: found.label } : null;
}

export function resolveDepartments(text: string): { departments: Department[]; unknown: string[] } {
  const departments: Department[] = [];
  const unknown: string[] = [];
  for (const piece of String(text ?? "").split(/[;,/|]+/)) {
    const key = fold(piece);
    if (!key) continue;
    const found = DEPARTMENTS.find((dept) =>
      fold(dept) === key || fold(DEPARTMENT_LABELS[dept]) === key ||
      (key === "ue" && dept === "URGÊNCIA E EMERGÊNCIA ADULTO") ||
      ((key === "emergencia" || key === "urgencia" || key === "emergencia adulto") && dept === "URGÊNCIA E EMERGÊNCIA ADULTO") ||
      ((key === "pediatria" || key === "emergencia pediatrica") && dept === "URGÊNCIA E EMERGÊNCIA PEDIÁTRICA"));
    if (found) {
      if (!departments.includes(found)) departments.push(found);
    } else unknown.push(piece.trim());
  }
  return { departments, unknown };
}

const HEADER_KEYS: Record<string, keyof ImportRow | "hospital"> = {
  "nome completo": "full_name", nome: "full_name",
  cpf: "cpf",
  "data de nascimento": "birth_date", nascimento: "birth_date",
  "e-mail": "email", email: "email",
  telefone: "phone", "telefone para contato": "phone", whatsapp: "phone", celular: "phone",
  crm: "crm", "registro profissional": "crm", conselho: "crm",
  "uf do crm": "crm_state", uf: "crm_state", estado: "crm_state", "estado do crm": "crm_state",
  hospital: "hospital", unidade: "hospital",
  papel: "role", funcao: "role", perfil: "role",
  setores: "departments", setor: "departments",
};

/**
 * Converte as linhas lidas da planilha (primeira linha = cabeçalho) em linhas
 * prontas para importar, com os erros de cada uma. `unitName` é a unidade em
 * que a importação será feita: linha de outro hospital é recusada.
 */
export function parseSheet(matrix: unknown[][], unitName: string): { rows: ParsedRow[]; missingColumns: string[] } {
  const header = (matrix[0] || []).map((cell) => HEADER_KEYS[fold(String(cell ?? "").replace(/\*/g, ""))]);
  const required: (keyof ImportRow)[] = ["full_name", "cpf", "birth_date", "role"];
  const labels: Record<string, string> = { full_name: "Nome completo", cpf: "CPF", birth_date: "Data de nascimento", role: "Papel" };
  const missingColumns = required.filter((key) => !header.includes(key)).map((key) => labels[key]);
  if (missingColumns.length > 0) return { rows: [], missingColumns };

  const seenCpf = new Map<string, number>();
  const rows: ParsedRow[] = [];
  matrix.slice(1).forEach((cells, index) => {
    const raw: Record<string, unknown> = {};
    header.forEach((key, column) => { if (key) raw[key] = cells?.[column]; });
    const text = (key: string) => String(raw[key] ?? "").trim();
    if (!["full_name", "cpf", "birth_date", "email", "crm", "role"].some((key) => text(key))) return; // linha em branco
    // A linha de exemplo do modelo não é uma pessoa.
    if (fold(text("full_name")).startsWith("exemplo:")) return;

    const errors: string[] = [];
    const line = index + 2;
    const fullName = text("full_name").replace(/\s+/g, " ");
    const cpf = onlyDigits(text("cpf")).padStart(text("cpf") ? 11 : 0, "0");
    const birth = parseBirthDate(raw.birth_date);
    const role = resolveRole(text("role"));
    const { departments, unknown } = resolveDepartments(text("departments"));
    const email = text("email").toLowerCase();
    const uf = text("crm_state").toUpperCase();
    const hospital = text("hospital");

    if (fullName.length < 5 || !fullName.includes(" ")) errors.push("Informe o nome completo");
    if (!isValidCpf(cpf)) errors.push("CPF inválido");
    else if (seenCpf.has(cpf)) errors.push(`CPF repetido (linha ${seenCpf.get(cpf)})`);
    else seenCpf.set(cpf, line);
    if (!birth) errors.push("Data de nascimento inválida (use DD/MM/AAAA)");
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) errors.push("E-mail inválido");
    if (uf && !UFS.has(uf)) errors.push("UF do CRM inválida");
    if (!role) errors.push(text("role") ? `Papel não reconhecido: ${text("role")}` : "Informe o papel");
    if (unknown.length > 0) errors.push(`Setor não reconhecido: ${unknown.join(", ")}`);
    if (hospital && unitName && fold(hospital) !== fold(unitName)) errors.push(`Hospital diferente da unidade selecionada (${unitName})`);

    rows.push({
      line,
      hospital,
      roleLabel: role?.label ?? text("role"),
      errors,
      data: {
        full_name: fullName,
        cpf,
        birth_date: birth ?? "",
        email,
        phone: text("phone"),
        crm: text("crm").toUpperCase(),
        crm_state: uf,
        role: role?.value ?? "",
        departments,
      },
    });
  });
  return { rows, missingColumns: [] };
}

/** Lê .xlsx ou .csv e devolve as linhas da primeira aba. */
export async function readSpreadsheet(file: File): Promise<unknown[][]> {
  const XLSX = await import("xlsx");
  const workbook = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: true });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  return XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true, defval: "" }) as unknown[][];
}

/** Gera e baixa o modelo padrão, já com o nome da unidade e uma linha de exemplo. */
export async function downloadTemplate(unitName: string): Promise<void> {
  const XLSX = await import("xlsx");
  const example = ["EXEMPLO: Maria José da Silva (apague esta linha)", "529.982.247-25", "17/05/1988", "maria@exemplo.com", "(98) 99999-0000", "12345", "MA", unitName, "Médico assistente", "UTI"];
  const sheet = XLSX.utils.aoa_to_sheet([Array.from(IMPORT_COLUMNS), example]);
  sheet["!cols"] = [{ wch: 44 }, { wch: 16 }, { wch: 20 }, { wch: 30 }, { wch: 18 }, { wch: 10 }, { wch: 11 }, { wch: 30 }, { wch: 22 }, { wch: 28 }];
  const guide = XLSX.utils.aoa_to_sheet([
    ["Como preencher"],
    [""],
    ["Nome completo", "Obrigatório. Nome e sobrenome, como no conselho."],
    ["CPF", "Obrigatório. Com ou sem pontuação. É conferido no primeiro acesso."],
    ["Data de nascimento", "Obrigatório. Formato DD/MM/AAAA."],
    ["E-mail", "Opcional. Para contato."],
    ["Telefone", "Opcional. De preferência com WhatsApp."],
    ["CRM", "Opcional. Número do registro no conselho."],
    ["UF do CRM", "Opcional. Sigla do estado, por exemplo MA."],
    ["Hospital", `Mantenha "${unitName}". Linha de outro hospital é recusada.`],
    ["Papel", `Obrigatório. Um destes: ${ROLE_OPTIONS.filter((role) => role.value !== "admin").map((role) => role.label).join("; ")}.`],
    ["Setores", `Opcional. Um ou mais, separados por vírgula: ${DEPARTMENTS.map((dept) => DEPARTMENT_LABELS[dept]).join(", ")}.`],
    [""],
    ["Depois da importação, cada pessoa recebe um link de primeiro acesso, confirma o CPF e define a própria senha."],
  ]);
  guide["!cols"] = [{ wch: 22 }, { wch: 100 }];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, "Equipe");
  XLSX.utils.book_append_sheet(workbook, guide, "Instruções");
  XLSX.writeFile(workbook, "passomed-modelo-importacao-usuarios.xlsx");
}

export function firstAccessUrl(token: string, origin: string = window.location.origin): string {
  return `${origin}${import.meta.env.BASE_URL}primeiro-acesso?c=${encodeURIComponent(token)}`;
}
