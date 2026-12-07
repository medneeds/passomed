import { useEffect, useMemo, useRef, useState } from "react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Check, Copy, FileText, Image as ImageIcon, Loader2, Paperclip, Pencil, RotateCcw, Sparkles, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import type { Patient } from "@/types/patient";
import {
  ADMIN_KEYS, AdminKey, AdmissionAttachment, CLINICAL_SECTIONS, ClinicalKey, MAX_IMAGES,
  mergeItems, newItemsOnly, readAttachment, suggestAdmission,
} from "@/utils/smartAdmission";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patient: Patient;
  onApply: (updates: Partial<Patient>) => Promise<void> | void;
  canEdit?: boolean;
}

type Field = keyof Pick<Patient,
  | "name" | "birthDate" | "medicalRecordNumber" | "attendanceNumber" | "cpf" | "motherName"
  | "insuranceCompany" | "insurancePlan" | "insurancePlanType" | "insuranceCardNumber" | "insuranceDuration"
>;

const FIELDS: { key: Field; label: string; placeholder?: string }[] = [
  { key: "name", label: "Nome" },
  { key: "birthDate", label: "Data de nascimento", placeholder: "DD/MM/AAAA" },
  { key: "medicalRecordNumber", label: "Prontuário" },
  { key: "attendanceNumber", label: "Atendimento" },
  { key: "cpf", label: "CPF" },
  { key: "motherName", label: "Mãe" },
  { key: "insuranceCompany", label: "Convênio" },
  { key: "insurancePlan", label: "Plano Convênio" },
  { key: "insurancePlanType", label: "Plano" },
  { key: "insuranceCardNumber", label: "Carteira" },
  { key: "insuranceDuration", label: "Tempo Plano" },
];

const ADMIN_LABEL: Record<AdminKey, string> = {
  name: "Nome", birthDate: "Data de nascimento", medicalRecordNumber: "Prontuário", attendanceNumber: "Atendimento",
};

const TONE: Record<string, string> = { red: "var(--critical)", yellow: "var(--warning)", blue: "var(--stable)" };

interface DraftItem { id: string; text: string; on: boolean }
interface Draft {
  admin: Partial<Record<AdminKey, { text: string; on: boolean }>>;
  clinical: Record<ClinicalKey, DraftItem[]>;
  /** Sugestões que a IA trouxe e que já estavam no leito (não entram de novo). */
  alreadyThere: number;
}

/**
 * Painel do paciente (o "i" ao lado do nome): admissão inteligente e dados administrativos.
 * A IA lê texto desorganizado, prints e PDFs e SUGERE o preenchimento das colunas do leito;
 * nada é gravado antes de o médico revisar e confirmar.
 */
