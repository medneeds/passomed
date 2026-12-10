/**
 * Organização do repositório sem mudar o banco: setor, pasta, paciente e data do documento
 * ficam em etiquetas com prefixo, dentro do campo `tags` que o arquivo já tem
 * ("SETOR:UTI", "PASTA:PROTOCOLOS", "PACIENTE:JOSÉ DA SILVA", "DATA:2026-12-09").
 * As demais etiquetas continuam livres.
 */
export interface RepositoryMeta {
  /** Setor (departamento) dono do arquivo; vazio = geral da unidade (arquivos antigos). */
  sector: string;
  folder: string;
  patient: string;
  /** Data do documento, AAAA-MM-DD. */
  docDate: string;
  /** Etiquetas livres. */
  tags: string[];
}

export interface RepositoryEntry {
  file_name: string;
  description?: string | null;
  tags?: string[] | null;
  created_at: string;
}

const PREFIX = { sector: "SETOR:", folder: "PASTA:", patient: "PACIENTE:", docDate: "DATA:" } as const;
const clean = (value: string) => value.replace(/\s+/g, " ").trim().toUpperCase();
const fold = (value: string) => value.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase();

export function readMeta(tags?: string[] | null): RepositoryMeta {
  const meta: RepositoryMeta = { sector: "", folder: "", patient: "", docDate: "", tags: [] };
  for (const raw of tags ?? []) {
    const tag = String(raw ?? "").trim();
    const upper = tag.toUpperCase();
    if (upper.startsWith(PREFIX.sector)) meta.sector = clean(tag.slice(PREFIX.sector.length));
    else if (upper.startsWith(PREFIX.folder)) meta.folder = clean(tag.slice(PREFIX.folder.length));
    else if (upper.startsWith(PREFIX.patient)) meta.patient = clean(tag.slice(PREFIX.patient.length));
    else if (upper.startsWith(PREFIX.docDate)) {
      const value = tag.slice(PREFIX.docDate.length).trim();
      if (/^\d{4}-\d{2}-\d{2}$/.test(value)) meta.docDate = value;
    } else if (tag) meta.tags.push(clean(tag));
  }
  return meta;
}

export function buildTags(meta: Partial<RepositoryMeta>): string[] {
  const out: string[] = [];
  if (meta.sector?.trim()) out.push(PREFIX.sector + clean(meta.sector));
  if (meta.folder?.trim()) out.push(PREFIX.folder + clean(meta.folder));
  if (meta.patient?.trim()) out.push(PREFIX.patient + clean(meta.patient));
  if (meta.docDate && /^\d{4}-\d{2}-\d{2}$/.test(meta.docDate)) out.push(PREFIX.docDate + meta.docDate);
  const seen = new Set<string>();
  for (const tag of meta.tags ?? []) {
    const value = clean(tag).replace(/^(SETOR|PASTA|PACIENTE|DATA):/, "");
    if (value && !seen.has(value)) { seen.add(value); out.push(value); }
  }
  return out;
}

/** Dia de referência do arquivo (AAAA-MM-DD): a data do documento ou, na falta, a do envio. */
export function fileDay(entry: RepositoryEntry, meta = readMeta(entry.tags)): string {
  if (meta.docDate) return meta.docDate;
  const d = new Date(entry.created_at);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export const formatDay = (day: string) => (/^\d{4}-\d{2}-\d{2}$/.test(day) ? `${day.slice(8)}/${day.slice(5, 7)}/${day.slice(0, 4)}` : "");

export interface RepositoryFilter {
  /** Setor em foco; null = todos os setores. Arquivos sem setor (antigos) aparecem em qualquer setor. */
  sector: string | null;
  /** undefined = todas as pastas; "" = sem pasta; nome = só aquela pasta. */
  folder?: string;
  query?: string;
  patient?: string;
  /** Período pela data do arquivo, AAAA-MM-DD, extremos incluídos. */
  from?: string;
  to?: string;
}

const inSector = (meta: RepositoryMeta, sector: string | null) => sector === null || !meta.sector || meta.sector === clean(sector);

export function filterFiles<T extends RepositoryEntry>(files: T[], filter: RepositoryFilter): T[] {
  const query = fold(filter.query ?? "").trim();
  const patient = fold(filter.patient ?? "").trim();
  return files.filter((file) => {
    const meta = readMeta(file.tags);
    if (!inSector(meta, filter.sector)) return false;
    if (filter.folder !== undefined && meta.folder !== clean(filter.folder)) return false;
    if (patient && !fold(meta.patient).includes(patient)) return false;
    if (query) {
      const haystack = fold([file.file_name, file.description ?? "", meta.patient, meta.folder, ...meta.tags].join(" "));
      if (!query.split(/\s+/).every((word) => haystack.includes(word))) return false;
    }
    const day = fileDay(file, meta);
    if (filter.from && (!day || day < filter.from)) return false;
    if (filter.to && (!day || day > filter.to)) return false;
    return true;
  });
}

/** Pastas do setor com a quantidade de arquivos, em ordem alfabética, mais os sem pasta. */
export function folderCounts(files: RepositoryEntry[], sector: string | null): { folders: { name: string; count: number }[]; loose: number; total: number } {
  const counts = new Map<string, number>();
  let loose = 0;
  let total = 0;
  for (const file of files) {
    const meta = readMeta(file.tags);
    if (!inSector(meta, sector)) continue;
    total++;
    if (meta.folder) counts.set(meta.folder, (counts.get(meta.folder) ?? 0) + 1);
    else loose++;
  }
  const folders = [...counts.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  return { folders, loose, total };
}

/** Pacientes já citados nos arquivos do setor (para sugerir no filtro e no envio). */
export function knownPatients(files: RepositoryEntry[], sector: string | null): string[] {
  const names = new Set<string>();
  for (const file of files) {
    const meta = readMeta(file.tags);
    if (meta.patient && inSector(meta, sector)) names.add(meta.patient);
  }
  return [...names].sort((a, b) => a.localeCompare(b, "pt-BR"));
}

const pad = (n: number) => String(n).padStart(2, "0");
export const isoDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Período pronto ("hoje", "7 dias", "30 dias") como intervalo de datas. */
export function presetRange(preset: "today" | "7d" | "30d", now = new Date()): { from: string; to: string } {
  const from = new Date(now);
  if (preset === "7d") from.setDate(from.getDate() - 6);
  if (preset === "30d") from.setDate(from.getDate() - 29);
  return { from: isoDay(from), to: isoDay(now) };
}
