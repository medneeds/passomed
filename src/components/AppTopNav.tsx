import { PatientBankPanel } from "@/components/PatientBankPanel";
import { UserRoundSearch } from "lucide-react";
import { useFieldSettings } from "@/hooks/useFieldSettings";
import { DOCUMENTS_SCOPE } from "@/lib/fieldSettings";
import passomedIcon from "@/assets/passomed-icon.png";
import { useBranding } from "@/contexts/BrandingContext";
import { useHospital } from "@/contexts/HospitalContext";
import { useLeadsSummary } from "@/hooks/useLeadsSummary";
import { Sun, Moon, ChevronDown, ChevronLeft, ChevronRight, Utensils, X as XIcon } from "lucide-react";
import type { Patient } from "@/types/patient";
import { DietReleaseDialog } from "@/components/DietReleaseDialog";
import { useTheme } from "next-themes";
import {
  LayoutDashboard,
  ArrowRightLeft,
  FolderOpen,
  FolderArchive,
  ListChecks,
  ClipboardCheck,
  StickyNote,
  BookOpen,
  BarChart3,
  User,
  KeyRound,
  LogOut,
  Menu,
  Stethoscope,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { verifyAdminPanelPassword } from "@/utils/adminPanelPassword";
import { useAuth } from "@/contexts/AuthContext";
import { useIsMobile } from "@/hooks/use-mobile";
import { useUnitChecklist } from "@/hooks/useUnitChecklist";
import { usePendingPasswordResets } from "@/hooks/usePendingPasswordResets";
import { QuickChecklistDialog } from "@/components/QuickChecklistDialog";
import { QuickNotesDialog } from "@/components/QuickNotesDialog";
import { MedicalCodesDialog } from "@/components/MedicalCodesDialog";
import { ChangeOwnPasswordDialog } from "@/components/ChangeOwnPasswordDialog";
import { ThemeToggle } from "@/components/ThemeToggle";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { HEADER_ICON_BUTTON } from "@/lib/headerButtonStyles";
import { cn } from "@/lib/utils";

type NavItem = {
  name: string;
  description: string;
  icon: LucideIcon;
  link?: string;
  action?: "checklist" | "notes" | "codes" | "password" | "signout";
  badge?: number;
  danger?: boolean;
};

type NavGroup = {
  key: string;
  title: string;
  description: string;
  icon: LucideIcon;
  items: NavItem[];
  requiresPassword?: boolean;
};


/**
 * Navegação principal no cabeçalho (substitui a sidebar).
 * Distribuição: navegação funcional à esquerda; identidade/conta/tema à direita.
 * Ícones agrupados por tipo: dica ao passar o mouse + menu descritivo ao clicar.
 * No celular, um único botão abre as opções funcionais; conta e tema ficam à direita.
 */
const RAIL_KEY = "passomed.rail-open";
const RAIL_CLOSED_W = "3.5rem";
const RAIL_OPEN_W = "14.5rem";
const DOCS_PANEL_W = "17.5rem";
const DOCS_ROW =
  "flex min-h-9 w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left text-[11px] font-semibold tracking-wide text-sidebar-foreground/70 transition-colors duration-200 hover:bg-sidebar-accent hover:text-sidebar-foreground";
const DOC_CATEGORIES: [string, string][] = [
  ["Protocolo Sepse", "/sepsis-protocol"], ["Protocolo US", "/documents/protocolo-us"], ["Controle glicêmico", "/documents/controle-glicemico"],
  ["Cuidados paliativos", "/documents/cuidados-paliativos"], ["Fluxo de paliativação", "/documents/fluxo-paliativacao"], ["Tomografias", "/documents/tomografias"],
  ["Listas OPME", "/documents/opme"], ["Hemoderivados", "/documents/hemoderivados"], ["Regulações SUS", "/documents/regulacoes"],
  ["Alto custo", "/documents/alto-custo"], ["SADT", "/documents/sadt"], ["Priorização cirúrgica", "/documents/priorizacao-cirurgica"],
];
/** Paciente em branco para a solicitação de dieta avulsa (nome e leito são preenchidos à mão). */
const LOOSE_PATIENT = { id: "avulsa", name: "", bedNumber: "", sector: "", isVacant: false } as unknown as Patient;
const TOOLS_RAIL_W = "3.25rem";
const TOOLS_RAIL_OPEN_W = "13.5rem";
const TOOLS_KEY = "passomed.tools-open";
/** Alça de expandir/recolher, presa na borda interna da coluna. */
const RAIL_HANDLE =
  "absolute top-[66px] z-10 flex h-6 w-6 items-center justify-center rounded-full border border-sidebar-border bg-background text-sidebar-foreground/60 shadow-sm transition-all duration-200 hover:scale-110 hover:border-primary/50 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40";
const RAIL_BUTTON =
  "relative inline-flex h-9 w-9 items-center justify-center rounded-xl text-sidebar-foreground/65 transition-colors duration-200 hover:bg-sidebar-accent hover:text-sidebar-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40";

export function AppTopNav() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { branding } = useBranding();
  const { showField } = useFieldSettings();
  const isMobile = useIsMobile();
  const { signOut, user, role } = useAuth();
  const { theme, setTheme } = useTheme();
  const { items: checklistItems } = useUnitChecklist();
  const pendingChecklist = checklistItems.filter((i) => !i.completed).length;
  const { pendingCount: pendingResets } = usePendingPasswordResets();
  const { isPlatformAdmin } = useHospital();
  const { summary: leadsSummary } = useLeadsSummary({ notify: true });

  const [showChecklist, setShowChecklist] = useState(false);
  const [showNotes, setShowNotes] = useState(false);
  const [showCodes, setShowCodes] = useState(false);
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [showAdminPassword, setShowAdminPassword] = useState(false);
  const [adminPassword, setAdminPassword] = useState("");
  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const [pendingNavigation, setPendingNavigation] = useState<string | null>(null);

  // Trilho lateral: estreito (só ícones) por padrão; a escolha fica guardada no navegador.
  const [showBank, setShowBank] = useState(false);
  const [railOpen, setRailOpen] = useState<boolean>(() => {
    try { return localStorage.getItem(RAIL_KEY) === "1"; } catch { return false; }
  });
  const [docsOpen, setDocsOpen] = useState(false);
  const [looseDietOpen, setLooseDietOpen] = useState(false);
  const [toolsOpen, setToolsOpen] = useState<boolean>(() => {
    try { return localStorage.getItem(TOOLS_KEY) === "1"; } catch { return false; }
  });
  const toggleTools = () => setToolsOpen((v) => {
    try { localStorage.setItem(TOOLS_KEY, v ? "0" : "1"); } catch { /* sem armazenamento: segue só na sessão */ }
    return !v;
  });
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({});
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--app-rail-w", isMobile ? "0px" : `calc(${railOpen ? RAIL_OPEN_W : RAIL_CLOSED_W} + ${docsOpen ? DOCS_PANEL_W : "0px"})`);
    root.style.setProperty("--app-rail-r", "0px");
    return () => { root.style.removeProperty("--app-rail-w"); root.style.removeProperty("--app-rail-r"); };
  }, [railOpen, docsOpen, isMobile]);
  const toggleRail = () => setRailOpen((v) => {
    try { localStorage.setItem(RAIL_KEY, v ? "0" : "1"); } catch { /* sem armazenamento: segue só na sessão */ }
    return !v;
  });

  const isGestorMaster = role === "admin";
  const isDoorUser = role === "porta";
  const isRecepcao = role === "recepcao";
  const isEnfermagem = role === "enfermagem";
  // Every user navigates the clinical areas (Mapa, Movimentações, Documentos);
  // only the admin panel stays restricted.
  const noAdminPanel = isDoorUser || isRecepcao || isEnfermagem;
  // Repositório do setor: disponível para toda a equipe com acesso à unidade.
  const canAccessRepository = !!user;

  const groups: NavGroup[] = [];

  groups.push({
    key: "assistencia",
    title: "ASSISTÊNCIA",
    description: "Mapa de leitos e movimentações",
    icon: Stethoscope,
    items: [
      { name: "MAPA", description: "Leitos e pacientes do setor", icon: LayoutDashboard, link: "/" },
      { name: "MOVIMENTAÇÕES", description: "Altas, transferências e óbitos", icon: ArrowRightLeft, link: "/movements" },
    ],
  });

  groups.push({
    key: "documentos",
    title: "DOCUMENTOS",
    description: "Modelos e arquivos compartilhados",
    icon: FolderOpen,
    items: [
      { name: "DOCUMENTOS", description: "Modelos e formulários clínicos", icon: FolderOpen, link: "/documents" },
      ...(canAccessRepository
        ? [{ name: "REPOSITÓRIO", description: "Arquivos do setor, por pasta, paciente e data", icon: FolderArchive, link: "/repositorio" }]
        : []),
    ],
  });

  groups.push({
    key: "recursos",
    title: "RECURSOS RÁPIDOS",
    description: "Checklist, anotações e códigos",
    icon: ListChecks,
    items: [
      { name: "CHECKLIST", description: "Tarefas pendentes da unidade", icon: ClipboardCheck, action: "checklist", badge: pendingChecklist || undefined },
      { name: "ANOTAÇÕES", description: "Notas rápidas do plantão", icon: StickyNote, action: "notes" },
      { name: "CÓDIGOS & PROCEDIMENTOS", description: "Consulta de códigos médicos", icon: BookOpen, action: "codes" },
    ],
  });

  // Hierarquia do PassoMed: o painel é do coordenador da unidade (papel
  // admin, conferido de novo no banco); os itens de implantação são só do
  // operador da plataforma. Sem senha compartilhada.
  if (isGestorMaster) {
    groups.push({
      key: "admin",
      title: "PAINEL ADMIN",
      description: "Gestão, equipe e cadastros",
      icon: BarChart3,
      items: [
        { name: "DASHBOARD DE GESTÃO", description: "Indicadores do setor", icon: BarChart3, link: "/dashboard" },
        { name: "GESTÃO DE USUÁRIOS", description: "Aprovações, contas e redefinições de senha", icon: User, link: "/user-management", badge: pendingResets || undefined },
        { name: "IMPORTAR EQUIPE", description: "Planilha padrão e links de primeiro acesso", icon: User, link: "/admin/users/import" },
        { name: "LEITOS E PLANO", description: "Leitos por setor e contrato", icon: BarChart3, link: "/admin/beds" },
        { name: "CAMPOS DO LEITO", description: "O que cada setor registra", icon: BarChart3, link: "/admin/fields" },
        { name: "IDENTIDADE VISUAL", description: "Nome, cores e logo da instituição", icon: BarChart3, link: "/admin/branding" },
        { name: "TRILHA DE AUDITORIA", description: "Registro de ações", icon: BarChart3, link: "/audit-logs" },
        { name: "PRIVACIDADE LGPD", description: "Anonimização e dados", icon: BarChart3, link: "/privacy" },
        { name: "PROTOCOLOS SEPSE", description: "Registros de sepse", icon: BarChart3, link: "/admin/sepsis-protocols" },
        { name: "PROTOCOLOS AVC", description: "Registros de AVC", icon: BarChart3, link: "/admin/stroke-protocols" },
        { name: "PROTOCOLOS DOR TORÁCICA", description: "Registros de dor torácica", icon: BarChart3, link: "/admin/chest-pain-protocols" },
        ...(isPlatformAdmin
          ? [
              { name: "GESTÃO DA PLATAFORMA", description: "Implantação e carteira de instituições", icon: BarChart3, link: "/admin" },
              { name: "CADASTROS DA LANDING", description: "Interessados na plataforma", icon: BarChart3, link: "/admin/leads", badge: leadsSummary?.new || undefined },
              { name: "INSTITUIÇÕES E RECEITA", description: "Contratos e leitos contratados", icon: BarChart3, link: "/admin/institutions" },
              { name: "CADASTRAR ESTADOS", description: "Estados atendidos", icon: BarChart3, link: "/admin/states" },
              { name: "CADASTRAR UNIDADES", description: "Hospitais e unidades", icon: BarChart3, link: "/admin/units" },
              { name: "GERENCIAR COORDENADORES", description: "Coordenação por unidade", icon: BarChart3, link: "/admin/coordinators" },
            ]
          : []),
      ],
    });
  }

  const accountName = (user?.user_metadata?.username || user?.email?.split("@")[0] || "").toUpperCase();
  const initials = accountName
    ? accountName.split(/[\s._\-@]+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("") || "?"
    : "?";

  const accountGroup: NavGroup = {
    key: "conta",
    title: "MINHA CONTA",
    description: accountName || "Senha e sessão",
    icon: User,
    items: [
      { name: "ALTERAR MINHA SENHA", description: "Defina uma nova senha", icon: KeyRound, action: "password" },
      { name: "SAIR", description: "Encerrar a sessão", icon: LogOut, action: "signout", danger: true },
    ],
  };

  const runItem = (item: NavItem, group: NavGroup) => {
    // No computador, "Documentos" abre o painel ao lado do menu em vez de trocar de página.
    if (item.link === "/documents" && !isMobile) { setDocsOpen((v) => !v); return; }
    if (item.link) {
      if (group.requiresPassword && !isGestorMaster && !adminUnlocked) {
        setPendingNavigation(item.link);
        setShowAdminPassword(true);
        return;
      }
      navigate(item.link);
      return;
    }
    switch (item.action) {
      case "checklist": setShowChecklist(true); break;
      case "notes": setShowNotes(true); break;
      case "codes": setShowCodes(true); break;
      case "password": setShowChangePassword(true); break;
      case "signout": signOut(); break;
    }
  };

  const submitAdminPassword = async () => {
    const ok = await verifyAdminPanelPassword(adminPassword);
    if (ok) {
      setAdminUnlocked(true);
      setShowAdminPassword(false);
      setAdminPassword("");
      if (pendingNavigation) navigate(pendingNavigation);
      setPendingNavigation(null);
      toast.success("Acesso ao Painel Admin liberado");
    } else {
      toast.error("Senha incorreta");
      setAdminPassword("");
    }
  };

  const isItemActive = (item: NavItem) => !!item.link && (item.link === "/" ? pathname === "/" : pathname.startsWith(item.link));
  const groupBadge = (g: NavGroup) => g.items.reduce((acc, i) => acc + (i.badge ?? 0), 0);

  const renderItems = (group: NavGroup) =>
    group.items.map((item) => {
      const Icon = item.icon;
      const active = isItemActive(item);
      return (
        <DropdownMenuItem
          key={item.name}
          onSelect={() => runItem(item, group)}
          className={cn(
            "flex items-start gap-3 py-2 cursor-pointer",
            active && "bg-accent",
            item.danger && "text-destructive focus:text-destructive",
          )}
        >
          <Icon className={cn("h-4 w-4 mt-0.5 shrink-0", item.danger ? "text-destructive" : "text-muted-foreground")} />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold leading-tight">{item.name}</p>
            <p className="text-[11px] text-muted-foreground leading-tight mt-0.5">{item.description}</p>
          </div>
          {!!item.badge && (
            <span className="ml-auto rounded-full bg-destructive px-1.5 text-[10px] font-bold text-destructive-foreground">
              {item.badge}
            </span>
          )}
        </DropdownMenuItem>
      );
    });

  // Marca do cabeçalho: nas telas da plataforma (gestão PassoMed) aparece só a
  // PassoMed; dentro de uma instituição aparece a marca DELA. Nunca a de outra.
  const PLATFORM_ROUTES = ["/admin/institutions", "/admin/leads"];
  const onPlatformRoute = PLATFORM_ROUTES.some((r) => pathname.startsWith(r));
  const institutionLogo = branding?.logo_compact_url || branding?.logo_url || null;
  const institutionName = branding?.display_name || branding?.platform_name || "";
  const institutionShort = (branding?.abbreviation || institutionName.split(/\s+/).map((w) => w[0]).join("")).slice(0, 3).toUpperCase();
  const logo = onPlatformRoute || !branding ? (
    <img src={passomedIcon} alt="PassoMed" title="PassoMed · gestão da plataforma" className={cn("shrink-0 object-contain transition-all duration-200", railOpen ? "h-11 w-11" : "h-8 w-8")} />
  ) : institutionLogo ? (
    <img src={institutionLogo} alt={institutionName} title={institutionName} className={cn("shrink-0 object-contain transition-all duration-200", railOpen ? "h-11 max-w-[10rem]" : "h-8 max-w-[2.5rem]")} />
  ) : (
    <div
      aria-label={institutionName}
      title={institutionName}
      className={cn("flex shrink-0 items-center justify-center rounded-xl bg-primary px-1.5 font-bold tracking-wide text-primary-foreground transition-all duration-200", railOpen ? "h-11 min-w-11 text-sm" : "h-8 min-w-8 text-[11px]")}
    >
      {institutionShort || "—"}
    </div>
  );

  const renderGroupButton = (g: NavGroup) => {
    const Icon = g.icon;
    const active = g.items.some(isItemActive);
    const badge = groupBadge(g);
    return (
      <DropdownMenu key={g.key}>
        <Tooltip>
          <TooltipTrigger asChild>
            <DropdownMenuTrigger asChild>
              <button aria-label={g.title} className={cn(RAIL_BUTTON, active && "bg-sidebar-accent text-sidebar-foreground")}>
                {active && <span className="absolute -left-[10px] top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-primary" />}
                <Icon className="h-[18px] w-[18px]" />
                {badge > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 rounded-full bg-destructive px-1 text-[9px] font-bold leading-4 text-destructive-foreground">
                    {badge}
                  </span>
                )}
              </button>
            </DropdownMenuTrigger>
          </TooltipTrigger>
          <TooltipContent side="right" className="text-left">
            <p className="text-xs font-semibold">{g.title}</p>
            <p className="text-[11px] text-muted-foreground">{g.description}</p>
          </TooltipContent>
        </Tooltip>
        <DropdownMenuContent side="right" align="start" sideOffset={12} className="w-72 max-h-[75vh] overflow-y-auto">
          <DropdownMenuLabel className="text-[10px] tracking-wider text-muted-foreground">{g.title}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {renderItems(g)}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  };

  // Trilho aberto: cada grupo vira uma seção com os itens à vista.
  const renderGroupSection = (g: NavGroup) => {
    const active = g.items.some(isItemActive);
    const long = g.items.length > 4;
    const open = long ? (openSections[g.key] ?? active) : true;
    const badge = groupBadge(g);
    return (
      <div key={g.key} className="px-2">
        {long ? (
          <button
            onClick={() => setOpenSections((p) => ({ ...p, [g.key]: !open }))}
            aria-expanded={open}
            className="flex w-full items-center gap-1 px-2.5 pb-1 pt-3 text-[10px] font-semibold tracking-[0.14em] text-sidebar-foreground/45 hover:text-sidebar-foreground/80 transition-colors"
          >
            <span className="flex-1 truncate text-left">{g.title}</span>
            {!open && badge > 0 && <span className="rounded-full bg-destructive px-1.5 text-[9px] font-bold text-destructive-foreground">{badge}</span>}
            <ChevronDown className={cn("h-3 w-3 transition-transform duration-200", open && "rotate-180")} />
          </button>
        ) : (
          <p className="px-2.5 pb-1 pt-3 text-[10px] font-semibold tracking-[0.14em] text-sidebar-foreground/45 truncate">{g.title}</p>
        )}
        {open && (
          <div className="space-y-0.5">
            {g.items.map((item) => {
              const Icon = item.icon;
              const itemActive = isItemActive(item);
              return (
                <button
                  key={item.name}
                  onClick={() => runItem(item, g)}
                  title={item.description}
                  className={cn(
                    "group relative flex h-9 w-full items-center gap-2.5 rounded-xl px-2.5 text-left text-[11px] font-semibold tracking-wide text-sidebar-foreground/70 transition-colors duration-200 hover:bg-sidebar-accent hover:text-sidebar-foreground",
                    itemActive && "bg-sidebar-accent text-sidebar-foreground",
                  )}
                >
                  {itemActive && <span className="absolute -left-2 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-primary" />}
                  <Icon className="h-4 w-4 shrink-0 opacity-80" />
                  <span className="flex-1 truncate">{item.name}</span>
                  {!!item.badge && (
                    <span className="rounded-full bg-destructive px-1.5 text-[9px] font-bold text-destructive-foreground">{item.badge}</span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const renderAccountButton = (inRail = false) => (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            {inRail && railOpen ? (
              <button
                aria-label="MINHA CONTA"
                className="flex h-10 w-full items-center gap-2.5 rounded-xl px-1.5 text-left transition-colors duration-200 hover:bg-sidebar-accent"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[10px] font-bold uppercase text-primary">{initials}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[11px] font-semibold text-sidebar-foreground">{accountName || "MINHA CONTA"}</span>
                  <span className="block truncate text-[10px] text-sidebar-foreground/50">Senha e sessão</span>
                </span>
              </button>
            ) : (
              <button
                aria-label="MINHA CONTA"
                className={cn(
                  inRail
                    ? "inline-flex h-9 w-9 items-center justify-center rounded-full bg-primary/15 text-primary transition-colors duration-200 hover:bg-primary/25"
                    : cn(HEADER_ICON_BUTTON, "relative inline-flex items-center justify-center rounded-full p-0 text-primary overflow-hidden"),
                  "font-bold uppercase",
                )}
              >
                <span className="text-[11px] leading-none">{initials}</span>
              </button>
            )}
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent side={inRail ? "right" : "bottom"} className="text-left">
          <p className="text-xs font-semibold">MINHA CONTA</p>
          <p className="text-[11px] text-muted-foreground">{accountName || "Senha e sessão"}</p>
        </TooltipContent>
      </Tooltip>
      <DropdownMenuContent side={inRail ? "right" : "bottom"} align="end" sideOffset={inRail ? 12 : 4} className="w-72 max-h-[75vh] overflow-y-auto">
        <DropdownMenuLabel className="text-[10px] tracking-wider text-muted-foreground">MINHA CONTA</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {renderItems(accountGroup)}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const rightCluster = (
    <div className="app-glass-scope flex items-center gap-1.5 pointer-events-auto">
      <div className="hidden sm:block">
        <ThemeToggle />
      </div>
      {renderAccountButton()}
    </div>
  );

  return (
    <TooltipProvider delayDuration={250}>
      <nav
        aria-label="Navegação principal"
        className="fixed top-[8px] md:top-[18px] inset-x-0 z-[60] flex items-center justify-between gap-2 px-2 sm:px-4 pointer-events-none print:hidden"
      >
        {isMobile ? (
          <>
            <div className="app-glass-scope flex items-center gap-1.5 pointer-events-auto">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className={cn(HEADER_ICON_BUTTON, "inline-flex items-center justify-center")} aria-label="Abrir menu">
                    <Menu className="h-4 w-4" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-72 max-h-[80vh] overflow-y-auto">
                  {groups.map((g, i) => (
                    <div key={g.key}>
                      {i > 0 && <DropdownMenuSeparator />}
                      <DropdownMenuLabel className="text-[10px] tracking-wider text-muted-foreground">{g.title}</DropdownMenuLabel>
                      {renderItems(g)}
                    </div>
                  ))}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="flex items-center gap-3 py-2 cursor-pointer"
                    onSelect={() => setTheme(theme === "dark" ? "light" : "dark")}
                  >
                    {theme === "dark" ? <Sun className="h-4 w-4 text-muted-foreground" /> : <Moon className="h-4 w-4 text-muted-foreground" />}
                    <div className="flex-1">
                      <p className="text-xs font-semibold leading-tight">ALTERAR TEMA</p>
                      <p className="text-[11px] text-muted-foreground leading-tight mt-0.5">Claro / Escuro</p>
                    </div>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            {rightCluster}
          </>
        ) : null}
      </nav>

      {!isMobile && (
        <aside
          aria-label="Navegação principal"
          data-open={railOpen}
          className="app-rail fixed inset-y-0 left-0 z-[60] flex flex-col print:hidden"
          style={{ width: railOpen ? RAIL_OPEN_W : RAIL_CLOSED_W }}
        >
          <Tooltip>
            <TooltipTrigger asChild>
              <button onClick={toggleRail} aria-label={railOpen ? "Recolher menu" : "Expandir menu"} aria-expanded={railOpen} className={cn(RAIL_HANDLE, "-right-3", !railOpen && "top-[70px]")}>
                {railOpen ? <ChevronLeft className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
              </button>
            </TooltipTrigger>
            <TooltipContent side="right"><p className="text-xs">{railOpen ? "Recolher menu" : "Expandir menu"}</p></TooltipContent>
          </Tooltip>
          {/* Marca no menu: a logo da instituição ampliada e o nome logo abaixo. */}
          <div className={cn("flex h-[88px] shrink-0 flex-col justify-center", railOpen ? "items-start gap-2 px-5" : "items-center")}>
            {logo}
            {railOpen && (
              <p className="max-w-full truncate text-[10.5px] font-semibold uppercase leading-none tracking-[0.2em] text-sidebar-foreground/60">
                {onPlatformRoute || !branding ? "Gestão da plataforma" : institutionName}
              </p>
            )}
          </div>

          <div className={cn("flex-1 overflow-y-auto overflow-x-hidden pb-2", !railOpen && "flex flex-col items-center gap-1.5 pt-2")}>
            {!onPlatformRoute && (railOpen ? (
              <div className="px-3 pb-1">
                <button
                  type="button"
                  onClick={() => setShowBank(true)}
                  className="app-glass-surface flex h-9 w-full items-center gap-2 overflow-hidden rounded-xl border border-border/60 px-3 text-left text-[13px] text-sidebar-foreground/55 transition-all duration-200 hover:border-primary/40 hover:text-sidebar-foreground"
                >
                  <UserRoundSearch className="h-4 w-4 shrink-0 text-primary/80" />
                  <span className="truncate">Buscar paciente</span>
                </button>
              </div>
            ) : (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button type="button" onClick={() => setShowBank(true)} aria-label="Buscar paciente" className={RAIL_BUTTON}><UserRoundSearch className="h-[18px] w-[18px]" /></button>
                </TooltipTrigger>
                <TooltipContent side="right"><p className="text-xs">Buscar paciente</p></TooltipContent>
              </Tooltip>
            ))}
            {groups.map((g) => {
              if (railOpen) return renderGroupSection(g);
              if (g.key !== "documentos") return renderGroupButton(g);
              const Icon = g.icon;
              return (
                <Tooltip key={g.key}>
                  <TooltipTrigger asChild>
                    <button aria-label="Documentos" aria-expanded={docsOpen} onClick={() => setDocsOpen((v) => !v)} className={cn(RAIL_BUTTON, (docsOpen || g.items.some(isItemActive)) && "bg-sidebar-accent text-sidebar-foreground")}>
                      <Icon className="h-[18px] w-[18px]" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="right"><p className="text-xs font-semibold">DOCUMENTOS</p><p className="text-[11px] text-muted-foreground">Abre ao lado, sem sair do mapa</p></TooltipContent>
                </Tooltip>
              );
            })}
          </div>

          <div className={cn("shrink-0 border-t border-sidebar-border/60 py-2", railOpen ? "px-2 space-y-1" : "flex flex-col items-center gap-1.5")}>
            {railOpen ? (
              <button
                onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                className="flex h-9 w-full items-center gap-2.5 rounded-xl px-2.5 text-[11px] font-semibold tracking-wide text-sidebar-foreground/70 transition-colors duration-200 hover:bg-sidebar-accent hover:text-sidebar-foreground"
              >
                {theme === "dark" ? <Sun className="h-4 w-4 opacity-80" /> : <Moon className="h-4 w-4 opacity-80" />}
                <span>{theme === "dark" ? "TEMA CLARO" : "TEMA ESCURO"}</span>
              </button>
            ) : (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button aria-label="Alterar tema" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} className={RAIL_BUTTON}>
                    {theme === "dark" ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
                  </button>
                </TooltipTrigger>
                <TooltipContent side="right"><p className="text-xs font-semibold">{theme === "dark" ? "TEMA CLARO" : "TEMA ESCURO"}</p></TooltipContent>
              </Tooltip>
            )}
            {renderAccountButton(true)}
          </div>
        </aside>
      )}


      <PatientBankPanel open={showBank} onOpenChange={setShowBank} />

      {/* Painel de documentos: abre ao lado do menu, sem tirar o mapa da tela. */}
      {!isMobile && docsOpen && (
        <aside
          aria-label="Documentos"
          className="app-rail fixed inset-y-0 z-[59] flex flex-col print:hidden"
          style={{ left: railOpen ? RAIL_OPEN_W : RAIL_CLOSED_W, width: DOCS_PANEL_W }}
        >
          <div className="flex h-[60px] shrink-0 items-center justify-between px-4">
            <div>
              <p className="text-[13px] font-bold tracking-tight text-sidebar-foreground">Documentos</p>
              <p className="text-[10px] text-sidebar-foreground/50">Solicitações e modelos</p>
            </div>
            <button onClick={() => setDocsOpen(false)} aria-label="Fechar documentos" className={cn(RAIL_BUTTON, "h-8 w-8")}>
              <XIcon className="h-4 w-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-2 pb-3">
            <p className="px-2.5 pb-1 pt-2 text-[10px] font-semibold tracking-[0.14em] text-sidebar-foreground/45">SOLICITAÇÃO AVULSA</p>
            <button onClick={() => setLooseDietOpen(true)} className={DOCS_ROW}>
              <Utensils className="h-4 w-4 shrink-0 opacity-80" />
              <span className="min-w-0 flex-1">
                <span className="block truncate">Solicitação de dieta</span>
                <span className="block truncate text-[10px] font-normal text-sidebar-foreground/50">Sem vincular a um paciente</span>
              </span>
            </button>
            <p className="px-2.5 pb-1 pt-4 text-[10px] font-semibold tracking-[0.14em] text-sidebar-foreground/45">CATEGORIAS</p>
            {DOC_CATEGORIES.filter(([, route]) => showField(DOCUMENTS_SCOPE, route === "/sepsis-protocol" ? "sepse" : route.split("/").pop() || "")).map(([label, route]) => (
              <button key={route} onClick={() => navigate(route)} className={cn(DOCS_ROW, pathname === route && "bg-sidebar-accent text-sidebar-foreground")}>
                <FolderOpen className="h-4 w-4 shrink-0 opacity-70" />
                <span className="flex-1 truncate">{label}</span>
                <ChevronRight className="h-3.5 w-3.5 opacity-40" />
              </button>
            ))}
          </div>
          <div className="shrink-0 border-t border-sidebar-border/60 p-2">
            <button onClick={() => navigate("/documents")} className={cn(DOCS_ROW, "justify-center text-sidebar-foreground/60")}>Abrir central de documentos</button>
          </div>
        </aside>
      )}
      {looseDietOpen && (
        <DietReleaseDialog isOpen={looseDietOpen} onClose={() => setLooseDietOpen(false)} patient={LOOSE_PATIENT} />
      )}

      <QuickChecklistDialog open={showChecklist} onOpenChange={setShowChecklist} />
      <QuickNotesDialog open={showNotes} onOpenChange={setShowNotes} />
      <MedicalCodesDialog open={showCodes} onOpenChange={setShowCodes} />
      <ChangeOwnPasswordDialog open={showChangePassword} onOpenChange={setShowChangePassword} />

      <AlertDialog open={showAdminPassword} onOpenChange={setShowAdminPassword}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Acesso Restrito - Painel Admin</AlertDialogTitle>
            <AlertDialogDescription>Digite a senha de coordenador para acessar o Painel Admin.</AlertDialogDescription>
          </AlertDialogHeader>
          <div className="py-4">
            <Input
              type="password"
              placeholder="Senha de coordenador"
              value={adminPassword}
              onChange={(e) => setAdminPassword(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submitAdminPassword()}
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setAdminPassword("")}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={submitAdminPassword}>Acessar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </TooltipProvider>
  );
}
