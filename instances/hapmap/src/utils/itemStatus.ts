/**
 * Situação de um item de lista do cartão (pendência, plano, exame), guardada no
 * próprio texto como um sinal no início — assim acompanha o item em cópias,
 * impressões e transferências, sem depender de coluna nova no banco.
 */
export type ItemStatus = "none" | "pending" | "done";

const PENDING_MARK = "◷ ";
const DONE_MARK = "✓ ";

export function getItemStatus(item: string): ItemStatus {
  if (item.startsWith(DONE_MARK)) return "done";
  if (item.startsWith(PENDING_MARK)) return "pending";
  return "none";
}

export function stripItemStatus(item: string): string {
  const status = getItemStatus(item);
  if (status === "done") return item.slice(DONE_MARK.length);
  if (status === "pending") return item.slice(PENDING_MARK.length);
  return item;
}

export function setItemStatus(item: string, status: ItemStatus): string {
  const text = stripItemStatus(item);
  if (status === "done") return DONE_MARK + text;
  if (status === "pending") return PENDING_MARK + text;
  return text;
}

/** sem marca → pendente → concluído → sem marca */
export function cycleItemStatus(item: string): string {
  const next: Record<ItemStatus, ItemStatus> = { none: "pending", pending: "done", done: "none" };
  return setItemStatus(item, next[getItemStatus(item)]);
}
