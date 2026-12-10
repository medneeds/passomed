import { useEffect, useMemo, useState, type DragEvent, type ReactNode } from "react";
import { Bell, BellRing, CheckCheck, CircleCheckBig, Circle, Clock3, Upload, AlertTriangle, ArrowLeft, ArrowLeftRight, HandHelping, Megaphone, Repeat2, KeyRound, ShieldCheck, Stethoscope, CalendarClock, CalendarPlus, Check, ChevronLeft, ChevronRight, FileDown, LockKeyhole, Plus, Send, Trash2, UserRound, X } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useHospital } from "@/contexts/HospitalContext";
import { getDepartmentLabel, useDepartment } from "@/contexts/DepartmentContext";
import { canAccessSchedules, scheduleUsername } from "@/lib/schedulesAccess";
import { useToast } from "@/hooks/use-toast";
import { whitelabel } from "@/config/whitelabel";
import { cn } from "@/lib/utils";
import { GlassAction, GlassField, GlassPanel, GlassSegmented } from "@/components/app/GlassToolbar";
import { GlassSidePanel } from "@/components/app/GlassSidePanel";
import { addMonths, holidayName, weeksOfCalendar, type Shift, type Slot } from "@/escalas/engine";
import {
  acknowledge, activeMembers, activeShifts, activeWarnings, cellKey, EscalaError, generateMonth, isAbsent, keepWarning, memberName, previewMonth, publish,
  setSlot, shortName, swapSlots, uid, warningText, weekNumber, coverage, workload, pendingAck, buildNotices, findMember, importFile, type EscalaFile, type NoticeKind, newShift, requiredOf, SHIFT_PRESETS, type MonthSchedule, type SectorConfig, type WeekNo,
} from "@/escalas/model";
import { ensureDemo, setEscalasScope, saveImported, setEscalasPassword, unlockEscalas, useEscalas, useEscalasOverview } from "@/escalas/useEscalas";
import { exportSchedulePdf } from "@/escalas/pdf";

