/**
 * Descobre de qual instituição é o endereço aberto, ANTES do login, para a
 * tela de entrada já sair com a marca certa.
 *
 * Ordem: parâmetro `?i=slug` → subdomínio (slug.dominio-base) → slug usado
 * nesta aba. A lembrança vale só para a aba (sessionStorage): abrir o endereço
 * puro de novo mostra a marca padrão da plataforma, e não a do último hospital
 * visitado.
 */
const STORAGE_KEY = "passomed.institution-slug";
/** Marca que esta aba entrou no ambiente de uma instituição pelo endereço dela (?i= ou subdomínio). */
const ENTERED_KEY = "passomed.entered-institution";
const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/;
const RESERVED = new Set(["www", "app", "api", "admin", "login", "painel", "staging", "homolog"]);
/** Caminhos do próprio sistema: nenhuma instituição pode usar um deles como endereço. */
const RESERVED_PATHS = new Set([
  ...RESERVED, "auth", "entrar", "landing", "documents", "movements", "dashboard", "assets", "primeiro-acesso",
  "privacidade", "termos", "sepsis-protocol", "i", "settings", "perfil", "profile", "help", "ajuda", "suporte", "contato",
]);

/** O endereço pode virar passomed.com.br/<slug>? */
export function isUsableSlug(value: string | null | undefined): value is string {
  return isValidSlug(value) && !RESERVED_PATHS.has(value);
}

/** Endereço próprio da instituição dentro do PassoMed: passomed.com.br/<slug>. */
export function institutionUrl(slug: string, origin: string = window.location.origin, base: string = import.meta.env.BASE_URL): string {
  return `${origin}${base}${slug}`;
}

/** Entrada pelo endereço próprio: guarda a instituição desta aba. */
export function enterInstitution(slug: string): void {
  remember(slug);
  markEntered(true);
}

export function isValidSlug(value: string | null | undefined): value is string {
  return !!value && SLUG_RE.test(value);
}

export function slugFromHostname(hostname: string, baseDomain?: string | null): string | null {
  const base = (baseDomain || "").trim().toLowerCase().replace(/^\./, "");
  const host = hostname.toLowerCase();
  if (!base || host === base || !host.endsWith(`.${base}`)) return null;
  const label = host.slice(0, -(base.length + 1));
  if (label.includes(".") || RESERVED.has(label) || !isValidSlug(label)) return null;
  return label;
}

export function resolveInstitutionSlug(
  location: Pick<Location, "search" | "hostname"> = window.location,
  baseDomain: string | undefined = import.meta.env.VITE_BASE_DOMAIN,
): string | null {
  const fromQuery = new URLSearchParams(location.search).get("i")?.trim().toLowerCase();
  if (isValidSlug(fromQuery)) {
    remember(fromQuery);
    markEntered(true);
    return fromQuery;
  }
  const fromHost = slugFromHostname(location.hostname, baseDomain);
  if (fromHost) return fromHost;
  try {
    const stored = sessionStorage.getItem(STORAGE_KEY);
    return isValidSlug(stored) ? stored : null;
  } catch {
    return null;
  }
}

function markEntered(on: boolean): void {
  try {
    if (on) sessionStorage.setItem(ENTERED_KEY, "1");
    else sessionStorage.removeItem(ENTERED_KEY);
  } catch { /* sem armazenamento */ }
}

/**
 * O operador da plataforma só vê o mapa quando entrou de propósito no ambiente de uma
 * instituição (pelo endereço dela). No endereço puro do PassoMed ele vê a página institucional.
 */
export function hasEnteredInstitution(
  location: Pick<Location, "search" | "hostname"> = window.location,
  baseDomain: string | undefined = import.meta.env.VITE_BASE_DOMAIN,
): boolean {
  if (isValidSlug(new URLSearchParams(location.search).get("i")?.trim().toLowerCase())) { markEntered(true); return true; }
  if (slugFromHostname(location.hostname, baseDomain)) return true;
  try { return sessionStorage.getItem(ENTERED_KEY) === "1"; } catch { return false; }
}

export function remember(slug: string | null): void {
  if (!slug) markEntered(false);
  try {
    if (slug && isValidSlug(slug)) sessionStorage.setItem(STORAGE_KEY, slug);
    else sessionStorage.removeItem(STORAGE_KEY);
    // versões anteriores guardavam no localStorage; limpa o resíduo
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* navegador sem armazenamento: segue sem lembrar */
  }
}
