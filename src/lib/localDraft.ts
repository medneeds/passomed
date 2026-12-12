/**
 * Rascunho local de formulário: guarda o que foi digitado e ainda não foi gravado,
 * para sobreviver a troca de etapa, de aba ou recarga da página.
 * Fica só neste navegador e é apagado quando o formulário é salvo.
 */
const PREFIX = "passomed.draft.";

export function readDraft<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function writeDraft(key: string, value: unknown) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    /* armazenamento indisponível: segue sem rascunho */
  }
}

export function clearDraft(key: string) {
  try {
    localStorage.removeItem(PREFIX + key);
  } catch {
    /* nada a limpar */
  }
}