type Tab = "painel" | "mes" | "padrao" | "equipe" | "ausencias" | "regras";
type Drag = { kind: "member"; id: string } | { kind: "slot"; id: string } | { kind: "cell"; week: WeekNo; key: string };
const DAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const LABEL = "text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground";
const INPUT = "h-10 w-full rounded-xl border border-border/60 bg-background/70 px-3 text-sm outline-none transition-colors focus:border-primary/55 focus:ring-2 focus:ring-primary/15";
const monthLabel = (m: string) => { const [y, mo] = m.split("-").map(Number); const t = new Date(y, mo - 1, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" }); return t.charAt(0).toUpperCase() + t.slice(1); };
const thisMonth = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
const br = (d: string) => d.split("-").reverse().join("/");
const setDrag = (e: DragEvent, d: Drag) => { e.dataTransfer.setData("text/plain", JSON.stringify(d)); e.dataTransfer.effectAllowed = "move"; };
const getDrag = (e: DragEvent): Drag | null => { try { return JSON.parse(e.dataTransfer.getData("text/plain")); } catch { return null; } };

/** Uma célula da grade (mês ou padrão): mostra o médico e aceita arrastar e soltar. */
function Cell({ name, tone, title, badge, warn, selected, onClick, onDropItem, drag, muted }: {
  name: string; tone: "fixo" | "manual" | "vazio" | "furo" | "fora"; title?: string; badge?: string; warn?: boolean; selected?: boolean; muted?: string;
  onClick?: () => void; onDropItem?: (d: Drag) => void; drag?: Drag;
}) {
  const [over, setOver] = useState(false);
  if (tone === "fora") return <div className="h-8 rounded-lg bg-muted/30" />;
  return (
    <button
      type="button"
      title={title}
      draggable={!!drag && !!name}
      onDragStart={drag ? (e) => setDrag(e, drag) : undefined}
      onDragOver={onDropItem ? (e) => { e.preventDefault(); setOver(true); } : undefined}
      onDragLeave={() => setOver(false)}
      onDrop={onDropItem ? (e) => { e.preventDefault(); setOver(false); const d = getDrag(e); if (d) onDropItem(d); } : undefined}
      onClick={onClick}
      className={cn(
        "relative flex h-8 w-full items-center justify-center overflow-hidden rounded-lg border px-1.5 text-[11px] font-semibold leading-none transition-all duration-150",
        tone === "fixo" && "border-primary/15 bg-primary/[0.07] text-foreground hover:border-primary/40",
        tone === "manual" && "border-amber-500/30 bg-amber-500/10 text-foreground hover:border-amber-500/60",
        tone === "vazio" && "border-dashed border-border/70 bg-transparent font-normal italic text-muted-foreground/70 hover:border-primary/40",
        tone === "furo" && "border-destructive/45 bg-destructive/10 font-bold uppercase tracking-wide text-destructive hover:border-destructive",
        over && "scale-[1.04] border-primary bg-primary/15 shadow-md",
        selected && "ring-2 ring-primary",
      )}
    >
      <span className="truncate">{name || muted || "—"}</span>
      {badge && <span className="absolute left-1 top-0.5 text-[8px] font-bold text-primary">{badge}</span>}
      {warn && <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-destructive" />}
    </button>
  );
}

/** Bloco de uma semana no formato da planilha: turnos nas linhas, dias nas colunas. */
function WeekBlock({ title, subtitle, shifts, headers, renderCell, count }: {
  title: string; subtitle?: string; shifts: Shift[]; headers: { label: string; sub?: string; dim?: boolean; accent?: boolean; alert?: number }[];
  renderCell: (shift: Shift, positionKey: string, column: number) => ReactNode;
  /** Quantos médicos há no turno em cada coluna (linha de contagem, como "09 médicos" da planilha). */
  count?: (shift: Shift, column: number) => number | null;
}) {
  return (
    <GlassPanel className="p-3">
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <p className="text-sm font-bold tracking-tight">{title}</p>
        {subtitle && <p className="text-[11px] text-muted-foreground">{subtitle}</p>}
      </div>
      <div className="notes-scroll overflow-x-auto">
        <div className="grid min-w-[720px] grid-cols-[52px_26px_repeat(7,minmax(0,1fr))] gap-1">
          <span /><span />
          {headers.map((h, i) => (
            <div key={i} className={cn("pb-0.5 text-center text-[10px] font-semibold uppercase tracking-wide", h.dim ? "text-muted-foreground/40" : h.accent ? "text-primary" : "text-muted-foreground")}>
              {h.label}{h.sub && <span className="ml-1 text-[12px] font-bold tabular-nums text-foreground">{h.sub}</span>}
              {!!h.alert && <span title={`${h.alert} ${h.alert === 1 ? "furo" : "furos"} neste dia`} className="ml-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[9px] font-bold text-destructive-foreground">{h.alert}</span>}
            </div>
          ))}
          {shifts.map((sh) => (
            <div key={sh.id} className="contents">
              <div className="col-span-2 mt-2 flex items-center text-[10.5px] font-bold tabular-nums text-foreground">{sh.startTime}–{sh.endTime}</div>
              {headers.map((_, col) => {
                const n = count?.(sh, col);
                return <div key={col} className="mt-2 flex items-center justify-center text-[9.5px] font-semibold uppercase tracking-wide text-muted-foreground">{n == null ? "" : `${n} ${n === 1 ? "médico" : "médicos"}`}</div>;
              })}
              {sh.positions.map((pos) => (
                <div key={pos.key} className="contents">
                  <div />
                  <div className="flex items-center justify-center text-[10px] font-bold text-muted-foreground">{pos.name}</div>
                  {headers.map((_, col) => <div key={col}>{renderCell(sh, pos.key, col)}</div>)}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </GlassPanel>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block"><span className={cn(LABEL, "mb-1 block")}>{label}</span>{children}</label>;
}

export default function SchedulesPage() {
  const { user } = useAuth();
  const { currentHospital, currentState } = useHospital();
  setEscalasScope(currentState?.id);
  const { currentDepartment } = useDepartment();
  const { toast } = useToast();
  const released = canAccessSchedules(user);
  const by = scheduleUsername(user) || "gestor";
  const [month, setMonth] = useState(thisMonth);
  const [tab, setTab] = useState<Tab>("painel");
  // Entrada do ambiente: gestão (monta e publica) ou profissional (consulta a escala publicada).
  const [mode, setModeState] = useState<"gestao" | "profissional" | null>(() => { try { return (sessionStorage.getItem("escalas.modo") as "gestao" | "profissional" | null) || null; } catch { return null; } });
  const setMode = (m: "gestao" | "profissional" | null) => { setModeState(m); try { if (m) sessionStorage.setItem("escalas.modo", m); else sessionStorage.removeItem("escalas.modo"); } catch { /* segue sem lembrar */ } };
  const [asking, setAsking] = useState<"gestao" | "profissional" | null>(null);
  const [password, setPassword] = useState("");
  const [checking, setChecking] = useState(false);
  const [gate, setGate] = useState("");
  const [group, setGroup] = useState("");
  const readOnly = mode === "profissional";
  // Demonstração: na primeira entrada, sem nada guardado, carrega as escalas de exemplo do setor.
  const [seed, setSeed] = useState(0);
  useEffect(() => {
    if (!mode || !currentHospital) return;
    let alive = true;
    void ensureDemo(currentHospital.id, currentDepartment, "demonstração").then((loaded) => { if (alive && loaded) { setMonth("2026-12"); setSeed((n) => n + 1); } }).catch(() => undefined);
    return () => { alive = false; };
  }, [mode, currentHospital, currentDepartment, currentState]);
  const { config, schedule: stored, previous, loading, shared, groups, setConfig, setSchedule, setGroups } = useEscalas(mode ? currentHospital?.id : undefined, currentDepartment, month, group, seed);
  // O profissional vê só o que foi publicado: nunca o rascunho nem as alterações ainda não publicadas.
  const schedule = useMemo(() => (readOnly && stored ? (stored.version > 0 ? { ...stored, slots: stored.slots.map((x) => ({ ...x, profileId: x.publishedProfileId })) } : null) : stored), [stored, readOnly]);

  const [editing, setEditing] = useState<{ slot: Slot; profileId: string | null; swapWith?: string } | null>(null);
  const [reason, setReason] = useState("");
  const [genOpen, setGenOpen] = useState(false);
  const [pubOpen, setPubOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [abs, setAbs] = useState({ profileId: "", kind: "férias", from: "", to: "" });

  useEffect(() => { const previousTitle = document.title; document.title = "Escalas | HAPMAP"; return () => { document.title = previousTitle; }; }, []);

  const shifts = useMemo(() => activeShifts(config), [config]);
  const members = useMemo(() => config.team.filter((m) => m.active !== false), [config]);
  const warnings = useMemo(() => activeWarnings(schedule, config), [schedule, config]);
  const flagged = useMemo(() => new Set(warnings.flatMap((w) => w.slotIds)), [warnings]);
  const weeks = useMemo(() => weeksOfCalendar(month), [month]);
  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of schedule?.slots ?? []) if (s.profileId) map.set(s.profileId, (map.get(s.profileId) ?? 0) + 1);
    return map;
  }, [schedule]);

  const cov = useMemo(() => coverage(config, schedule), [config, schedule]);
  const load = useMemo(() => workload(config, schedule), [config, schedule]);
  const overview = useEscalasOverview(mode ? currentHospital?.id : undefined, currentDepartment, month, groups, `${stored?.audit.length ?? 0}|${tab}|${seed}`);
  // Profissional: os plantões publicados do usuário logado, em todos os grupos do setor.
  const mine = useMemo(() => {
    const names = [String(user?.user_metadata?.full_name ?? ""), scheduleUsername(user)];
    const out: { id: string; group: string; date: string; shift: Shift | undefined; hours: number; startsAt: string }[] = [];
    let found = false;
    for (const { group: g, config: gc, schedule: gs } of overview) {
      const me = findMember(gc, names);
      if (!me) continue;
      found = true;
      if (!gs?.version) continue;
      for (const x of gs.slots) if (x.publishedProfileId === me.id) out.push({ id: `${g.id}|${x.id}`, group: g.name, date: x.date, shift: gc.shifts.find((sh) => sh.id === x.shiftId), hours: (new Date(x.endsAt).getTime() - new Date(x.startsAt).getTime()) / 3600000, startsAt: x.startsAt });
    }
    return { found, list: out.sort((a, b) => a.startsAt.localeCompare(b.startsAt)) };
  }, [overview, user]);
  const myId = useMemo(() => findMember(config, [String(user?.user_metadata?.full_name ?? ""), scheduleUsername(user)])?.id ?? null, [config, user]);
  const doneKey = `escalas.feitos.${currentHospital?.id ?? ""}.${currentDepartment}.${month}`;
  const [done, setDone] = useState<string[]>([]);
  useEffect(() => { try { setDone(JSON.parse(localStorage.getItem(doneKey) || "[]")); } catch { setDone([]); } }, [doneKey]);
  const toggleDone = (id: string) => { const next = done.includes(id) ? done.filter((x) => x !== id) : [...done, id]; setDone(next); try { localStorage.setItem(doneKey, JSON.stringify(next)); } catch { /* segue em memória */ } };

  const onImport = async (file: File | undefined) => {
    if (!file || !currentHospital) return;
    try {
      const data = JSON.parse(await file.text()) as EscalaFile;
      const entries = importFile(data, by);
      if (!window.confirm(`Importar ${entries.map((e) => e.group.name).join(" e ")} de ${monthLabel(data.month).toLowerCase()}? Isso substitui o padrão, a equipe e a escala desse mês nesses grupos.`)) return;
      await saveImported(currentHospital.id, currentDepartment, data.month, entries);
      window.location.reload();
    } catch (e) { toast({ title: e instanceof EscalaError ? e.message : "Não foi possível ler o arquivo de escala.", variant: "destructive" }); }
  };

  const notices = useMemo(() => buildNotices(overview, month, new Date().toISOString().slice(0, 10)), [overview, month]);
  const [bellOpen, setBellOpen] = useState(false);
  const [noticeFilter, setNoticeFilter] = useState<"todas" | NoticeKind>("todas");
  const [seen, setSeen] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem("escalas.avisos.lidos") || "[]"); } catch { return []; } });
  const markSeen = (ids: string[]) => { const next = [...new Set([...seen, ...ids])].slice(-600); setSeen(next); try { localStorage.setItem("escalas.avisos.lidos", JSON.stringify(next)); } catch { /* segue em memória */ } };
  const unseen = notices.filter((n) => !seen.includes(n.id));
  const furosByDay = useMemo(() => { const m = new Map<string, number>(); for (const d of cov.days) if (d.shortage) m.set(d.date, (m.get(d.date) ?? 0) + d.shortage); return m; }, [cov]);

  const run = (fn: () => void) => { try { fn(); } catch (e) { toast({ title: e instanceof EscalaError ? e.message : "Não foi possível concluir.", variant: "destructive" }); } };

  const enter = async (kind: "gestao" | "profissional") => {
    if (!currentHospital) return;
    setChecking(true); setGate("");
    const result = await unlockEscalas(currentHospital.id, kind, password);
    setChecking(false);
    // Enquanto a senha não existe no banco, a gestão segue restrita aos usuários liberados.
    if (result === "ok" || ((result === "sem_senha" || result === "indisponivel") && (kind === "profissional" || released))) { setPassword(""); setAsking(null); setMode(kind); return; }
    setGate(result === "errada" ? "Senha incorreta." : "Acesso ainda não liberado para o seu usuário.");
  };

  if (!mode) {
    const options = [
      { kind: "gestao" as const, icon: ShieldCheck, title: "Gestão", text: "Monta o padrão, gera o mês, ajusta e publica a escala." },
      { kind: "profissional" as const, icon: Stethoscope, title: "Profissional", text: "Consulta a escala publicada do setor." },
    ];
    return (
      <div className="app-glass-scope mx-auto grid min-h-[70vh] max-w-2xl place-items-center px-4 py-10">
        <div className="w-full">
          <p className={cn(LABEL, "text-center")}>Escalas (MedNeeds)</p>
          <h1 className="mt-1 text-center text-2xl font-bold tracking-tight">Como você quer entrar?</h1>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {options.map(({ kind, icon: Icon, title, text }) => (
              <GlassPanel key={kind} className={cn("p-5 transition-all duration-200", asking === kind ? "border-primary/50 shadow-lg" : "hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-lg")}>
                <button type="button" className="block w-full text-left" onClick={() => { setAsking(kind); setPassword(""); setGate(""); }}>
                  <span className="mb-3 grid h-11 w-11 place-items-center rounded-2xl bg-primary/10 text-primary"><Icon className="h-5 w-5" /></span>
                  <span className="flex items-center gap-1.5 text-base font-bold">{title}<LockKeyhole className="h-3.5 w-3.5 text-muted-foreground" /></span>
                  <span className="mt-1 block text-xs leading-snug text-muted-foreground">{text}</span>
                </button>
                {asking === kind && (
                  <form className="mt-4 space-y-2" onSubmit={(e) => { e.preventDefault(); void enter(kind); }}>
                    <GlassField icon={KeyRound} type="password" autoFocus autoComplete="off" placeholder="Senha" aria-label={`Senha de ${title}`} value={password} onChange={(e) => setPassword(e.target.value)} />
                    {gate && <p role="alert" className="text-xs font-medium text-destructive">{gate}</p>}
                    <GlassAction primary type="submit" disabled={checking} className="w-full justify-center">{checking ? "Conferindo…" : "Entrar"}</GlassAction>
                  </form>
                )}
              </GlassPanel>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ----- escala do mês -----
  const slotAt = (date: string, shiftId: string, positionKey: string) => schedule?.slots.find((s) => s.date === date && s.shiftId === shiftId && s.positionKey === positionKey);
  const apply = (slot: Slot, profileId: string | null, why = "") => run(() => { if (schedule) setSchedule(setSlot(schedule, config, slot.id, profileId, why, by)); });
  const dropOnSlot = (slot: Slot, d: Drag) => {
    if (!schedule) return;
    if (d.kind === "member") {
      // Publicada: a troca pede motivo, então abre o painel já com o médico escolhido.
      if (schedule.version > 0) { setReason(""); setEditing({ slot, profileId: d.id }); } else apply(slot, d.id);
    } else if (d.kind === "slot" && d.id !== slot.id) {
      if (schedule.version > 0) { setReason(""); setEditing({ slot, profileId: schedule.slots.find((s) => s.id === d.id)?.profileId ?? null, swapWith: d.id }); }
      else run(() => setSchedule(swapSlots(schedule, config, d.id, slot.id, "", by)));
    }
  };
  const saveEditing = () => run(() => {
    if (!schedule || !editing) return;
    setSchedule(editing.swapWith ? swapSlots(schedule, config, editing.swapWith, editing.slot.id, reason, by) : setSlot(schedule, config, editing.slot.id, editing.profileId, reason, by));
    setEditing(null);
  });

  // ----- padrão de duas semanas -----
  const setTemplate = (week: WeekNo, key: string, profileId: string | null) => {
    const next = { ...config.template[week] };
    if (profileId) next[key] = profileId; else delete next[key];
    setConfig({ ...config, template: { ...config.template, [week]: next } });
  };
  const dropOnTemplate = (week: WeekNo, key: string, d: Drag) => {
    if (d.kind === "member") setTemplate(week, key, d.id);
    if (d.kind === "cell") {
      const a = config.template[d.week][d.key] ?? null, b = config.template[week][key] ?? null;
      const t = { "1": { ...config.template["1"] }, "2": { ...config.template["2"] } };
      if (a) t[week][key] = a; else delete t[week][key];
      if (b) t[d.week][d.key] = b; else delete t[d.week][d.key];
      setConfig({ ...config, template: t });
    }
  };
  const copyWeek = () => setConfig({ ...config, template: { ...config.template, "2": { ...config.template["1"] } } });

  const preview = genOpen ? previewMonth(config, month, schedule, previous, false) : null;
  const filled = schedule?.slots.filter((s) => s.profileId).length ?? 0;
  const total = schedule?.slots.length ?? 0;
  const pending = schedule?.version ? members.map((m) => ({ m, p: schedule.slots.filter((s) => s.publishedProfileId === m.id && s.ackStatus === "pending").length, a: schedule.slots.filter((s) => s.publishedProfileId === m.id && s.ackStatus === "acknowledged").length })).filter((r) => r.p + r.a > 0) : [];
  const status = !schedule ? "Sem escala" : schedule.version ? `Publicada v${schedule.version}${schedule.hasUnpublishedChanges ? " · alterações não publicadas" : ""}` : "Rascunho";

  const teamRail = (
    <GlassPanel className="p-3">
      <p className={LABEL}>Equipe · arraste para a grade</p>
      {members.length === 0 ? (
        <p className="mt-2 text-xs text-muted-foreground">Cadastre os médicos na aba Equipe.</p>
      ) : (
        <ul className="mt-2 flex flex-wrap gap-1.5 lg:flex-col lg:flex-nowrap">
          {members.map((m) => (
            <li key={m.id} draggable onDragStart={(e) => setDrag(e, { kind: "member", id: m.id })}
              className="flex cursor-grab items-center gap-2 rounded-lg border border-border/60 bg-background/60 px-2.5 py-1.5 text-xs font-semibold transition-all hover:-translate-y-px hover:border-primary/45 hover:shadow-sm active:cursor-grabbing">
              <UserRound className="h-3.5 w-3.5 shrink-0 text-primary/70" />
              <span className="min-w-0 flex-1 truncate">{m.name}</span>
              {tab === "mes" && <span className="tabular-nums text-[10px] font-normal text-muted-foreground">{counts.get(m.id) ?? 0}</span>}
            </li>
          ))}
        </ul>
      )}
    </GlassPanel>
  );

  return (
    <div className="app-glass-scope mx-auto max-w-[1500px] px-3 py-4 md:px-5 md:py-6">
      <header className="mb-4 flex flex-wrap items-center gap-3">
        <div className="mr-auto flex min-w-0 items-center gap-2">
          <button type="button" aria-label="Trocar de perfil" title="Trocar de perfil" onClick={() => setMode(null)} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-border/60 text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"><ArrowLeft className="h-4 w-4" /></button>
          <div className="min-w-0">
            <p className={LABEL}>Escalas (MedNeeds) · {readOnly ? "Profissional" : "Gestão"}</p>
            <h1 className="truncate text-xl font-bold tracking-tight md:text-2xl">{getDepartmentLabel(currentDepartment)}</h1>
          </div>
        </div>
        {(groups.length > 1 || !readOnly) && (
          <div className="flex items-center gap-1.5">
            <GlassSegmented label="Grupo de escala" value={group} onChange={setGroup} options={groups.map((g) => [g.id, g.name] as const)} className="max-w-full !overflow-x-auto" />
            {!readOnly && <button type="button" title="Novo grupo de escala neste setor" aria-label="Novo grupo de escala" onClick={() => { const name = window.prompt("Nome do novo grupo de escala (ex.: Porta, Líderes, Rotina):")?.trim(); if (name) { const id = uid(); setGroups([...groups, { id, name }]); setGroup(id); } }} className="grid h-10 w-9 place-items-center rounded-xl border border-border/60 text-muted-foreground hover:border-primary/40 hover:text-foreground"><Plus className="h-4 w-4" /></button>}
          </div>
        )}
        <div className="app-glass-surface flex h-10 items-center overflow-hidden rounded-xl border border-border/60">
          <button type="button" aria-label="Mês anterior" onClick={() => setMonth(addMonths(month, -1))} className="grid h-10 w-9 place-items-center text-muted-foreground hover:text-foreground"><ChevronLeft className="h-4 w-4" /></button>
          <span className="min-w-[9.5rem] text-center text-sm font-semibold">{monthLabel(month)}</span>
          <button type="button" aria-label="Próximo mês" onClick={() => setMonth(addMonths(month, 1))} className="grid h-10 w-9 place-items-center text-muted-foreground hover:text-foreground"><ChevronRight className="h-4 w-4" /></button>
        </div>
        {!readOnly && (
          <button type="button" aria-label={`Notificações${unseen.length ? `: ${unseen.length} novas` : ""}`} title="Central de notificações" onClick={() => setBellOpen(true)}
            className={cn("relative grid h-10 w-10 place-items-center rounded-xl border transition-all duration-200 hover:-translate-y-px hover:shadow-md", unseen.length ? "border-primary/45 bg-primary/10 text-primary" : "border-border/60 text-muted-foreground hover:text-foreground")}>
            {unseen.length ? <BellRing className="h-[18px] w-[18px]" /> : <Bell className="h-[18px] w-[18px]" />}
            {unseen.length > 0 && <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground">{unseen.length > 99 ? "99+" : unseen.length}</span>}
          </button>
        )}
        <span className={cn("rounded-full border px-3 py-1.5 text-xs font-semibold", schedule?.version ? "border-primary/35 bg-primary/10 text-primary" : "border-border/60 text-muted-foreground")}>{status}</span>
        {!readOnly && (
          <label title="Importar arquivo de escala (.json): equipe, turnos, padrão e o mês" className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-xl border border-border/60 bg-card/70 px-4 text-sm font-semibold shadow-sm backdrop-blur-md transition-all duration-200 hover:-translate-y-px hover:border-primary/40 hover:shadow-md">
            <Upload className="h-4 w-4" /> Importar
            <input type="file" accept="application/json,.json,text/plain" className="sr-only" onChange={(e) => { void onImport(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
        )}
        {!readOnly && <GlassAction icon={CalendarPlus} onClick={() => setGenOpen(true)}>Gerar mês</GlassAction>}
        <GlassAction icon={FileDown} disabled={!total} onClick={() => schedule && exportSchedulePdf({ config, schedule, institution: currentHospital?.name || whitelabel.institution.hospitalName, sector: getDepartmentLabel(currentDepartment), group: groups.length > 1 ? groups.find((g) => g.id === group)?.name : undefined, monthLabel: monthLabel(month) })}>PDF</GlassAction>
        {!readOnly && <GlassAction primary icon={Send} disabled={!total} onClick={() => { setReason(""); setPubOpen(true); }}>{schedule?.version ? "Republicar" : "Publicar"}</GlassAction>}
      </header>

      {!readOnly && unseen.some((n) => n.level === "alta") && (
        <button type="button" onClick={() => setBellOpen(true)} className="mb-3 flex w-full items-center gap-2 rounded-xl border border-destructive/35 bg-destructive/[0.07] px-3 py-2 text-left text-xs transition-colors hover:border-destructive/60">
          <BellRing className="h-4 w-4 shrink-0 text-destructive" />
          <span className="min-w-0 flex-1 truncate"><strong>{unseen.filter((n) => n.level === "alta")[0].title}</strong>{unseen.filter((n) => n.level === "alta").length > 1 ? ` · e mais ${unseen.filter((n) => n.level === "alta").length - 1} urgentes` : ""}</span>
          <span className="shrink-0 font-semibold text-destructive">Ver</span>
        </button>
      )}
      <div className={cn("mb-4 flex flex-wrap items-center gap-3", readOnly && "hidden")}>
        <GlassSegmented<Tab> label="Seção" value={tab} onChange={setTab} options={[["painel", "Painel"], ["mes", "Escala do mês"], ["padrao", "Padrão"], ["equipe", "Equipe"], ["ausencias", "Ausências"], ["regras", "Turnos e regras"]]} className="max-w-full !overflow-x-auto" />
        <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground"><span className={cn("h-1.5 w-1.5 rounded-full", shared ? "bg-emerald-500" : "bg-amber-500")} />{loading ? "" : shared ? "Sincronizado entre aparelhos" : "Salvo só neste navegador"}</p>
      </div>

      {loading ? (
        <GlassPanel className="p-10 text-center text-sm text-muted-foreground">Carregando…</GlassPanel>
      ) : tab === "painel" && !readOnly ? (
        <div className="space-y-4">
          <div className="grid gap-3 md:grid-cols-2">
            {overview.map(({ group: g, config: gc, schedule: gs }) => {
              const c = coverage(gc, gs); const pend = pendingAck(gs);
              return (
                <button key={g.id} type="button" onClick={() => { setGroup(g.id); setTab("mes"); }} className="text-left">
                  <GlassPanel className={cn("p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg", g.id === group ? "border-primary/45" : "hover:border-primary/35")}>
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-base font-bold tracking-tight">{g.name}</p>
                      <span className={cn("rounded-full border px-2.5 py-1 text-[11px] font-semibold", gs?.version ? "border-primary/35 bg-primary/10 text-primary" : "border-border/60 text-muted-foreground")}>{!gs ? "Sem escala" : gs.version ? `Publicada v${gs.version}${gs.hasUnpublishedChanges ? " · há alterações" : ""}` : "Rascunho"}</span>
                    </div>
                    <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"><div className={cn("h-full rounded-full", (c.percent ?? 0) >= 100 ? "bg-emerald-500" : "bg-primary")} style={{ width: `${c.percent ?? 0}%` }} /></div>
                    <div className="mt-3 grid grid-cols-4 gap-2 text-center">
                      {([[c.percent === null ? "—" : `${c.percent}%`, "cobertura", false], [c.furos, "furos", c.furos > 0], [activeWarnings(gs, gc).length, "avisos", false], [pend, "sem ciência", false]] as const).map(([v, l, bad]) => (
                        <div key={l}><p className={cn("text-xl font-bold tabular-nums", bad && "text-destructive")}>{v}</p><p className="text-[10px] text-muted-foreground">{l}</p></div>
                      ))}
                    </div>
                  </GlassPanel>
                </button>
              );
            })}
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            {([[Repeat2, "Permutas", "Trocas pedidas entre médicos"], [Megaphone, "Ofertas de plantão", "Plantões oferecidos à equipe"], [HandHelping, "Passagens de plantão", "Plantões passados a um colega"]] as const).map(([Icon, title, text]) => (
              <GlassPanel key={title} className="p-4">
                <div className="flex items-center gap-2"><Icon className="h-4 w-4 text-primary" /><p className="text-sm font-bold">{title}</p><span className="ml-auto text-xl font-bold tabular-nums text-muted-foreground/60">0</span></div>
                <p className="mt-1 text-[11px] leading-snug text-muted-foreground">{text}. Os pedidos chegam aqui quando o ambiente do profissional for liberado.</p>
              </GlassPanel>
            ))}
          </div>

          <div className="grid gap-3 lg:grid-cols-2">
            <GlassPanel className="p-4">
              <div className="flex items-center justify-between gap-2"><p className={LABEL}>Furos de {groups.find((g) => g.id === group)?.name ?? "escala"} · {monthLabel(month).toLowerCase()}</p><button type="button" className="text-[11px] font-semibold text-primary hover:underline" onClick={() => setTab("mes")}>Abrir a grade</button></div>
              {!schedule ? <p className="mt-3 text-sm text-muted-foreground">Gere o mês para ver os furos.</p> : cov.furos === 0 ? <p className="mt-3 flex items-center gap-1.5 text-sm font-medium text-emerald-600"><Check className="h-4 w-4" />Nenhum furo: todos os turnos atingem o mínimo.</p> : (
                <ul className="notes-scroll mt-2 max-h-72 divide-y divide-border/50 overflow-y-auto">
                  {cov.days.filter((d) => d.shortage).map((d) => (
                    <li key={d.date + d.shift.id} className="flex items-center gap-3 py-2 text-sm">
                      <span className="w-14 shrink-0 font-bold tabular-nums">{br(d.date).slice(0, 5)}</span>
                      <span className="min-w-0 flex-1 truncate text-muted-foreground">{d.shift.name} · {d.shift.startTime}–{d.shift.endTime}</span>
                      <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-[11px] font-bold text-destructive">{d.shortage === 1 ? "falta 1" : `faltam ${d.shortage}`}</span>
                    </li>
                  ))}
                </ul>
              )}
            </GlassPanel>
            <GlassPanel className="p-4">
              <p className={LABEL}>Carga por médico</p>
              {load.every((l) => !l.count) ? <p className="mt-3 text-sm text-muted-foreground">Ninguém escalado neste mês ainda.</p> : (
                <ul className="notes-scroll mt-2 max-h-72 space-y-2 overflow-y-auto">
                  {load.filter((l) => l.count).map((l) => (
                    <li key={l.member.id} className="text-xs">
                      <div className="flex items-baseline justify-between gap-2"><span className="truncate font-semibold">{l.member.name}</span><span className="shrink-0 tabular-nums text-muted-foreground">{l.count} plantões · {l.hours} h</span></div>
                      <div className="mt-1 h-1 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary/70" style={{ width: `${Math.round((l.hours / (load[0].hours || 1)) * 100)}%` }} /></div>
                    </li>
                  ))}
                </ul>
              )}
            </GlassPanel>
          </div>
          {warnings.length > 0 && <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><AlertTriangle className="h-3.5 w-3.5 text-destructive" />{warnings.length} avisos em aberto neste grupo. Veja na grade do mês.</p>}
        </div>
      ) : tab === "mes" || readOnly ? (
        <>
          {readOnly && (
            <div className="mb-4 space-y-3">
              {!mine.found ? (
                <GlassPanel className="px-4 py-3 text-sm text-muted-foreground">Seu usuário ainda não está na equipe deste setor, então não há plantões seus para mostrar. A escala publicada aparece abaixo.</GlassPanel>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {([[mine.list.length, "plantões no mês"], [`${mine.list.reduce((a, x) => a + x.hours, 0)} h`, "horas escaladas"], [`${mine.list.filter((x) => done.includes(x.id)).reduce((a, x) => a + x.hours, 0)} h`, "horas feitas"], [mine.list.filter((x) => done.includes(x.id)).length, "plantões feitos"]] as const).map(([v, l]) => (
                      <GlassPanel key={l} className="px-4 py-3"><p className="text-2xl font-bold tabular-nums tracking-tight">{v}</p><p className="text-[11px] text-muted-foreground">{l}</p></GlassPanel>
                    ))}
                  </div>
                  <GlassPanel className="p-3">
                    <p className={LABEL}>Meus plantões · {monthLabel(month).toLowerCase()}</p>
                    {mine.list.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">Nenhum plantão seu na escala publicada deste mês.</p> : (
                      <ul className="notes-scroll mt-2 grid max-h-72 gap-1.5 overflow-y-auto sm:grid-cols-2 xl:grid-cols-3">
                        {mine.list.map((x) => {
                          const ok = done.includes(x.id); const past = new Date(x.startsAt).getTime() < Date.now();
                          return (
                            <li key={x.id}>
                              <button type="button" aria-pressed={ok} onClick={() => toggleDone(x.id)} title={ok ? "Desmarcar plantão feito" : "Marcar plantão como feito"}
                                className={cn("flex w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-all duration-200 hover:-translate-y-px", ok ? "border-emerald-500/40 bg-emerald-500/10" : "border-border/60 hover:border-primary/40")}>
                                {ok ? <CircleCheckBig className="h-4 w-4 shrink-0 text-emerald-600" /> : <Circle className={cn("h-4 w-4 shrink-0", past ? "text-muted-foreground" : "text-muted-foreground/40")} />}
                                <span className="min-w-0 flex-1">
                                  <span className="block text-sm font-semibold tabular-nums">{br(x.date).slice(0, 5)} · {DAYS[new Date(x.date + "T12:00:00").getDay()]} · {x.shift?.startTime}–{x.shift?.endTime}</span>
                                  <span className="block truncate text-[11px] text-muted-foreground">{x.group} · {x.shift?.name} · {x.hours} h</span>
                                </span>
                                {!ok && !past && <Clock3 className="h-3.5 w-3.5 shrink-0 text-muted-foreground/50" />}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </GlassPanel>
                </>
              )}
            </div>
          )}
          <div className={cn("mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4", readOnly && "hidden")}>
            {([[cov.required, "plantões necessários", false], [cov.percent === null ? "—" : `${cov.percent}%`, "cobertura", false], [cov.furos, "furos", cov.furos > 0], [warnings.length, "avisos", false]] as const).map(([v, l, bad]) => (
              <GlassPanel key={l} className={cn("px-4 py-3", bad && "border-destructive/40")}><p className={cn("text-2xl font-bold tabular-nums tracking-tight", bad && "text-destructive")}>{v}</p><p className="text-[11px] text-muted-foreground">{l}</p></GlassPanel>
            ))}
          </div>
          {!total ? (
            <GlassPanel className="px-6 py-12 text-center">
              <CalendarClock className="mx-auto mb-3 h-9 w-9 text-primary/70" />
              <p className="text-base font-semibold">Nenhuma escala em {monthLabel(month).toLowerCase()}</p>
              <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">{readOnly ? "A escala deste mês ainda não foi publicada pela gestão." : "Monte o Padrão uma vez e gere o mês: a grade já nasce preenchida, e você só ajusta as exceções."}</p>
              {!readOnly && <GlassAction primary icon={CalendarPlus} className="mx-auto mt-4" onClick={() => setGenOpen(true)}>Gerar mês</GlassAction>}
            </GlassPanel>
          ) : (
            <div className={cn("grid gap-4", !readOnly && "lg:grid-cols-[minmax(0,1fr)_230px]")}>
              <div className="space-y-3">
                {weeks.map((week) => {
                  const ref = week.find(Boolean)!;
                  return (
                    <WeekBlock key={ref} title={`Semana ${weekNumber(config, ref)}`} subtitle={`${br(week.find(Boolean)!).slice(0, 5)} a ${br([...week].reverse().find(Boolean)!).slice(0, 5)}`} shifts={shifts}
                      headers={week.map((d, i) => ({ label: DAYS[i], sub: d ? d.slice(8) : undefined, dim: !d, accent: !!d && (i === 0 || i === 6 || !!holidayName(d)), alert: d && !readOnly ? furosByDay.get(d) : undefined }))}
                      count={(sh, col) => (week[col] ? schedule!.slots.filter((x) => x.date === week[col] && x.shiftId === sh.id && x.profileId).length : null)}
                      renderCell={(sh, pk, col) => {
                        const date = week[col]; const slot = date ? slotAt(date, sh.id, pk) : undefined;
                        if (!date || !slot) return <Cell name="" tone="fora" />;
                        return (
                          <Cell
                            name={shortName(config, slot.profileId)} tone={slot.profileId ? (slot.origin === "manual" ? "manual" : "fixo") : !readOnly && cov.shortSlots.has(slot.id) ? "furo" : "vazio"}
                            muted={readOnly ? "—" : cov.shortSlots.has(slot.id) ? (slot.emptyReason === "ausencia" ? "furo · ausência" : "furo") : "vaga"} title={slot.profileId ? memberName(config, slot.profileId) : "Furo"}
                            warn={!readOnly && flagged.has(slot.id)} selected={readOnly && !!myId && slot.profileId === myId} badge={schedule!.version > 1 && slot.changedInVersion === schedule!.version ? "novo" : undefined}
                            drag={readOnly ? undefined : { kind: "slot", id: slot.id }} onDropItem={readOnly ? undefined : (d) => dropOnSlot(slot, d)} onClick={readOnly ? undefined : () => { setReason(""); setEditing({ slot, profileId: slot.profileId }); }}
                          />
                        );
                      }}
                    />
                  );
                })}
              </div>
              <aside className={cn(readOnly && "hidden", "space-y-3 self-start lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto notes-scroll")}>
                {teamRail}
                <GlassPanel className="p-3">
                  <p className={LABEL}>Avisos · não bloqueiam</p>
                  {warnings.length === 0 ? <p className="mt-2 text-xs text-muted-foreground">Nenhum aviso.</p> : (
                    <ul className="mt-2 space-y-2">
                      {warnings.slice(0, 30).map((w, i) => (
                        <li key={i} className="text-xs leading-snug">
                          <p><AlertTriangle className="mr-1 inline h-3 w-3 text-destructive" /><strong>{memberName(config, w.profileId)}</strong>: {warningText(w)}{w.slotIds[0] ? ` · dia ${w.slotIds[0].slice(8, 10)}` : ""}</p>
                          <button type="button" className="text-[11px] text-primary hover:underline" onClick={() => { const why = window.prompt("Justificativa para manter este aviso:"); if (why !== null) run(() => setSchedule(keepWarning(schedule!, w, why, by))); }}>Manter com justificativa</button>
                        </li>
                      ))}
                    </ul>
                  )}
                </GlassPanel>
                {schedule!.version > 0 && (
                  <GlassPanel className="p-3">
                    <p className={LABEL}>Ciência · prazo {new Date(schedule!.ackDeadline!).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</p>
                    <ul className="mt-2 space-y-1.5">
                      {pending.map(({ m, p }) => (
                        <li key={m.id} className="flex items-center gap-2 text-xs">
                          <span className="min-w-0 flex-1 truncate">{m.name}</span>
                          {p ? <button type="button" onClick={() => run(() => setSchedule(acknowledge(schedule!, m.id, by)))} className="rounded-md border border-border/60 px-1.5 py-0.5 text-[10px] font-semibold hover:border-primary/50">{p} pend. · registrar</button> : <span className="flex items-center gap-1 text-[10px] font-semibold text-emerald-600"><Check className="h-3 w-3" />ciente</span>}
                        </li>
                      ))}
                    </ul>
                    <p className={cn(LABEL, "mt-3")}>Versões</p>
                    <ul className="mt-1 space-y-1 text-[11px] text-muted-foreground">
                      {schedule!.versions.map((v) => <li key={v.version}><strong className="text-foreground">v{v.version}</strong> · {new Date(v.at).toLocaleDateString("pt-BR")} · {v.changed} alterados{v.reason ? ` · ${v.reason}` : ""}</li>)}
                    </ul>
                  </GlassPanel>
                )}
              </aside>
            </div>
          )}
        </>
      ) : tab === "padrao" ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_230px]">
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">O padrão vale para todo mês gerado e alterna Semana 1, Semana 2, sem reiniciar na virada do mês. Arraste os médicos para as posições; o que for exceção do mês você ajusta na grade.</p>
            {(["1", "2"] as WeekNo[]).map((week) => (
              <div key={week}>
                <WeekBlock title={`Semana ${week}`} shifts={shifts} headers={DAYS.map((d) => ({ label: d }))}
                  count={(sh, col) => sh.positions.filter((p) => config.template[week][cellKey(sh.id, p.key, col)]).length}
                  subtitle={week === "2" ? undefined : "semana sim"}
                  renderCell={(sh, pk, col) => {
                    const key = cellKey(sh.id, pk, col); const id = config.template[week][key] ?? null;
                    if (!sh.weekdays.includes(col as 0)) return <Cell name="" tone="fora" />;
                    return <Cell name={shortName(config, id)} tone={id ? "fixo" : "vazio"} muted="livre" title={id ? `${memberName(config, id)} · clique para tirar` : "Arraste um médico"}
                      drag={{ kind: "cell", week, key }} onDropItem={(d) => dropOnTemplate(week, key, d)} onClick={() => id && setTemplate(week, key, null)} />;
                  }}
                />
                {week === "1" && <div className="mt-2 flex justify-end"><GlassAction className="h-8 px-3 text-xs" onClick={copyWeek}>Copiar Semana 1 para a Semana 2</GlassAction></div>}
              </div>
            ))}
          </div>
          <aside className="self-start lg:sticky lg:top-20">{teamRail}</aside>
        </div>
      ) : tab === "equipe" ? (
        <div className="mx-auto max-w-xl space-y-3">
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const names = newName.split(/[\n;]+/).map((n) => n.trim().toUpperCase()).filter(Boolean); if (!names.length) return; setConfig({ ...config, team: [...config.team, ...names.map((name) => ({ id: uid(), name }))] }); setNewName(""); }}>
            <GlassField wrapperClassName="flex-1" placeholder="Nome do médico (vários: separe com ponto e vírgula)" aria-label="Nome do médico" className="uppercase placeholder:normal-case" value={newName} onChange={(e) => setNewName(e.target.value)} />
            <GlassAction primary icon={Plus} type="submit" disabled={!newName.trim()}>Adicionar</GlassAction>
          </form>
          <GlassPanel>
            {members.length === 0 ? <p className="p-8 text-center text-sm text-muted-foreground">Nenhum médico na equipe deste setor.</p> : (
              <ul className="divide-y divide-border/50">
                {members.map((m) => (
                  <li key={m.id} className="flex items-center gap-3 px-3 py-2.5">
                    <UserRound className="h-4 w-4 text-primary/70" />
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold">{m.name}</span>
                    <span className="text-[11px] text-muted-foreground">{counts.get(m.id) ?? 0} no mês</span>
                    <button type="button" aria-label={`Tirar ${m.name} da equipe`} title="Tirar da equipe: os fixos dele deixam de entrar nas próximas gerações" onClick={() => setConfig({ ...config, team: config.team.map((x) => (x.id === m.id ? { ...x, active: false } : x)) })} className="grid h-7 w-7 place-items-center rounded-md text-muted-foreground hover:text-destructive"><Trash2 className="h-3.5 w-3.5" /></button>
                  </li>
                ))}
              </ul>
            )}
          </GlassPanel>
        </div>
      ) : tab === "ausencias" ? (
        <div className="mx-auto max-w-xl space-y-3">
          <GlassPanel className="p-4">
            <form className="grid grid-cols-2 gap-3" onSubmit={(e) => { e.preventDefault(); if (!abs.profileId || !abs.from || !abs.to) return; if (abs.to < abs.from) { toast({ title: "A data final vem antes da inicial.", variant: "destructive" }); return; } setConfig({ ...config, absences: [...config.absences, { id: uid(), ...abs }] }); setAbs({ ...abs, from: "", to: "" }); }}>
              <Field label="Médico"><select className={INPUT} value={abs.profileId} onChange={(e) => setAbs({ ...abs, profileId: e.target.value })}><option value="">Selecione</option>{members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></Field>
              <Field label="Tipo"><select className={INPUT} value={abs.kind} onChange={(e) => setAbs({ ...abs, kind: e.target.value })}>{["férias", "licença", "afastamento", "congresso", "outro"].map((k) => <option key={k}>{k}</option>)}</select></Field>
              <Field label="De"><input type="date" className={INPUT} value={abs.from} onChange={(e) => setAbs({ ...abs, from: e.target.value })} /></Field>
              <Field label="Até"><input type="date" className={INPUT} value={abs.to} onChange={(e) => setAbs({ ...abs, to: e.target.value })} /></Field>
              <div className="col-span-2 flex items-center justify-between gap-3"><p className="text-[11px] text-muted-foreground">Vale na próxima geração: o fixo daqueles dias vira furo.</p><GlassAction primary icon={Plus} type="submit" disabled={!abs.profileId || !abs.from || !abs.to}>Registrar</GlassAction></div>
            </form>
          </GlassPanel>
          <GlassPanel>
            {config.absences.length === 0 ? <p className="p-8 text-center text-sm text-muted-foreground">Nenhuma ausência registrada.</p> : (
              <ul className="divide-y divide-border/50">
                {config.absences.map((a) => (
                  <li key={a.id} className="flex items-center gap-3 px-3 py-2.5">
                    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{memberName(config, a.profileId)}</span><span className="text-[11px] text-muted-foreground">{a.kind} · {br(a.from)} a {br(a.to)}</span></span>
                    <button type="button" aria-label="Remover ausência" onClick={() => setConfig({ ...config, absences: config.absences.filter((x) => x.id !== a.id) })} className="grid h-7 w-7 place-items-center rounded-md text-muted-foreground hover:text-destructive"><Trash2 className="h-3.5 w-3.5" /></button>
                  </li>
                ))}
              </ul>
            )}
          </GlassPanel>
        </div>
      ) : (
        <div className="mx-auto grid max-w-3xl gap-3 md:grid-cols-2">
          <GlassPanel className="space-y-4 p-4 md:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className={LABEL}>Turnos deste grupo</p>
              <select aria-label="Cadastrar turno" className={cn(INPUT, "h-9 w-auto text-xs font-semibold")} value="" onChange={(e) => { const preset = e.target.value === "custom" ? { name: "Novo turno", startTime: "07:00", endTime: "13:00" } : SHIFT_PRESETS.find((p) => p.name === e.target.value); if (preset) setConfig({ ...config, shifts: [...config.shifts, newShift(preset)] }); }}>
                <option value="">+ Cadastrar turno</option>
                {SHIFT_PRESETS.map((p) => <option key={p.name} value={p.name}>{p.name} · {p.startTime}–{p.endTime}</option>)}
                <option value="custom">Personalizado</option>
              </select>
            </div>
            {config.shifts.map((sh) => {
              const patch = (p: Partial<Shift>) => setConfig({ ...config, shifts: config.shifts.map((x) => (x.id === sh.id ? { ...x, ...p } : x)) });
              return (
                <div key={sh.id} className="rounded-xl border border-border/50 p-3">
                  <div className="grid grid-cols-2 items-end gap-2 md:grid-cols-[1.4fr_96px_96px_84px_84px_36px]">
                    <Field label="Nome"><input className={INPUT} value={sh.name} onChange={(e) => patch({ name: e.target.value })} /></Field>
                    <Field label="Início"><input type="time" className={INPUT} value={sh.startTime} onChange={(e) => e.target.value && patch({ startTime: e.target.value })} /></Field>
                    <Field label="Fim"><input type="time" className={INPUT} value={sh.endTime} onChange={(e) => e.target.value && patch({ endTime: e.target.value })} /></Field>
                    <Field label="Posições"><input type="number" min={1} max={20} className={INPUT} value={sh.positions.length} onChange={(e) => { const n = Math.max(1, Math.min(20, Number(e.target.value) || 1)); patch({ positions: Array.from({ length: n }, (_, i) => sh.positions[i] ?? { key: `p${String(i + 1).padStart(2, "0")}x`, name: `${i + 1}` }), minStaff: Math.min(requiredOf(sh), n) }); }} /></Field>
                    <Field label="Mínimo"><input type="number" min={0} max={sh.positions.length} className={INPUT} title="Abaixo desse número de médicos, o dia fica com furo" value={requiredOf(sh)} onChange={(e) => patch({ minStaff: Math.max(0, Math.min(sh.positions.length, Number(e.target.value) || 0)) })} /></Field>
                    <button type="button" aria-label={`Remover turno ${sh.name}`} title="Remover turno: vale para os próximos meses gerados" disabled={config.shifts.length <= 1} onClick={() => { if (window.confirm(`Remover o turno ${sh.name}? Escalas já geradas não mudam.`)) setConfig({ ...config, shifts: config.shifts.filter((x) => x.id !== sh.id) }); }} className="grid h-10 w-9 place-items-center rounded-xl text-muted-foreground hover:text-destructive disabled:opacity-30"><Trash2 className="h-4 w-4" /></button>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-1">
                    <span className="mr-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Dias</span>
                    {DAYS.map((d, i) => {
                      const on = sh.weekdays.includes(i as 0);
                      return <button key={d} type="button" aria-pressed={on} onClick={() => patch({ weekdays: (on ? sh.weekdays.filter((w) => w !== i) : [...sh.weekdays, i as 0].sort()) as Shift["weekdays"] })} className={cn("h-7 rounded-lg border px-2 text-[11px] font-semibold transition-colors", on ? "border-primary/45 bg-primary/10 text-primary" : "border-border/60 text-muted-foreground hover:border-primary/35")}>{d}</button>;
                    })}
                  </div>
                </div>
              );
            })}
            <p className="text-[11px] text-muted-foreground">Mudar turnos vale para os próximos meses gerados. "Mínimo" é quantos médicos o turno precisa: abaixo disso, a grade marca furo.</p>
          </GlassPanel>
          <GlassPanel className="space-y-3 p-4 md:col-span-2">
            <p className={LABEL}>Regras do setor · 0 desliga</p>
            {([["monthlyShiftLimit", "Limite de plantões no mês"], ["minRestHours", "Descanso mínimo entre plantões (h)"], ["maxConsecutiveHours", "Máximo de horas seguidas"], ["ackDeadlineHours", "Prazo da ciência (h)"]] as const).map(([k, l]) => (
              <Field key={k} label={l}><input type="number" min={0} className={INPUT} value={config.rules[k]} onChange={(e) => setConfig({ ...config, rules: { ...config.rules, [k]: Math.max(0, Number(e.target.value) || 0) } })} /></Field>
            ))}
            <div>
              <p className={cn(LABEL, "mb-1")}>Importar escala</p>
              <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-xl border border-border/60 bg-card/70 px-3 text-xs font-semibold shadow-sm transition-all hover:-translate-y-px hover:border-primary/40">
                <Upload className="h-4 w-4" /> Importar arquivo de escala (.json)
                <input type="file" accept="application/json,.json" className="sr-only" onChange={(e) => { void onImport(e.target.files?.[0]); e.target.value = ""; }} />
              </label>
              <p className="mt-1 text-[11px] text-muted-foreground">Carrega equipe, turnos, padrão e a escala do mês de um arquivo, para Líderes e Porta de uma vez.</p>
            </div>
            <div>
              <p className={cn(LABEL, "mb-1")}>Senhas do ambiente</p>
              <div className="flex flex-wrap gap-2">
                {(["gestao", "profissional"] as const).map((kind) => (
                  <GlassAction key={kind} icon={KeyRound} className="h-9 px-3 text-xs" onClick={async () => {
                    const pass = window.prompt(`Nova senha de ${kind === "gestao" ? "Gestão" : "Profissional"} (mínimo 4 caracteres):`);
                    if (!pass || !currentHospital) return;
                    const ok = await setEscalasPassword(currentHospital.id, kind, pass);
                    toast(ok ? { title: "Senha definida" } : { title: "Não foi possível definir a senha", description: "A tabela de escalas ainda não foi criada no banco, ou o seu usuário não é administrador.", variant: "destructive" });
                  }}>{kind === "gestao" ? "Senha da Gestão" : "Senha do Profissional"}</GlassAction>
                ))}
              </div>
            </div>
            <div>
              <p className={cn(LABEL, "mb-1")}>Esta semana é</p>
              <GlassSegmented label="Semana atual" value={String(weekNumber(config, new Date().toISOString().slice(0, 10)))} onChange={(v) => { if (v !== String(weekNumber(config, new Date().toISOString().slice(0, 10)))) setConfig({ ...config, anchor: addDaysIso(config.anchor, 7) }); }} options={[["1", "Semana 1"], ["2", "Semana 2"]]} />
            </div>
          </GlassPanel>
        </div>
      )}

      {/* Central de notificações */}
      <GlassSidePanel open={bellOpen} onOpenChange={setBellOpen} icon={Bell} title="Notificações" description={`${getDepartmentLabel(currentDepartment)} · ${monthLabel(month).toLowerCase()}`} width="lg"
        footer={<><span className="text-[11px] text-muted-foreground">{unseen.length} {unseen.length === 1 ? "nova" : "novas"} de {notices.length}</span><GlassAction icon={CheckCheck} disabled={!unseen.length} onClick={() => markSeen(notices.map((n) => n.id))}>Marcar todas como lidas</GlassAction></>}>
        <div className="notes-scroll -mx-1 mb-3 flex shrink-0 gap-1.5 overflow-x-auto px-1 py-1">
          {([["todas", "Todas"], ["furo", "Furos"], ["permuta", "Permutas"], ["oferta", "Ofertas"], ["passagem", "Passagens"], ["ciencia", "Ciência"], ["publicacao", "Publicação"], ["aviso", "Conflitos"]] as const).map(([k, label]) => {
            const n = k === "todas" ? notices.length : notices.filter((x) => x.kind === k).length;
            return <button key={k} type="button" aria-pressed={noticeFilter === k} onClick={() => setNoticeFilter(k)} className={cn("flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors", noticeFilter === k ? "border-primary/50 bg-primary/10 text-primary" : "border-border/60 text-muted-foreground hover:border-primary/35")}>{label}<span className="tabular-nums opacity-70">{n}</span></button>;
          })}
        </div>
        {(() => {
          const list = notices.filter((n) => noticeFilter === "todas" || n.kind === noticeFilter);
          if (!list.length) return <p className="px-2 py-10 text-center text-sm text-muted-foreground">{noticeFilter === "permuta" || noticeFilter === "oferta" || noticeFilter === "passagem" ? "Nada por aqui. Esses pedidos chegam quando o ambiente do profissional for liberado." : "Nenhuma notificação."}</p>;
          return (
            <ul className="space-y-2">
              {list.map((n) => {
                const isNew = !seen.includes(n.id);
                const Icon = n.kind === "furo" ? AlertTriangle : n.kind === "ciencia" ? Check : n.kind === "publicacao" ? Send : n.kind === "permuta" ? Repeat2 : n.kind === "oferta" ? Megaphone : n.kind === "passagem" ? HandHelping : ArrowLeftRight;
                return (
                  <li key={n.id}>
                    <button type="button" onClick={() => { markSeen([n.id]); setGroup(n.groupId); setTab(n.tab); setBellOpen(false); }}
                      className={cn("flex w-full items-start gap-3 rounded-xl border px-3 py-2.5 text-left transition-all duration-200 hover:-translate-y-px hover:shadow-md", n.level === "alta" ? "border-destructive/35 bg-destructive/[0.06]" : isNew ? "border-primary/30 bg-primary/[0.05]" : "border-border/50 opacity-75")}>
                      <span className={cn("mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg", n.level === "alta" ? "bg-destructive/15 text-destructive" : "bg-primary/10 text-primary")}><Icon className="h-3.5 w-3.5" /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold leading-snug">{n.title}</span>
                        <span className="block truncate text-[11px] text-muted-foreground">{n.detail}</span>
                      </span>
                      {isNew && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          );
        })()}
      </GlassSidePanel>

      {/* Plantão: painel lateral */}
      <GlassSidePanel open={!!editing} onOpenChange={(o) => !o && setEditing(null)} icon={CalendarClock} title="Plantão"
        description={editing ? `${br(editing.slot.date)} · ${shifts.find((s) => s.id === editing.slot.shiftId)?.name ?? ""} ${shifts.find((s) => s.id === editing.slot.shiftId)?.startTime ?? ""}–${shifts.find((s) => s.id === editing.slot.shiftId)?.endTime ?? ""} · ${shifts.find((s) => s.id === editing.slot.shiftId)?.positions.find((p) => p.key === editing.slot.positionKey)?.name ?? ""}` : undefined}
        footer={<><GlassAction icon={X} onClick={() => setEditing(null)}>Fechar</GlassAction><GlassAction primary icon={Check} onClick={saveEditing}>Salvar</GlassAction></>}>
        {editing && (
          <div className="space-y-4">
            {editing.swapWith && <p className="rounded-xl bg-primary/[0.07] px-3 py-2 text-xs">Troca entre dois plantões: os médicos mudam de lugar.</p>}
            {!editing.swapWith && (
              <div>
                <p className={cn(LABEL, "mb-1.5")}>Médico</p>
                <ul className="space-y-1">
                  {[{ id: null as string | null, name: "Deixar vazio (furo)" }, ...members].map((m) => {
                    const away = !!m.id && isAbsent(config.absences, m.id, editing.slot.date);
                    return (
                      <li key={m.id ?? "vazio"}>
                        <button type="button" onClick={() => setEditing({ ...editing, profileId: m.id })} className={cn("flex w-full items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm transition-colors", editing.profileId === m.id ? "border-primary/60 bg-primary/10 font-semibold" : "border-border/60 hover:border-primary/35")}>
                          <span className="min-w-0 flex-1 truncate">{m.name}</span>
                          {away && <span className="text-[10px] font-semibold text-destructive">ausente</span>}
                          {m.id && <span className="text-[10px] tabular-nums text-muted-foreground">{counts.get(m.id) ?? 0}</span>}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
            <Field label={schedule?.version ? "Motivo (obrigatório: escala publicada)" : "Motivo (opcional no rascunho)"}><input className={INPUT} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ex.: troca por atestado" /></Field>
            {schedule?.version ? <p className="text-[11px] text-muted-foreground">A mudança só vale para a equipe depois de republicar.</p> : null}
          </div>
        )}
      </GlassSidePanel>

      {/* Gerar mês: prévia, nada é gravado até confirmar */}
      <GlassSidePanel open={genOpen} onOpenChange={setGenOpen} icon={CalendarPlus} title={`Gerar ${monthLabel(month).toLowerCase()}`} description="Prévia a partir do padrão, das ausências e da equipe. Nada é gravado até você confirmar." width="lg"
        footer={<><GlassAction icon={X} onClick={() => setGenOpen(false)}>Cancelar</GlassAction>
          <GlassAction primary icon={CalendarPlus} disabled={preview?.status === "published" || !preview?.total} onClick={() => run(() => { setSchedule(generateMonth(config, month, schedule, { by, replace: true })); setGenOpen(false); setTab("mes"); toast({ title: "Mês gerado", description: "Agora é só cobrir os furos e ajustar as exceções." }); })}>
            {preview?.status === "draft" ? "Substituir rascunho" : "Gerar"}</GlassAction></>}>
        {preview && (
          <div className="space-y-4 text-sm">
            {preview.status === "published" && <p className="rounded-xl bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">Já publicada: ajuste os plantões na grade.</p>}
            {preview.status === "draft" && <p className="rounded-xl bg-amber-500/10 px-3 py-2 text-xs">Existe um rascunho com {preview.currentSlots} plantões. Gerar de novo apaga os ajustes feitos nele.</p>}
            <div className="grid grid-cols-2 gap-2">
              {[[preview.total, "plantões"], [preview.filled, "preenchidos pelo padrão"], [preview.noPattern, "furos sem fixo"], [preview.byAbsence, "furos por ausência"]].map(([v, l]) => (
                <GlassPanel key={String(l)} className="px-3 py-2.5"><p className="text-xl font-bold tabular-nums">{v}</p><p className="text-[11px] text-muted-foreground">{l}</p></GlassPanel>
              ))}
            </div>
            {preview.previous && <p className="text-xs text-muted-foreground">No mês anterior foram {preview.previous.total} plantões ({preview.previous.published ? "publicada" : "rascunho"}).</p>}
            {preview.absences.length > 0 && (
              <div><p className={LABEL}>Ausências no mês</p><ul className="mt-1 space-y-1 text-xs">{preview.absences.map(({ absence, emptied }) => <li key={absence.id}><strong>{memberName(config, absence.profileId)}</strong> · {absence.kind} · {br(absence.from).slice(0, 5)} a {br(absence.to).slice(0, 5)} · esvazia {emptied}</li>)}</ul></div>
            )}
            {preview.gone.length > 0 && <p className="text-xs text-muted-foreground">{preview.gone.length} posições do padrão são de quem saiu da equipe e não entram.</p>}
            {preview.perDoctor.length > 0 && (
              <div><p className={LABEL}>Por médico</p>
                <ul className="mt-1 grid grid-cols-2 gap-x-4 gap-y-1 text-xs">{preview.perDoctor.map((r) => <li key={r.member.id} className="flex justify-between gap-2"><span className="truncate">{r.member.name}</span><span className={cn("tabular-nums", r.over && "font-bold text-destructive")}>{r.count} · {r.hours} h</span></li>)}</ul></div>
            )}
            {preview.total === 0 && <p className="text-xs text-muted-foreground">Cadastre ao menos um turno com posição.</p>}
          </div>
        )}
      </GlassSidePanel>

      {/* Publicar */}
      <GlassSidePanel open={pubOpen} onOpenChange={setPubOpen} icon={Send} title={schedule?.version ? "Republicar a escala" : "Publicar a escala"} description={`${monthLabel(month)} · ${getDepartmentLabel(currentDepartment)}`}
        footer={<><GlassAction icon={X} onClick={() => setPubOpen(false)}>Cancelar</GlassAction><GlassAction primary icon={Send} onClick={() => run(() => { setSchedule(publish(schedule!, config.rules, reason, by)); setPubOpen(false); toast({ title: "Escala publicada" }); })}>{schedule?.version ? "Republicar" : "Publicar"}</GlassAction></>}>
        {schedule && (
          <div className="space-y-4 text-sm">
            <p>{schedule.slots.filter((s) => s.publishedProfileId !== s.profileId).length} plantões novos ou alterados nesta versão. Quem teve mudança volta a dar ciência; o prazo é de {config.rules.ackDeadlineHours} h.</p>
            {total - filled > 0 && <p className="text-xs text-muted-foreground">{total - filled} furos seguem em aberto.</p>}
            {warnings.length > 0 && <p className="text-xs text-muted-foreground">{warnings.length} avisos em aberto. Eles não impedem a publicação.</p>}
            {schedule.version > 0 && <Field label="Motivo (obrigatório)"><input className={INPUT} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ex.: troca por atestado" /></Field>}
          </div>
        )}
      </GlassSidePanel>
    </div>
  );
}

function addDaysIso(date: string, n: number) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
