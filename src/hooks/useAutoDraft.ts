import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

/**
 * Rascunho automático dos formulários da implantação (/admin): o que é digitado fica guardado neste
 * navegador, por instituição e por etapa, e volta quando a pessoa retorna à tela — mesmo depois de
 * trocar de aba ou fechar a janela. Some quando o formulário é salvo (clearDraft) ou após 14 dias.
 * Nada vai para o banco antes do "Salvar": o rascunho é só uma rede de segurança local.
 */
const PREFIX = "passomed:rascunho:";
const MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000;

export function readDraft<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { v: T; at: number };
    if (!parsed || typeof parsed.at !== "number" || Date.now() - parsed.at > MAX_AGE_MS) {
      localStorage.removeItem(PREFIX + key);
      return null;
    }
    return parsed.v;
  } catch {
    return null;
  }
}

export function writeDraft<T>(key: string, value: T) {
  try { localStorage.setItem(PREFIX + key, JSON.stringify({ v: value, at: Date.now() })); } catch { /* sem espaço ou modo privado */ }
}

export function clearDraft(key: string | null | undefined) {
  if (!key) return;
  try { localStorage.removeItem(PREFIX + key); } catch { /* ignore */ }
}

/**
 * Liga o rascunho a um estado de formulário.
 * - `ready`: o formulário já recebeu os dados do banco (só então o rascunho é aplicado por cima).
 * - `onRestore`: aplica o rascunho no estado da tela.
 * Só grava depois que a pessoa mexe (valor diferente do que estava na tela ao abrir).
 */
export function useAutoDraft<T>(key: string | null, value: T, opts: { ready: boolean; onRestore: (draft: T) => void; isEmpty?: (v: T) => boolean }) {
  const { ready, onRestore, isEmpty } = opts;
  const baseline = useRef<string | null>(null);
  const restoredFor = useRef<string | null>(null);
  const [restored, setRestored] = useState(false);
  const serialized = JSON.stringify(value);

  useEffect(() => {
    if (!key || !ready || restoredFor.current === key) return;
    restoredFor.current = key;
    const draft = readDraft<T>(key);
    if (draft !== null && JSON.stringify(draft) !== serialized) {
      onRestore(draft);
      baseline.current = JSON.stringify(draft);
      setRestored(true);
      toast.info("Rascunho restaurado", { description: "Continue de onde parou. Ele só vale depois de salvar." });
    } else {
      baseline.current = serialized;
      setRestored(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ready]);

  useEffect(() => {
    if (!key || !ready || restoredFor.current !== key || baseline.current === null) return;
    const backToStart = serialized === baseline.current;
    const t = window.setTimeout(() => {
      // Voltou ao que estava ao abrir (ou ficou vazio): não há rascunho a guardar.
      if (backToStart || isEmpty?.(value)) clearDraft(key);
      else writeDraft(key, value);
    }, 400);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ready, serialized]);

  return { restored };
}