export function PatientInfoDialog({ open, onOpenChange, patient, onApply, canEdit = true }: Props) {
  const { toast } = useToast();
  const [editing, setEditing] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({});
  const [text, setText] = useState("");
  const [attachments, setAttachments] = useState<AdmissionAttachment[]>([]);
  const [reading, setReading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [applying, setApplying] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const loadValues = () => {
    const v: Record<string, string> = {};
    FIELDS.forEach((f) => { v[f.key] = (patient[f.key] as string) || ""; });
    return v;
  };

  useEffect(() => {
    if (open) {
      setValues(loadValues());
      setEditing(false);
      setText("");
      setAttachments([]);
      setDraft(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, patient.id]);

  const imageCount = attachments.reduce((n, a) => n + (a.images?.length ?? 0), 0);
  const hasInput = !!text.trim() || attachments.length > 0;

  const addFiles = async (files: File[]) => {
    if (!files.length) return;
    setReading(true);
    try {
      for (const file of files) {
        try {
          const attachment = await readAttachment(file);
          setAttachments((current) => {
            const used = current.reduce((n, a) => n + (a.images?.length ?? 0), 0);
            const room = MAX_IMAGES - used;
            if (attachment.images && attachment.images.length > room) {
              if (room <= 0 && !attachment.text) {
                toast({ title: "Limite de imagens", description: `Até ${MAX_IMAGES} imagens por análise.`, variant: "destructive" });
                return current;
              }
              attachment.images = attachment.images.slice(0, Math.max(room, 0));
            }
            return [...current, attachment];
          });
        } catch (e) {
          toast({ title: "Arquivo não lido", description: (e as Error).message, variant: "destructive" });
        }
      }
    } finally {
      setReading(false);
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const files = Array.from(e.clipboardData.files);
    if (files.length) {
      e.preventDefault();
      void addFiles(files);
    }
  };

  const analyze = async () => {
    if (!hasInput) return;
    setAnalyzing(true);
    try {
      const result = await suggestAdmission({ text, attachments });
      const admin: Draft["admin"] = {};
      for (const key of ADMIN_KEYS) {
        const found = result.admin[key];
        const current = ((patient[key] as string) || "").trim();
        if (found && found.trim().toUpperCase() !== current.toUpperCase()) admin[key] = { text: found, on: true };
      }
      let alreadyThere = 0;
      const clinical = {} as Draft["clinical"];
      for (const section of CLINICAL_SECTIONS) {
        const existing = (patient[section.field] as string[] | undefined) ?? [];
        const fresh = newItemsOnly(existing, result.clinical[section.key]);
        alreadyThere += result.clinical[section.key].length - fresh.length;
        clinical[section.key] = fresh.map((item, i) => ({ id: `${section.key}-${i}`, text: item, on: true }));
      }
      const total = Object.keys(admin).length + CLINICAL_SECTIONS.reduce((n, s) => n + clinical[s.key].length, 0);
      if (total === 0) {
        toast({
          title: alreadyThere ? "Nada novo para acrescentar" : "Nada encontrado",
          description: alreadyThere ? "O que a IA encontrou já está no leito." : "Não achei dados do paciente neste material. Confira o texto ou o anexo.",
        });
        return;
      }
      setDraft({ admin, clinical, alreadyThere });
    } catch (e) {
      toast({ title: "Não foi possível analisar", description: (e as Error).message, variant: "destructive" });
    } finally {
      setAnalyzing(false);
    }
  };

  const selected = useMemo(() => {
    if (!draft) return 0;
    return Object.values(draft.admin).filter((v) => v?.on && v.text.trim()).length
      + CLINICAL_SECTIONS.reduce((n, s) => n + draft.clinical[s.key].filter((i) => i.on && i.text.trim()).length, 0);
  }, [draft]);

  const applyDraft = async () => {
    if (!draft || selected === 0) return;
    setApplying(true);
    try {
      const updates: Partial<Patient> = {};
      for (const key of ADMIN_KEYS) {
        const entry = draft.admin[key];
        if (!entry?.on || !entry.text.trim()) continue;
        const v = entry.text.trim().replace(/\s+/g, " ");
        (updates as any)[key] = key === "birthDate" ? v : v.toUpperCase();
      }
      for (const section of CLINICAL_SECTIONS) {
        const chosen = draft.clinical[section.key].filter((i) => i.on && i.text.trim()).map((i) => i.text);
        if (!chosen.length) continue;
        (updates as any)[section.field] = mergeItems((patient[section.field] as string[] | undefined) ?? [], chosen);
      }
      await onApply(updates);
      toast({ title: "Leito preenchido", description: `${selected} ${selected === 1 ? "item aplicado" : "itens aplicados"}. Ajuste o que precisar direto no cartão.` });
      onOpenChange(false);
    } catch (e) {
      toast({ title: "Não foi possível aplicar", description: (e as Error).message || "Tente novamente.", variant: "destructive" });
    } finally {
      setApplying(false);
    }
  };

  const copy = (value: string | null | undefined, label: string) => {
    if (!value) return;
    navigator.clipboard.writeText(value);
    toast({ title: "Copiado", description: `${label} copiado.` });
  };

  const saveAdmin = async () => {
    const updates: Partial<Patient> = {};
    for (const f of FIELDS) {
      const v = values[f.key]?.trim() || null;
      if (f.key === "name") {
        // O nome nunca é apagado por este painel: vazio mantém o nome atual.
        (updates as any).name = v ? v.replace(/\s+/g, " ").toUpperCase() : (patient.name || "");
      } else if (f.key === "birthDate") {
        (updates as any).birthDate = v || "";
      } else {
        (updates as any)[f.key] = v ? v.toUpperCase() : null;
      }
    }
    await onApply(updates);
    toast({ title: "Salvo", description: "Dados administrativos atualizados." });
    setEditing(false);
  };

  const setItem = (key: ClinicalKey, id: string, patch: Partial<DraftItem>) =>
    setDraft((d) => d && ({ ...d, clinical: { ...d.clinical, [key]: d.clinical[key].map((i) => (i.id === id ? { ...i, ...patch } : i)) } }));
  const setAdmin = (key: AdminKey, patch: Partial<{ text: string; on: boolean }>) =>
    setDraft((d) => d && ({ ...d, admin: { ...d.admin, [key]: { ...d.admin[key]!, ...patch } } }));

  const tone = TONE[patient.sector] || "var(--primary)";
  const sectionTitle = "text-[11px] font-semibold uppercase tracking-wide text-muted-foreground";

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="side-flow flex w-[min(32rem,96vw)] flex-col gap-0 border-l border-[hsl(var(--mv-tone)/0.25)] p-0 shadow-2xl sm:max-w-none"
        style={{ ["--mv-tone" as string]: tone, ["--clinical-glass-tone" as string]: "var(--mv-tone)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <SheetHeader className="space-y-1 border-b border-border/50 px-5 py-4 text-left">
          <SheetTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-4 w-4 text-[hsl(var(--mv-tone))]" />
            {patient.name ? "Admissão inteligente" : "Admitir neste leito"}
          </SheetTitle>
          <SheetDescription className="text-xs">
            <span className="font-bold text-[hsl(var(--mv-tone))]">Leito {patient.bedNumber}</span>
            {patient.name ? <> · {patient.name}</> : <> · sem paciente identificado</>}
            {(patient.birthDate || patient.attendanceNumber || patient.medicalRecordNumber) && (
              <span className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
                {patient.birthDate && <span>DN: <strong className="font-semibold text-foreground">{patient.birthDate}</strong></span>}
                {patient.attendanceNumber && <span>Atend.: <strong className="font-semibold text-foreground">{patient.attendanceNumber}</strong></span>}
                {patient.medicalRecordNumber && <span>Pront.: <strong className="font-semibold text-foreground">{patient.medicalRecordNumber}</strong></span>}
              </span>
            )}
          </SheetDescription>
        </SheetHeader>

        <div className="notes-scroll flex-1 overflow-y-auto px-5 py-4">
          {canEdit && !draft && (
            <section className="space-y-2.5" data-testid="admission-input">
              <p className={sectionTitle}>Importar do prontuário</p>
              <Textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                onPaste={handlePaste}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => { e.preventDefault(); void addFiles(Array.from(e.dataTransfer.files)); }}
                placeholder="Cole aqui a admissão, a evolução ou a passagem de plantão, do jeito que estiver. Também aceita print colado (Ctrl+V) e arquivo arrastado."
                className="min-h-[9rem] resize-y bg-background text-sm"
                disabled={analyzing}
              />
              {attachments.length > 0 && (
                <ul className="flex flex-wrap gap-1.5">
                  {attachments.map((a) => (
                    <li key={a.id} className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-border bg-muted/40 py-1 pl-2 pr-1 text-[11px]">
                      {a.kind === "image" && a.images?.[0]
                        ? <img src={a.images[0]} alt="" className="h-5 w-5 rounded object-cover" />
                        : a.kind === "image" ? <ImageIcon className="h-3.5 w-3.5 text-muted-foreground" /> : <FileText className="h-3.5 w-3.5 text-muted-foreground" />}
                      <span className="truncate">{a.name}</span>
                      {a.kind === "pdf" && (
                        <span className="whitespace-nowrap text-muted-foreground">
                          · {a.pages} pág.{a.images?.length ? ` · ${a.images.length} como imagem` : ""}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => setAttachments((current) => current.filter((x) => x.id !== a.id))}
                        className="inline-flex h-5 w-5 items-center justify-center rounded-full text-muted-foreground hover:bg-background hover:text-destructive"
                        aria-label={`Remover ${a.name}`}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex items-center justify-between gap-2">
                <input
                  ref={fileRef}
                  type="file"
                  multiple
                  accept="image/png,image/jpeg,image/webp,application/pdf,text/plain,.pdf,.txt"
                  className="hidden"
                  onChange={(e) => { void addFiles(Array.from(e.target.files ?? [])); e.target.value = ""; }}
                />
                <Button type="button" size="sm" variant="outline" className="h-9" onClick={() => fileRef.current?.click()} disabled={analyzing || reading}>
                  {reading ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Paperclip className="mr-1.5 h-4 w-4" />}
                  {reading ? "Lendo arquivo..." : "Anexar print, foto ou PDF"}
                </Button>
                <Button
                  type="button" size="sm" className="h-9 bg-[hsl(var(--mv-tone))] text-white hover:bg-[hsl(var(--mv-tone)/0.9)]"
                  onClick={analyze} disabled={analyzing || reading || !hasInput}
                >
                  {analyzing ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Sparkles className="mr-1.5 h-4 w-4" />}
                  {analyzing ? "Analisando..." : "Analisar"}
                </Button>
              </div>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                A IA separa hipóteses, antecedentes, exames complementares, plano terapêutico e pendências, e reconhece nome,
                nascimento, prontuário e atendimento. Nada é gravado antes da sua revisão.
                {imageCount > 0 && ` ${imageCount} de ${MAX_IMAGES} imagens.`}
              </p>
            </section>
          )}

          {draft && (
            <section className="space-y-4" data-testid="admission-review">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className={sectionTitle}>Sugestão de preenchimento</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Revise, edite ou desmarque. Só o que estiver marcado vai para o leito.
                    {draft.alreadyThere > 0 && ` ${draft.alreadyThere} ${draft.alreadyThere === 1 ? "item já estava" : "itens já estavam"} no leito e ${draft.alreadyThere === 1 ? "foi ignorado" : "foram ignorados"}.`}
                  </p>
                </div>
                <Button type="button" size="sm" variant="ghost" className="h-8 shrink-0 text-xs" onClick={() => setDraft(null)} disabled={applying}>
                  <RotateCcw className="mr-1 h-3.5 w-3.5" /> Refazer
                </Button>
              </div>

              {Object.keys(draft.admin).length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-foreground">Identificação</p>
                  {ADMIN_KEYS.filter((k) => draft.admin[k]).map((key) => {
                    const entry = draft.admin[key]!;
                    const current = ((patient[key] as string) || "").trim();
                    return (
                      <div key={key} className="flex items-start gap-2">
                        <Checkbox checked={entry.on} onCheckedChange={(v) => setAdmin(key, { on: v === true })} className="mt-2" aria-label={`Aplicar ${ADMIN_LABEL[key]}`} />
                        <div className="min-w-0 flex-1">
                          <Label className="text-[11px] text-muted-foreground">
                            {ADMIN_LABEL[key]}{current && <> · no leito hoje: <span className="font-medium text-foreground">{current}</span></>}
                          </Label>
                          <Input value={entry.text} onChange={(e) => setAdmin(key, { text: e.target.value })} className={cn("h-8 text-sm", !entry.on && "opacity-50")} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {CLINICAL_SECTIONS.filter((s) => draft.clinical[s.key].length > 0).map((section) => {
                const items = draft.clinical[section.key];
                const existing = ((patient[section.field] as string[] | undefined) ?? []).length;
                return (
                  <div key={section.key} className="space-y-1.5">
                    <p className="flex items-baseline justify-between gap-2 text-xs font-semibold text-foreground">
                      <span>{section.label}</span>
                      <span className="font-normal text-muted-foreground">
                        {items.filter((i) => i.on).length} de {items.length}{existing > 0 && ` · soma aos ${existing} já no leito`}
                      </span>
                    </p>
                    {items.map((item) => (
                      <div key={item.id} className="flex items-center gap-2">
                        <Checkbox checked={item.on} onCheckedChange={(v) => setItem(section.key, item.id, { on: v === true })} aria-label={`Aplicar: ${item.text}`} />
                        <Input
                          value={item.text}
                          onChange={(e) => setItem(section.key, item.id, { text: e.target.value })}
                          className={cn("h-8 text-xs uppercase", !item.on && "opacity-50 line-through")}
                        />
                      </div>
                    ))}
                  </div>
                );
              })}
            </section>
          )}

          <section className={cn("space-y-2", canEdit && "mt-6 border-t border-border/50 pt-4")}>
            <div className="flex items-center justify-between gap-2">
              <p className={sectionTitle}>Dados administrativos</p>
              {canEdit && !editing && (
                <Button type="button" size="sm" variant="ghost" className="h-7 text-xs" onClick={() => { setValues(loadValues()); setEditing(true); }}>
                  <Pencil className="mr-1 h-3.5 w-3.5" /> Editar
                </Button>
              )}
            </div>
            {FIELDS.map(({ key, label, placeholder }) => {
              const value = (patient[key] as string) || "";
              return (
                <div key={key} className="grid grid-cols-[112px_1fr_auto] items-center gap-2 text-sm">
                  <Label className="text-xs text-muted-foreground">{label}</Label>
                  {editing ? (
                    <Input value={values[key] || ""} placeholder={placeholder} onChange={(e) => setValues((prev) => ({ ...prev, [key]: e.target.value }))} className="h-8 text-xs" />
                  ) : (
                    <span className="truncate text-xs" title={value}>{value || <span className="text-muted-foreground">—</span>}</span>
                  )}
                  {!editing && value ? (
                    <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => copy(value, label)} aria-label={`Copiar ${label}`}>
                      <Copy className="h-3 w-3" />
                    </Button>
                  ) : <span />}
                </div>
              );
            })}
            {editing && (
              <div className="flex justify-end gap-2 pt-1">
                <Button variant="ghost" size="sm" onClick={() => { setEditing(false); setValues(loadValues()); }}>
                  <X className="mr-1 h-4 w-4" /> Cancelar
                </Button>
                <Button size="sm" onClick={saveAdmin}>
                  <Check className="mr-1 h-4 w-4" /> Salvar
                </Button>
              </div>
            )}
          </section>
        </div>

        {draft && (
          <div className="flex items-center justify-between gap-3 border-t border-border/50 bg-background/80 px-5 py-3">
            <Button variant="ghost" onClick={() => setDraft(null)} disabled={applying}>Cancelar</Button>
            <Button
              className="bg-[hsl(var(--mv-tone))] text-white hover:bg-[hsl(var(--mv-tone)/0.9)]"
              onClick={applyDraft} disabled={applying || selected === 0}
            >
              {applying ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Check className="mr-1.5 h-4 w-4" />}
              Confirmar e preencher ({selected})
            </Button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
