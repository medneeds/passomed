import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { addMonths } from "./engine";
import { emptyConfig, portaConfig, type MonthSchedule, type SectorConfig, type TeamMessage } from "./model";

/**
 * Guarda das Escalas: uma linha por setor para o que é permanente ("config") e uma por mês.
 * Usa a tabela `esc_state` quando ela existe; enquanto a migração não for aplicada, guarda só
 * neste navegador, para o gestor já poder montar a escala.
 */
const TABLE = "esc_state";
type Stored = SectorConfig | MonthSchedule | EscalaGroup[] | TeamMessage[];
const localKey = (unit: string, dept: string, key: string) => `escalas.${unit}.${dept}.${key}`;

// A tabela ainda não está nos tipos gerados.
const table = () => (supabase as unknown as { from: (t: string) => any }).from(TABLE);

/**
 * Guarda compartilhada entre aparelhos. Enquanto a tabela própria (`esc_state`) não existe, usa
 * linhas reservadas da tabela de anotações da unidade, que já existe: o campo `department` leva
 * o prefixo "ESCALAS::" e o conteúdo é o JSON. As anotações do setor não enxergam essas linhas.
 */
const NOTES = "unit_shared_notes";
const notesTable = () => (supabase as unknown as { from: (t: string) => any }).from(NOTES);
const noteKey = (dept: string, key: string) => `ESCALAS::${dept}::${key}`;
let backend: "esc" | "notes" | "none" | null = null;
let stateId = "";
export const setEscalasScope = (state: string | undefined) => { if (state && state !== stateId) { stateId = state; if (backend === "none") backend = null; } };

async function remoteLoad(unit: string, dept: string, key: string): Promise<{ ok: boolean; data: Stored | null }> {
  if (backend === null || backend === "esc") {
    try {
      const { data, error } = await table().select("data").eq("hospital_unit_id", unit).eq("department", dept).eq("key", key).maybeSingle();
      if (!error) { backend = "esc"; return { ok: true, data: (data?.data as Stored) ?? null }; }
    } catch { /* tenta a guarda reserva */ }
    if (backend === "esc") return { ok: false, data: null };
  }
  if (backend === "none" || !stateId) return { ok: false, data: null };
  try {
    const { data, error } = await notesTable().select("content").eq("hospital_unit_id", unit).eq("state_id", stateId).eq("department", noteKey(dept, key)).maybeSingle();
    if (error) { backend = "none"; return { ok: false, data: null }; }
    backend = "notes";
    return { ok: true, data: data?.content ? (JSON.parse(data.content) as Stored) : null };
  } catch { backend = "none"; return { ok: false, data: null }; }
}
async function remoteSave(unit: string, dept: string, key: string, value: Stored): Promise<boolean> {
  try {
    if (backend === "esc") {
      const { error } = await table().upsert({ hospital_unit_id: unit, department: dept, key, data: value, updated_at: new Date().toISOString() }, { onConflict: "hospital_unit_id,department,key" });
      return !error;
    }
    if (backend === null) await remoteLoad(unit, dept, key);
    if (backend !== "notes" || !stateId) return false;
    const { error } = await notesTable().upsert({ hospital_unit_id: unit, state_id: stateId, department: noteKey(dept, key), content: JSON.stringify(value), updated_at: new Date().toISOString() }, { onConflict: "hospital_unit_id,state_id,department" });
    return !error;
  } catch { return false; }
}
const localLoad = (k: string): Stored | null => { try { const raw = localStorage.getItem(k); return raw ? JSON.parse(raw) : null; } catch { return null; } };
const localSave = (k: string, v: Stored) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sem espaço: segue em memória */ } };

export interface EscalaGroup { id: string; name: string }
/** Grupos de escala dentro do setor (ex.: Líderes e Porta). O primeiro usa as chaves sem prefixo. */
export const defaultGroups = (department: string): EscalaGroup[] =>
  /URG|EMERG/i.test(department) && /ADULT/i.test(department) ? [{ id: "", name: "Líderes" }, { id: "porta", name: "Porta" }] : [{ id: "", name: "Escala do setor" }];

export type UnlockResult = "ok" | "errada" | "sem_senha" | "indisponivel";
const rpc = (fn: string, args: Record<string, unknown>) => (supabase as unknown as { rpc: (f: string, a: unknown) => Promise<{ data: unknown; error: unknown }> }).rpc(fn, args);
export async function unlockEscalas(unit: string, kind: "gestao" | "profissional", password: string): Promise<UnlockResult> {
  try { const { data, error } = await rpc("esc_unlock", { p_unit: unit, p_kind: kind, p_password: password }); return !error && (data === "ok" || data === "errada" || data === "sem_senha") ? data : "indisponivel"; } catch { return "indisponivel"; }
}
export async function setEscalasPassword(unit: string, kind: "gestao" | "profissional", password: string): Promise<boolean> {
  try { const { error } = await rpc("esc_set_password", { p_unit: unit, p_kind: kind, p_password: password }); return !error; } catch { return false; }
}

