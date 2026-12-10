import { useEffect, useMemo, useState, type DragEvent, type ReactNode } from "react";
import { Star, Search, UserCheck, UserX, Users, CalendarRange, Bell, BellRing, CheckCheck, CircleCheckBig, Circle, Clock3, Upload, AlertTriangle, ArrowLeft, ArrowLeftRight, HandHelping, Megaphone, Repeat2, KeyRound, ShieldCheck, Stethoscope, CalendarClock, CalendarPlus, Check, ChevronLeft, ChevronRight, FileDown, LockKeyhole, Plus, Send, Trash2, UserRound, X } from "lucide-react";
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
  setSlot, shortName, swapSlots, uid, warningText, weekNumber, coverage, workload, pendingAck, buildNotices, findMember, importFile, type EscalaFile, type NoticeKind, setCheck, setDayMinimum, setWeekdayMinimum, requiredOn, offerSlot, applyToOffer, acceptOffer, selfCheck, openOffers, requestSwap, answerSwap, cancelSwap, approveSwap, openSwaps, requestHandoff, answerHandoff, cancelHandoff, approveHandoff, openHandoffs, newShift, requiredOf, SHIFT_PRESETS, projectMonth, newMessage, messagesFor, markMessageRead, setMessageInterest, type Notice, type MonthSchedule, type SectorConfig, type WeekNo,
} from "@/escalas/model";
import { ensureDemo, updateMessages, updateSchedule, verifyPublisher, setEscalasScope, saveImported, setEscalasPassword, unlockEscalas, useEscalas, useEscalasOverview } from "@/escalas/useEscalas";
import { exportSchedulePdf } from "@/escalas/pdf";
import { FloatingRail } from "@/escalas/FloatingRail";
import { MemberRulesPanel } from "@/escalas/MemberRulesPanel";
import { ProjectionView } from "@/escalas/ProjectionView";
import { IndicatorsView } from "@/escalas/IndicatorsView";
import { slotHistory } from "@/escalas/indicators";
import { MessageComposer, MyMessages, type Draft } from "@/escalas/MessagesPanel";

type Tab = "painel" | "indicadores" | "mes" | "projecao" | "padrao" | "equipe" | "ausencias" | "regras";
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
/** "14/12 · Noite 19:00–07:00 · Fulano": como um plantão aparece nos pedidos de permuta. */
const slotText = (c: SectorConfig, slot: Slot | undefined, withName = true) => {
  if (!slot) return "plantão";
  const sh = c.shifts.find((x) => x.id === slot.shiftId);
  return `${slot.date.slice(8, 10)}/${slot.date.slice(5, 7)} · ${sh?.name ?? ""} ${sh?.startTime ?? ""}–${sh?.endTime ?? ""}${withName ? ` · ${memberName(c, slot.publishedProfileId ?? slot.profileId)}` : ""}`;
};

/** Criticidade da notificação: 3 = exige ação hoje, 2 = pede decisão do gestor, 1 = só para acompanhar. */
const stars = (n: Notice): 1 | 2 | 3 => (n.level === "alta" ? 3 : n.level === "media" ? 2 : 1);
const STAR_LABEL = { 3: "Crítica", 2: "Importante", 1: "Informativa" } as const;
const Stars = ({ n }: { n: number }) => (
  <span className="inline-flex gap-px" aria-hidden>{[0, 1, 2].map((i) => <Star key={i} className={cn("h-3 w-3", i < n ? "fill-amber-500 text-amber-500" : "text-muted-foreground/40")} />)}</span>
);

