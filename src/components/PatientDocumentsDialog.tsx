import { useEffect, useMemo, useState } from "react";
import { Activity, Droplet, FileText, Loader2, Pill, Plus, Printer, ScanLine, Utensils, Wrench, X } from "lucide-react";
import { toast } from "sonner";
import type { Patient } from "@/types/patient";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { HIGH_COST_PRESETS, OPME_PRESETS, TREATMENT_KINDS, type TreatmentKind } from "@/data/requestTemplates";
import {
  TC_DOCS, buildHighCostHtml, buildOpmeHtml, buildTcValues, generateTcPdf, openPrintWindow, patientBasics, todayBr, writePrintHtml,
  type HighCostForm, type HighCostRow, type Requester,
} from "@/utils/requestDocs";

type Section = "relatorio" | "dieta" | "tc" | "altoCusto" | "opme" | "hemo" | "sepse";

interface Props {
  patient: Patient;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenHemo: () => void;
  onOpenSepsis: () => void;
  onOpenReport?: () => void;
  onOpenDiet?: () => void;
}

const SECTIONS: { key: Section; label: string; hint: string; icon: typeof Pill }[] = [
  { key: "relatorio", label: "Relatório médico", hint: "Texto livre, timbrado", icon: FileText },
  { key: "dieta", label: "Dieta", hint: "Autorização de dieta", icon: Utensils },
  { key: "tc", label: "Tomografias", hint: "Questionários, termo e ficha", icon: ScanLine },
  { key: "altoCusto", label: "Medicação de alto custo", hint: "Protocolo de solicitação", icon: Pill },
  { key: "opme", label: "OPME", hint: "Relatório com lista de materiais", icon: Wrench },
  { key: "hemo", label: "Hemocomponentes", hint: "Solicitação, termo e guias", icon: Droplet },
  { key: "sepse", label: "Ficha do Protocolo Sepse", hint: "Só o documento para imprimir", icon: Activity },
];

const INPUT = "h-9 w-full rounded-lg border border-border/60 bg-background px-2.5 text-sm outline-none transition-colors focus:border-[hsl(var(--doc-tone)/0.6)] focus:ring-2 focus:ring-[hsl(var(--doc-tone)/0.15)]";
const AREA = "notes-scroll w-full resize-y rounded-lg border border-border/60 bg-background p-2.5 text-sm outline-none transition-colors focus:border-[hsl(var(--doc-tone)/0.6)] focus:ring-2 focus:ring-[hsl(var(--doc-tone)/0.15)]";
const LABEL = "mb-1 block text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground";
const CHIP = "rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors";
const chip = (on: boolean) => cn(CHIP, on ? "border-transparent bg-[hsl(var(--doc-tone))] text-white" : "border-border/70 text-foreground hover:border-[hsl(var(--doc-tone)/0.6)] hover:bg-[hsl(var(--doc-tone)/0.08)]");
const TONE: Record<string, string> = { red: "var(--critical)", yellow: "var(--warning)", blue: "var(--stable)" };
const EMPTY_ROW: HighCostRow = { drug: "", presentation: "", fraction: "", total: "", duration: "", schedule: "" };
const REQUESTER_KEY = "passomed.requester";

