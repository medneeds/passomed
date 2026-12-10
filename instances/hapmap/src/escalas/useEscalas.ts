import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { addMonths } from "./engine";
import { emptyConfig, portaConfig, type MonthSchedule, type SectorConfig } from "./model";

/**
 * Guarda das Escalas: uma linha por setor para o que é permanente ("config") e uma por mês.
 * Usa a tabela `esc_state` quando ela existe; enquanto a migração não for aplicada, guarda só
 * neste navegador, para o gestor já poder montar a escala.
 */
const TABLE = "esc_state";
type Stored = SectorConfig | MonthSchedule | EscalaGroup[];
const localKey = (unit: string, dept: string, key: string) => `escalas.${unit}.${dept}.${key}`;

// A tabela ainda não está nos tipos gerados.
const table = () => (supabase as unknown as { from: (t: string) => any }).from(TABLE);

async function remoteLoad(unit: string, dept: string, key: string): Promise<{ ok: boolean; data: Stored | null }> {
  try {
    const { data, error } = await table().select("data").eq("hospital_unit_id", unit).eq("department", dept).eq("key", key).maybeSingle();
    if (error) return { ok: false, data: null };
    return { ok: true, data: (data?.data as Stored) ?? null };
  } catch { return { ok: false, data: null }; }
}
async function remoteSave(unit: string, dept: string, key: string, value: Stored): Promise<boolean> {
  try {
    const { error } = await table().upsert({ hospital_unit_id: unit, department: dept, key, data: value, updated_at: new Date().toISOString() }, { onConflict: "hospital_unit_id,department,key" });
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
    (async () => {
      const load = async (key: string) => {
        const remote = await remoteLoad(unitId, department, key);
        return { remoteOk: remote.ok, value: remote.ok ? remote.data ?? localLoad(localKey(unitId, department, key)) : localLoad(localKey(unitId, department, key)) };
      };
      const [c, s, p, g] = await Promise.all([load(prefix + "config"), load(prefix + month), load(prefix + addMonths(month, -1)), load("groups")]);
      if (!alive) return;
      setGroupsState(Array.isArray(g.value) && g.value.length ? (g.value as EscalaGroup[]) : defaultGroups(department));
      setShared(c.remoteOk);
      setConfigState({ ...(group === "porta" ? portaConfig() : emptyConfig()), ...((c.value as SectorConfig) ?? {}) });
      setScheduleState((s.value as MonthSchedule) ?? null);
      setPrevious((p.value as MonthSchedule) ?? null);
      setLoading(false);
    })();
    return () => { alive = false; };
  }, [unitId, department, month, prefix, group, reloadKey]);

  const persist = useCallback((key: string, value: Stored) => {
    const { unit, dept } = scope.current;
    if (!unit) return;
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
  const [data, setData] = useState<{ group: EscalaGroup; config: SectorConfig; schedule: MonthSchedule | null }[]>([]);
  const ids = groups.map((g) => g.id).join(",");
  useEffect(() => {
    if (!unitId) return;
    let alive = true;
    (async () => {
      const out = await Promise.all(groups.map(async (group) => {
        const prefix = group.id ? `${group.id}:` : "";
        const get = async (key: string) => { const r = await remoteLoad(unitId, department, key); return (r.ok ? r.data : null) ?? localLoad(localKey(unitId, department, key)); };
        const [c, s] = await Promise.all([get(prefix + "config"), get(prefix + month)]);
        return { group, config: { ...(group.id === "porta" ? portaConfig() : emptyConfig()), ...((c as SectorConfig) ?? {}) }, schedule: (s as MonthSchedule) ?? null };
      }));
      if (alive) setData(out);
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unitId, department, month, ids, refreshKey]);
  return data;
}

/** Grava de uma vez os grupos, o padrão e a escala importados de um arquivo. */
export async function saveImported(unit: string, department: string, month: string, entries: { group: EscalaGroup; config: SectorConfig; schedule: MonthSchedule }[]) {
  const put = async (key: string, value: Stored) => { localSave(localKey(unit, department, key), value); await remoteSave(unit, department, key, value); };
  await put("groups", entries.map((e) => e.group));
  for (const e of entries) { const prefix = e.group.id ? `${e.group.id}:` : ""; await put(prefix + "config", e.config); await put(prefix + month, e.schedule); }
}

/**
 * Demonstração: enquanto o setor não tem nenhuma escala guardada, carrega as escalas de
 * Líderes e Porta de dezembro/2026 (arquivo à parte, baixado só ao abrir as Escalas).
 * Roda uma vez por navegador; depois disso vale o que o gestor editar.
 */
export async function ensureDemo(unit: string, department: string, by: string): Promise<boolean> {
  if (!(/URG|EMERG/i.test(department) && /ADULT/i.test(department))) return false;
  const marker = `escalas.demo.${unit}.${department}`;
  try { if (localStorage.getItem(marker)) return false; } catch { return false; }
  const has = async (key: string) => !!localLoad(localKey(unit, department, key)) || !!(await remoteLoad(unit, department, key)).data;
  if ((await has("config")) || (await has("porta:config")) || (await has("groups"))) { try { localStorage.setItem(marker, "tinha-dados"); } catch { /* segue */ } return false; }
  const [{ default: file }, { importFile }] = await Promise.all([import("./demo-dez-2026.json"), import("./model")]);
  const entries = importFile(file as unknown as Parameters<typeof importFile>[0], by);
  await saveImported(unit, department, (file as { month: string }).month, entries);
  try { localStorage.setItem(marker, "carregada"); } catch { /* segue */ }
  return true;
}
