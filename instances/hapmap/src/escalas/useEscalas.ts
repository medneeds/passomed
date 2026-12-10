import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { addMonths } from "./engine";
import { emptyConfig, type MonthSchedule, type SectorConfig } from "./model";

/**
 * Guarda das Escalas: uma linha por setor para o que é permanente ("config") e uma por mês.
 * Usa a tabela `esc_state` quando ela existe; enquanto a migração não for aplicada, guarda só
 * neste navegador, para o gestor já poder montar a escala.
 */
const TABLE = "esc_state";
type Stored = SectorConfig | MonthSchedule;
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

export function useEscalas(unitId: string | undefined, department: string, month: string) {
  const [config, setConfigState] = useState<SectorConfig>(emptyConfig);
  const [schedule, setScheduleState] = useState<MonthSchedule | null>(null);
  const [previous, setPrevious] = useState<MonthSchedule | null>(null);
  const [loading, setLoading] = useState(true);
  /** true = salvo no banco da unidade; false = só neste navegador. */
  const [shared, setShared] = useState(false);
  const scope = useRef({ unit: "", dept: "", month: "" });

  useEffect(() => {
    if (!unitId) return;
    let alive = true;
    scope.current = { unit: unitId, dept: department, month };
    setLoading(true);
    (async () => {
      const load = async (key: string) => {
        const remote = await remoteLoad(unitId, department, key);
        return { remoteOk: remote.ok, value: remote.ok ? remote.data ?? localLoad(localKey(unitId, department, key)) : localLoad(localKey(unitId, department, key)) };
      };
      const [c, s, p] = await Promise.all([load("config"), load(month), load(addMonths(month, -1))]);
      if (!alive) return;
      setShared(c.remoteOk);
      setConfigState({ ...emptyConfig(), ...((c.value as SectorConfig) ?? {}) });
      setScheduleState((s.value as MonthSchedule) ?? null);
      setPrevious((p.value as MonthSchedule) ?? null);
      setLoading(false);
    })();
    return () => { alive = false; };
  }, [unitId, department, month]);

  const persist = useCallback((key: string, value: Stored) => {
    const { unit, dept } = scope.current;
    if (!unit) return;
    localSave(localKey(unit, dept, key), value);
    void remoteSave(unit, dept, key, value).then((ok) => setShared(ok));
  }, []);

  const setConfig = useCallback((next: SectorConfig) => { setConfigState(next); persist("config", next); }, [persist]);
  const setSchedule = useCallback((next: MonthSchedule) => { setScheduleState(next); persist(scope.current.month, next); }, [persist]);

  return { config, schedule, previous, loading, shared, setConfig, setSchedule };
}
