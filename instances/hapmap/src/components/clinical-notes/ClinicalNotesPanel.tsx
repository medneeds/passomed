import type { PointerEvent as ReactPointerEvent } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, Clock, FileText, Filter, History, Loader2, Maximize2, Minimize2, PenLine, Send, UserRound } from "lucide-react";
import { toast } from "sonner";
import { db } from "@/integrations/supabase/untyped";
import { cn } from "@/lib/utils";
import {
  countByType, formatNoteDate, NOTE_TYPES, notePreview, noteTypeMeta, rectifiedIds,
  type ClinicalNote, type ClinicalNoteType,
} from "@/lib/clinicalNotes";

interface ClinicalNotesPanelProps {
  patientId: string;
  /** Leito vago não recebe nota. */
  isVacant?: boolean;
  canEdit?: boolean;
  /** Texto do antigo campo "história admissional", mostrado só para leitura. */
  legacyAdmission?: string | null;
}

const LEGACY_ID = "__legacy_admission__";

/**
 * Notas clínicas no cartão do paciente: registro à esquerda (a maior parte da
 * largura) e histórico resumido à direita, com filtro por tipo. Data, hora e
 * autor são gravados pelo banco; nota não é editada, só retificada por outra.
 */
const FIELD_DEFAULT = 168;
const FIELD_LARGE = 440;
const clampHeight = (h: number) => Math.max(120, Math.min(Math.round(window.innerHeight * 0.7), h));