export function useEscalas(unitId: string | undefined, department: string, month: string, group = "", reloadKey: unknown = 0) {
  const prefix = group ? `${group}:` : "";
  const [groups, setGroupsState] = useState<EscalaGroup[]>(() => defaultGroups(department));
  const [config, setConfigState] = useState<SectorConfig>(emptyConfig);
  const [schedule, setScheduleState] = useState<MonthSchedule | null>(null);
  const [previous, setPrevious] = useState<MonthSchedule | null>(null);
  const [loading, setLoading] = useState(true);
  /** true = salvo no banco da unidade; false = só neste navegador. */
  const [shared, setShared] = useState(false);
  const scope = useRef({ unit: "", dept: "", month: "", prefix: "" });

  useEffect(() => {
    if (!unitId) return;
    let alive = true;
    scope.current = { unit: unitId, dept: department, month, prefix };
    setLoading(true);
    const pull = async () => {
      const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
      const keep = <T,>(next: T) => (prev: T) => (same(prev, next) ? prev : next);
      const load = async (key: string) => {
        const remote = await remoteLoad(unitId, department, key);
        return { remoteOk: remote.ok, value: remote.ok ? remote.data ?? localLoad(localKey(unitId, department, key)) : localLoad(localKey(unitId, department, key)) };
      };
      const [c, s, p, g] = await Promise.all([load(prefix + "config"), load(prefix + month), load(prefix + addMonths(month, -1)), load("groups")]);
      if (!alive) return;
      setGroupsState(keep<EscalaGroup[]>(Array.isArray(g.value) && g.value.length ? (g.value as EscalaGroup[]) : defaultGroups(department)));
      setShared(c.remoteOk);
      setConfigState(keep<SectorConfig>({ ...(group === "porta" ? portaConfig() : emptyConfig()), ...((c.value as SectorConfig) ?? {}) }));
      setScheduleState(keep<MonthSchedule | null>((s.value as MonthSchedule) ?? null));
      setPrevious(keep<MonthSchedule | null>((p.value as MonthSchedule) ?? null));
      setLoading(false);
    };
    void pull();
    // Atualização entre aparelhos: confere o que mudou a cada 12 s, com a aba visível.
    const timer = window.setInterval(() => { if (document.visibilityState === "visible" && Date.now() - lastWrite.current > 4000) void pull(); }, 12000);
    return () => { alive = false; window.clearInterval(timer); };
  }, [unitId, department, month, prefix, group, reloadKey]);

  const lastWrite = useRef(0);
  const persist = useCallback((key: string, value: Stored) => {
    const { unit, dept } = scope.current;
    if (!unit) return;
    lastWrite.current = Date.now();
    localSave(localKey(unit, dept, key), value);
    void remoteSave(unit, dept, key, value).then((ok) => setShared(ok));
  }, []);

  const setConfig = useCallback((next: SectorConfig) => { setConfigState(next); persist(scope.current.prefix + "config", next); }, [persist]);
  const setSchedule = useCallback((next: MonthSchedule) => { setScheduleState(next); persist(scope.current.prefix + scope.current.month, next); }, [persist]);
  const setGroups = useCallback((next: EscalaGroup[]) => { setGroupsState(next); persist("groups", next); }, [persist]);

  return { config, schedule, previous, loading, shared, groups, setConfig, setSchedule, setGroups };
}

/** Resumo de todos os grupos do setor no mês, para o painel do gestor. */
export function useEscalasOverview(unitId: string | undefined, department: string, month: string, groups: EscalaGroup[], refreshKey: unknown) {
  const [data, setData] = useState<{ group: EscalaGroup; config: SectorConfig; schedule: MonthSchedule | null; messages: TeamMessage[] }[]>([]);
  const ids = groups.map((g) => g.id).join(",");
  useEffect(() => {
    if (!unitId) return;
    let alive = true;
    const pull = async () => {
      const out = await Promise.all(groups.map(async (group) => {
        const prefix = group.id ? `${group.id}:` : "";
        const get = async (key: string) => { const r = await remoteLoad(unitId, department, key); return (r.ok ? r.data : null) ?? localLoad(localKey(unitId, department, key)); };
        const [c, s, a] = await Promise.all([get(prefix + "config"), get(prefix + month), get(prefix + "avisos")]);
        return { group, config: { ...(group.id === "porta" ? portaConfig() : emptyConfig()), ...((c as SectorConfig) ?? {}) }, schedule: (s as MonthSchedule) ?? null, messages: Array.isArray(a) ? (a as TeamMessage[]) : [] };
      }));
      if (alive) setData((prev) => (JSON.stringify(prev) === JSON.stringify(out) ? prev : out));
    };
    void pull();
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") void pull(); }, 15000);
    return () => { alive = false; window.clearInterval(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unitId, department, month, ids, refreshKey]);
  return data;
}

/**
 * Confirma quem está publicando: a senha de Gestão das Escalas, quando existe; senão, a senha de
 * acesso do próprio usuário, conferida numa conexão à parte para não mexer na sessão aberta.
 */
export async function verifyPublisher(unit: string, email: string | undefined, password: string): Promise<"ok" | "errada" | "indisponivel"> {
  if (password.length < 4) return "errada";
  const own = await unlockEscalas(unit, "gestao", password);
  if (own === "ok" || own === "errada") return own;
  if (!email) return "indisponivel";
  try {
    const probe = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "escalas-confirma" } });
    const { data, error } = await probe.auth.signInWithPassword({ email, password });
    if (error) return /invalid/i.test(error.message) ? "errada" : "indisponivel";
    if (data.session) void probe.auth.signOut({ scope: "local" }).catch(() => undefined);
    return "ok";
  } catch { return "indisponivel"; }
}

