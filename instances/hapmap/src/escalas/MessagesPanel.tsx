import { useMemo, useState } from "react";
import { BellRing, CheckCheck, HandHelping, Megaphone, Scissors, Send, Trash2, UserPlus } from "lucide-react";
import { cn } from "@/lib/utils";
import { GlassAction, GlassPanel, GlassSegmented } from "@/components/app/GlassToolbar";
import { activeShifts, memberName, messageAudience, MESSAGE_LABEL, type MessageKind, type MonthSchedule, type SectorConfig, type TeamMessage } from "./model";

const LABEL = "text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground";
const INPUT = "h-10 w-full rounded-xl border border-border/60 bg-background/70 px-3 text-sm outline-none transition-colors focus:border-primary/55 focus:ring-2 focus:ring-primary/15";
const ICON = { corte: Scissors, extra: UserPlus, aviso: Megaphone } as const;
const TONE: Record<MessageKind, string> = { corte: "border-destructive/40 bg-destructive/10 text-destructive", extra: "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300", aviso: "border-primary/40 bg-primary/10 text-primary" };
const when = (iso: string) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
export const KindChip = ({ kind }: { kind: MessageKind }) => { const Icon = ICON[kind]; return <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold", TONE[kind])}><Icon className="h-3 w-3" />{MESSAGE_LABEL[kind]}</span>; };

export interface Draft { kind: MessageKind; title: string; text: string; date: string; shiftId: string; to: string[]; remove: boolean }

/** Gestão: escreve um comunicado para a equipe do grupo e acompanha quem leu e quem se interessou. */
export function MessageComposer({ config, schedule, messages, groupName, onSend, onDelete }: {
  config: SectorConfig; schedule: MonthSchedule | null; messages: TeamMessage[]; groupName: string;
  onSend: (draft: Draft) => Promise<boolean>; onDelete: (id: string) => void;
}) {
  const shifts = useMemo(() => activeShifts(config), [config]);
  const members = useMemo(() => config.team.filter((m) => m.active !== false), [config]);
  const empty = (kind: MessageKind): Draft => ({ kind, title: "", text: "", date: "", shiftId: shifts[0]?.id ?? "", to: [], remove: false });
  const [d, setD] = useState<Draft>(() => empty("corte"));
  const [sending, setSending] = useState(false);
  // Corte: quem está escalado naquele turno e dia; fora do mês aberto, a equipe toda.
  const onDuty = useMemo(() => (d.date && schedule ? schedule.slots.filter((s) => s.date === d.date && s.shiftId === d.shiftId && s.profileId).map((s) => s.profileId!) : []), [schedule, d.date, d.shiftId]);
  const pickFrom = d.kind === "corte" && onDuty.length ? members.filter((m) => onDuty.includes(m.id)) : members;
  const toggle = (id: string) => setD({ ...d, to: d.to.includes(id) ? d.to.filter((x) => x !== id) : [...d.to, id] });
  const ready = d.kind === "aviso" ? !!(d.title.trim() || d.text.trim()) : !!d.date && !!d.shiftId && (d.kind !== "corte" || d.to.length > 0);
  const sorted = [...messages].sort((a, b) => b.at.localeCompare(a.at));

  return (
    <div className="space-y-4">
      <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); if (!ready || sending) return; setSending(true); const ok = await onSend(d); setSending(false); if (ok) setD(empty(d.kind)); }}>
        <GlassSegmented<MessageKind> label="Tipo de comunicado" value={d.kind} onChange={(kind) => setD({ ...empty(kind), text: d.text })} options={[["corte", "Corte"], ["extra", "Plantão extra"], ["aviso", "Aviso"]]} />
        <p className="text-[11px] leading-snug text-muted-foreground">{d.kind === "corte" ? "Avisa quem está sendo cortado de um plantão. Só os escolhidos recebem." : d.kind === "extra" ? "Abre uma vaga a mais (4º líder, mais um médico na porta). A equipe toda recebe e pode marcar interesse." : "Recado livre para a equipe toda ou para quem você escolher."}</p>
        {d.kind !== "aviso" ? (
          <div className="grid grid-cols-2 gap-3">
            <label className="block"><span className={cn(LABEL, "mb-1 block")}>Dia</span><input type="date" required className={INPUT} value={d.date} onChange={(e) => setD({ ...d, date: e.target.value, to: [] })} /></label>
            <label className="block"><span className={cn(LABEL, "mb-1 block")}>Turno</span><select className={INPUT} value={d.shiftId} onChange={(e) => setD({ ...d, shiftId: e.target.value, to: [] })}>{shifts.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.startTime}–{s.endTime}</option>)}</select></label>
          </div>
        ) : (
          <label className="block"><span className={cn(LABEL, "mb-1 block")}>Título</span><input className={INPUT} maxLength={80} placeholder="Ex.: Reunião da equipe" value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} /></label>
        )}
        {d.kind !== "extra" && (
          <div>
            <p className={cn(LABEL, "mb-1")}>{d.kind === "corte" ? (onDuty.length ? "Quem está sendo cortado · escalados nesse turno" : "Quem está sendo cortado") : `Para quem · ${d.to.length ? `${d.to.length} escolhidos` : "toda a equipe"}`}</p>
            <ul className="notes-scroll flex max-h-36 flex-wrap gap-1.5 overflow-y-auto">
              {pickFrom.map((m) => (
                <li key={m.id}><button type="button" aria-pressed={d.to.includes(m.id)} onClick={() => toggle(m.id)} className={cn("rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors", d.to.includes(m.id) ? (d.kind === "corte" ? TONE.corte : TONE.aviso) : "border-border/60 text-muted-foreground hover:border-primary/40")}>{m.name}</button></li>
              ))}
            </ul>
          </div>
        )}
        {d.kind === "corte" && onDuty.length > 0 && (
          <label className="flex items-start gap-2 text-xs"><input type="checkbox" className="mt-0.5" checked={d.remove} onChange={(e) => setD({ ...d, remove: e.target.checked })} /><span>Também tirar da escala de {groupName}. <span className="text-muted-foreground">Fica como alteração a republicar.</span></span></label>
        )}
        <label className="block"><span className={cn(LABEL, "mb-1 block")}>Mensagem{d.kind === "aviso" ? "" : " · opcional"}</span><textarea rows={3} maxLength={500} className={cn(INPUT, "h-auto py-2")} placeholder={d.kind === "corte" ? "Ex.: baixa demanda; plantão mantido para os demais." : d.kind === "extra" ? "Ex.: 4º líder por superlotação." : "Escreva o recado."} value={d.text} onChange={(e) => setD({ ...d, text: e.target.value })} /></label>
        <GlassAction primary icon={Send} type="submit" disabled={!ready || sending} className="w-full justify-center">{sending ? "Enviando…" : "Enviar para a equipe"}</GlassAction>
      </form>

      <div>
        <p className={LABEL}>Enviados · {groupName}</p>
        {sorted.length === 0 ? <p className="mt-2 text-xs text-muted-foreground">Nenhum comunicado enviado.</p> : (
          <ul className="mt-2 space-y-2">
            {sorted.map((m) => {
              const audience = messageAudience(config, m); const read = audience.filter((id) => m.readBy.includes(id)).length;
              return (
                <li key={m.id} className="rounded-xl border border-border/50 p-3">
                  <div className="flex items-start gap-2"><KindChip kind={m.kind} /><span className="ml-auto shrink-0 text-[10px] tabular-nums text-muted-foreground">{when(m.at)}</span>
                    <button type="button" aria-label="Apagar comunicado" onClick={() => onDelete(m.id)} className="-mr-1 -mt-1 grid h-6 w-6 shrink-0 place-items-center rounded-md text-muted-foreground hover:text-destructive"><Trash2 className="h-3.5 w-3.5" /></button></div>
                  <p className="mt-1.5 text-sm font-semibold leading-snug">{m.title}</p>
                  {m.text && <p className="mt-0.5 whitespace-pre-wrap text-xs leading-snug text-muted-foreground">{m.text}</p>}
                  <p className="mt-1.5 text-[11px] text-muted-foreground">{m.to.length ? `Para ${m.to.map((id) => memberName(config, id)).join(", ")}` : "Para toda a equipe"} · <span className={cn(read === audience.length && audience.length > 0 && "font-semibold text-emerald-600")}>{read} de {audience.length} cientes</span></p>
                  {m.interested.length > 0 && <p className="mt-1 flex items-start gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300"><HandHelping className="mt-px h-3.5 w-3.5 shrink-0" />Interesse: {m.interested.map((id) => memberName(config, id)).join(", ")}</p>}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

/** Profissional: comunicados da gestão para ele, com ciência e interesse em plantão extra. */
export function MyMessages({ items, onRead, onInterest }: {
  items: { group: string; groupId: string; me: string; message: TeamMessage }[];
  onRead: (groupId: string, id: string, me: string) => void; onInterest: (groupId: string, id: string, me: string, on: boolean) => void;
}) {
  if (!items.length) return null;
  const unread = items.filter((x) => !x.message.readBy.includes(x.me)).length;
  return (
    <GlassPanel className={cn("p-3", unread > 0 && "border-primary/45")}>
      <p className={cn(LABEL, "flex items-center gap-1.5")}>{unread > 0 && <BellRing className="h-3.5 w-3.5 text-primary" />}Comunicados da gestão{unread ? ` · ${unread} ${unread === 1 ? "novo" : "novos"}` : ""}</p>
      <ul className="notes-scroll mt-2 grid max-h-80 gap-2 overflow-y-auto md:grid-cols-2">
        {items.map(({ group, groupId, me, message: m }) => {
          const read = m.readBy.includes(me), keen = m.interested.includes(me);
          return (
            <li key={groupId + m.id} className={cn("rounded-xl border p-3", read ? "border-border/50" : "border-primary/45 bg-primary/[0.05]")}>
              <div className="flex items-center gap-2"><KindChip kind={m.kind} /><span className="truncate text-[10px] text-muted-foreground">{group}</span><span className="ml-auto shrink-0 text-[10px] tabular-nums text-muted-foreground">{when(m.at)}</span></div>
              <p className="mt-1.5 text-sm font-semibold leading-snug">{m.title}</p>
              {m.text && <p className="mt-0.5 whitespace-pre-wrap text-xs leading-snug text-muted-foreground">{m.text}</p>}
              <div className="mt-2 flex flex-wrap gap-2">
                {m.kind === "extra" && <button type="button" aria-pressed={keen} onClick={() => onInterest(groupId, m.id, me, !keen)} className={cn("inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-semibold transition-colors", keen ? TONE.extra : "border-border/60 hover:border-emerald-500/50")}><HandHelping className="h-3.5 w-3.5" />{keen ? "Interesse enviado" : "Tenho interesse"}</button>}
                {read ? <span className="inline-flex h-8 items-center gap-1 text-[11px] font-semibold text-emerald-600"><CheckCheck className="h-3.5 w-3.5" />Ciente</span>
                  : <button type="button" onClick={() => onRead(groupId, m.id, me)} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-primary/45 bg-primary/10 px-2.5 text-[11px] font-semibold text-primary transition-colors hover:bg-primary/15"><CheckCheck className="h-3.5 w-3.5" />Dar ciência</button>}
              </div>
            </li>
          );
        })}
      </ul>
    </GlassPanel>
  );
}