export function ClinicalNotesPanel({ patientId, isVacant = false, canEdit = true, legacyAdmission }: ClinicalNotesPanelProps) {
  const [notes, setNotes] = useState<ClinicalNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [type, setType] = useState<ClinicalNoteType>("evolucao");
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState<ClinicalNoteType | "all">("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [rectifying, setRectifying] = useState<ClinicalNote | null>(null);

  // Altura da área de escrita: alça própria, visível, no rodapé do campo.
  const [fieldHeight, setFieldHeight] = useState(FIELD_DEFAULT);
  const toggleFieldSize = () => setFieldHeight((h) => (h > FIELD_DEFAULT ? FIELD_DEFAULT : FIELD_LARGE));
  const startResize = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    const startY = event.clientY;
    const startHeight = fieldHeight;
    const move = (e: PointerEvent) => setFieldHeight(clampHeight(startHeight + e.clientY - startY));
    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
      document.body.style.removeProperty("cursor");
      document.body.style.removeProperty("user-select");
    };
    document.body.style.cursor = "ns-resize";
    document.body.style.userSelect = "none";
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
  };

  const load = useCallback(async () => {
    const { data, error } = await db
      .from("clinical_notes")
      .select("id, patient_id, note_type, content, rectifies_id, author_name, author_role, created_at")
      .eq("patient_id", patientId)
      .is("archived_at", null)
      .order("created_at", { ascending: false });
    setLoadError(!!error);
    if (!error) setNotes((data || []) as ClinicalNote[]);
    setLoading(false);
  }, [patientId]);

  useEffect(() => {
    setLoading(true);
    setNotes([]);
    setOpenId(null);
    setRectifying(null);
    setText("");
    load();
  }, [load]);

  const legacy = (legacyAdmission || "").trim();
  const counts = useMemo(() => countByType(notes), [notes]);
  const rectified = useMemo(() => rectifiedIds(notes), [notes]);
  const visible = useMemo(() => (filter === "all" ? notes : notes.filter((note) => note.note_type === filter)), [notes, filter]);
  const showLegacy = !!legacy && (filter === "all" || filter === "admissao");
  const opened = openId === LEGACY_ID ? null : notes.find((note) => note.id === openId) ?? null;
  const writable = canEdit && !isVacant;

  // Primeira nota de um paciente costuma ser a admissão.
  useEffect(() => {
    if (!loading && notes.length === 0 && !legacy) setType("admissao");
  }, [loading, notes.length, legacy]);

  const save = async () => {
    const content = text.trim();
    if (!content || saving || !writable) return;
    setSaving(true);
    const { error } = await db.from("clinical_notes").insert({
      patient_id: patientId,
      note_type: rectifying ? rectifying.note_type : type,
      content,
      rectifies_id: rectifying?.id ?? null,
    });
    setSaving(false);
    if (error) {
      // Mostra o motivo informado pelo servidor, para o problema poder ser identificado.
      const reason = [error.message, error.code].filter(Boolean).join(" · ");
      toast.error("Não foi possível registrar a nota.", { description: reason || "Tente de novo.", duration: 12000 });
      return;
    }
    toast.success(rectifying ? "Retificação registrada." : `${noteTypeMeta(type).label} registrada.`);
    setText("");
    setRectifying(null);
    setOpenId(null);
    load();
  };

  const activeType = rectifying ? rectifying.note_type : type;

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <FileText className="h-3.5 w-3.5 text-muted-foreground" />
        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Notas clínicas</span>
        {notes.length > 0 && <span className="rounded-full bg-muted px-1.5 text-[10px] font-semibold tabular-nums text-muted-foreground">{notes.length}</span>}
      </div>

      <div className="grid gap-2 md:grid-cols-[minmax(0,3.4fr)_minmax(13rem,1fr)]">
        {/* Registro ou leitura (cerca de 77% da largura) */}
        <div className="flex min-h-[15rem] flex-col rounded-md border border-border/40 bg-background/60 p-2.5">
          {openId ? (
            <div className="flex flex-1 flex-col">
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => setOpenId(null)} className="inline-flex items-center gap-1 rounded px-1.5 py-1 text-[11px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground">
                  <ArrowLeft className="h-3 w-3" /> Voltar
                </button>
                {openId === LEGACY_ID ? (
                  <span className={cn("rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide", noteTypeMeta("admissao").chip)}>Admissão · registro anterior</span>
                ) : opened && (
                  <>
                    <span className={cn("rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide", noteTypeMeta(opened.note_type).chip)}>
                      {noteTypeMeta(opened.note_type).label}{opened.rectifies_id ? " · retificação" : ""}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] tabular-nums text-muted-foreground"><Clock className="h-3 w-3" />{formatNoteDate(opened.created_at)}</span>
                    <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground"><UserRound className="h-3 w-3" />{opened.author_name || "—"}</span>
                    {rectified.has(opened.id) && <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">Retificada por nota posterior</span>}
                  </>
                )}
              </div>
              <p className="notes-scroll mt-2 flex-1 overflow-auto whitespace-pre-wrap rounded bg-muted/30 p-2.5 text-xs leading-relaxed text-foreground">
                {openId === LEGACY_ID ? legacy : opened?.content}
              </p>
              {opened && writable && (
                <div className="mt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => { setRectifying(opened); setText(""); setOpenId(null); }}
                    className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1.5 text-[11px] font-medium text-foreground hover:bg-muted"
                  >
                    <PenLine className="h-3 w-3" /> Retificar esta nota
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-1 flex-col">
              {rectifying ? (
                <div className="flex flex-wrap items-center gap-2 rounded bg-amber-500/10 px-2 py-1.5 text-[11px] text-amber-800 dark:text-amber-200">
                  <PenLine className="h-3 w-3" />
                  Retificando {noteTypeMeta(rectifying.note_type).label.toLowerCase()} de {formatNoteDate(rectifying.created_at)}. A nota original fica preservada.
                  <button type="button" onClick={() => { setRectifying(null); setText(""); }} className="ml-auto underline underline-offset-2">Cancelar</button>
                </div>
              ) : (
                <div role="radiogroup" aria-label="Tipo de nota" className="flex flex-wrap gap-1.5">
                  {NOTE_TYPES.map((item) => (
                    <button
                      key={item.value}
                      type="button"
                      role="radio"
                      aria-checked={type === item.value}
                      title={item.hint}
                      disabled={!writable}
                      onClick={() => setType(item.value)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors disabled:opacity-50",
                        type === item.value ? item.chip : "border-border/60 text-muted-foreground hover:bg-muted",
                      )}
                    >
                      <span className={cn("h-1.5 w-1.5 rounded-full", item.dot)} />
                      {item.label}
                    </button>
                  ))}
                </div>
              )}
              <div className="note-field mt-2 overflow-hidden rounded-xl border bg-background transition-shadow">
                <textarea
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  disabled={!writable || saving}
                  maxLength={20000}
                  placeholder={isVacant ? "Sem paciente identificado neste leito: preencha o nome para registrar notas." : !canEdit ? "Seu perfil só visualiza as notas." : `${noteTypeMeta(activeType).hint}…`}
                  style={{ height: fieldHeight }}
                  className="notes-scroll block w-full resize-none bg-transparent p-3 text-[13px] leading-relaxed text-foreground placeholder:text-muted-foreground/70 focus:outline-none disabled:opacity-60"
                />
                {/* Alça de tamanho: arrastar, dois cliques ou o botão ao lado */}
                <div className="note-grip flex items-center gap-2 border-t px-2">
                  <div
                    role="separator"
                    aria-orientation="horizontal"
                    aria-label="Arraste para aumentar ou diminuir a área de escrita"
                    tabIndex={0}
                    title="Arraste para aumentar a área de escrita (dois cliques alternam o tamanho)"
                    onPointerDown={startResize}
                    onDoubleClick={toggleFieldSize}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowDown") { e.preventDefault(); setFieldHeight((h) => clampHeight(h + 40)); }
                      if (e.key === "ArrowUp") { e.preventDefault(); setFieldHeight((h) => clampHeight(h - 40)); }
                    }}
                    className="group/grip flex h-6 flex-1 cursor-ns-resize touch-none select-none items-center justify-center gap-2 outline-none"
                  >
                    <span className="note-grip-bar h-1 w-10 rounded-full transition-all group-hover/grip:w-16 group-focus-visible/grip:w-16" />
                    <span className="text-[10px] font-medium text-muted-foreground opacity-70 transition-opacity group-hover/grip:opacity-100">Arraste para ampliar</span>
                  </div>
                  <button
                    type="button"
                    onClick={toggleFieldSize}
                    title={fieldHeight > FIELD_DEFAULT ? "Voltar ao tamanho normal" : "Ampliar a área de escrita"}
                    aria-label={fieldHeight > FIELD_DEFAULT ? "Voltar ao tamanho normal" : "Ampliar a área de escrita"}
                    className="note-grip-button inline-flex h-5 w-5 items-center justify-center rounded-md transition-colors"
                  >
                    {fieldHeight > FIELD_DEFAULT ? <Minimize2 className="h-3 w-3" /> : <Maximize2 className="h-3 w-3" />}
                  </button>
                </div>
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <p className="text-[10px] text-muted-foreground">Data, hora e autor são registrados automaticamente. A nota não pode ser editada depois, só retificada.</p>
                <button
                  type="button"
                  onClick={save}
                  disabled={!writable || saving || !text.trim()}
                  className="note-save inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[11px] font-semibold text-white shadow-sm transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Send className="h-3 w-3" />}
                  {rectifying ? "Registrar retificação" : `Registrar ${noteTypeMeta(activeType).label.toLowerCase()}`}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Histórico resumido (cerca de 23% da largura) */}
        <aside className="flex max-h-[22rem] flex-col rounded-md border border-border/40 bg-muted/20 p-2">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground"><History className="h-3 w-3" /> Histórico</span>
            <label className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
              <Filter className="h-3 w-3" aria-hidden />
              <span className="sr-only">Filtrar por tipo de nota</span>
              <select
                value={filter}
                onChange={(event) => setFilter(event.target.value as ClinicalNoteType | "all")}
                className="rounded border border-border/60 bg-background px-1 py-0.5 text-[10px] font-medium text-foreground focus:outline-none"
              >
                <option value="all">Todas ({notes.length + (legacy ? 1 : 0)})</option>
                {NOTE_TYPES.map((item) => (
                  <option key={item.value} value={item.value}>{item.label} ({counts[item.value] + (item.value === "admissao" && legacy ? 1 : 0)})</option>
                ))}
              </select>
            </label>
          </div>

          <div className="notes-scroll mt-2 flex-1 space-y-1 overflow-auto pr-1">
            {loading ? (
              <p className="flex items-center gap-1.5 px-1 py-2 text-[11px] text-muted-foreground"><Loader2 className="h-3 w-3 animate-spin" /> Carregando</p>
            ) : loadError ? (
              <p className="px-1 py-2 text-[11px] text-destructive">Não foi possível carregar o histórico.</p>
            ) : visible.length === 0 && !showLegacy ? (
              <p className="px-1 py-2 text-[11px] text-muted-foreground">{notes.length === 0 && !legacy ? "Nenhuma nota registrada." : "Nenhuma nota deste tipo."}</p>
            ) : (
              <>
                {visible.map((note) => {
                  const meta = noteTypeMeta(note.note_type);
                  return (
                    <button
                      key={note.id}
                      type="button"
                      onClick={() => setOpenId(note.id)}
                      className={cn(
                        "block w-full rounded border px-2 py-1.5 text-left transition-colors hover:bg-background",
                        openId === note.id ? "note-chip !bg-background" : "border-transparent",
                        rectified.has(note.id) && "opacity-60",
                      )}
                    >
                      <span className="flex items-center gap-1.5">
                        <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", meta.dot)} />
                        <span className="text-[10px] font-bold uppercase tracking-wide text-foreground">{meta.label}{note.rectifies_id ? " · retif." : ""}</span>
                        <span className="ml-auto shrink-0 text-[10px] tabular-nums text-muted-foreground">{formatNoteDate(note.created_at)}</span>
                      </span>
                      <span className={cn("mt-0.5 block text-[11px] leading-snug text-muted-foreground line-clamp-2", rectified.has(note.id) && "line-through")}>{notePreview(note.content)}</span>
                      <span className="mt-0.5 block truncate text-[10px] text-muted-foreground/80">{note.author_name || "—"}</span>
                    </button>
                  );
                })}
                {showLegacy && (
                  <button
                    type="button"
                    onClick={() => setOpenId(LEGACY_ID)}
                    className={cn("block w-full rounded border px-2 py-1.5 text-left transition-colors hover:bg-background", openId === LEGACY_ID ? "note-chip !bg-background" : "border-transparent")}
                  >
                    <span className="flex items-center gap-1.5">
                      <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", noteTypeMeta("admissao").dot)} />
                      <span className="text-[10px] font-bold uppercase tracking-wide text-foreground">Admissão</span>
                      <span className="ml-auto shrink-0 text-[10px] text-muted-foreground">registro anterior</span>
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-snug text-muted-foreground line-clamp-2">{notePreview(legacy)}</span>
                  </button>
                )}
              </>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
