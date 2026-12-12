/**
 * Demonstração do PassoMed: o "Hospital Modelo" roda inteiro dentro do navegador, com um banco
 * simulado em memória (src/demo/demoFetch.ts). Nada vai para o banco real, nada entra na carteira
 * de instituições e nada exige configuração: é só abrir passomed.com.br/demo.
 *
 * O modo vale só para a aba em que foi aberto (sessionStorage). Ao entrar, as preferências locais
 * do usuário real (unidade selecionada, marca em cache, menu) são guardadas e voltam ao sair.
 */
const FLAG = "passomed.demo";
const SNAPSHOT = "passomed.demo.snapshot";
export const DEMO_STORE_KEY = "passomed.demo.store.v1";
export const DEMO_AUTH_KEY = "passomed-demo-auth";
export const DEMO_UNIT_ID = "00000000-0000-4000-8000-0000000d3e30";
export const DEMO_STATE_ID = "00000000-0000-4000-8000-0000000d3e31";
export const DEMO_USER_ID = "00000000-0000-4000-8000-0000000d3e32";

const LOCAL_PREFIXES = ["passomed.", "selected_", "hapmap.", "sb-"];

export function isDemoMode(): boolean {
  try { return typeof window !== "undefined" && window.sessionStorage.getItem(FLAG) === "1"; } catch { return false; }
}

function base() {
  return (import.meta.env.BASE_URL || "/").replace(/\/?$/, "/");
}

function demoSession() {
  const exp = Math.floor(Date.now() / 1000) + 60 * 60 * 12;
  const user = {
    id: DEMO_USER_ID, aud: "authenticated", role: "authenticated", email: "demonstracao@sistema.local",
    app_metadata: { provider: "email" }, user_metadata: { full_name: "Gestor Demonstração" }, created_at: new Date().toISOString(),
  };
  const b64 = (o: unknown) => btoa(JSON.stringify(o)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
  return {
    access_token: `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: DEMO_USER_ID, exp, role: "authenticated", email: user.email })}.demo`,
    refresh_token: "demo", token_type: "bearer", expires_in: 60 * 60 * 12, expires_at: exp, user,
  };
}

/** Abre a demonstração nesta aba e recarrega o app já no modo demo. */
export function enterDemo(department: "URGÊNCIA E EMERGÊNCIA ADULTO" | "UTI" = "URGÊNCIA E EMERGÊNCIA ADULTO") {
  const snapshot: Record<string, string> = {};
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i) ?? "";
      if (LOCAL_PREFIXES.some((p) => key.startsWith(p))) snapshot[key] = localStorage.getItem(key) ?? "";
    }
    if (!sessionStorage.getItem(SNAPSHOT)) sessionStorage.setItem(SNAPSHOT, JSON.stringify(snapshot));
    sessionStorage.setItem(FLAG, "1");
    sessionStorage.setItem(DEMO_AUTH_KEY, JSON.stringify(demoSession()));
    localStorage.setItem("selected_state_id", DEMO_STATE_ID);
    localStorage.setItem("selected_hospital_id", DEMO_UNIT_ID);
    localStorage.setItem("selected_department", department);
    localStorage.removeItem("passomed.branding-cache.v1");
  } catch { /* sem armazenamento: a demo não abre */ }
  window.location.replace(base());
}

/** Volta os dados da demonstração ao estado inicial (pacientes, notas e movimentações de exemplo). */
export function resetDemo() {
  try { sessionStorage.removeItem(DEMO_STORE_KEY); } catch { /* nada a limpar */ }
  window.location.reload();
}

/** Sai da demonstração e devolve as preferências locais do usuário real. */
export function exitDemo(to: string = "admin") {
  try {
    const raw = sessionStorage.getItem(SNAPSHOT);
    const snapshot = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    for (let i = localStorage.length - 1; i >= 0; i -= 1) {
      const key = localStorage.key(i) ?? "";
      if (LOCAL_PREFIXES.some((p) => key.startsWith(p)) && !(key in snapshot)) localStorage.removeItem(key);
    }
    for (const [key, value] of Object.entries(snapshot)) localStorage.setItem(key, value);
    [FLAG, SNAPSHOT, DEMO_STORE_KEY, DEMO_AUTH_KEY].forEach((k) => sessionStorage.removeItem(k));
  } catch { /* segue */ }
  window.location.replace(base() + to);
}
