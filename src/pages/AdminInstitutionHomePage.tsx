import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check, Copy, ExternalLink, Loader2, PartyPopper } from "lucide-react";
import { toast } from "sonner";
import { IMPLANTATION_STEPS, PlatformLayout, usePlatformInstitution, visitedSteps } from "@/components/platform/PlatformLayout";
import { db } from "@/integrations/supabase/untyped";
import { preselectHospital } from "@/contexts/HospitalContext";
import { institutionUrl } from "@/lib/institutionSlug";
import { CONTRACT_STATUS_LABEL, formatBRL } from "@/lib/billing";
import { cn } from "@/lib/utils";

interface Overview { slug: string | null; status: string | null; contracted_beds: number | null; configured_beds: number; monthly_cents: number }
type StepState = "done" | "reviewed" | "todo";

/** O que falta para cada etapa contar como feita, dito ao operador. */
const HINT: Record<string, string> = {
  marca: "Defina o endereço de acesso da instituição.",
  contrato: "Informe os leitos contratados por setor.",
  leitos: "Confira os setores ativos e os leitos de cada ala.",
  campos: "Revise o que cada setor registra.",
  coordenador: "Indique quem responde pela unidade.",
  equipe: "Importe a equipe pela planilha padrão.",
  documentos: "Revise os documentos atribuídos.",
};

