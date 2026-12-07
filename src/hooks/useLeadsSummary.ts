import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { db } from "@/integrations/supabase/untyped";
import { useHospital } from "@/contexts/HospitalContext";

export interface LeadsSummary {
  total: number;
  new: number;
  today: number;
  last_7_days: number;
  beds_in_pipeline: number;
}

const POLL_MS = 60_000;
const SEEN_KEY = "passomed.leads.seenTotal";

const readSeen = (): number | null => {
  try {
    const raw = window.localStorage.getItem(SEEN_KEY);
    return raw === null ? null : Number(raw) || 0;
  } catch { return null; }
};
const writeSeen = (total: number) => { try { window.localStorage.setItem(SEEN_KEY, String(total)); } catch { /* sem armazenamento */ } };

/** Avisos do navegador (fora da aba): disponíveis, e se já foram autorizados. */
export const browserAlertsState = (): "unsupported" | NotificationPermission =>
  typeof window === "undefined" || !("Notification" in window) ? "unsupported" : Notification.permission;

export async function enableBrowserAlerts(): Promise<"unsupported" | NotificationPermission> {
  if (browserAlertsState() === "unsupported") return "unsupported";
  try { return await Notification.requestPermission(); } catch { return Notification.permission; }
}

function browserAlert(text: string) {
  if (browserAlertsState() !== "granted") return;
  try {
    const n = new Notification("PassoMed · cadastro novo", { body: text, tag: "passomed-lead", icon: `${import.meta.env.BASE_URL}android-chrome-192x192.png` });
    n.onclick = () => { window.focus(); window.location.assign(`${import.meta.env.BASE_URL}admin/leads`); };
  } catch { /* navegador recusou */ }
}

/**
 * Resumo dos cadastros da landing para o operador da plataforma.
 * Reconsulta a cada minuto e avisa quando chega cadastro novo: na tela, pelo aviso do
 * navegador (se autorizado, mesmo com a aba em segundo plano) e ao reabrir a gestão,
 * contando o que chegou desde a última visita neste navegador.
 */
export function useLeadsSummary({ notify = false }: { notify?: boolean } = {}) {
  const { isPlatformAdmin } = useHospital();
  const [summary, setSummary] = useState<LeadsSummary | null>(null);
  const lastTotal = useRef<number | null>(null);

  const refresh = useCallback(async () => {
    if (!isPlatformAdmin) return;
    const { data, error } = await db.rpc("sales_leads_summary");
    if (error || !data) return;
    const next = data as LeadsSummary;
    const baseline = lastTotal.current ?? (notify ? readSeen() : null);
    if (notify && baseline !== null && next.total > baseline) {
      const arrived = next.total - baseline;
      const text = arrived === 1 ? "Chegou um cadastro novo pela landing." : `Chegaram ${arrived} cadastros novos pela landing.`;
      browserAlert(text);
      toast.info(text, {
        action: { label: "Ver", onClick: () => window.location.assign(`${import.meta.env.BASE_URL}admin/leads`) },
        duration: 10_000,
      });
    }
    lastTotal.current = next.total;
    if (notify) writeSeen(next.total);
    setSummary(next);
  }, [isPlatformAdmin, notify]);

  useEffect(() => {
    if (!isPlatformAdmin) {
      setSummary(null);
      return;
    }
    refresh();
    const timer = window.setInterval(() => {
      if (notify || document.visibilityState === "visible") refresh();
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [isPlatformAdmin, refresh, notify]);

  return { summary, refresh };
}