export function PatientDocumentsDialog({ patient, open, onOpenChange, onOpenHemo, onOpenSepsis, onOpenReport, onOpenDiet }: Props) {
  const { user } = useAuth();
  const [section, setSection] = useState<Section>("relatorio");
  const [busy, setBusy] = useState(false);
  const [requester, setRequester] = useState<Requester>({ name: "", crm: "" });
  const basics = useMemo(() => patientBasics(patient), [patient]);
  const diagnosis = (patient.diagnoses || []).filter(Boolean).join("; ");

  // Solicitante: vem do cadastro do usuário; o que ele corrigir fica guardado neste navegador.
  useEffect(() => {
    if (!open || !user) return;
    let active = true;
    (async () => {
      let saved: Requester | null = null;
      try { saved = JSON.parse(localStorage.getItem(`${REQUESTER_KEY}.${user.id}`) || "null"); } catch { saved = null; }
      if (saved?.name) { setRequester(saved); return; }
      const { data } = await supabase.from("profiles").select("full_name, crm").eq("id", user.id).maybeSingle();
      if (active) setRequester({ name: data?.full_name || "", crm: data?.crm || "" });
    })();
    return () => { active = false; };
  }, [open, user]);
  const updateRequester = (next: Requester) => {
    setRequester(next);
    try { if (user) localStorage.setItem(`${REQUESTER_KEY}.${user.id}`, JSON.stringify(next)); } catch { /* sem armazenamento */ }
  };
  const requesterOk = () => {
    if (requester.name.trim() && requester.crm.trim()) return true;
    toast.error("Informe o médico solicitante e o CRM.");
    return false;
  };

  // ---- Tomografias
  const [tcKeys, setTcKeys] = useState<string[]>(["termo_tc", "ficha_tc"]);
  const [tc, setTc] = useState({ motivo: "", sexo: "", peso: "", dataProcedimento: todayBr() });
  const printTc = async () => {
    if (tcKeys.length === 0) { toast.error("Escolha ao menos um formulário."); return; }
    const w = openPrintWindow();
    setBusy(true);
    try {
      const bytes = await generateTcPdf(tcKeys, buildTcValues(patient, tc));
      const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
      if (w) w.location.href = url; else window.open(url, "_blank");
    } catch (e) {
      w?.close();
      toast.error("Não foi possível gerar os formulários.", { description: e instanceof Error ? e.message : undefined });
    } finally { setBusy(false); }
  };

  // ---- Alto custo
  const [hc, setHc] = useState<HighCostForm>({ urgency: "urgencia", kind: "", diagnosis: "", cid: "", exams: "", password: "", rows: [{ ...EMPTY_ROW }], justification: "" });
  useEffect(() => { if (open) setHc((f) => (f.diagnosis ? f : { ...f, diagnosis })); }, [open, diagnosis]);
  const setRow = (i: number, patch: Partial<HighCostRow>) => setHc((f) => ({ ...f, rows: f.rows.map((r, idx) => (idx === i ? { ...r, ...patch } : r)) }));
  const addPreset = (id: string) => {
    const p = HIGH_COST_PRESETS.find((x) => x.id === id);
    if (!p) return;
    setHc((f) => {
      const row = { ...EMPTY_ROW, drug: p.drug, presentation: p.presentation };
      const rows = f.rows.length === 1 && !f.rows[0].drug.trim() ? [row] : [...f.rows, row];
      return { ...f, rows, kind: f.kind || p.kind };
    });
  };
  const printHighCost = () => {
    if (!requesterOk()) return;
    if (!hc.rows.some((r) => r.drug.trim())) { toast.error("Informe ao menos um medicamento."); return; }
    const w = openPrintWindow();
    if (w) writePrintHtml(w, buildHighCostHtml(patient, requester, hc)); else toast.error("O navegador bloqueou a janela de impressão.");
  };

  // ---- OPME
  const [opme, setOpme] = useState({ presetId: "", procedure: "", itemsText: "", note: "" });
  const pickOpme = (id: string) => {
    const p = OPME_PRESETS.find((x) => x.id === id);
    if (p) setOpme({ presetId: id, procedure: p.title, itemsText: p.items.map((i) => i.trim()).join("\n"), note: "" });
  };
  const printOpme = () => {
    if (!requesterOk()) return;
    const items = opme.itemsText.split("\n").map((i) => i.trim()).filter(Boolean);
    if (!opme.procedure.trim() || items.length === 0) { toast.error("Informe o procedimento e ao menos um material."); return; }
    const w = openPrintWindow();
    if (w) writePrintHtml(w, buildOpmeHtml(patient, requester, { procedure: opme.procedure, items, note: opme.note })); else toast.error("O navegador bloqueou a janela de impressão.");
  };

  const printButton = (label: string, onClick: () => void) => (
    <button type="button" onClick={onClick} disabled={busy} className="inline-flex h-10 items-center gap-2 rounded-xl bg-[hsl(var(--doc-tone))] px-4 text-sm font-semibold text-white shadow-sm transition-all hover:brightness-110 disabled:opacity-60">
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4" />} {label}
    </button>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[92vh] w-[min(1080px,96vw)] max-w-none overflow-hidden p-0"
        style={{ ["--doc-tone" as string]: TONE[patient.sector] || "var(--primary)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <DialogHeader className="border-b border-border/50 px-5 py-3.5">
          <DialogTitle className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-base">
            <span>Documentos e solicitações</span>
            <span className="text-sm font-medium text-muted-foreground">
              <span className="font-bold text-[hsl(var(--doc-tone))]">{basics.leito}</span> · {basics.nome}{basics.idade ? ` · ${basics.idade}` : ""}
            </span>
          </DialogTitle>
        </DialogHeader>

        <div className="grid max-h-[calc(92vh-58px)] grid-cols-1 md:grid-cols-[15rem_minmax(0,1fr)]">
          <nav className="flex gap-1 overflow-x-auto border-b border-border/50 p-2 md:flex-col md:border-b-0 md:border-r">
            {SECTIONS.filter((s) => (s.key !== "relatorio" || onOpenReport) && (s.key !== "dieta" || onOpenDiet)).map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => setSection(s.key)}
                className={cn(
                  "flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2 text-left transition-colors",
                  section === s.key ? "bg-[hsl(var(--doc-tone)/0.1)] text-foreground" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                )}
              >
                <s.icon className={cn("h-4 w-4 shrink-0", section === s.key && "text-[hsl(var(--doc-tone))]")} />
                <span className="min-w-0">
                  <span className="block text-[13px] font-semibold leading-tight">{s.label}</span>
                  <span className="hidden text-[11px] leading-tight text-muted-foreground md:block">{s.hint}</span>
                </span>
              </button>
            ))}
            <div className="mt-auto hidden space-y-2 border-t border-border/50 p-2 pt-3 md:block">
              <p className={LABEL}>Médico solicitante</p>
              <input className={INPUT} placeholder="Nome completo" value={requester.name} onChange={(e) => updateRequester({ ...requester, name: e.target.value })} />
              <input className={INPUT} placeholder="CRM" value={requester.crm} onChange={(e) => updateRequester({ ...requester, crm: e.target.value })} />
            </div>
          </nav>

          <div className="notes-scroll space-y-4 overflow-y-auto p-5" style={{ ["--clinical-glass-tone" as string]: "var(--doc-tone)" }}>
            <div className="grid grid-cols-2 gap-2 md:hidden">
              <input className={INPUT} placeholder="Médico solicitante" value={requester.name} onChange={(e) => updateRequester({ ...requester, name: e.target.value })} />
              <input className={INPUT} placeholder="CRM" value={requester.crm} onChange={(e) => updateRequester({ ...requester, crm: e.target.value })} />
            </div>

            {section === "tc" && (
              <>
                <p className="text-sm text-muted-foreground">Os dados do paciente são escritos sobre os formulários originais, que não são alterados. O restante é preenchido à mão, como hoje.</p>
                {(["Questionário", "Termo e ficha"] as const).map((group) => (
                  <div key={group}>
                    <p className={LABEL}>{group}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {TC_DOCS.filter((d) => d.group === group).map((d) => {
                        const on = tcKeys.includes(d.key);
                        return <button key={d.key} type="button" aria-pressed={on} onClick={() => setTcKeys((k) => (on ? k.filter((x) => x !== d.key) : [...k, d.key]))} className={chip(on)}>{d.title}</button>;
                      })}
                    </div>
                  </div>
                ))}
                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  <label><span className={LABEL}>Sexo</span>
                    <select className={INPUT} value={tc.sexo} onChange={(e) => setTc({ ...tc, sexo: e.target.value })}><option value="">—</option><option value="F">F</option><option value="M">M</option></select>
                  </label>
                  <label><span className={LABEL}>Peso</span><input className={INPUT} placeholder="kg" value={tc.peso} onChange={(e) => setTc({ ...tc, peso: e.target.value })} /></label>
                  <label className="col-span-2"><span className={LABEL}>Data do procedimento</span><input className={INPUT} value={tc.dataProcedimento} onChange={(e) => setTc({ ...tc, dataProcedimento: e.target.value })} /></label>
                </div>
                <label className="block"><span className={LABEL}>Por que o exame foi solicitado (vai para os questionários)</span>
                  <textarea className={cn(AREA, "h-24")} value={tc.motivo} onChange={(e) => setTc({ ...tc, motivo: e.target.value })} placeholder="Indicação clínica do exame" />
                </label>
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs text-muted-foreground">{tcKeys.length} formulário(s) em um único arquivo para imprimir.</p>
                  {printButton("Gerar e imprimir", printTc)}
                </div>
              </>
            )}

            {section === "altoCusto" && (
              <>
                <div>
                  <p className={LABEL}>Medicações mais pedidas (acrescenta uma linha)</p>
                  <div className="flex flex-wrap gap-1.5">
                    {HIGH_COST_PRESETS.map((p) => <button key={p.id} type="button" onClick={() => addPreset(p.id)} className={chip(false)}>{p.label}</button>)}
                  </div>
                </div>
                <div className="space-y-2">
                  {hc.rows.map((r, i) => (
                    <div key={i} className="grid grid-cols-2 gap-2 rounded-xl border border-border/50 p-2 md:grid-cols-[1.6fr_1fr_1fr_1fr_1fr_1.2fr_auto]">
                      <input className={INPUT} placeholder="Medicamento" value={r.drug} onChange={(e) => setRow(i, { drug: e.target.value })} />
                      <input className={INPUT} placeholder="Dose / apresentação" value={r.presentation} onChange={(e) => setRow(i, { presentation: e.target.value })} />
                      <input className={INPUT} placeholder="Fração" value={r.fraction} onChange={(e) => setRow(i, { fraction: e.target.value })} />
                      <input className={INPUT} placeholder="Dose total" value={r.total} onChange={(e) => setRow(i, { total: e.target.value })} />
                      <input className={INPUT} placeholder="Tempo" value={r.duration} onChange={(e) => setRow(i, { duration: e.target.value })} />
                      <input className={INPUT} placeholder="Posologia" value={r.schedule} onChange={(e) => setRow(i, { schedule: e.target.value })} />
                      <button type="button" aria-label="Remover linha" onClick={() => setHc((f) => ({ ...f, rows: f.rows.length > 1 ? f.rows.filter((_, idx) => idx !== i) : [{ ...EMPTY_ROW }] }))} className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"><X className="h-4 w-4" /></button>
                    </div>
                  ))}
                  <button type="button" onClick={() => setHc((f) => ({ ...f, rows: [...f.rows, { ...EMPTY_ROW }] }))} className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"><Plus className="h-3.5 w-3.5" /> Outra linha</button>
                </div>
                <div>
                  <p className={LABEL}>Tratamento solicitado</p>
                  <div className="flex flex-wrap gap-1.5">
                    {TREATMENT_KINDS.map((k) => <button key={k.key} type="button" aria-pressed={hc.kind === k.key} onClick={() => setHc({ ...hc, kind: hc.kind === k.key ? "" : (k.key as TreatmentKind) })} className={chip(hc.kind === k.key)}>{k.label}</button>)}
                  </div>
                </div>
                <div>
                  <p className={LABEL}>Tipo</p>
                  <div className="flex flex-wrap gap-1.5">
                    {([["urgencia", "Urgência"], ["eletivo", "Eletivo"], ["intercorrencia", "Intercorrência"]] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={hc.urgency === k} onClick={() => setHc({ ...hc, urgency: k })} className={chip(hc.urgency === k)}>{l}</button>)}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 md:grid-cols-[1fr_8rem_10rem]">
                  <label className="col-span-2 md:col-span-1"><span className={LABEL}>Diagnóstico</span><input className={INPUT} value={hc.diagnosis} onChange={(e) => setHc({ ...hc, diagnosis: e.target.value })} /></label>
                  <label><span className={LABEL}>CID</span><input className={INPUT} value={hc.cid} onChange={(e) => setHc({ ...hc, cid: e.target.value })} /></label>
                  <label><span className={LABEL}>Senha internação</span><input className={INPUT} value={hc.password} onChange={(e) => setHc({ ...hc, password: e.target.value })} /></label>
                </div>
                <label className="block"><span className={LABEL}>Exames</span><input className={INPUT} value={hc.exams} onChange={(e) => setHc({ ...hc, exams: e.target.value })} /></label>
                <label className="block"><span className={LABEL}>Justificativa</span><textarea className={cn(AREA, "h-24")} value={hc.justification} onChange={(e) => setHc({ ...hc, justification: e.target.value })} /></label>
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs text-muted-foreground">Dose, fração e tempo são definidos por você; nada vem preenchido.</p>
                  {printButton("Imprimir protocolo", printHighCost)}
                </div>
              </>
            )}

            {section === "opme" && (
              <>
                <div>
                  <p className={LABEL}>Procedimento (carrega a lista de materiais do modelo)</p>
                  <div className="flex flex-wrap gap-1.5">
                    {OPME_PRESETS.map((p) => <button key={p.id} type="button" aria-pressed={opme.presetId === p.id} onClick={() => pickOpme(p.id)} className={chip(opme.presetId === p.id)}>{p.title.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase())}</button>)}
                  </div>
                </div>
                <label className="block"><span className={LABEL}>Pedido de</span><input className={INPUT} value={opme.procedure} onChange={(e) => setOpme({ ...opme, procedure: e.target.value, presetId: "" })} placeholder="Nome do procedimento" /></label>
                <label className="block"><span className={LABEL}>Lista de OPME (um material por linha)</span><textarea className={cn(AREA, "h-52 font-mono text-[13px]")} value={opme.itemsText} onChange={(e) => setOpme({ ...opme, itemsText: e.target.value })} /></label>
                <label className="block"><span className={LABEL}>Observação</span><input className={INPUT} value={opme.note} onChange={(e) => setOpme({ ...opme, note: e.target.value })} /></label>
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs text-muted-foreground">Confira a lista: ela vem do modelo e pode ser ajustada.</p>
                  {printButton("Imprimir pedido", printOpme)}
                </div>
              </>
            )}

            {section === "relatorio" && onOpenReport && (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">Relatório médico em texto livre, no papel timbrado, com os dados do paciente no cabeçalho. Fica guardado no histórico de relatórios.</p>
                <button type="button" onClick={() => { onOpenChange(false); onOpenReport(); }} className="inline-flex h-10 items-center gap-2 rounded-xl bg-[hsl(var(--doc-tone))] px-4 text-sm font-semibold text-white hover:brightness-110"><FileText className="h-4 w-4" /> Escrever relatório</button>
              </div>
            )}

            {section === "dieta" && onOpenDiet && (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">Autorização de dieta deste paciente, com tipo, consistência e observações.</p>
                <button type="button" onClick={() => { onOpenChange(false); onOpenDiet(); }} className="inline-flex h-10 items-center gap-2 rounded-xl bg-[hsl(var(--doc-tone))] px-4 text-sm font-semibold text-white hover:brightness-110"><Utensils className="h-4 w-4" /> Liberar dieta</button>
              </div>
            )}

            {section === "hemo" && (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">A solicitação de hemocomponentes já preenche a solicitação, o termo e as guias SP/SADT sobre os documentos originais.</p>
                <button type="button" onClick={() => { onOpenChange(false); onOpenHemo(); }} className="inline-flex h-10 items-center gap-2 rounded-xl bg-[hsl(var(--doc-tone))] px-4 text-sm font-semibold text-white hover:brightness-110"><Droplet className="h-4 w-4" /> Abrir solicitação de hemocomponentes</button>
              </div>
            )}

            {section === "sepse" && (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">Para só imprimir a ficha do gerenciamento do protocolo: abre o preenchimento e imprime sobre o documento original. Para conduzir o protocolo no cartão, use "Protocolo Sepse" nas ações do paciente.</p>
                <button type="button" onClick={() => { onOpenChange(false); onOpenSepsis(); }} className="inline-flex h-10 items-center gap-2 rounded-xl bg-[hsl(var(--doc-tone))] px-4 text-sm font-semibold text-white hover:brightness-110"><FileText className="h-4 w-4" /> Preencher e imprimir a ficha</button>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
