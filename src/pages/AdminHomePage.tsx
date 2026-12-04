import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight, BedDouble, Building2, Copy, FileText, Inbox, KeyRound, Loader2, LogOut, Palette, ShieldCheck, User,
  UserCog, Users,
} from "lucide-react";
import { toast } from "sonner";
import logoLight from "@/assets/logo-p-cross-light.png";
import { useAuth } from "@/contexts/AuthContext";
import { useHospital } from "@/contexts/HospitalContext";
import { useLeadsSummary } from "@/hooks/useLeadsSummary";
import { db } from "@/integrations/supabase/untyped";
import { CONTRACT_STATUS_LABEL, formatBRL } from "@/lib/billing";
import { remember } from "@/lib/institutionSlug";

const glass =
  "border border-white/15 bg-white/[0.07] backdrop-blur-xl shadow-[inset_0_1px_0_0_rgba(255,255,255,0.18),0_24px_60px_-24px_rgba(4,14,32,0.7)]";

function Backdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <div className="absolute inset-0 bg-[radial-gradient(120%_80%_at_50%_-10%,#1b4788_0%,#13315e_38%,#0a1c39_100%)]" />
      <div className="absolute left-1/2 top-[-18rem] h-[36rem] w-[36rem] -translate-x-1/2 rounded-full bg-[#d9b84a]/10 blur-[120px]" />
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#d9b84a]/50 to-transparent" />
    </div>
  );
}

/** Entrada do operador da plataforma. O acesso é conferido no banco (platform_admins). */
function AdminLogin() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    // A senha do painel não diferencia maiúsculas de minúsculas: é sempre
    // gravada e conferida em maiúsculas.
    const { error: signInError } = await signIn(username.trim(), password.trim().toUpperCase());
    if (signInError) {
      setError("Usuário ou senha não conferem.");
      setBusy(false);
    } else {
      // signIn leva para o mapa; o operador volta para o painel.
      navigate("/admin", { replace: true });
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-[#0c2244] font-landing-sans text-white">
      <Backdrop />
      <header className="relative z-10 mx-auto flex w-full max-w-5xl items-center px-5 py-5 sm:px-8">
        <a href={import.meta.env.BASE_URL} className="flex items-center gap-2.5" aria-label="PassoMed — página inicial">
          <img src={logoLight} alt="" className="h-8 w-auto" />
          <span className="font-landing-display text-xl tracking-tight">PassoMed</span>
        </a>
      </header>
      <main className="relative z-10 mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 pb-16 sm:px-8">
        <p className="text-center text-[0.65rem] font-semibold uppercase tracking-[0.28em] text-[#d9b84a]">Painel administrativo</p>
        <h1 className="mt-4 text-center font-landing-display text-[2.1rem] leading-[1.1] tracking-tight sm:text-5xl">Acesso da gestão</h1>
        <p className="mx-auto mt-4 max-w-sm text-center text-sm leading-relaxed text-white/60">
          Gestão da empresa: instituições, setores, leitos e equipes.
        </p>
        <form onSubmit={submit} className={`mt-9 rounded-2xl p-5 sm:p-6 ${glass}`}>
          <label htmlFor="admin-user" className="block text-[0.65rem] font-semibold uppercase tracking-[0.22em] text-white/55">Usuário</label>
          <div className="autofill-wrap mt-2 flex items-center gap-3 rounded-xl border border-white/15 bg-[#081a36]/60 px-4 transition-colors focus-within:border-[#d9b84a]/70">
            <User className="h-4 w-4 shrink-0 text-white/45" aria-hidden />
            <input
              id="admin-user"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              required
              placeholder="nome.sobrenome"
              className="w-full bg-transparent py-3.5 text-base text-white placeholder:text-white/35 focus:outline-none autofill-navy"
            />
          </div>
          <label htmlFor="admin-pass" className="mt-4 block text-[0.65rem] font-semibold uppercase tracking-[0.22em] text-white/55">Senha</label>
          <div className="autofill-wrap mt-2 flex items-center gap-3 rounded-xl border border-white/15 bg-[#081a36]/60 px-4 transition-colors focus-within:border-[#d9b84a]/70">
            <KeyRound className="h-4 w-4 shrink-0 text-white/45" aria-hidden />
            <input
              id="admin-pass"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
              placeholder="Sua senha"
              className="w-full bg-transparent py-3.5 text-base text-white placeholder:text-white/35 focus:outline-none autofill-navy"
            />
          </div>
          <p role="status" className="mt-2 min-h-[1.25rem] text-xs text-[#ffb4a8]">{error}</p>
          <button
            type="submit"
            disabled={busy || !username.trim() || !password}
            className="mt-2 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#d9b84a] px-6 text-sm font-semibold text-[#0c2244] transition-all hover:bg-[#e7cf7e] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {busy ? "Entrando" : "Entrar"}
            {!busy && <ArrowRight className="h-4 w-4" />}
          </button>
        </form>
      </main>
      <footer className="relative z-10 pb-6 text-center text-[0.7rem] text-white/40">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
          Área restrita à gestão do PassoMed
        </span>
      </footer>
    </div>
  );
}

