import type { DragEvent } from "react";
import { db } from "@/integrations/supabase/untyped";

/**
 * Arrastar um paciente de um leito para outro (lista e grade).
 * Leito de destino vago: o paciente muda de leito. Ocupado: os dois trocam (com confirmação).
 */
export const BED_MIME = "application/x-passomed-bed";

type DropHandler = (sourceId: string, targetId: string) => void;
let handler: DropHandler | null = null;
export function setBedDropHandler(next: DropHandler | null) { handler = next; }

const root = () => document.documentElement;

/** Para o que é arrastado: o cartão pequeno da grade ou o número do leito na lista. */
export function bedDragProps(patientId: string, enabled: boolean) {
  if (!enabled) return {};
  return {
    draggable: true,
    onDragStart: (e: DragEvent<HTMLElement>) => {
      e.dataTransfer.setData(BED_MIME, patientId);
      e.dataTransfer.effectAllowed = "move";
      root().setAttribute("data-bed-dragging", "1");
    },
    onDragEnd: () => {
      root().removeAttribute("data-bed-dragging");
      document.querySelectorAll("[data-bed-drop]").forEach((el) => el.removeAttribute("data-bed-drop"));
    },
  };
}

/** Para onde se solta: qualquer leito (ocupado ou vago). */
export function bedDropProps(patientId: string) {
  return {
    onDragOver: (e: DragEvent<HTMLElement>) => {
      if (!e.dataTransfer.types.includes(BED_MIME)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      e.currentTarget.setAttribute("data-bed-drop", "1");
    },
    onDragLeave: (e: DragEvent<HTMLElement>) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) e.currentTarget.removeAttribute("data-bed-drop");
    },
    onDrop: (e: DragEvent<HTMLElement>) => {
      const sourceId = e.dataTransfer.getData(BED_MIME);
      e.currentTarget.removeAttribute("data-bed-drop");
      root().removeAttribute("data-bed-dragging");
      if (!sourceId) return;
      e.preventDefault();
      e.stopPropagation();
      if (sourceId !== patientId) handler?.(sourceId, patientId);
    },
  };
}

/**
 * Notas clínicas ativas ligadas a estes leitos. As notas ficam presas ao registro do leito; numa troca
 * em que os dados mudam de registro elas não acompanham o paciente. Enquanto o banco não tiver a função
 * que as leva junto, a troca é bloqueada quando há notas — melhor do que uma nota no paciente errado.
 */
export async function activeClinicalNotesCount(patientIds: string[]): Promise<number> {
  const ids = patientIds.filter(Boolean);
  if (ids.length === 0) return 0;
  const { count, error } = await db.from("clinical_notes").select("id", { count: "exact", head: true }).in("patient_id", ids).is("archived_at", null);
  if (error) return 0; // tabela inacessível: não há notas visíveis para se perder
  return count ?? 0;
}

export const NOTES_BLOCK_MESSAGE =
  "Este paciente tem notas clínicas e o destino escolhido cria um registro novo, que não as levaria junto. Arraste o paciente para um leito da lista (ou use Trocar de leito) para que tudo o acompanhe.";