/** Lê a escala mais nova do grupo, aplica a mudança e grava: usado pelo profissional (oferta, check-in). */
export async function updateSchedule(unit: string, department: string, groupId: string, month: string, change: (s: MonthSchedule) => MonthSchedule): Promise<void> {
  const key = (groupId ? `${groupId}:` : "") + month;
  const remote = await remoteLoad(unit, department, key);
  const current = ((remote.ok ? remote.data : null) ?? localLoad(localKey(unit, department, key))) as MonthSchedule | null;
  if (!current) throw new Error("Escala não encontrada.");
  const next = change(current);
  localSave(localKey(unit, department, key), next);
  await remoteSave(unit, department, key, next);
}

/**
 * Comunicados da gestão (uma lista por grupo). Lê a versão mais nova antes de gravar, para a
 * leitura de um médico não apagar a de outro.
 */
export async function updateMessages(unit: string, department: string, groupId: string, change: (list: TeamMessage[]) => TeamMessage[]): Promise<TeamMessage[]> {
  const key = (groupId ? `${groupId}:` : "") + "avisos";
  const remote = await remoteLoad(unit, department, key);
  const current = (remote.ok ? remote.data : null) ?? localLoad(localKey(unit, department, key));
  const next = change(Array.isArray(current) ? (current as TeamMessage[]) : []).slice(-200);
  localSave(localKey(unit, department, key), next);
  await remoteSave(unit, department, key, next);
  return next;
}

/** Grava de uma vez os grupos, o padrão e a escala importados de um arquivo. */
export async function saveImported(unit: string, department: string, month: string, entries: { group: EscalaGroup; config: SectorConfig; schedule: MonthSchedule }[]) {
  const put = async (key: string, value: Stored) => { localSave(localKey(unit, department, key), value); await remoteSave(unit, department, key, value); };
  for (const e of entries) { const prefix = e.group.id ? `${e.group.id}:` : ""; await put(prefix + "config", e.config); await put(prefix + month, e.schedule); }
  await put("groups", entries.map((e) => e.group));
}

/**
 * Demonstração: enquanto o setor não tem nenhuma escala guardada, carrega as escalas de
 * Líderes e Porta de dezembro/2026 (arquivo à parte, baixado só ao abrir as Escalas).
 * Roda uma vez por navegador; depois disso vale o que o gestor editar.
 */
export async function ensureDemo(unit: string, department: string, by: string): Promise<boolean> {
  if (!(/URG|EMERG/i.test(department) && /ADULT/i.test(department))) return false;
  const marker = `escalas.demo2.${unit}.${department}`;
  const old = `escalas.demo.${unit}.${department}`;
  let state: string | null = null, loadedHere = false;
  try { state = localStorage.getItem(marker); loadedHere = localStorage.getItem(old) === "carregada"; } catch { return false; }
  if (state) return false;
  const mark = (v: string) => { try { localStorage.setItem(marker, v); } catch { /* segue */ } };
  const probe = await remoteLoad(unit, department, "groups");
  if (probe.ok && probe.data) { mark("compartilhada"); return true; }
  const prefix = `escalas.${unit}.${department}.`;
  if (probe.ok && loadedHere) {
    // Este aparelho já tinha a demonstração: sobe o que está aqui para os outros aparelhos enxergarem.
    const keys: string[] = [];
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k?.startsWith(prefix)) keys.push(k.slice(prefix.length)); } } catch { /* segue */ }
    for (const k of keys.sort((a, b) => (a === "groups" ? 1 : b === "groups" ? -1 : 0))) { const v = localLoad(prefix + k); if (v) await remoteSave(unit, department, k, v); }
    mark("enviada"); return true;
  }
  const [{ default: file }, { importFile }] = await Promise.all([import("./demo-dez-2026.json"), import("./model")]);
  const entries = importFile(file as unknown as Parameters<typeof importFile>[0], by);
  await saveImported(unit, department, (file as { month: string }).month, entries);
  mark("carregada");
  return true;
}