function NoAccess({ onSignOut }: { onSignOut: () => void }) {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#0c2244] px-6 text-center font-landing-sans text-white">
      <Backdrop />
      <div className="relative z-10 max-w-sm">
        <h1 className="font-landing-display text-3xl">Sem acesso ao painel</h1>
        <p className="mt-3 text-sm text-white/60">
          Este usuário não é operador da plataforma. Coordenadores gerenciam a própria unidade pelo menu do sistema.
        </p>
        <div className="mt-6 flex flex-col items-center gap-3">
          <Link to="/" className="inline-flex min-h-11 items-center rounded-full bg-[#d9b84a] px-5 text-sm font-semibold text-[#0c2244]">Ir para o sistema</Link>
          <button type="button" onClick={onSignOut} className="text-xs text-white/60 underline underline-offset-4 hover:text-white">Sair</button>
        </div>
      </div>
    </div>
  );
}

interface OverviewRow {
  hospital_unit_id: string;
  hospital_name: string;
  state_abbreviation: string | null;
  slug: string | null;
  status: string | null;
  contracted_beds: number | null;
  configured_beds: number;
  monthly_cents: number;
}

const STEPS: { title: string; text: string; to: string; cta: string; icon: typeof Building2 }[] = [
  { title: "Instituição", text: "Cadastre o estado e a unidade hospitalar.", to: "/admin/units", cta: "Cadastrar unidade", icon: Building2 },
  { title: "Identidade visual", text: "Nome, endereço de acesso, cores e logo da instituição.", to: "/admin/branding", cta: "Definir marca", icon: Palette },
  { title: "Setores e leitos", text: "Leitos por setor conforme a proposta, plano e situação do contrato.", to: "/admin/institutions", cta: "Abrir contrato", icon: BedDouble },
  { title: "Coordenador", text: "Quem responde pela unidade e libera a equipe.", to: "/admin/coordinators", cta: "Definir coordenador", icon: UserCog },
  { title: "Equipe", text: "Usuários da unidade, com setor e perfil de acesso.", to: "/user-management", cta: "Gerenciar usuários", icon: Users },
  { title: "Documentos", text: "Protocolos e formulários padronizados da instituição.", to: "/documents", cta: "Abrir documentos", icon: FileText },
];