/** Resumo de uma instituição: a implantação como um caminho, com a próxima etapa sempre à mão. */
export default function AdminInstitutionHomePage() {
  const institution = usePlatformInstitution()!;
  const [overview, setOverview] = useState<Overview | null>(null);
  const [people, setPeople] = useState<{ coordinators: number; team: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const visited = useMemo(() => visitedSteps(institution.id), [institution.id]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    (async () => {
      const [billing, assignments, invites] = await Promise.all([
        db.rpc("platform_billing_overview"),
        db.from("user_hospital_assignments").select("user_id").eq("hospital_unit_id", institution.id),
        db.from("user_invites").select("role").eq("hospital_unit_id", institution.id).in("status", ["pending", "locked"]),
      ]);
      const userIds = ((assignments.data || []) as Array<{ user_id: string }>).map((row) => row.user_id);
      const admins = userIds.length
        ? await db.from("user_roles").select("user_id", { count: "exact", head: true }).eq("role", "admin").in("user_id", userIds)
        : { count: 0, error: null };
      if (!active) return;
      const row = ((billing.data || []) as Array<Overview & { hospital_unit_id: string }>).find((item) => item.hospital_unit_id === institution.id);
      setOverview(row ?? null);
      // Convite em aberto também conta: a pessoa já foi cadastrada, só falta o primeiro acesso.
      const invited = ((invites.data || []) as Array<{ role: string }>);
      const activeCoordinators = admins.error ? 0 : admins.count ?? 0;
      const coordinators = activeCoordinators + invited.filter((invite) => invite.role === "admin").length;
      setPeople(assignments.error ? null : { coordinators, team: Math.max(0, userIds.length - activeCoordinators) + invited.filter((invite) => invite.role !== "admin").length });
      setLoading(false);
    })();
    return () => { active = false; };
  }, [institution.id]);

  const accessUrl = overview?.slug ? institutionUrl(overview.slug) : null;
  const copy = async () => {
    if (!accessUrl) return;
    try { await navigator.clipboard.writeText(accessUrl); toast.success("Endereço de acesso copiado"); } catch { toast.error("Não foi possível copiar"); }
  };

  // Feito = há dado gravado que comprova; Revisado = etapa sem dado próprio, aberta pelo operador.
  const proven: Record<string, boolean> = {
    marca: !!overview?.slug,
    contrato: !!overview?.status && (overview.contracted_beds ?? 0) > 0,
    leitos: (overview?.configured_beds ?? 0) > 0,
    coordenador: (people?.coordinators ?? 0) > 0,
    equipe: (people?.team ?? 0) > 0,
  };
  const stateOf = (slug: string): StepState =>
    proven[slug] ? "done" : !(slug in proven) && visited.includes(slug) ? "reviewed" : "todo";
  const states = IMPLANTATION_STEPS.map((step) => stateOf(step.slug));
  const completed = states.filter((state) => state !== "todo").length;
  const total = IMPLANTATION_STEPS.length;
  const nextIndex = states.indexOf("todo");
  const next = nextIndex >= 0 ? IMPLANTATION_STEPS[nextIndex] : null;
  const finished = !loading && !next;
  const base = `/admin/institutions/${institution.id}`;

  const R = 52;
  const circumference = 2 * Math.PI * R;
  const fraction = loading ? 0 : completed / total;

  return (
    <PlatformLayout institution={institution}>
      <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8">
        <section className="relative overflow-hidden rounded-3xl bg-[#0c2244] p-6 text-white shadow-[0_30px_80px_-40px_rgba(12,34,68,0.8)] sm:p-9">
          <div aria-hidden className="pointer-events-none absolute -right-24 -top-28 h-80 w-80 rounded-full bg-[#d9b84a]/20 blur-3xl" />
          <div aria-hidden className="pointer-events-none absolute -bottom-32 left-1/3 h-72 w-72 rounded-full bg-[#3b6fc4]/25 blur-3xl" />
          <div className="relative flex flex-col gap-7 md:flex-row md:items-center">
            <div className="relative h-32 w-32 shrink-0" role="img" aria-label={loading ? "Carregando a implantação" : `${completed} de ${total} etapas concluídas`}>
              <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
                <circle cx="60" cy="60" r={R} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="8" />
                <circle cx="60" cy="60" r={R} fill="none" stroke="#d9b84a" strokeWidth="8" strokeLinecap="round"
                  strokeDasharray={circumference} strokeDashoffset={circumference * (1 - fraction)}
                  className="transition-[stroke-dashoffset] duration-1000 ease-out" />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                {loading ? <Loader2 className="h-5 w-5 animate-spin text-white/70" /> : (
                  <>
                    <span className="font-landing-display text-4xl leading-none tabular-nums">{completed}<span className="text-xl text-white/50">/{total}</span></span>
                    <span className="mt-1 text-[0.6rem] font-semibold uppercase tracking-[0.2em] text-white/60">etapas</span>
                  </>
                )}
              </div>
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-[0.65rem] font-semibold uppercase tracking-[0.24em] text-[#e7cf7e]">Implantação</p>
              <h1 className="mt-1 font-landing-display text-3xl tracking-tight sm:text-4xl">{institution.name}</h1>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/70">
                {loading ? "Conferindo o que já está pronto…"
                  : finished ? "Todas as etapas estão prontas. A unidade pode entrar em operação."
                  : completed === 0 ? "Sete etapas separam o cadastro do primeiro plantão. Comece pela identidade visual."
                  : `Falta${total - completed === 1 ? "" : "m"} ${total - completed} etapa${total - completed === 1 ? "" : "s"}. A próxima é ${next?.label.toLowerCase()}.`}
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-3">
                {next && (
                  <Link to={`${base}/${next.slug}`} className="group inline-flex h-12 items-center gap-2 rounded-xl bg-[#d9b84a] px-5 text-sm font-semibold text-[#0c2244] shadow-lg shadow-[#d9b84a]/20 transition-all hover:-translate-y-0.5 hover:bg-[#e7cf7e]">
                    {completed === 0 ? "Começar a implantação" : `Continuar: ${next.label}`}
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </Link>
                )}
                {finished && accessUrl && (
                  <a href={`${import.meta.env.BASE_URL}?i=${overview?.slug}`} target="_blank" rel="noreferrer" onClick={() => preselectHospital(institution)} className="group inline-flex h-12 items-center gap-2 rounded-xl bg-[#d9b84a] px-5 text-sm font-semibold text-[#0c2244] shadow-lg shadow-[#d9b84a]/20 transition-all hover:-translate-y-0.5 hover:bg-[#e7cf7e]">
                    <PartyPopper className="h-4 w-4" /> Abrir o ambiente da instituição
                  </a>
                )}
                {accessUrl ? (
                  <span className="inline-flex max-w-full items-center overflow-hidden rounded-xl border border-white/15 bg-white/5 text-xs font-medium backdrop-blur">
                    <a href={`${import.meta.env.BASE_URL}?i=${overview?.slug}`} target="_blank" rel="noreferrer" onClick={() => preselectHospital(institution)} title="Abrir o ambiente da instituição em outra aba" className="inline-flex min-w-0 items-center gap-2 px-3.5 py-3 transition-colors hover:bg-white/10">
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" /> <span className="truncate">{accessUrl}</span>
                    </a>
                    <button type="button" onClick={copy} title="Copiar endereço de acesso" aria-label="Copiar endereço de acesso" className="border-l border-white/15 px-3 py-3 transition-colors hover:bg-white/10">
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  </span>
                ) : !loading && (
                  <span className="text-xs text-white/55">Sem endereço de acesso ainda.</span>
                )}
              </div>
            </div>

            {!loading && (
              <dl className="grid shrink-0 grid-cols-3 gap-x-6 gap-y-3 border-t border-white/10 pt-5 text-sm md:grid-cols-1 md:border-l md:border-t-0 md:pl-7 md:pt-0">
                <div><dt className="text-[0.65rem] uppercase tracking-[0.16em] text-white/50">Contrato</dt><dd className="mt-0.5 font-medium">{overview?.status ? CONTRACT_STATUS_LABEL[overview.status as keyof typeof CONTRACT_STATUS_LABEL] ?? overview.status : "Sem contrato"}</dd></div>
                <div><dt className="text-[0.65rem] uppercase tracking-[0.16em] text-white/50">Leitos</dt><dd className="mt-0.5 font-medium tabular-nums">{overview?.configured_beds ?? 0} de {overview?.contracted_beds ?? 0}</dd></div>
                <div><dt className="text-[0.65rem] uppercase tracking-[0.16em] text-white/50">Mensalidade</dt><dd className="mt-0.5 font-medium tabular-nums">{overview?.contracted_beds ? formatBRL(overview.monthly_cents) : "—"}</dd></div>
              </dl>
            )}
          </div>
        </section>

        <ol className="relative mt-8 space-y-3">
          <span aria-hidden className="absolute bottom-8 left-[1.6rem] top-8 w-px bg-gradient-to-b from-[#c9a227]/60 via-border to-border sm:left-[1.85rem]" />
          {IMPLANTATION_STEPS.map((item, index) => {
            const state = loading ? "todo" : states[index];
            const current = !loading && index === nextIndex;
            return (
              <li key={item.slug} className="animate-in fade-in slide-in-from-bottom-2 fill-mode-both duration-500" style={{ animationDelay: `${index * 70}ms` }}>
                <Link to={`${base}/${item.slug}`} className={cn(
                  "group relative flex items-center gap-4 rounded-2xl border bg-card p-3.5 pr-4 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md sm:gap-5 sm:p-4 sm:pr-6",
                  current ? "border-[#c9a227] shadow-[0_14px_40px_-22px_rgba(201,162,39,0.9)]" : "border-border hover:border-[#c9a227]/50",
                )}>
                  <span className={cn(
                    "relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-landing-display text-base transition-colors sm:h-11 sm:w-11",
                    state === "done" ? "bg-emerald-600 text-white" : state === "reviewed" ? "bg-[#13315e] text-white" : current ? "bg-[#d9b84a] text-[#0c2244]" : "border border-border bg-background text-muted-foreground",
                  )}>
                    {state === "todo" ? index + 1 : <Check className="h-5 w-5" />}
                  </span>
                  <item.icon className="hidden h-5 w-5 shrink-0 text-[#c9a227] sm:block" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="font-landing-display text-lg leading-tight sm:text-xl">{item.label}</span>
                      {state === "done" && <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">Feito</span>}
                      {state === "reviewed" && <span className="rounded-full bg-[#13315e]/10 px-2 py-0.5 text-[11px] font-medium text-[#13315e] dark:text-white/80">Revisado</span>}
                      {current && <span className="rounded-full bg-[#d9b84a]/20 px-2 py-0.5 text-[11px] font-semibold text-[#8a6a10]">Próxima etapa</span>}
                    </span>
                    <span className="mt-0.5 block text-sm leading-relaxed text-muted-foreground">{state === "todo" ? HINT[item.slug] ?? item.text : item.text}</span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-foreground" />
                </Link>
              </li>
            );
          })}
        </ol>
      </div>
    </PlatformLayout>
  );
}
