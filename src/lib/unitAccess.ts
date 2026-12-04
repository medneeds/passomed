import { UNITS, type UnitEntry } from "@/config/units";

const STORAGE_KEY = "passomed.unit-access";

/** Minúsculas e sem acentos, para a busca não depender de como a pessoa digita. */
export function fold(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

export function findUnit(slug: string | null | undefined, units: UnitEntry[] = UNITS): UnitEntry | null {
  if (!slug) return null;
  return units.find((unit) => unit.slug === slug.toLowerCase()) ?? null;
}

/** Busca por nome do hospital, nome da plataforma, local ou palavra-chave. */
export function searchUnits(query: string, units: UnitEntry[] = UNITS): UnitEntry[] {
  const terms = fold(query).split(/\s+/).filter(Boolean);
  if (terms.join("").length < 2) return [];
  return units.filter((unit) => {
    const haystack = fold([unit.name, unit.product, unit.location, unit.slug, ...(unit.keywords ?? [])].filter(Boolean).join(" "));
    return terms.every((term) => haystack.includes(term));
  });
}

export function normalizeCode(code: string): string {
  return code.replace(/\s+/g, "").toUpperCase();
}

export async function hashUnitCode(slug: string, code: string): Promise<string> {
  const data = new TextEncoder().encode(`passomed:${slug}:${normalizeCode(code)}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function verifyUnitCode(unit: UnitEntry, code: string): Promise<boolean> {
  if (!normalizeCode(code)) return false;
  return (await hashUnitCode(unit.slug, code)) === unit.codeHash;
}

function readUnlocked(): string[] {
  try {
    const parsed = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string") : [];
  } catch {
    return [];
  }
}

/** Vale só para a aba: fechar o navegador pede o código de novo. */
export function unlockUnit(slug: string): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(new Set([...readUnlocked(), slug]))));
  } catch {
    /* sem armazenamento: o código será pedido de novo */
  }
}

export function isUnitUnlocked(slug: string): boolean {
  return readUnlocked().includes(slug);
}

/** Endereço do login da unidade, depois do código conferido. */
export function unitLoginUrl(unit: UnitEntry): string {
  if (unit.externalLoginUrl) return `${unit.externalLoginUrl}?k=${unit.codeHash}`;
  return `${import.meta.env.BASE_URL}auth?i=${unit.slug}`;
}
