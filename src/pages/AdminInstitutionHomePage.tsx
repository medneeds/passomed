import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check, Copy, ExternalLink, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { INSTITUTION_SECTIONS, PlatformLayout, usePlatformInstitution } from "@/components/platform/PlatformLayout";
import { db } from "@/integrations/supabase/untyped";
import { CONTRACT_STATUS_LABEL, formatBRL } from "@/lib/billing";

interface Overview { slug: string | null; status: string | null; contracted_beds: number | null; configured_beds: number; monthly_cents: number }

/** Resumo de uma instituição: tudo o que é dela fica aqui dentro, na ordem de implantação. */
export default function AdminInstitutionHomePage({ section }: { section?: "documentos" }) {
  const institution = usePlatformInstitution()!;
  const [overview, setOverview] = useState<Overview | null>(null);
  const [counts, setCounts] = useState<{ coordinators: number | null; team: number | null }>({ coordinators: null, team: null });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      const [billing, assignments] = await Promise.all([
        db.rpc("platform_billing_overview"),
        db.from("user_hospital_assignments").select("user_id", { count: "exact", head: true }).eq("hospital_unit_id", institution.id),
      ]);
      if (!active) return;
      const row = ((billing.data || []) as Array<Overview & { hospital_unit_id: string }>).find((item) => item.hospital_unit_id === institution.id);
      setOverview(row ?? null);
      setCounts({ coordinators: null, team: assignments.error ? null : assignments.count ?? 0 });
      setLoading(false);
    })();
    return () => { active = false; };
  }, [institution.id]);

  const accessUrl = overview?.slug ? `${window.location.origin}${import.meta.env.BASE_URL}auth?i=${overview.slug}` : null;
  const copy = async () => {
    if (!accessUrl) return;
    try { await navigator.clipboard.writeText(accessUrl); toast.success("Endereço de acesso copiado"); } catch { toast.error("Não foi possível copiar"); }
  };

  const done: Record<string, boolean | null> = {
    marca: overview ? !!overview.slug : null,
    leitos: overview ? (overview.contracted_beds ?? 0) > 0 : null,
    equipe: counts.team === null ? null : counts.team > 0,
  };

  if (section === "documentos") {
    return (
      <PlatformLayout institution={institution}>
        <div className="mx-auto max-w-3xl px-5 py-10 sm:px-8">
          <h1 className="font-landing-display text-2xl">Documentos de {institution.name}</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Hoje a instituição usa o conjunto padrão de protocolos e formulários do PassoMed, já com a marca dela.
            Documentos próprios por instituição ainda estão em construção.
          </p>
          <a href={`${import.meta.env.BASE_URL}documents`} target="_blank" rel="noreferrer" className="mt-6 inline-flex items-center gap-1.5 rounded-full border border-border px-4 py-2 text-sm font-medium transition-colors hover:bg-muted">
            Ver os documentos como a equipe vê <ExternalLink className="h-3.5 w-3.5" />
          </a>
          <p className="mt-2 text-xs text-muted-foreground">Abre o ambiente da instituição em outra aba.</p>
        </div>
      </PlatformLayout>
    );
  }

  return (
    <PlatformLayout institution={institution}>
      <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[0.65rem] font-semibold uppercase tracking-[0.24em] text-[#a8841c]">Instituição</p>
            <h1 className="mt-1 font-landing-display text-3xl tracking-tight">{institution.name}</h1>
          </div>
          {loading ? (
            <span className="inline-flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Carregando</span>
          ) : (
            <dl className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
              <div><dt className="text-xs text-muted-foreground">Contrato</dt><dd className="font-medium">{overview?.status ? CONTRACT_STATUS_LABEL[overview.status as keyof typeof CONTRACT_STATUS_LABEL] ?? overview.status : "Sem contrato"}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Leitos</dt><dd className="font-medium tabular-nums">{overview?.contracted_beds ?? 0} contratados · {overview?.configured_beds ?? 0} configurados</dd></div>
              <div><dt className="text-xs text-muted-foreground">Mensalidade</dt><dd className="font-medium tabular-nums">{overview?.contracted_beds ? formatBRL(overview.monthly_cents) : "—"}</dd></div>
            </dl>
          )}
        </div>

        {accessUrl ? (
          <button type="button" onClick={copy} title="Copiar endereço de acesso" className="mt-5 inline-flex max-w-full items-center gap-2 rounded-full bg-muted px-3.5 py-1.5 text-xs font-medium transition-colors hover:bg-muted/70">
            <Copy className="h-3.5 w-3.5 shrink-0" /> <span className="truncate">{accessUrl}</span>
          </button>
        ) : !loading && (
          <p className="mt-5 text-xs text-muted-foreground">Sem endereço de acesso ainda — defina em Identidade visual.</p>
        )}

        <ol className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {INSTITUTION_SECTIONS.filter((item) => item.slug).map((item, index) => (
            <li key={item.slug}>
              <Link to={`/admin/institutions/${institution.id}/${item.slug}`} className="group flex h-full flex-col rounded-2xl border border-border bg-card p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-[#c9a227]/60 hover:shadow-md">
                <div className="flex items-center justify-between">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#13315e] font-landing-display text-sm text-white">{index + 1}</span>
                  {done[item.slug] ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400"><Check className="h-3 w-3" /> Feito</span>
                  ) : (
                    <item.icon className="h-5 w-5 text-[#c9a227]" aria-hidden />
                  )}
                </div>
                <h2 className="mt-4 font-landing-display text-xl">{item.label}</h2>
                <p className="mt-1 flex-1 text-sm leading-relaxed text-muted-foreground">{item.text}</p>
                <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium">Abrir <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" /></span>
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </PlatformLayout>
  );
}