function Cell({ name, tone, title, badge, warn, selected, onClick, onDropItem, drag, muted, mark, tag }: {
  tag?: string;
  mark?: "feito" | "faltou" | "coberto" | null;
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
      {tag && <span className="absolute inset-x-0 bottom-0 bg-amber-500 text-center text-[7px] font-bold uppercase leading-[9px] tracking-wider text-white">{tag}</span>}
      {mark && <span className={cn("absolute bottom-0 right-1 text-[9px] font-black leading-none", mark === "feito" ? "text-emerald-600" : mark === "faltou" ? "text-destructive" : "text-sky-600")}>{mark === "feito" ? "✓" : mark === "faltou" ? "✕" : "↔"}</span>}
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

  const [swapFor, setSwapFor] = useState<{ groupId: string; slotId: string; me: string; label: string } | null>(null);
  const [swapQuery, setSwapQuery] = useState("");
  const [handFor, setHandFor] = useState<{ groupId: string; slotId: string; me: string; label: string } | null>(null);
  const [starFilter, setStarFilter] = useState<0 | 1 | 2 | 3>(0);
  const [msgTick, setMsgTick] = useState(0);
  const [pubPass, setPubPass] = useState("");
  const [pubError, setPubError] = useState("");
  const [pubBusy, setPubBusy] = useState(false);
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

  const [legendOpen, setLegendOpen] = useState(() => typeof window === "undefined" || window.innerWidth >= 768);
  const [teamQuery, setTeamQuery] = useState("");
  const [pickQuery, setPickQuery] = useState("");
  const [coverOpen, setCoverOpen] = useState(false);
  const [msgOpen, setMsgOpen] = useState(false);
  const [projAhead, setProjAhead] = useState<"0" | "1">("1");
  const [projWho, setProjWho] = useState<string | null>(null);
  const cov = useMemo(() => coverage(config, schedule), [config, schedule]);
  const load = useMemo(() => workload(config, schedule), [config, schedule]);
  const overview = useEscalasOverview(mode ? currentHospital?.id : undefined, currentDepartment, month, groups, `${stored?.audit.length ?? 0}|${tab}|${seed}|${msgTick}`);
  // Profissional: os plantões publicados do usuário logado, em todos os grupos do setor.
  const mine = useMemo(() => {
    const names = [String(user?.user_metadata?.full_name ?? ""), scheduleUsername(user)];
    const out: { id: string; slotId: string; groupId: string; me: string; meName: string; group: string; date: string; shift: Shift | undefined; hours: number; startsAt: string; done: boolean; offer: Slot["offer"]; candidates: string; swap: Slot["swap"]; swapText: string; handoff: Slot["handoff"]; handTo: string }[] = [];
    const handIn: { id: string; slotId: string; groupId: string; me: string; who: string; what: string; note?: string }[] = [];
    const incoming: { id: string; slotId: string; groupId: string; me: string; who: string; theirs: string; mine: string; note?: string }[] = [];
    const offers: { id: string; slotId: string; groupId: string; me: string; group: string; date: string; shift: Shift | undefined; owner: string; note?: string; applied: boolean }[] = [];
    let found = false;
    for (const { group: g, config: gc, schedule: gs } of overview) {
      const me = findMember(gc, names);
      if (!me) continue;
      found = true;
      if (!gs?.version) continue;
      for (const x of gs.slots) if (x.publishedProfileId === me.id) out.push({ id: `${g.id}|${x.id}`, slotId: x.id, groupId: g.id, me: me.id, meName: me.name, group: g.name, date: x.date, shift: gc.shifts.find((sh) => sh.id === x.shiftId), hours: (new Date(x.endsAt).getTime() - new Date(x.startsAt).getTime()) / 3600000, startsAt: x.startsAt, done: x.check?.status === "feito", offer: x.offer ?? null, candidates: (x.offer?.candidates ?? []).map((id) => memberName(gc, id)).join(", "), swap: x.swap ?? null, swapText: x.swap ? slotText(gc, gs.slots.find((o) => o.id === x.swap!.withSlotId)) : "", handoff: x.handoff ?? null, handTo: x.handoff ? memberName(gc, x.handoff.to) : "" });
      for (const x of openHandoffs(gs)) if (x.handoff!.status === "pedida" && x.handoff!.to === me.id) handIn.push({ id: `${g.id}|${x.id}`, slotId: x.id, groupId: g.id, me: me.id, who: memberName(gc, x.handoff!.by), what: slotText(gc, x, false), note: x.handoff!.note });
      for (const x of openSwaps(gs)) { const other = gs.slots.find((o) => o.id === x.swap!.withSlotId); if (x.swap!.status === "pedida" && other?.publishedProfileId === me.id) incoming.push({ id: `${g.id}|${x.id}`, slotId: x.id, groupId: g.id, me: me.id, who: memberName(gc, x.swap!.by), theirs: slotText(gc, x), mine: slotText(gc, other), note: x.swap!.note }); }
      for (const x of openOffers(gs)) if (x.offer!.by !== me.id) offers.push({ id: `${g.id}|${x.id}`, slotId: x.id, groupId: g.id, me: me.id, group: g.name, date: x.date, shift: gc.shifts.find((sh) => sh.id === x.shiftId), owner: memberName(gc, x.offer!.by), note: x.offer!.note, applied: x.offer!.candidates.includes(me.id) });
    }
    return { found, list: out.sort((a, b) => a.startsAt.localeCompare(b.startsAt)), offers, incoming, handIn };
  }, [overview, user]);
  const myId = useMemo(() => findMember(config, [String(user?.user_metadata?.full_name ?? ""), scheduleUsername(user)])?.id ?? null, [config, user]);
  // Profissional: oferta e check-in gravam direto na escala do grupo, lendo antes a versão mais nova.
  const changeSchedule = async (groupId: string, change: Parameters<typeof updateSchedule>[4], ok?: string) => {
    if (!currentHospital) return;
    try { await updateSchedule(currentHospital.id, currentDepartment, groupId, month, change); setMsgTick((n) => n + 1); if (ok) toast({ title: ok }); }
    catch (e) { toast({ title: e instanceof EscalaError ? e.message : "Não foi possível salvar.", variant: "destructive" }); }
  };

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

  const notices = useMemo(() => {
    // Interesse em plantão extra entra na central como oferta.
    const keen: Notice[] = overview.flatMap(({ group: g, config: gc, messages }) => messages.filter((m) => m.kind === "extra" && m.interested.length).map((m) => ({
      id: `int|${g.id}|${m.id}|${m.interested.length}`, kind: "oferta" as const, level: "media" as const, groupId: g.id, groupName: g.name,
      title: `${g.name}: ${m.interested.length} ${m.interested.length === 1 ? "interessado" : "interessados"} · ${m.title}`, detail: m.interested.map((id) => memberName(gc, id)).join(", "), tab: "painel" as const,
    })));
    const offered: Notice[] = overview.flatMap(({ group: g, config: gc, schedule: gs }) => openOffers(gs).map((x) => ({
      id: `of|${g.id}|${x.id}|${x.offer!.candidates.length}`, kind: "oferta" as const, level: x.offer!.candidates.length ? "media" as const : "info" as const, groupId: g.id, groupName: g.name,
      title: `${g.name}: ${memberName(gc, x.offer!.by)} ofertou ${x.date.slice(8, 10)}/${x.date.slice(5, 7)} · ${gc.shifts.find((sh) => sh.id === x.shiftId)?.name ?? ""}`,
      detail: x.offer!.candidates.length ? `Interessados: ${x.offer!.candidates.map((id) => memberName(gc, id)).join(", ")}. Abra o plantão para aceitar.` : "Ninguém assumiu ainda.", tab: "mes" as const,
    })));
    const swaps: Notice[] = overview.flatMap(({ group: g, config: gc, schedule: gs }) => openSwaps(gs).map((x) => ({
      id: `sw|${g.id}|${x.id}|${x.swap!.status}`, kind: "permuta" as const, level: x.swap!.status === "aceita" ? "media" as const : "info" as const, groupId: g.id, groupName: g.name,
      title: `${g.name}: ${memberName(gc, x.swap!.by)} pediu permuta · ${slotText(gc, x, false)}`,
      detail: `Troca com ${slotText(gc, gs!.slots.find((o) => o.id === x.swap!.withSlotId))}. ${x.swap!.status === "aceita" ? "O colega aceitou: abra o plantão para aprovar." : "Aguardando o colega aceitar."}`, tab: "mes" as const,
    })));
    const hands: Notice[] = overview.flatMap(({ group: g, config: gc, schedule: gs }) => openHandoffs(gs).map((x) => ({
      id: `hd|${g.id}|${x.id}|${x.handoff!.status}`, kind: "passagem" as const, level: x.handoff!.status === "aceita" ? "media" as const : "info" as const, groupId: g.id, groupName: g.name,
      title: `${g.name}: ${memberName(gc, x.handoff!.by)} quer passar ${slotText(gc, x, false)}`,
      detail: `Para ${memberName(gc, x.handoff!.to)}. ${x.handoff!.status === "aceita" ? "O colega aceitou: abra o plantão para aprovar." : "Aguardando o colega aceitar."}`, tab: "mes" as const,
    })));
    return [...hands, ...swaps, ...offered, ...keen, ...buildNotices(overview, month, new Date().toISOString().slice(0, 10))];
  }, [overview, month]);
  const handsCount = useMemo(() => overview.reduce((a, o) => a + openHandoffs(o.schedule).length, 0), [overview]);
  const swapsCount = useMemo(() => overview.reduce((a, o) => a + openSwaps(o.schedule).length, 0), [overview]);
  const offersCount = useMemo(() => overview.reduce((a, o) => a + openOffers(o.schedule).length, 0), [overview]);
  const groupMessages = useMemo(() => overview.find((o) => o.group.id === group)?.messages ?? [], [overview, group]);
  const myMessages = useMemo(() => {
    const names = [String(user?.user_metadata?.full_name ?? ""), scheduleUsername(user)];
    return overview.flatMap(({ group: g, config: gc, messages }) => { const me = findMember(gc, names); return me ? messagesFor(messages, me.id).map((message) => ({ group: g.name, groupId: g.id, me: me.id, message })) : []; }).sort((a, b) => b.message.at.localeCompare(a.message.at));
  }, [overview, user]);
  const changeMessages = async (groupId: string, change: Parameters<typeof updateMessages>[3]) => { if (!currentHospital) return; await updateMessages(currentHospital.id, currentDepartment, groupId, change); setMsgTick((n) => n + 1); };
  const nextProjection = useMemo(() => coverage(config, projectMonth(config, addMonths(month, 1))), [config, month]);
  const [bellOpen, setBellOpen] = useState(false);
  const [noticeFilter, setNoticeFilter] = useState<"todas" | NoticeKind>("todas");
  const [seen, setSeen] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem("escalas.avisos.lidos") || "[]"); } catch { return []; } });
  const markSeen = (ids: string[]) => { const next = [...new Set([...seen, ...ids])].slice(-600); setSeen(next); try { localStorage.setItem("escalas.avisos.lidos", JSON.stringify(next)); } catch { /* segue em memória */ } };
  const unseen = notices.filter((n) => !seen.includes(n.id));
  const furosByDay = useMemo(() => { const m = new Map<string, number>(); for (const d of cov.days) if (d.shortage) m.set(d.date, (m.get(d.date) ?? 0) + d.shortage); return m; }, [cov]);

  const run = (fn: () => void) => { try { fn(); } catch (e) { toast({ title: e instanceof EscalaError ? e.message : "Não foi possível concluir.", variant: "destructive" }); } };

  const sendMessage = async (d: Draft) => {
    try {
      const slotted = d.kind !== "aviso";
      const msg = newMessage(config, { kind: d.kind, title: d.title, text: d.text, date: slotted ? d.date : null, shiftId: slotted ? d.shiftId : null, to: d.kind === "extra" ? [] : d.to, by });
      if (d.kind === "corte" && d.remove && schedule) {
        let next = schedule;
        for (const x of schedule.slots.filter((x) => x.date === d.date && x.shiftId === d.shiftId && x.profileId && d.to.includes(x.profileId))) next = setSlot(next, config, x.id, null, "Corte de escala", by);
        setSchedule(next);
      }
      await changeMessages(group, (list) => [...list, msg]);
      toast({ title: "Comunicado enviado", description: msg.title });
      return true;
    } catch (e) { toast({ title: e instanceof EscalaError ? e.message : "Não foi possível enviar.", variant: "destructive" }); return false; }
  };

  useEffect(() => { if (!editing) { setPickQuery(""); setCoverOpen(false); } }, [editing]);
  const confirmPublish = async () => {
    if (!schedule || !currentHospital || pubBusy) return;
    // Valida antes de pedir a senha ao servidor, para não gastar tentativa à toa.
    try { publish(schedule, config.rules, reason, by); } catch (e) { setPubError(e instanceof EscalaError ? e.message : "Não foi possível publicar."); return; }
    setPubBusy(true);
    const result = await verifyPublisher(currentHospital.id, user?.email ?? undefined, pubPass);
    setPubBusy(false);
    if (result !== "ok") { setPubError(result === "errada" ? "Senha incorreta." : "Não foi possível conferir a senha agora. Tente de novo."); return; }
    run(() => { setSchedule(publish(schedule, config.rules, reason, by)); setPubOpen(false); setPubPass(""); toast({ title: "Escala publicada" }); });
  };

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
      <p className={LABEL}>Equipe · <span className="max-lg:hidden">arraste para a grade</span><span className="lg:hidden">toque num plantão para escalar</span></p>
      {members.length > 6 && (
        <label className="relative mt-2 block">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input aria-label="Buscar na equipe" placeholder="Buscar médico" value={teamQuery} onChange={(e) => setTeamQuery(e.target.value)} className="h-8 w-full rounded-lg border border-border/60 bg-background/70 pl-8 pr-2 text-xs outline-none focus:border-primary/55" />
        </label>
      )}
      {members.length === 0 ? (
        <p className="mt-2 text-xs text-muted-foreground">Cadastre os médicos na aba Equipe.</p>
      ) : (
        <ul className="mt-2 flex flex-wrap gap-1.5 lg:flex-col lg:flex-nowrap">
          {members.filter((m) => m.name.toLowerCase().includes(teamQuery.trim().toLowerCase())).map((m) => (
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
        {!readOnly && (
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
        <div className="notes-scroll flex items-center gap-2 max-md:-mx-3 max-md:w-[calc(100%+1.5rem)] max-md:overflow-x-auto max-md:px-3 max-md:pb-1 md:contents [&>*]:shrink-0">
        {!readOnly && <GlassAction icon={Megaphone} onClick={() => setMsgOpen(true)}>Comunicados</GlassAction>}
        <span className={cn("rounded-full border px-3 py-1.5 text-xs font-semibold", schedule?.version ? "border-primary/35 bg-primary/10 text-primary" : "border-border/60 text-muted-foreground")}>{status}</span>
        {!readOnly && (
          <label title="Importar arquivo de escala (.json): equipe, turnos, padrão e o mês" className="max-md:hidden inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-xl border border-border/60 bg-card/70 px-4 text-sm font-semibold shadow-sm backdrop-blur-md transition-all duration-200 hover:-translate-y-px hover:border-primary/40 hover:shadow-md">
            <Upload className="h-4 w-4" /> Importar
            <input type="file" accept="application/json,.json,text/plain" className="sr-only" onChange={(e) => { void onImport(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
        )}
        {!readOnly && <GlassAction icon={CalendarPlus} onClick={() => setGenOpen(true)}>Gerar mês</GlassAction>}
        <GlassAction icon={FileDown} disabled={!total} onClick={() => schedule && exportSchedulePdf({ config, schedule, institution: currentHospital?.name || whitelabel.institution.hospitalName, sector: getDepartmentLabel(currentDepartment), group: groups.length > 1 ? groups.find((g) => g.id === group)?.name : undefined, monthLabel: monthLabel(month) })}>PDF</GlassAction>
        {!readOnly && <GlassAction primary icon={Send} disabled={!total} onClick={() => { setReason(""); setPubPass(""); setPubError(""); setPubOpen(true); }}>{schedule?.version ? "Republicar" : "Publicar"}</GlassAction>}
        </div>
      </header>

      {!readOnly && unseen.some((n) => n.level === "alta") && (
        <button type="button" onClick={() => setBellOpen(true)} className="mb-3 flex w-full items-center gap-2 rounded-xl border border-destructive/35 bg-destructive/[0.07] px-3 py-2 text-left text-xs transition-colors hover:border-destructive/60">
          <BellRing className="h-4 w-4 shrink-0 text-destructive" />
          <span className="min-w-0 flex-1 truncate"><strong>{unseen.filter((n) => n.level === "alta")[0].title}</strong>{unseen.filter((n) => n.level === "alta").length > 1 ? ` · e mais ${unseen.filter((n) => n.level === "alta").length - 1} urgentes` : ""}</span>
          <span className="shrink-0 font-semibold text-destructive">Ver</span>
        </button>
      )}
      <div className={cn("mb-4 flex flex-wrap items-center gap-3", readOnly && "hidden")}>
        <GlassSegmented<Tab> label="Seção" value={tab} onChange={setTab} options={[["painel", "Painel"], ["indicadores", "Indicadores"], ["mes", "Escala do mês"], ["projecao", "Projeção"], ["padrao", "Padrão"], ["equipe", "Equipe"], ["ausencias", "Ausências"], ["regras", "Turnos e regras"]]} className="max-w-full !overflow-x-auto" />
        <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground"><span className={cn("h-1.5 w-1.5 rounded-full", shared ? "bg-emerald-500" : "bg-amber-500")} />{loading ? "" : shared ? "Sincronizado entre aparelhos" : "Salvo só neste navegador"}</p>
      </div>

      {loading ? (
        <GlassPanel className="p-10 text-center text-sm text-muted-foreground">Carregando…</GlassPanel>
      ) : tab === "painel" && !readOnly ? (
        <div className="space-y-4">
          <button type="button" onClick={() => { setProjAhead("1"); setTab("projecao"); }} className="block w-full text-left">
            <GlassPanel className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-lg">
              <CalendarRange className="h-5 w-5 text-primary" />
              <span className="min-w-0 flex-1"><span className="block text-sm font-bold">Projeção de {monthLabel(addMonths(month, 1)).toLowerCase()} · {groups.find((g) => g.id === group)?.name}</span><span className="block text-[11px] text-muted-foreground">Como o próximo mês nasce com o padrão e as regras de cada médico.</span></span>
              <span className="text-right"><span className="block text-xl font-bold tabular-nums">{nextProjection.percent === null ? "—" : `${nextProjection.percent}%`}</span><span className="block text-[10px] text-muted-foreground">cobertura</span></span>
              <span className="text-right"><span className={cn("block text-xl font-bold tabular-nums", nextProjection.furos > 0 && "text-destructive")}>{nextProjection.furos}</span><span className="block text-[10px] text-muted-foreground">furos</span></span>
            </GlassPanel>
          </button>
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
                <div className="flex items-center gap-2"><Icon className="h-4 w-4 text-primary" /><p className="text-sm font-bold">{title}</p><span className={cn("ml-auto text-xl font-bold tabular-nums", (title === "Ofertas de plantão" && offersCount) || (title === "Permutas" && swapsCount) || (title === "Passagens de plantão" && handsCount) ? "text-amber-600" : "text-muted-foreground/60")}>{title === "Ofertas de plantão" ? offersCount : title === "Permutas" ? swapsCount : handsCount}</span></div>
                <p className="mt-1 text-[11px] leading-snug text-muted-foreground">{text}. {title === "Ofertas de plantão" ? "O plantão ofertado ganha a tarja \"oferta\" na grade; abra-o para aceitar um interessado." : title === "Permutas" ? "O plantão com pedido ganha a tarja \"permuta\" na grade; depois que o colega aceita, abra-o para aprovar." : "O plantão ganha a tarja \"passagem\"; depois que o colega aceita, abra-o para aprovar."}</p>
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
              <MyMessages items={myMessages} onRead={(g, id, me) => void changeMessages(g, (list) => markMessageRead(list, id, me))} onInterest={(g, id, me, on) => void changeMessages(g, (list) => setMessageInterest(list, id, me, on))} />
              {!mine.found ? (
                <GlassPanel className="px-4 py-3 text-sm text-muted-foreground">Seu usuário ainda não está na equipe deste setor, então não há plantões seus para mostrar. A escala publicada aparece abaixo.</GlassPanel>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {([[mine.list.length, "plantões no mês"], [`${mine.list.reduce((a, x) => a + x.hours, 0)} h`, "horas escaladas"], [`${mine.list.filter((x) => x.done).reduce((a, x) => a + x.hours, 0)} h`, "horas feitas"], [mine.list.filter((x) => x.done).length, "plantões feitos"]] as const).map(([v, l]) => (
                      <GlassPanel key={l} className="px-4 py-3"><p className="text-2xl font-bold tabular-nums tracking-tight">{v}</p><p className="text-[11px] text-muted-foreground">{l}</p></GlassPanel>
                    ))}
                  </div>
                  <GlassPanel className="p-3">
                    <p className={LABEL}>Meus plantões · {monthLabel(month).toLowerCase()}{groups.length > 1 ? ` · ${groups.map((g) => g.name).join(" + ")}` : ""}</p>
                    {mine.list.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">Nenhum plantão seu na escala publicada deste mês.</p> : (
                      <ul className="notes-scroll mt-2 grid max-h-80 gap-1.5 overflow-y-auto sm:grid-cols-2 xl:grid-cols-3">
                        {mine.list.map((x) => {
                          const past = new Date(x.startsAt).getTime() < Date.now();
                          return (
                            <li key={x.id} className={cn("rounded-xl border px-3 py-2 transition-colors", x.done ? "border-emerald-500/40 bg-emerald-500/10" : x.offer ? "border-amber-500/50 bg-amber-500/10" : "border-border/60")}>
                              <div className="flex items-center gap-2.5">
                                {x.done ? <CircleCheckBig className="h-4 w-4 shrink-0 text-emerald-600" /> : x.offer ? <Megaphone className="h-4 w-4 shrink-0 text-amber-600" /> : <Circle className={cn("h-4 w-4 shrink-0", past ? "text-muted-foreground" : "text-muted-foreground/40")} />}
                                <span className="min-w-0 flex-1">
                                  <span className="block text-sm font-semibold tabular-nums">{br(x.date).slice(0, 5)} · {DAYS[new Date(x.date + "T12:00:00").getDay()]} · {x.shift?.startTime}–{x.shift?.endTime}</span>
                                  <span className="block truncate text-[11px] text-muted-foreground">{x.group} · {x.shift?.name} · {x.hours} h{x.done ? " · check-in feito" : x.offer ? ` · em oferta${x.candidates ? ` · interessados: ${x.candidates}` : " · ninguém assumiu ainda"}` : ""}</span>
                                </span>
                              </div>
                              <div className="mt-1.5 flex flex-wrap gap-1.5">
                                {x.handoff && !x.done && <span className="basis-full text-[11px] font-semibold text-violet-700 dark:text-violet-300">Passagem para {x.handTo}: {x.handoff.status === "aceita" ? "aceita, aguardando a gestão" : "aguardando o colega"}</span>}
                                {x.swap && !x.done && <span className="basis-full text-[11px] font-semibold text-sky-700 dark:text-sky-300">Permuta {x.swap.status === "aceita" ? "aceita pelo colega, aguardando a gestão" : "pedida, aguardando o colega"}: {x.swapText}</span>}
                                {x.done ? <button type="button" onClick={() => void changeSchedule(x.groupId, (sc) => selfCheck(sc, x.slotId, x.me, x.meName, false))} className="h-7 rounded-lg border border-border/60 px-2 text-[11px] font-semibold text-muted-foreground hover:text-foreground">Desfazer check-in</button> : (
                                  <>
                                    <button type="button" onClick={() => void changeSchedule(x.groupId, (sc) => selfCheck(sc, x.slotId, x.me, x.meName, true), "Check-in registrado")} className="inline-flex h-7 items-center gap-1 rounded-lg border border-emerald-500/50 bg-emerald-500/10 px-2 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-300"><Check className="h-3 w-3" />{x.offer ? "Assumi o plantão" : "Check-in: fiz o plantão"}</button>
                                    {x.offer ? <button type="button" onClick={() => void changeSchedule(x.groupId, (sc) => offerSlot(sc, x.slotId, x.me, false), "Oferta cancelada")} className="h-7 rounded-lg border border-border/60 px-2 text-[11px] font-semibold text-muted-foreground hover:text-foreground">Cancelar oferta</button>
                                      : !past && <button type="button" onClick={() => { const note = window.prompt("Ofertar este plantão à equipe. Observação (opcional):"); if (note !== null) void changeSchedule(x.groupId, (sc) => offerSlot(sc, x.slotId, x.me, true, note), "Plantão ofertado à equipe"); }} className="inline-flex h-7 items-center gap-1 rounded-lg border border-amber-500/50 px-2 text-[11px] font-semibold text-amber-700 hover:bg-amber-500/10 dark:text-amber-300"><Megaphone className="h-3 w-3" />Ofertar</button>}
                                    {x.swap ? <button type="button" onClick={() => void changeSchedule(x.groupId, (sc) => cancelSwap(sc, x.slotId, x.me), "Pedido de permuta cancelado")} className="h-7 rounded-lg border border-border/60 px-2 text-[11px] font-semibold text-muted-foreground hover:text-foreground">Cancelar permuta</button>
                                      : x.handoff ? <button type="button" onClick={() => void changeSchedule(x.groupId, (sc) => cancelHandoff(sc, x.slotId, x.me), "Passagem cancelada")} className="h-7 rounded-lg border border-border/60 px-2 text-[11px] font-semibold text-muted-foreground hover:text-foreground">Cancelar passagem</button>
                                      : !x.offer && !past && <button type="button" onClick={() => { setSwapQuery(""); setHandFor({ groupId: x.groupId, slotId: x.slotId, me: x.me, label: `${br(x.date).slice(0, 5)} · ${x.shift?.name ?? ""} ${x.shift?.startTime ?? ""}–${x.shift?.endTime ?? ""}` }); }} className="inline-flex h-7 items-center gap-1 rounded-lg border border-violet-500/50 px-2 text-[11px] font-semibold text-violet-700 hover:bg-violet-500/10 dark:text-violet-300"><HandHelping className="h-3 w-3" />Passar plantão</button>}
                                    {x.swap || x.handoff ? null
                                      : !x.offer && !past && <button type="button" onClick={() => { setSwapQuery(""); setSwapFor({ groupId: x.groupId, slotId: x.slotId, me: x.me, label: `${br(x.date).slice(0, 5)} · ${x.shift?.name ?? ""} ${x.shift?.startTime ?? ""}–${x.shift?.endTime ?? ""}` }); }} className="inline-flex h-7 items-center gap-1 rounded-lg border border-sky-500/50 px-2 text-[11px] font-semibold text-sky-700 hover:bg-sky-500/10 dark:text-sky-300"><Repeat2 className="h-3 w-3" />Pedir permuta</button>}
                                  </>
                                )}
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                    <p className="mt-2 text-[11px] text-muted-foreground">Plantão ofertado continua seu até a gestão aceitar um colega. Se ninguém assumir, faça o check-in em "Assumi o plantão".</p>
                  </GlassPanel>
                  {mine.handIn.length > 0 && (
                    <GlassPanel className="border-violet-500/45 p-3">
                      <p className={LABEL}>Plantões que querem passar para você</p>
                      <ul className="mt-2 grid gap-1.5 md:grid-cols-2">
                        {mine.handIn.map((r) => (
                          <li key={r.id} className="rounded-xl border border-border/60 px-3 py-2">
                            <p className="text-sm font-semibold leading-snug">{r.who} quer passar um plantão para você</p>
                            <p className="mt-0.5 text-[11px] text-muted-foreground"><strong className="text-foreground">{r.what}</strong>{r.note ? ` · "${r.note}"` : ""}</p>
                            <div className="mt-1.5 flex gap-1.5">
                              <button type="button" onClick={() => void changeSchedule(r.groupId, (sc) => answerHandoff(sc, r.slotId, r.me, true), "Passagem aceita. Agora a gestão aprova.")} className="inline-flex h-7 items-center gap-1 rounded-lg border border-emerald-500/50 bg-emerald-500/10 px-2 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300"><Check className="h-3 w-3" />Aceitar</button>
                              <button type="button" onClick={() => void changeSchedule(r.groupId, (sc) => answerHandoff(sc, r.slotId, r.me, false), "Passagem recusada")} className="h-7 rounded-lg border border-border/60 px-2 text-[11px] font-semibold text-muted-foreground hover:text-foreground">Recusar</button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </GlassPanel>
                  )}
                  {mine.incoming.length > 0 && (
                    <GlassPanel className="border-sky-500/45 p-3">
                      <p className={LABEL}>Permutas pedidas a você</p>
                      <ul className="mt-2 grid gap-1.5 md:grid-cols-2">
                        {mine.incoming.map((r) => (
                          <li key={r.id} className="rounded-xl border border-border/60 px-3 py-2">
                            <p className="text-sm font-semibold leading-snug">{r.who} quer trocar com você</p>
                            <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">Você faria <strong className="text-foreground">{r.theirs.split(" · ").slice(0, 2).join(" · ")}</strong> e ele(a) faria o seu <strong className="text-foreground">{r.mine.split(" · ").slice(0, 2).join(" · ")}</strong>.{r.note ? ` "${r.note}"` : ""}</p>
                            <div className="mt-1.5 flex gap-1.5">
                              <button type="button" onClick={() => void changeSchedule(r.groupId, (sc) => answerSwap(sc, r.slotId, r.me, true), "Permuta aceita. Agora a gestão aprova.")} className="inline-flex h-7 items-center gap-1 rounded-lg border border-emerald-500/50 bg-emerald-500/10 px-2 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300"><Check className="h-3 w-3" />Aceitar</button>
                              <button type="button" onClick={() => void changeSchedule(r.groupId, (sc) => answerSwap(sc, r.slotId, r.me, false), "Permuta recusada")} className="h-7 rounded-lg border border-border/60 px-2 text-[11px] font-semibold text-muted-foreground hover:text-foreground">Recusar</button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </GlassPanel>
                  )}
                  {mine.offers.length > 0 && (
                    <GlassPanel className="border-amber-500/40 p-3">
                      <p className={LABEL}>Plantões em oferta · colegas</p>
                      <ul className="mt-2 grid gap-1.5 sm:grid-cols-2 xl:grid-cols-3">
                        {mine.offers.map((o) => (
                          <li key={o.id} className="rounded-xl border border-border/60 px-3 py-2">
                            <p className="text-sm font-semibold tabular-nums">{br(o.date).slice(0, 5)} · {DAYS[new Date(o.date + "T12:00:00").getDay()]} · {o.shift?.startTime}–{o.shift?.endTime}</p>
                            <p className="truncate text-[11px] text-muted-foreground">{o.group} · {o.shift?.name} · de {o.owner}{o.note ? ` · ${o.note}` : ""}</p>
                            <button type="button" aria-pressed={o.applied} onClick={() => void changeSchedule(o.groupId, (sc) => applyToOffer(sc, overview.find((v) => v.group.id === o.groupId)!.config, o.slotId, o.me, !o.applied), o.applied ? "Interesse retirado" : "Interesse enviado à gestão")} className={cn("mt-1.5 inline-flex h-7 items-center gap-1 rounded-lg border px-2 text-[11px] font-semibold transition-colors", o.applied ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : "border-border/60 hover:border-emerald-500/50")}><HandHelping className="h-3 w-3" />{o.applied ? "Interesse enviado" : "Quero assumir"}</button>
                          </li>
                        ))}
                      </ul>
                    </GlassPanel>
                  )}
                </>
              )}
            </div>
          )}
          <div className={cn("mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4", readOnly && "hidden")}>
            {([[cov.required, "plantões necessários", false], [cov.percent === null ? "—" : `${cov.percent}%`, "cobertura", false], [cov.furos, "furos", cov.furos > 0], [warnings.length, "avisos", false]] as const).map(([v, l, bad]) => (
              <GlassPanel key={l} className={cn("px-4 py-3", bad && "border-destructive/40")}><p className={cn("text-2xl font-bold tabular-nums tracking-tight", bad && "text-destructive")}>{v}</p><p className="text-[11px] text-muted-foreground">{l}</p></GlassPanel>
            ))}
          </div>
          {readOnly && groups.length > 1 && (
            <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-border/50 pt-4">
              <div className="mr-auto min-w-0"><p className={LABEL}>Escala completa do setor</p><p className="text-[11px] text-muted-foreground">Seus plantões acima somam todos os grupos. Aqui você escolhe qual escala ver inteira.</p></div>
              <GlassSegmented label="Escala a visualizar" value={group} onChange={setGroup} options={groups.map((g) => [g.id, g.name] as const)} className="max-w-full !overflow-x-auto" />
            </div>
          )}
          {total > 0 && (
            <details aria-label="Legenda da grade" open={legendOpen} onToggle={(e) => setLegendOpen((e.target as HTMLDetailsElement).open)} className="app-glass-surface group mb-3 rounded-xl border border-border/60 px-3 py-2 text-[11px] text-muted-foreground">
              <summary className={cn(LABEL, "flex cursor-pointer list-none items-center gap-1.5 [&::-webkit-details-marker]:hidden")}>Legenda da grade<ChevronRight className="h-3 w-3 transition-transform group-open:rotate-90" /></summary>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <span className="flex items-center gap-1.5"><span className="h-3.5 w-6 rounded border border-primary/25 bg-primary/[0.12]" />Fixo do padrão</span>
              {!readOnly && <span className="flex items-center gap-1.5"><span className="h-3.5 w-6 rounded border border-amber-500/50 bg-amber-500/20" />Ajuste manual</span>}
              {!readOnly && <span className="flex items-center gap-1.5"><span className="h-3.5 w-6 rounded border border-destructive/60 bg-destructive/15" />Furo: abaixo do mínimo do turno</span>}
              <span className="flex items-center gap-1.5"><span className="h-3.5 w-6 rounded border border-dashed border-border" />{readOnly ? "Sem médico" : "Vaga opcional"}</span>
              {!readOnly && <span className="flex items-center gap-1.5"><span className="relative h-3.5 w-6 rounded border border-primary/25 bg-primary/[0.12]"><span className="absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-destructive" /></span>Ponto vermelho: aviso de conflito (plantões sobrepostos, descanso curto, horas seguidas, limite do mês ou ausência). Passe o mouse para ver qual.</span>}
              <span className="flex items-center gap-1.5"><span className="relative h-3.5 w-6 overflow-hidden rounded border border-primary/25 bg-primary/[0.12]"><span className="absolute inset-x-0 bottom-0 h-1.5 bg-amber-500" /></span>Tarja "oferta", "permuta" ou "passagem": pedido do médico; o plantão segue dele até a gestão aprovar</span>
              {!readOnly && <span className="flex items-center gap-1.5"><span className="text-[10px] font-black"><span className="text-emerald-600">✓</span> <span className="text-destructive">✕</span> <span className="text-sky-600">↔</span></span>Conferido: feito, faltou, coberto por colega</span>}
              {(schedule?.version ?? 0) > 1 && <span className="flex items-center gap-1.5"><span className="text-[9px] font-bold text-primary">novo</span>Alterado na última publicação</span>}
              {readOnly && myId && <span className="flex items-center gap-1.5"><span className="h-3.5 w-6 rounded border border-primary/25 ring-2 ring-primary" />Seu plantão</span>}
              </div>
            </details>
          )}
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
                            muted={readOnly ? "—" : cov.shortSlots.has(slot.id) ? (slot.emptyReason === "ausencia" ? "furo · ausência" : "furo") : "vaga"} title={slot.profileId ? memberName(config, slot.profileId) + (!readOnly && flagged.has(slot.id) ? " · Aviso: " + warnings.filter((w) => w.slotIds.includes(slot.id)).map(warningText).join("; ") : "") : cov.shortSlots.has(slot.id) ? "Furo" : "Vaga"}
                            warn={!readOnly && flagged.has(slot.id)} selected={readOnly && !!myId && slot.profileId === myId} badge={schedule!.version > 1 && slot.changedInVersion === schedule!.version ? "novo" : undefined} mark={readOnly ? null : slot.check?.status} tag={slot.offer && slot.publishedProfileId === slot.offer.by ? "oferta" : slot.swap && slot.publishedProfileId === slot.swap.by ? "permuta" : slot.handoff && slot.publishedProfileId === slot.handoff.by ? "passagem" : undefined}
                            drag={readOnly ? undefined : { kind: "slot", id: slot.id }} onDropItem={readOnly ? undefined : (d) => dropOnSlot(slot, d)} onClick={readOnly ? undefined : () => { setReason(""); setEditing({ slot, profileId: slot.profileId }); }}
                          />
                        );
                      }}
                    />
                  );
                })}
              </div>
              {!readOnly && <FloatingRail className="self-start">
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
              </FloatingRail>}
            </div>
          )}
        </>
      ) : tab === "indicadores" && !readOnly ? (
        <IndicatorsView config={config} schedule={schedule} month={month} monthLabel={monthLabel(month)} groupName={groups.find((g) => g.id === group)?.name ?? "Escala"} institution={currentHospital?.name || whitelabel.institution.hospitalName} sector={getDepartmentLabel(currentDepartment)} />
      ) : tab === "projecao" ? (
        <div className="space-y-3">
          <GlassSegmented<"0" | "1"> label="Mês da projeção" value={projAhead} onChange={setProjAhead} options={[["1", `Mês seguinte · ${monthLabel(addMonths(month, 1)).split(" ")[0]}`], ["0", `Este mês · ${monthLabel(month).split(" ")[0]}`]]} className="max-w-full !overflow-x-auto" />
          <ProjectionView config={config} month={addMonths(month, Number(projAhead))} monthLabel={monthLabel(addMonths(month, Number(projAhead)))} groupName={groups.find((g) => g.id === group)?.name ?? "Escala"}
            hasSchedule={projAhead === "0" && !!schedule} highlight={projWho} onHighlight={setProjWho}
            onGenerate={() => { if (projAhead === "1") setMonth(addMonths(month, 1)); setTab("mes"); setGenOpen(true); }} />
        </div>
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
          <FloatingRail className="self-start">{teamRail}</FloatingRail>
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
        <div className="mx-auto grid max-w-4xl gap-3 md:grid-cols-2">
          <MemberRulesPanel config={config} apply={(change, done) => run(() => { setConfig(change()); if (done) toast({ title: done }); })} onProject={(id) => { setProjWho(id); setProjAhead("1"); setTab("projecao"); }} />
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
                  <div className="mt-2 flex flex-wrap items-center gap-1">
                    <span className="mr-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground" title="Quantos médicos bastam em cada dia da semana. Menos no fim de semana não conta como furo.">Mínimo por dia</span>
                    {DAYS.map((d, i) => sh.weekdays.includes(i as 0) && (
                      <label key={d} className={cn("flex h-7 items-center gap-1 rounded-lg border pl-2 pr-0.5 text-[11px] font-semibold", sh.minByWeekday?.[i] !== undefined ? "border-primary/45 bg-primary/10 text-primary" : "border-border/60 text-muted-foreground")}>
                        {d}<input type="number" min={0} max={sh.positions.length} aria-label={`Mínimo de ${sh.name} em ${d}`} value={requiredOf(sh, i)} onChange={(e) => setConfig(setWeekdayMinimum(config, sh.id, i, Number(e.target.value) || 0))} className="h-6 w-9 rounded-md bg-transparent text-center tabular-nums outline-none focus:bg-background" />
                      </label>
                    ))}
                  </div>
                </div>
              );
            })}
            <p className="text-[11px] text-muted-foreground">"Mínimo por dia" serve para a equipe reduzida do fim de semana: o que sobra de posição vira vaga opcional, não furo. Mudar turnos vale para os próximos meses gerados. "Mínimo" é quantos médicos o turno precisa: abaixo disso, a grade marca furo.</p>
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

      <GlassSidePanel open={msgOpen} onOpenChange={setMsgOpen} icon={Megaphone} title="Comunicados" description={`Da gestão para a equipe · ${groups.find((g) => g.id === group)?.name ?? ""}`} width="lg">
        <MessageComposer config={config} schedule={schedule} messages={groupMessages} groupName={groups.find((g) => g.id === group)?.name ?? "escala"} onSend={sendMessage}
          onDelete={(id) => { if (window.confirm("Apagar este comunicado? Ele some também para a equipe.")) void changeMessages(group, (list) => list.filter((m) => m.id !== id)); }} />
      </GlassSidePanel>

      <GlassSidePanel open={!!handFor} onOpenChange={(o) => !o && setHandFor(null)} icon={HandHelping} title="Passar plantão" description={handFor ? `Seu plantão: ${handFor.label}` : undefined} width="md">
        {handFor && (() => {
          const g = overview.find((o) => o.group.id === handFor.groupId);
          const people = (g?.config.team ?? []).filter((m) => m.active !== false && m.id !== handFor.me && m.name.toLowerCase().includes(swapQuery.trim().toLowerCase()));
          return (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground">Escolha o colega que vai receber o plantão. Ele precisa aceitar e a gestão aprova. Até lá, o plantão continua seu.</p>
              <label className="relative block"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><input aria-label="Buscar colega" placeholder="Buscar colega" value={swapQuery} onChange={(e) => setSwapQuery(e.target.value)} className={cn(INPUT, "pl-9")} /></label>
              <ul className="space-y-1">
                {people.map((m) => (
                  <li key={m.id}><button type="button" onClick={() => { const note = window.prompt("Observação para o colega (opcional):"); if (note === null) return; void changeSchedule(handFor.groupId, (sc) => requestHandoff(sc, g!.config, handFor.slotId, handFor.me, m.id, note), `Passagem pedida a ${m.name}`); setHandFor(null); }} className="flex w-full items-center gap-2 rounded-xl border border-border/60 px-3 py-2 text-left text-sm transition-colors hover:border-violet-500/50 hover:bg-violet-500/[0.06]"><span className="min-w-0 flex-1 truncate">{m.name}</span><HandHelping className="h-3.5 w-3.5 shrink-0 text-violet-600" /></button></li>
                ))}
              </ul>
            </div>
          );
        })()}
      </GlassSidePanel>

      <GlassSidePanel open={!!swapFor} onOpenChange={(o) => !o && setSwapFor(null)} icon={Repeat2} title="Pedir permuta" description={swapFor ? `Seu plantão: ${swapFor.label}` : undefined} width="lg">
        {swapFor && (() => {
          const g = overview.find((o) => o.group.id === swapFor.groupId);
          const nowIso = new Date().toISOString();
          const options = (g?.schedule?.slots ?? []).filter((x) => x.publishedProfileId && x.publishedProfileId !== swapFor.me && !x.check && x.startsAt > nowIso)
            .map((x) => ({ x, text: slotText(g!.config, x) })).filter((o) => o.text.toLowerCase().includes(swapQuery.trim().toLowerCase())).sort((a, b) => a.x.startsAt.localeCompare(b.x.startsAt));
          return (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground">Escolha o plantão do colega com quem quer trocar. Ele recebe o pedido, e a troca só vale depois que ele aceitar e a gestão aprovar.</p>
              <label className="relative block"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><input aria-label="Buscar plantão do colega" placeholder="Buscar por nome, dia ou turno" value={swapQuery} onChange={(e) => setSwapQuery(e.target.value)} className={cn(INPUT, "pl-9")} /></label>
              {options.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">Nenhum plantão futuro de colegas neste grupo.</p> : (
                <ul className="space-y-1">
                  {options.slice(0, 80).map(({ x, text }) => (
                    <li key={x.id}><button type="button" onClick={() => { const note = window.prompt("Observação para o colega (opcional):"); if (note === null) return; void changeSchedule(swapFor.groupId, (sc) => requestSwap(sc, swapFor.slotId, swapFor.me, x.id, note), "Permuta pedida ao colega"); setSwapFor(null); }} className="flex w-full items-center gap-2 rounded-xl border border-border/60 px-3 py-2 text-left text-sm transition-colors hover:border-sky-500/50 hover:bg-sky-500/[0.06]"><span className="min-w-0 flex-1 truncate">{text}</span><Repeat2 className="h-3.5 w-3.5 shrink-0 text-sky-600" /></button></li>
                  ))}
                </ul>
              )}
              {options.length > 80 && <p className="text-center text-[11px] text-muted-foreground">Mostrando os 80 primeiros. Use a busca para afinar.</p>}
            </div>
          );
        })()}
      </GlassSidePanel>

      {/* Central de notificações */}
      <GlassSidePanel open={bellOpen} onOpenChange={setBellOpen} icon={Bell} title="Notificações" description={`${getDepartmentLabel(currentDepartment)} · ${monthLabel(month).toLowerCase()}`} width="lg"
        footer={<><span className="text-[11px] text-muted-foreground">{unseen.length} {unseen.length === 1 ? "nova" : "novas"} de {notices.length}</span><GlassAction icon={CheckCheck} disabled={!unseen.length} onClick={() => markSeen(notices.map((n) => n.id))}>Marcar todas como lidas</GlassAction></>}>
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          {([3, 2, 1] as const).map((n) => {
            const count = notices.filter((x) => stars(x) === n).length;
            return <button key={n} type="button" aria-pressed={starFilter === n} aria-label={`${n} ${n === 1 ? "estrela" : "estrelas"}: ${STAR_LABEL[n]}`} onClick={() => setStarFilter(starFilter === n ? 0 : n)} className={cn("flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold transition-colors", starFilter === n ? "border-amber-500/60 bg-amber-500/15" : "border-border/60 hover:border-amber-500/40")}><Stars n={n} /><span>{STAR_LABEL[n]}</span><span className="tabular-nums text-muted-foreground">{count}</span></button>;
          })}
        </div>
        <div className="notes-scroll -mx-1 mb-3 flex shrink-0 gap-1.5 overflow-x-auto px-1 py-1">
          {([["todas", "Todas"], ["furo", "Furos"], ["permuta", "Permutas"], ["oferta", "Ofertas"], ["passagem", "Passagens"], ["ciencia", "Ciência"], ["publicacao", "Publicação"], ["aviso", "Conflitos"]] as const).map(([k, label]) => {
            const n = k === "todas" ? notices.length : notices.filter((x) => x.kind === k).length;
            return <button key={k} type="button" aria-pressed={noticeFilter === k} onClick={() => setNoticeFilter(k)} className={cn("flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors", noticeFilter === k ? "border-primary/50 bg-primary/10 text-primary" : "border-border/60 text-muted-foreground hover:border-primary/35")}>{label}<span className="tabular-nums opacity-70">{n}</span></button>;
          })}
        </div>
        {(() => {
          const list = notices.filter((n) => (noticeFilter === "todas" || n.kind === noticeFilter) && (!starFilter || stars(n) === starFilter)).sort((a, b) => stars(b) - stars(a));
          if (!list.length) return <p className="px-2 py-10 text-center text-sm text-muted-foreground">{noticeFilter === "permuta" || noticeFilter === "oferta" || noticeFilter === "passagem" ? "Nada por aqui. Esses pedidos chegam quando o ambiente do profissional for liberado." : "Nenhuma notificação."}</p>;
          return (
            <ul className="space-y-2">
              {list.map((n) => {
                const isNew = !seen.includes(n.id);
                const Icon = n.kind === "furo" ? AlertTriangle : n.kind === "ciencia" ? Check : n.kind === "publicacao" ? Send : n.kind === "permuta" ? Repeat2 : n.kind === "oferta" ? Megaphone : n.kind === "passagem" ? HandHelping : ArrowLeftRight;
                return (
                  <li key={n.id}>
                    <button type="button" onClick={() => { markSeen([n.id]); setGroup(n.groupId); setTab(n.tab); setBellOpen(false); if (n.id.startsWith("int|")) setMsgOpen(true); }}
                      className={cn("flex w-full items-start gap-3 rounded-xl border px-3 py-2.5 text-left transition-all duration-200 hover:-translate-y-px hover:shadow-md", n.level === "alta" ? "border-destructive/35 bg-destructive/[0.06]" : isNew ? "border-primary/30 bg-primary/[0.05]" : "border-border/50 opacity-75")}>
                      <span className={cn("mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg", n.level === "alta" ? "bg-destructive/15 text-destructive" : "bg-primary/10 text-primary")}><Icon className="h-3.5 w-3.5" /></span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5"><Stars n={stars(n)} /><span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{STAR_LABEL[stars(n)]}</span></span>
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
      <GlassSidePanel open={!!editing} onOpenChange={(o) => !o && setEditing(null)} icon={CalendarClock} title={editing?.swapWith ? "Permutar plantões" : "Plantão"} width="lg"
        description={editing ? `${DAYS[new Date(editing.slot.date + "T12:00:00").getDay()]}, ${br(editing.slot.date)} · ${shifts.find((s) => s.id === editing.slot.shiftId)?.name ?? ""} ${shifts.find((s) => s.id === editing.slot.shiftId)?.startTime ?? ""}–${shifts.find((s) => s.id === editing.slot.shiftId)?.endTime ?? ""} · posição ${shifts.find((s) => s.id === editing.slot.shiftId)?.positions.find((p) => p.key === editing.slot.positionKey)?.name ?? ""}` : undefined}
        footer={<><GlassAction icon={X} onClick={() => setEditing(null)}>Fechar</GlassAction><GlassAction primary icon={Check} disabled={!editing || (!editing.swapWith && editing.profileId === (schedule?.slots.find((x) => x.id === editing.slot.id)?.profileId ?? null))} onClick={saveEditing}>{editing?.swapWith ? "Confirmar permuta" : "Salvar mudança"}</GlassAction></>}>
        {editing && (() => {
          const cur = schedule?.slots.find((x) => x.id === editing.slot.id) ?? editing.slot;
          const doc = members.find((m) => m.id === cur.profileId) ?? config.team.find((m) => m.id === cur.profileId);
          const mineLoad = load.find((l) => l.member.id === cur.profileId);
          const slotWarnings = warnings.filter((w) => w.slotIds.includes(cur.id));
          const changed = !!editing.swapWith || editing.profileId !== cur.profileId;
          const past = new Date(cur.endsAt).getTime() < Date.now();
          const check = cur.check ?? null;
          const first = (doc?.name ?? "").split(" ")[0];
          const doCheck = (status: "feito" | "faltou" | "coberto" | null, cover: string | null = null) => run(() => { if (schedule) { setSchedule(setCheck(schedule, config, cur.id, status, cover, by)); setCoverOpen(false); } });
          const chip = "rounded-full border px-2 py-0.5 text-[10px] font-semibold";
          return (
          <div className="space-y-5">
            {editing.swapWith && <p className="rounded-xl bg-primary/[0.07] px-3 py-2 text-xs">Permuta entre dois plantões: <strong>{memberName(config, schedule?.slots.find((x) => x.id === editing.swapWith)?.profileId ?? null) || "vaga"}</strong> e <strong>{memberName(config, cur.profileId) || "vaga"}</strong> trocam de lugar.</p>}

            <section className={cn("rounded-2xl border p-3", cur.profileId ? "border-primary/30 bg-primary/[0.05]" : cov.shortSlots.has(cur.id) ? "border-destructive/40 bg-destructive/[0.06]" : "border-dashed border-border/70")}>
              <p className={LABEL}>Quem está neste plantão</p>
              <div className="mt-1.5 flex items-center gap-3">
                <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-2xl", cur.profileId ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground")}>{cur.profileId ? <UserRound className="h-5 w-5" /> : <Users className="h-5 w-5" />}</span>
                <div className="min-w-0">
                  <p className="truncate text-base font-bold tracking-tight">{cur.profileId ? doc?.name ?? "Fora da equipe" : cov.shortSlots.has(cur.id) ? "Furo: falta médico" : "Vaga opcional, sem médico"}</p>
                  <p className="text-[11px] text-muted-foreground">{cur.profileId ? `${doc?.crm ? `CRM ${doc.crm} · ` : ""}${mineLoad ? `${mineLoad.count} plantões · ${mineLoad.hours} h em ${monthLabel(month).toLowerCase()}` : ""}` : cur.emptyReason === "ausencia" ? "O fixo desta posição está ausente neste dia." : cur.emptyReason === "retirado" ? "O médico foi retirado deste plantão." : "Ninguém é fixo nesta posição."}</p>
                </div>
              </div>
              {cur.profileId && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  <span className={cn(chip, cur.origin === "manual" ? "border-amber-500/50 bg-amber-500/15 text-amber-700 dark:text-amber-300" : "border-primary/35 bg-primary/10 text-primary")}>{cur.origin === "manual" ? "Ajuste manual" : "Fixo do padrão"}</span>
                  {schedule?.version ? <span className={cn(chip, cur.ackStatus === "acknowledged" ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "border-border/70 text-muted-foreground")}>{cur.ackStatus === "acknowledged" ? "Ciente da escala" : "Ciência pendente"}</span> : <span className={cn(chip, "border-border/70 text-muted-foreground")}>Rascunho: equipe ainda não vê</span>}
                  {schedule?.version && cur.publishedProfileId !== cur.profileId ? <span className={cn(chip, "border-amber-500/50 bg-amber-500/15 text-amber-700 dark:text-amber-300")}>Mudança ainda não publicada</span> : null}
                  <span className={cn(chip, check?.status === "feito" ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : check ? "border-destructive/50 bg-destructive/10 text-destructive" : "border-border/70 text-muted-foreground")}>{check?.status === "feito" ? "Plantão conferido" : check?.status === "faltou" ? "Faltou" : check?.status === "coberto" ? `Coberto por ${memberName(config, check.coveredBy ?? null)}` : past ? "Conferência pendente" : "Plantão ainda não aconteceu"}</span>
                </div>
              )}
              {slotWarnings.length > 0 && (
                <ul className="mt-2.5 space-y-1 rounded-xl border border-destructive/30 bg-destructive/[0.06] px-2.5 py-2">
                  {slotWarnings.map((w, i) => <li key={i} className="flex items-start gap-1.5 text-[11px] leading-snug text-destructive"><AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" /><span><strong>Aviso (ponto vermelho):</strong> {warningText(w)}. Não bloqueia a escala.</span></li>)}
                </ul>
              )}
            </section>

            {!cur.profileId && !editing.swapWith && cov.shortSlots.has(cur.id) && (() => {
              const sh = shifts.find((x) => x.id === cur.shiftId); const info = cov.days.find((d) => d.date === cur.date && d.shift.id === cur.shiftId);
              if (!sh || !info) return null;
              const wd = new Date(cur.date + "T12:00:00").getDay(); const dayName = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"][wd];
              return (
                <section className="rounded-2xl border border-border/60 p-3">
                  <p className={LABEL}>Não é furo? · reduzir o número de médicos</p>
                  <p className="mt-1 text-xs text-muted-foreground">{sh.name} precisa de <strong className="text-foreground">{info.required}</strong> e tem <strong className="text-foreground">{info.filled}</strong>. Se neste dia a equipe é menor mesmo, baixe o mínimo: as posições sobrando viram vaga opcional e deixam de contar como furo.</p>
                  <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                    <GlassAction className="h-auto min-h-10 justify-center whitespace-normal py-1.5 text-xs" onClick={() => run(() => { if (schedule) { setSchedule(setDayMinimum(schedule, cur.date, sh.id, info.filled, by)); setEditing(null); toast({ title: `Mínimo de ${info.filled} só em ${br(cur.date).slice(0, 5)}` }); } })}>Só neste dia: bastam {info.filled}</GlassAction>
                    <GlassAction className="h-auto min-h-10 justify-center whitespace-normal py-1.5 text-xs" onClick={() => run(() => { setConfig(setWeekdayMinimum(config, sh.id, wd, info.filled)); setEditing(null); toast({ title: `Todo ${dayName}: mínimo de ${info.filled} em ${sh.name}`, description: "Vale para este mês, os próximos e a projeção." }); })}>Todo {dayName}: bastam {info.filled}</GlassAction>
                  </div>
                </section>
              );
            })()}

            {cur.handoff && cur.publishedProfileId === cur.handoff.by && !editing.swapWith && (
              <section className="rounded-2xl border border-violet-500/50 bg-violet-500/10 p-3">
                <p className={LABEL}>Passagem de plantão</p>
                <p className="mt-1 text-xs"><strong>{memberName(config, cur.handoff.by)}</strong> quer passar este plantão para <strong>{memberName(config, cur.handoff.to)}</strong>{cur.handoff.note ? `: "${cur.handoff.note}"` : "."}</p>
                {cur.handoff.status === "aceita" ? (
                  <div className="mt-2 flex flex-wrap items-center gap-2"><span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">O colega aceitou.</span>
                    <button type="button" onClick={() => run(() => { if (schedule) { setSchedule(approveHandoff(schedule, config, cur.id, by)); setEditing(null); toast({ title: "Passagem aprovada", description: "Republique para valer para a equipe." }); } })} className="h-8 rounded-lg border border-emerald-500/50 bg-emerald-500/10 px-3 text-xs font-semibold text-emerald-700 dark:text-emerald-300">Aprovar passagem</button></div>
                ) : <p className="mt-1.5 text-[11px] text-muted-foreground">Aguardando o colega aceitar. Só depois a aprovação fica disponível.</p>}
              </section>
            )}

            {cur.swap && cur.publishedProfileId === cur.swap.by && !editing.swapWith && (
              <section className="rounded-2xl border border-sky-500/50 bg-sky-500/10 p-3">
                <p className={LABEL}>Pedido de permuta</p>
                <p className="mt-1 text-xs"><strong>{memberName(config, cur.swap.by)}</strong> pediu para trocar este plantão por <strong>{slotText(config, schedule?.slots.find((o) => o.id === cur.swap!.withSlotId))}</strong>{cur.swap.note ? `: "${cur.swap.note}"` : "."}</p>
                {cur.swap.status === "aceita" ? (
                  <div className="mt-2 flex flex-wrap items-center gap-2"><span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">O colega aceitou.</span>
                    <button type="button" onClick={() => run(() => { if (schedule) { setSchedule(approveSwap(schedule, config, cur.id, by)); setEditing(null); toast({ title: "Permuta aprovada", description: "Republique para valer para a equipe." }); } })} className="h-8 rounded-lg border border-emerald-500/50 bg-emerald-500/10 px-3 text-xs font-semibold text-emerald-700 dark:text-emerald-300">Aprovar permuta</button></div>
                ) : <p className="mt-1.5 text-[11px] text-muted-foreground">Aguardando o colega aceitar. Só depois a aprovação fica disponível.</p>}
              </section>
            )}

            {cur.offer && cur.publishedProfileId === cur.offer.by && !editing.swapWith && (
              <section className="rounded-2xl border border-amber-500/50 bg-amber-500/10 p-3">
                <p className={LABEL}>Plantão em oferta</p>
                <p className="mt-1 text-xs"><strong>{memberName(config, cur.offer.by)}</strong> ofereceu este plantão em {new Date(cur.offer.at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}{cur.offer.note ? `: "${cur.offer.note}"` : "."} Segue dele até você aceitar um interessado.</p>
                {cur.offer.candidates.length === 0 ? <p className="mt-1.5 text-[11px] text-muted-foreground">Ninguém se candidatou ainda. Sem aceite, {first} faz o check-in e assume.</p> : (
                  <ul className="mt-2 space-y-1">
                    {cur.offer.candidates.map((id) => (
                      <li key={id} className="flex items-center gap-2 rounded-xl border border-border/60 bg-background/60 px-3 py-1.5 text-sm"><span className="min-w-0 flex-1 truncate font-semibold">{memberName(config, id)}</span>
                        <button type="button" onClick={() => run(() => { if (schedule) { setSchedule(acceptOffer(schedule, config, cur.id, id, by)); toast({ title: "Oferta aceita", description: "Republique para valer para a equipe." }); } })} className="h-7 rounded-lg border border-emerald-500/50 bg-emerald-500/10 px-2 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">Aceitar</button></li>
                    ))}
                  </ul>
                )}
              </section>
            )}

            {cur.profileId && !editing.swapWith && (
              <section>
                <p className={cn(LABEL, "mb-1.5")}>Conferência · quem fez o plantão</p>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                  {([[null, "Pendente", Clock3], ["feito", `Feito por ${first}`, UserCheck], ["faltou", "Faltou", UserX], ["coberto", "Outro cobriu", ArrowLeftRight]] as const).map(([st, label, Icon]) => {
                    const on = (check?.status ?? null) === st;
                    return <button key={label} type="button" aria-pressed={on} onClick={() => (st === "coberto" ? setCoverOpen(true) : doCheck(st))} className={cn("flex h-auto min-h-10 items-center justify-center gap-1.5 rounded-xl border px-2 py-1.5 text-[11px] font-semibold leading-tight transition-colors", on ? (st === "feito" ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : st === null ? "border-primary/50 bg-primary/10 text-primary" : "border-destructive/50 bg-destructive/10 text-destructive") : "border-border/60 text-muted-foreground hover:border-primary/40 hover:text-foreground")}><Icon className="h-3.5 w-3.5 shrink-0" />{label}</button>;
                  })}
                </div>
                {(coverOpen || check?.status === "coberto") && (
                  <select aria-label="Quem cobriu o plantão" className={cn(INPUT, "mt-2")} value={check?.status === "coberto" ? check.coveredBy ?? "" : ""} onChange={(e) => e.target.value && doCheck("coberto", e.target.value)}>
                    <option value="">Quem cobriu?</option>
                    {members.filter((m) => m.id !== cur.profileId).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </select>
                )}
                <p className="mt-1.5 text-[11px] text-muted-foreground">{check ? `Conferido por ${check.by} em ${new Date(check.at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}. ` : ""}A conferência é salva na hora e não mexe na escala publicada.</p>
              </section>
            )}

            {!editing.swapWith && (
              <section>
                <p className={cn(LABEL, "mb-1.5")}>Movimentar este plantão</p>
                <div className="flex flex-wrap gap-1.5">
                  {cur.profileId && <button type="button" aria-pressed={editing.profileId === null} onClick={() => setEditing({ ...editing, profileId: editing.profileId === null ? cur.profileId : null })} className={cn("inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors", editing.profileId === null ? "border-destructive/50 bg-destructive/10 text-destructive" : "border-border/60 hover:border-destructive/50 hover:text-destructive")}><UserX className="h-3.5 w-3.5" />Retirar {first} (abre vaga)</button>}
                  <span className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-dashed border-border/60 px-3 text-[11px] text-muted-foreground"><ArrowLeftRight className="h-3.5 w-3.5" />Permuta: arraste um plantão sobre o outro na grade</span>
                </div>
                <p className="mb-1 mt-3 text-[11px] font-semibold">{cur.profileId ? "Passar para outro médico" : "Escalar um médico"}</p>
                <label className="relative block">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input aria-label="Buscar médico para o plantão" placeholder="Buscar médico" value={pickQuery} onChange={(e) => setPickQuery(e.target.value)} className={cn(INPUT, "pl-9")} />
                </label>
                <ul className="notes-scroll mt-1.5 max-h-64 space-y-1 overflow-y-auto">
                  {members.filter((m) => m.name.toLowerCase().includes(pickQuery.trim().toLowerCase())).map((m) => {
                    const away = isAbsent(config.absences, m.id, cur.date);
                    const sameDay = (schedule?.slots ?? []).filter((x) => x.date === cur.date && x.profileId === m.id && x.id !== cur.id).map((x) => shifts.find((sh) => sh.id === x.shiftId)?.name).filter(Boolean);
                    return (
                      <li key={m.id}>
                        <button type="button" aria-pressed={editing.profileId === m.id} onClick={() => setEditing({ ...editing, profileId: m.id })} className={cn("flex w-full items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm transition-colors", editing.profileId === m.id ? "border-primary/60 bg-primary/10 font-semibold" : "border-border/60 hover:border-primary/35")}>
                          <span className="min-w-0 flex-1 truncate">{m.name}</span>
                          {m.id === cur.profileId && <span className="text-[10px] font-semibold text-primary">atual</span>}
                          {away && <span className="text-[10px] font-semibold text-destructive">ausente</span>}
                          {sameDay.length > 0 && <span className="max-w-[8rem] truncate text-[10px] text-amber-600">no dia: {sameDay.join(", ")}</span>}
                          <span title="Plantões no mês" className="text-[10px] tabular-nums text-muted-foreground">{counts.get(m.id) ?? 0}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}

            {!editing.swapWith && (() => {
              const history = slotHistory(config, schedule, cur.id);
              return (
                <section>
                  <p className={cn(LABEL, "mb-2")}>Quem mexeu neste plantão · histórico</p>
                  {history.length === 0 ? <p className="text-xs text-muted-foreground">Sem movimentação ainda. O histórico começa quando a escala é publicada.</p> : (
                    <ol className="space-y-2.5">
                      {history.map((h, i) => (
                        <li key={i} className="relative pl-6">
                          {i < history.length - 1 && <span className="absolute left-[7px] top-4 h-full w-px bg-border" />}
                          <span className={cn("absolute left-0 top-1 h-[15px] w-[15px] rounded-full border-2 bg-background", h.kind === "mudanca" ? "border-amber-500" : h.kind === "oferta" ? "border-amber-500" : h.kind === "conferencia" ? "border-emerald-500" : "border-primary")} />
                          <p className="text-[13px] font-semibold leading-snug">{h.text}</p>
                          <p className="text-[11px] text-muted-foreground">{h.by} · {new Date(h.at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}{h.detail ? ` · ${h.detail}` : ""}</p>
                        </li>
                      ))}
                    </ol>
                  )}
                </section>
              );
            })()}

            {changed && (
              <section className="rounded-2xl border border-primary/35 bg-primary/[0.05] p-3">
                <p className="mb-2 text-xs"><strong>Mudança:</strong> {editing.swapWith ? "permuta entre os dois plantões" : `${memberName(config, cur.profileId) || "vaga"} → ${memberName(config, editing.profileId) || "vaga"}`}</p>
                <Field label={schedule?.version ? "Motivo (obrigatório: escala publicada)" : "Motivo (opcional no rascunho)"}><input className={INPUT} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ex.: troca por atestado" /></Field>
                {schedule?.version ? <p className="mt-1.5 text-[11px] text-muted-foreground">A mudança só vale para a equipe depois de republicar.</p> : null}
              </section>
            )}
          </div>
          );
        })()}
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
        footer={<><GlassAction icon={X} onClick={() => setPubOpen(false)}>Cancelar</GlassAction><GlassAction primary icon={Send} disabled={pubBusy || pubPass.length < 4} onClick={() => void confirmPublish()}>{pubBusy ? "Conferindo…" : schedule?.version ? "Republicar" : "Publicar"}</GlassAction></>}>
        {schedule && (
          <div className="space-y-4 text-sm">
            <p>{schedule.slots.filter((s) => s.publishedProfileId !== s.profileId).length} plantões novos ou alterados nesta versão. Quem teve mudança volta a dar ciência; o prazo é de {config.rules.ackDeadlineHours} h.</p>
            {total - filled > 0 && <p className="text-xs text-muted-foreground">{total - filled} furos seguem em aberto.</p>}
            {warnings.length > 0 && <p className="text-xs text-muted-foreground">{warnings.length} avisos em aberto. Eles não impedem a publicação.</p>}
            {schedule.version > 0 && <Field label="Motivo (obrigatório)"><input className={INPUT} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ex.: troca por atestado" /></Field>}
            <form onSubmit={(e) => { e.preventDefault(); void confirmPublish(); }}>
              <Field label="Senha para publicar"><GlassField icon={KeyRound} type="password" autoComplete="off" placeholder="Senha da Gestão ou a sua senha de acesso" aria-label="Senha para publicar" value={pubPass} onChange={(e) => { setPubPass(e.target.value); setPubError(""); }} /></Field>
              {pubError && <p role="alert" className="mt-1.5 text-xs font-medium text-destructive">{pubError}</p>}
              <p className="mt-1.5 text-[11px] text-muted-foreground">Toda publicação pede senha e fica registrada com o seu usuário.</p>
            </form>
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
