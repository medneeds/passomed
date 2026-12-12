import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, BedDouble, ChevronRight, History, Search, Sparkles, UserRoundSearch } from "lucide-react";
import { GlassSidePanel } from "@/components/app/GlassSidePanel";
import { GlassAction, GlassField, GlassPanel } from "@/components/app/GlassToolbar";
import { usePatientBank } from "@/hooks/usePatientBank";
import { BANK_ALLOCATE_EVENT, BANK_PENDING_KEY, searchBank, visitLabel, type BankPatient, type PendingAllocation } from "@/utils/patientBank";
import { cn } from "@/lib/utils";

const LABEL = "text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground";
const day = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });

function YesNo({ label, hint, value, onChange }: { label: string; hint: string; value: boolean | null; onChange: (v: boolean) => void }) {
  return (
    <div>
      <p className="text-sm font-semibold text-foreground">{label}</p>
      <p className="mb-2 text-[11px] leading-snug text-muted-foreground">{hint}</p>
      <div role="radiogroup" aria-label={label} className="grid grid-cols-2 gap-2">
        {([[true, "Sim"], [false, "Não"]] as const).map(([v, text]) => (
          <button
            key={text}
            type="button"
            role="radio"
            aria-checked={value === v}
            onClick={() => onChange(v)}
            className={cn("h-10 rounded-xl border text-sm font-semibold transition-all duration-200", value === v ? "border-primary/60 bg-primary/10 text-primary shadow-sm" : "border-border/60 text-foreground hover:border-primary/35 hover:bg-primary/[0.04]")}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Banco de pacientes: busca, histórico e nova alocação em leito, em painel lateral. */
export function PatientBankPanel({ open, onOpenChange, initialQuery = "" }: { open: boolean; onOpenChange: (open: boolean) => void; initialQuery?: string }) {
  const { bank, isLoading, isError } = usePatientBank(open);
  const navigate = useNavigate();
  const location = useLocation();
  const [query, setQuery] = useState(initialQuery);
  const [selected, setSelected] = useState<BankPatient | null>(null);
  const [allocating, setAllocating] = useState(false);
  const [reuseHistory, setReuseHistory] = useState<boolean | null>(null);
  const [smart, setSmart] = useState<boolean | null>(null);

  useEffect(() => {
    if (open) { setQuery(initialQuery); setSelected(null); setAllocating(false); }
  }, [open, initialQuery]);

  const results = searchBank(bank, query);

  const startAllocation = () => { setReuseHistory(selected?.medicalHistory.length ? null : false); setSmart(null); setAllocating(true); };

  const confirmAllocation = () => {
    if (!selected || reuseHistory === null || smart === null) return;
    const pending: PendingAllocation = {
      name: selected.name,
      birthDate: selected.birthDate,
      medicalRecordNumber: selected.medicalRecordNumber,
      medicalHistory: reuseHistory ? selected.medicalHistory : [],
      smartAdmission: smart,
    };
    // O mapa de leitos é quem escolhe o leito e grava: aqui só entregamos o pedido.
    try { sessionStorage.setItem(BANK_PENDING_KEY, JSON.stringify(pending)); } catch { /* segue pelo evento */ }
    onOpenChange(false);
    if (location.pathname !== "/") navigate("/");
    window.setTimeout(() => window.dispatchEvent(new CustomEvent(BANK_ALLOCATE_EVENT, { detail: pending })), 60);
  };

  const title = allocating ? "Nova alocação em leito" : selected ? selected.name : "Buscar paciente";
  const description = allocating
    ? selected?.name
    : selected
      ? [selected.birthDate && `DN ${selected.birthDate}`, selected.medicalRecordNumber && `Prontuário ${selected.medicalRecordNumber}`].filter(Boolean).join(" · ") || "Sem data de nascimento ou prontuário registrados"
      : "Pacientes mantidos no banco da unidade na alta ou na transferência externa.";

  return (
    <GlassSidePanel
      open={open}
      onOpenChange={onOpenChange}
      icon={allocating ? BedDouble : selected ? History : UserRoundSearch}
      title={title}
      description={description}
      width="lg"
      footer={
        allocating ? (
          <>
            <GlassAction icon={ArrowLeft} onClick={() => setAllocating(false)}>Voltar</GlassAction>
            <GlassAction primary icon={BedDouble} onClick={confirmAllocation} disabled={reuseHistory === null || smart === null}>Escolher o leito</GlassAction>
          </>
        ) : selected ? (
          <>
            <GlassAction icon={ArrowLeft} onClick={() => setSelected(null)}>Voltar à busca</GlassAction>
            <GlassAction primary icon={BedDouble} onClick={startAllocation}>Nova alocação em leito</GlassAction>
          </>
        ) : undefined
      }
    >
      {allocating && selected ? (
        <div className="space-y-5">
          {selected.medicalHistory.length > 0 ? (
            <YesNo
              label="Aproveitar antecedentes e comorbidades?"
              hint={`Leva para o novo leito: ${selected.medicalHistory.slice(0, 6).join(", ")}${selected.medicalHistory.length > 6 ? "…" : ""}`}
              value={reuseHistory}
              onChange={setReuseHistory}
            />
          ) : (
            <p className="text-xs text-muted-foreground">Não há antecedentes registrados na última passagem para aproveitar.</p>
          )}
          <YesNo
            label="Abrir a admissão inteligente?"
            hint="Depois de escolher o leito, abre o painel para colar texto, print ou PDF e a IA sugerir o preenchimento. Nada é gravado sem a sua confirmação."
            value={smart}
            onChange={setSmart}
          />
          <p className="text-[11px] leading-snug text-muted-foreground">Nome, data de nascimento e prontuário vão preenchidos. O número de atendimento não é reaproveitado: cada passagem tem o seu.</p>
        </div>
      ) : selected ? (
        <div className="space-y-5">
          <section>
            <p className={LABEL}>Antecedentes e comorbidades</p>
            {selected.medicalHistory.length ? (
              <div className="mt-2 flex flex-wrap gap-1.5">{selected.medicalHistory.map((h) => <span key={h} className="rounded-full border border-border/60 bg-background/60 px-2.5 py-1 text-xs font-medium">{h}</span>)}</div>
            ) : <p className="mt-1 text-xs text-muted-foreground">Nenhum registrado.</p>}
          </section>
          {selected.allergies.length > 0 && (
            <section>
              <p className={LABEL}>Alergias</p>
              <div className="mt-2 flex flex-wrap gap-1.5">{selected.allergies.map((a) => <span key={a} className="rounded-full border border-destructive/30 bg-destructive/10 px-2.5 py-1 text-xs font-semibold text-destructive">{a}</span>)}</div>
            </section>
          )}
          <section>
            <p className={LABEL}>Passagens pela unidade ({selected.visits.length})</p>
            <GlassPanel className="mt-2">
              <ul className="divide-y divide-border/50">
                {selected.visits.map((v) => (
                  <li key={v.movementId} className="px-3 py-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                      <p className="text-sm font-semibold">{visitLabel(v)}{v.destination && v.destination !== "EVASÃO" ? ` · ${v.destination}` : ""}</p>
                      <p className="text-xs tabular-nums text-muted-foreground">{day(v.date)}</p>
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {[v.department, v.bed && `Leito ${v.bed}`, v.attendanceNumber && `Atendimento ${v.attendanceNumber}`, v.doctor].filter(Boolean).join(" · ")}
                    </p>
                    {v.diagnoses.length > 0 && <p className="mt-1.5 text-xs leading-snug"><span className="text-muted-foreground">Hipóteses: </span>{v.diagnoses.join("; ")}</p>}
                    {v.notes && <p className="mt-1 text-xs leading-snug text-muted-foreground">{v.notes}</p>}
                  </li>
                ))}
              </ul>
            </GlassPanel>
          </section>
        </div>
      ) : (
        <>
          <GlassField icon={Search} autoFocus placeholder="Nome ou número do prontuário" aria-label="Buscar paciente" className="uppercase placeholder:normal-case" value={query} onChange={(e) => setQuery(e.target.value)} />
          <p className="mt-3 text-xs text-muted-foreground">{isLoading ? "Carregando…" : `${results.length} ${results.length === 1 ? "paciente" : "pacientes"}`}</p>
          <GlassPanel className="mt-1.5 flex-1">
            {isError ? (
              <p className="p-6 text-center text-sm text-muted-foreground">Não foi possível carregar o banco de pacientes. Tente de novo em instantes.</p>
            ) : !isLoading && results.length === 0 ? (
              <p className="p-8 text-center text-sm text-muted-foreground">
                {bank.length === 0 ? "O banco ainda está vazio. Ao registrar uma alta ou transferência externa, escolha manter o paciente no banco." : "Nenhum paciente encontrado com esse nome ou prontuário."}
              </p>
            ) : (
              <ul className="divide-y divide-border/50">
                {results.slice(0, 80).map((p) => (
                  <li key={p.key}>
                    <button type="button" onClick={() => setSelected(p)} className="group flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-primary/[0.05]">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{p.name}</span>
                        <span className="block text-[11px] text-muted-foreground">
                          {[p.birthDate && `DN ${p.birthDate}`, p.medicalRecordNumber ? `Prontuário ${p.medicalRecordNumber}` : "Sem prontuário", `${p.visits.length} ${p.visits.length === 1 ? "passagem" : "passagens"}`].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </GlassPanel>
          <p className="mt-2 flex items-center gap-1.5 text-[11px] text-muted-foreground"><Sparkles className="h-3 w-3" /> Clique em um paciente para ver o histórico e alocar em um leito.</p>
        </>
      )}
    </GlassSidePanel>
  );
}
