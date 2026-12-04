/**
 * Situação de um item de lista do cartão (pendência, plano, exame), guardada no
 * próprio texto como um sinal no início — assim acompanha o item em cópias,
 * impressões e transferências, sem depender de coluna nova no banco.
 *
 * Formatos (legíveis também na impressão):
 *   "◷ 04/12 09:38 · TC DE TÓRAX"                 pendente desde 04/12 09:38
 *   "✓ 04/12 09:38 → 04/12 11:10 · TC DE TÓRAX"   concluído às 11:10 (estava pendente desde 09:38)
 *   "✓ 04/12 11:10 · TC DE TÓRAX"                 concluído, sem ter passado por pendente
 * Itens antigos ("◷ TEXTO", "✓ TEXTO") continuam valendo, só sem horário.
 */
export type ItemStatus = "none" | "pending" | "done";

const PENDING_MARK = "◷ ";
const DONE_MARK = "✓ ";
const STAMP = String.raw`\d{2}/\d{2} \d{2}:\d{2}`;
const PENDING_RE = new RegExp(`^◷ (?:(${STAMP}) · )?`);
const DONE_RE = new RegExp(`^✓ (?:(?:(${STAMP}) → )?(${STAMP}) · )?`);

export interface ParsedItem { status: ItemStatus; text: string; since: string | null; doneAt: string | null }

export function parseItem(item: string): ParsedItem {
  if (item.startsWith(DONE_MARK)) {
    const m = item.match(DONE_RE)!;
    return { status: "done", text: item.slice(m[0].length), since: m[1] || null, doneAt: m[2] || null };
  }
  if (item.startsWith(PENDING_MARK)) {
    const m = item.match(PENDING_RE)!;
    return { status: "pending", text: item.slice(m[0].length), since: m[1] || null, doneAt: null };
  }
  return { status: "none", text: item, since: null, doneAt: null };
}

export function buildItem(p: ParsedItem): string {
  if (p.status === "pending") return PENDING_MARK + (p.since ? `${p.since} · ` : "") + p.text;
  if (p.status === "done") return DONE_MARK + (p.doneAt ? `${p.since ? `${p.since} → ` : ""}${p.doneAt} · ` : "") + p.text;
  return p.text;
}

const two = (n: number) => String(n).padStart(2, "0");
export const formatStamp = (d: Date) => `${two(d.getDate())}/${two(d.getMonth() + 1)} ${two(d.getHours())}:${two(d.getMinutes())}`;

/** "04/12 09:38" → data mais recente que não esteja no futuro (o ano não é guardado). */
export function stampToDate(stamp: string | null, now: Date = new Date()): Date | null {
  const m = stamp?.match(/^(\d{2})\/(\d{2}) (\d{2}):(\d{2})$/);
  if (!m) return null;
  const d = new Date(now.getFullYear(), Number(m[2]) - 1, Number(m[1]), Number(m[3]), Number(m[4]));
  if (d.getTime() > now.getTime() + 60_000) d.setFullYear(d.getFullYear() - 1);
  return d;
}

/** Tempo decorrido curto: "12min", "3h10", "2d 4h". */
export function formatElapsed(from: Date, to: Date = new Date()): string {
  const min = Math.max(0, Math.floor((to.getTime() - from.getTime()) / 60_000));
  if (min < 60) return `${min}min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}h${two(min % 60)}`;
  return `${Math.floor(h / 24)}d ${h % 24}h`;
}

export const getItemStatus = (item: string): ItemStatus => parseItem(item).status;
export const stripItemStatus = (item: string): string => parseItem(item).text;

/** Troca só o texto, mantendo a situação e os horários. */
export function replaceItemText(item: string, text: string): string {
  return buildItem({ ...parseItem(item), text });
}

export function setItemStatus(item: string, status: ItemStatus, now: Date = new Date()): string {
  const p = parseItem(item);
  if (status === p.status) return item;
  if (status === "pending") return buildItem({ status, text: p.text, since: formatStamp(now), doneAt: null });
  if (status === "done") return buildItem({ status, text: p.text, since: p.status === "pending" ? p.since : null, doneAt: formatStamp(now) });
  return p.text;
}

/** Clicar na situação que já está marcada tira a marca. */
export function toggleItemStatus(item: string, status: Exclude<ItemStatus, "none">, now: Date = new Date()): string {
  return setItemStatus(item, getItemStatus(item) === status ? "none" : status, now);
}
