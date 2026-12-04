import { useSyncExternalStore } from "react";

/** Formato do mapa de leitos: lista (padrão, cartão completo) ou grade (cartões compactos). */
export type MapView = "list" | "grid";

const KEY = "passomed.map-view";
const listeners = new Set<() => void>();

function read(): MapView {
  try { return localStorage.getItem(KEY) === "grid" ? "grid" : "list"; } catch { return "list"; }
}
let current: MapView = read();

export function setMapView(next: MapView) {
  if (next === current) return;
  current = next;
  try { localStorage.setItem(KEY, next); } catch { /* sem armazenamento: vale só nesta sessão */ }
  listeners.forEach((l) => l());
}

export function useMapView(): MapView {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => { listeners.delete(l); }; },
    () => current,
    () => "list",
  );
}

/** Volta para a lista e leva a tela até o cartão completo do paciente. */
export function openPatientInList(patientId: string) {
  setMapView("list");
  setBedFilter("all");
  window.setTimeout(() => {
    const card = document.querySelector<HTMLElement>(`[data-patient-id="${CSS.escape(patientId)}"]`);
    if (!card) return;
    card.scrollIntoView({ behavior: "smooth", block: "center" });
    card.classList.add("bed-grid-focus");
    window.setTimeout(() => card.classList.remove("bed-grid-focus"), 1800);
  }, 120);
}

/** Filtro do mapa: todos os leitos, só ocupados ou só livres. */
export type BedFilter = "all" | "occupied" | "vacant";
const filterListeners = new Set<() => void>();
let currentFilter: BedFilter = "all";

export function setBedFilter(next: BedFilter) {
  if (next === currentFilter) return;
  currentFilter = next;
  // O mapa esconde as linhas pelo atributo; nada é alterado nos dados.
  if (next === "all") document.documentElement.removeAttribute("data-bed-filter");
  else document.documentElement.setAttribute("data-bed-filter", next);
  filterListeners.forEach((l) => l());
}

export function useBedFilter(): BedFilter {
  return useSyncExternalStore(
    (l) => { filterListeners.add(l); return () => { filterListeners.delete(l); }; },
    () => currentFilter,
    () => "all",
  );
}