function AdminHub() {
  const { user, signOut } = useAuth();
  const { currentHospital } = useHospital();
  const { summary } = useLeadsSummary();
  const [rows, setRows] = useState<OverviewRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await db.rpc("platform_billing_overview");
    if (error) setLoadError(error.message);
    else setRows((data || []) as OverviewRow[]);
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  const totals = useMemo(() => {
    const active = rows.filter((row) => row.status === "active");
    return {
      institutions: rows.length,
      beds: rows.reduce((sum, row) => sum + (row.contracted_beds ?? 0), 0),
      revenue: active.reduce((sum, row) => sum + (row.monthly_cents ?? 0), 0),
    };
  }, [rows]);

  const accessUrl = (slug: string) => `${window.location.origin}${import.meta.env.BASE_URL}auth?i=${slug}`;
  const copy = async (slug: string) => {
    try {
      await navigator.clipboard.writeText(accessUrl(slug));
      toast.success("Endereço de acesso copiado");
    } catch {
      toast.error("Não foi possível copiar");
    }
  };
  const username = (user?.email || "").split("@")[0].toUpperCase();

  return (
    <div className="min-h-screen bg-[#f6f4ee] font-landing-sans text-[#13254a]">
      <header className="relative overflow-hidden bg-[#0c2244] text-white">
        <Backdrop />
        <div className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8">
          <div className="flex items-center gap-2.5">
            <img src={logoLight} alt="" className="h-8 w-auto" />
            <span className="font-landing-display text-xl tracking-tight">PassoMed</span>
            <span className="ml-2 hidden rounded-full border border-[#d9b84a]/50 px-2.5 py-0.5 text-[0.6rem] font-semibold uppercase tracking-[0.2em] text-[#e7cf7e] sm:inline">Painel administrativo</span>
          </div>
          <div className="flex items-center gap-3 text-xs text-white/70">
            <span className="hidden sm:inline">{username}</span>
            <button
              type="button"
              onClick={() => { remember(null); signOut(); }}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/20 px-3 py-1.5 transition-colors hover:bg-white/10 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" /> Sair
            </button>
          </div>
        </div>
        <div className="relative z-10 mx-auto max-w-6xl px-5 pb-10 pt-6 sm:px-8">
          <h1 className="font-landing-display text-3xl tracking-tight sm:text-4xl">Implantação e gestão</h1>
          <p className="mt-2 max-w-xl text-sm text-white/60">Cada instituição é criada na ordem abaixo: unidade, marca, setores e leitos, coordenador e equipe.</p>
          <dl className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: "Instituições", value: loading ? "—" : String(totals.institutions) },
              { label: "Leitos contratados", value: loading ? "—" : String(totals.beds) },
              { label: "Receita mensal ativa", value: loading ? "—" : formatBRL(totals.revenue) },
              { label: "Cadastros novos", value: summary ? String(summary.new) : "—" },
            ].map((item) => (
              <div key={item.label} className={`rounded-xl px-4 py-3 ${glass}`}>
                <dt className="text-[0.6rem] font-semibold uppercase tracking-[0.18em] text-white/55">{item.label}</dt>
                <dd className="mt-1 font-landing-display text-2xl tabular-nums">{item.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
        <section aria-labelledby="steps-title">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[0.65rem] font-semibold uppercase tracking-[0.24em] text-[#a8841c]">Passo a passo</p>
              <h2 id="steps-title" className="mt-1 font-landing-display text-2xl">Implantar uma instituição</h2>
            </div>
            <p className="text-xs text-[#13254a]/60">
              Marca, campos e documentos valem para a unidade ativa: <strong className="text-[#13254a]">{currentHospital?.name || "nenhuma selecionada"}</strong>
            </p>
          </div>
          <ol className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {STEPS.map((step, index) => (
              <li key={step.title}>
                <Link
                  to={step.to}
                  className="group flex h-full flex-col rounded-2xl border border-[#13254a]/10 bg-white p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-[#c9a227]/60 hover:shadow-md"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#13315e] font-landing-display text-sm text-white">{index + 1}</span>
                    <step.icon className="h-5 w-5 text-[#c9a227]" aria-hidden />
                  </div>
                  <h3 className="mt-4 font-landing-display text-xl">{step.title}</h3>
                  <p className="mt-1 flex-1 text-sm leading-relaxed text-[#13254a]/65">{step.text}</p>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-[#13315e]">
                    {step.cta} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="inst-title" className="mt-12">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[0.65rem] font-semibold uppercase tracking-[0.24em] text-[#a8841c]">Carteira</p>
              <h2 id="inst-title" className="mt-1 font-landing-display text-2xl">Instituições</h2>
            </div>
            <Link to="/admin/leads" className="inline-flex items-center gap-1.5 text-sm font-medium text-[#13315e] hover:underline">
              <Inbox className="h-4 w-4" /> Cadastros da landing{summary?.new ? ` (${summary.new} novos)` : ""}
            </Link>
          </div>
          <div className="mt-5 overflow-hidden rounded-2xl border border-[#13254a]/10 bg-white shadow-sm">
            {loading ? (
              <p className="flex items-center gap-2 px-5 py-6 text-sm text-[#13254a]/60"><Loader2 className="h-4 w-4 animate-spin" /> Carregando</p>
            ) : loadError ? (
              <p className="px-5 py-6 text-sm text-red-700">Não foi possível carregar as instituições: {loadError}</p>
            ) : rows.length === 0 ? (
              <p className="px-5 py-6 text-sm text-[#13254a]/60">Nenhuma instituição ainda. Comece pelo passo 1.</p>
            ) : (
              <ul className="divide-y divide-[#13254a]/10">
                {rows.map((row) => (
                  <li key={row.hospital_unit_id} className="flex flex-wrap items-center gap-x-6 gap-y-2 px-5 py-4">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{row.hospital_name}{row.state_abbreviation ? ` · ${row.state_abbreviation}` : ""}</p>
                      <p className="mt-0.5 text-xs text-[#13254a]/55">
                        {row.contracted_beds ?? 0} leitos contratados · {row.configured_beds} configurados
                      </p>
                    </div>
                    <span className="rounded-full border border-[#13254a]/15 px-2.5 py-0.5 text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-[#13254a]/70">
                      {row.status ? CONTRACT_STATUS_LABEL[row.status as keyof typeof CONTRACT_STATUS_LABEL] ?? row.status : "Sem contrato"}
                    </span>
                    {row.slug ? (
                      <button
                        type="button"
                        onClick={() => copy(row.slug!)}
                        title={accessUrl(row.slug)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#13315e]/5 px-3 py-1.5 text-xs font-medium text-[#13315e] transition-colors hover:bg-[#13315e]/10"
                      >
                        <Copy className="h-3.5 w-3.5" /> /auth?i={row.slug}
                      </button>
                    ) : (
                      <Link to="/admin/branding" className="text-xs text-[#a8841c] underline underline-offset-4">Definir endereço de acesso</Link>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section aria-labelledby="next-title" className="mt-12 rounded-2xl border border-dashed border-[#13254a]/20 px-5 py-5">
          <h2 id="next-title" className="text-[0.65rem] font-semibold uppercase tracking-[0.24em] text-[#13254a]/55">Em construção</h2>
          <p className="mt-2 text-sm text-[#13254a]/65">
            Link de convite para o coordenador, planilha de importação de usuários, nomes de setor personalizados e subdomínio automático por instituição.
          </p>
        </section>
      </main>
    </div>
  );
}

export default function AdminHomePage() {
  const { user, role, loading, signOut } = useAuth();
  const { isPlatformAdmin, isLoading } = useHospital();

  useEffect(() => {
    const previous = document.title;
    document.title = "Painel administrativo · PassoMed";
    return () => { document.title = previous; };
  }, []);

  if (loading) return null;
  if (!user) return <AdminLogin />;
  if (isLoading || role === null) return null;
  if (role !== "admin" || !isPlatformAdmin) return <NoAccess onSignOut={signOut} />;
  return <AdminHub />;
}
