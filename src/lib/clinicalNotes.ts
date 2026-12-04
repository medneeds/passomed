/** Notas clínicas do paciente (admissão, avaliação, evolução, intercorrência, complementar). */
export type ClinicalNoteType = "admissao" | "avaliacao" | "evolucao" | "intercorrencia" | "complementar";

export interface ClinicalNote {
  id: string;
  patient_id: string | null;
  note_type: ClinicalNoteType;
  content: string;
  rectifies_id: string | null;
  author_name: string | null;
  author_role: string | null;
  created_at: string;
}

export const NOTE_TYPES: { value: ClinicalNoteType; label: string; short: string; hint: string; dot: string; chip: string }[] = [
  { value: "admissao", label: "Admissão", short: "ADM", hint: "História admissional, anamnese e exame de entrada", dot: "note-dot", chip: "note-chip" },
  { value: "avaliacao", label: "Avaliação", short: "AVAL", hint: "Avaliação específica ou de especialidade", dot: "note-dot", chip: "note-chip" },
  { value: "evolucao", label: "Evolução", short: "EVOL", hint: "Evolução do período", dot: "note-dot", chip: "note-chip" },
  { value: "intercorrencia", label: "Intercorrência", short: "INTERC", hint: "Evento agudo e conduta tomada", dot: "note-dot", chip: "note-chip" },
  { value: "complementar", label: "Complementar", short: "COMPL", hint: "Informação adicional ou avaliação complementar", dot: "note-dot", chip: "note-chip" },
];

export const noteTypeMeta = (type: string) => NOTE_TYPES.find((item) => item.value === type) ?? NOTE_TYPES[4];

/** 04/12 01:32 — o ano só aparece quando não é o corrente. */
export function formatNoteDate(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  const day = `${pad(date.getDate())}/${pad(date.getMonth() + 1)}`;
  const year = date.getFullYear() === now.getFullYear() ? "" : `/${date.getFullYear()}`;
  return `${day}${year} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Primeiras linhas da nota, em uma só, para o histórico resumido. */
export function notePreview(content: string, max = 110): string {
  const flat = content.replace(/[#*_>`-]+/g, " ").replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max - 1).trimEnd()}…` : flat;
}

export function countByType(notes: Pick<ClinicalNote, "note_type">[]): Record<ClinicalNoteType, number> {
  const counts = { admissao: 0, avaliacao: 0, evolucao: 0, intercorrencia: 0, complementar: 0 } as Record<ClinicalNoteType, number>;
  for (const note of notes) if (note.note_type in counts) counts[note.note_type] += 1;
  return counts;
}

/** Notas que foram retificadas por outra mais nova (ficam marcadas no histórico). */
export function rectifiedIds(notes: Pick<ClinicalNote, "rectifies_id">[]): Set<string> {
  return new Set(notes.map((note) => note.rectifies_id).filter((id): id is string => !!id));
}
