import { createContext, ReactNode, useContext, useEffect } from "react";
import { Link, NavLink, Navigate, useParams } from "react-router-dom";
import { BedDouble, ChevronRight, FileText, LayoutGrid, ListChecks, LogOut, Palette, ReceiptText, UserCog, Users } from "lucide-react";
import logoLight from "@/assets/logo-p-cross-light.png";
import { useAuth } from "@/contexts/AuthContext";
import { HospitalUnit, useHospital } from "@/contexts/HospitalContext";
import { MainLayout } from "@/components/MainLayout";
import { remember } from "@/lib/institutionSlug";
import { useLeadsSummary } from "@/hooks/useLeadsSummary";
import { cn } from "@/lib/utils";

/**
 * Gestão da plataforma (PassoMed). Aqui não existe mapa, movimentações nem documentos soltos:
 * tudo o que pertence a uma instituição fica dentro dela, em /admin/institutions/:unitId/…
 */

const PLATFORM_NAV = [
  { to: "/admin", label: "Visão geral", end: true },
  { to: "/admin/institutions", label: "Instituições", end: false },
  { to: "/admin/leads", label: "Cadastros da landing", end: false },
];

/** Seções de uma instituição, na ordem de implantação. */
export const INSTITUTION_SECTIONS = [
  { slug: "", label: "Resumo", icon: LayoutGrid, text: "Situação da implantação desta instituição." },
  { slug: "marca", label: "Identidade visual", icon: Palette, text: "Nome, endereço de acesso, cores e logo." },
  { slug: "leitos", label: "Setores e leitos", icon: BedDouble, text: "Setores ativos, nome de cada um e leitos por área." },
  { slug: "campos", label: "Campos e funções", icon: ListChecks, text: "Colunas, cabeçalho, registros e ações de cada setor." },
  { slug: "coordenador", label: "Coordenador", icon: UserCog, text: "Quem responde pela unidade e libera a equipe." },
  { slug: "equipe", label: "Equipe", icon: Users, text: "Importação pela planilha padrão e primeiro acesso." },
  { slug: "documentos", label: "Documentos", icon: FileText, text: "Protocolos e formulários atribuídos à instituição." },
  { slug: "contrato", label: "Contrato", icon: ReceiptText, text: "Plano, leitos contratados, valor e situação." },
] as const;

const ScopeContext = createContext<HospitalUnit | null>(null);
/** Instituição que está sendo gerida na plataforma (null fora da gestão da plataforma). */
export const usePlatformInstitution = () => useContext(ScopeContext);

export function PlatformLayout({ children, institution }: { children: ReactNode; institution?: HospitalUnit | null }) {
  const { user, signOut } = useAuth();
  const username = (user?.email || "").split("@")[0].toUpperCase();
  const { summary: leads } = useLeadsSummary({ notify: true });
  const newLeads = leads?.new ?? 0;

  useEffect(() => {
    const previous = document.title;
    document.title = `${newLeads ? `(${newLeads}) ` : ""}${institution ? `${institution.name} · ` : ""}Gestão · PassoMed`;
    return () => { document.title = previous; };
  }, [institution, newLeads]);

  return (
    <div className="min-h-screen bg-background font-landing-sans text-foreground">
      <header className="relative bg-[#0c2244] text-white">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#d9b84a]/50 to-transparent" />
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
          <Link to="/admin" className="flex items-center gap-2.5" aria-label="PassoMed — gestão da plataforma">
            <img src={logoLight} alt="" className="h-8 w-auto" />
            <span className="font-landing-display text-xl tracking-tight">PassoMed</span>
            <span className="ml-2 hidden rounded-full border border-[#d9b84a]/50 px-2.5 py-0.5 text-[0.6rem] font-semibold uppercase tracking-[0.2em] text-[#e7cf7e] sm:inline">Gestão</span>
          </Link>
          <div className="flex items-center gap-3 text-xs text-white/70">
            <span className="hidden sm:inline">{username}</span>
            <button type="button" onClick={() => { remember(null); signOut(); }} className="inline-flex items-center gap-1.5 rounded-full border border-white/20 px-3 py-1.5 transition-colors hover:bg-white/10 hover:text-white">
              <LogOut className="h-3.5 w-3.5" /> Sair
            </button>
          </div>
        </div>
        <nav aria-label="Gestão da plataforma" className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-5 sm:px-8">
          {PLATFORM_NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => cn(
                "whitespace-nowrap border-b-2 px-3 py-2.5 text-sm transition-colors",
                isActive ? "border-[#d9b84a] font-medium text-white" : "border-transparent text-white/60 hover:text-white",
              )}
            >
              {item.label}
              {item.to === "/admin/leads" && newLeads > 0 && (
                <span className="ml-1.5 inline-flex min-w-5 items-center justify-center rounded-full bg-[#d9b84a] px-1.5 text-[0.65rem] font-bold leading-5 text-[#0c2244]" aria-label={`${newLeads} cadastro(s) novo(s)`}>
                  {newLeads}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
      </header>

      {institution && (
        <div className="border-b border-border bg-card">
          <div className="mx-auto max-w-6xl px-5 pt-4 sm:px-8">
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <Link to="/admin/institutions" className="hover:text-foreground hover:underline">Instituições</Link>
              <ChevronRight className="h-3 w-3" />
              <span className="font-medium text-foreground">{institution.name}</span>
            </p>
            <nav aria-label={`Seções de ${institution.name}`} className="-mb-px mt-3 flex gap-1 overflow-x-auto">
              {INSTITUTION_SECTIONS.map((section) => (
                <NavLink
                  key={section.slug}
                  to={`/admin/institutions/${institution.id}${section.slug ? `/${section.slug}` : ""}`}
                  end
                  className={({ isActive }) => cn(
                    "inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2 text-sm transition-colors",
                    isActive ? "border-[#c9a227] font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
                  )}
                >
                  <section.icon className="h-3.5 w-3.5" aria-hidden /> {section.label}
                </NavLink>
              ))}
            </nav>
          </div>
        </div>
      )}

      <main>{children}</main>
    </div>
  );
}

/**
 * Coloca uma instituição em foco: as telas dela (marca, leitos, campos, equipe) passam a
 * trabalhar com essa unidade, e o cabeçalho mostra em qual instituição o operador está.
 */
export function InstitutionScope({ children }: { children: ReactNode }) {
  const { unitId } = useParams();
  const { hospitals, currentHospital, setCurrentHospital, isLoading } = useHospital();
  const unit = hospitals.find((hospital) => hospital.id === unitId) ?? null;

  useEffect(() => {
    if (unit && currentHospital?.id !== unit.id) setCurrentHospital(unit);
  }, [unit, currentHospital?.id, setCurrentHospital]);

  if (isLoading) return null;
  if (!unit) return <Navigate to="/admin/institutions" replace />;
  if (currentHospital?.id !== unit.id) return null;
  return <ScopeContext.Provider value={unit}>{children}</ScopeContext.Provider>;
}

/**
 * Moldura das telas de administração de uma unidade. Na gestão da plataforma usa a moldura
 * PassoMed com a instituição em foco; para o coordenador, dentro do sistema, a moldura da instituição.
 */
export function AdminShell({ children }: { children: ReactNode }) {
  const institution = usePlatformInstitution();
  if (institution) return <PlatformLayout institution={institution}>{children}</PlatformLayout>;
  return <MainLayout>{children}</MainLayout>;
}
