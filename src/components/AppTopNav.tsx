import passomedIcon from "@/assets/passomed-icon.png";
import { useBranding } from "@/contexts/BrandingContext";
import { useHospital } from "@/contexts/HospitalContext";
import { useLeadsSummary } from "@/hooks/useLeadsSummary";
import { Sun, Moon } from "lucide-react";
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
import { useState } from "react";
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
export function AppTopNav() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { branding } = useBranding();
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

  const isGestorMaster = role === "admin";
  const isDoorUser = role === "porta";
  const isRecepcao = role === "recepcao";
  const isEnfermagem = role === "enfermagem";
  // Every user navigates the clinical areas (Mapa, Movimentações, Documentos);
  // only the admin panel stays restricted.
  const noAdminPanel = isDoorUser || isRecepcao || isEnfermagem;
  const canAccessRepository = isGestorMaster;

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
        ? [{ name: "REPOSITÓRIO", description: "Arquivos compartilhados do hospital", icon: FolderArchive, link: "/repositorio" }]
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
    <img src={passomedIcon} alt="PassoMed" title="PassoMed · gestão da plataforma" className="h-8 w-8 shrink-0 object-contain" />
  ) : institutionLogo ? (
    <img src={institutionLogo} alt={institutionName} title={institutionName} className="h-8 max-w-[7rem] shrink-0 object-contain" />
  ) : (
    <div
      aria-label={institutionName}
      title={institutionName}
      className="flex h-8 min-w-8 shrink-0 items-center justify-center rounded-lg bg-primary px-1.5 text-[11px] font-bold tracking-wide text-primary-foreground"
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
              <button
                aria-label={g.title}
                className={cn(
                  HEADER_ICON_BUTTON,
                  "relative inline-flex items-center justify-center",
                  active && "bg-sidebar-accent border-sidebar-foreground/30",
                )}
              >
                <Icon className="h-4 w-4" />
                {active && <span className="absolute -bottom-[5px] left-1/2 h-[2px] w-4 -translate-x-1/2 rounded-full bg-primary" />}
                {badge > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-4 h-4 rounded-full bg-destructive px-1 text-[9px] font-bold leading-4 text-destructive-foreground">
                    {badge}
                  </span>
                )}
              </button>
            </DropdownMenuTrigger>
          </TooltipTrigger>
          <TooltipContent side="bottom" className="text-left">
            <p className="text-xs font-semibold">{g.title}</p>
            <p className="text-[11px] text-muted-foreground">{g.description}</p>
          </TooltipContent>
        </Tooltip>
        <DropdownMenuContent align="start" className="w-72 max-h-[75vh] overflow-y-auto">
          <DropdownMenuLabel className="text-[10px] tracking-wider text-muted-foreground">{g.title}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {renderItems(g)}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  };

  const renderAccountButton = () => (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <button
              aria-label="MINHA CONTA"
              className={cn(
                HEADER_ICON_BUTTON,
                "relative inline-flex items-center justify-center rounded-full p-0 text-primary font-bold uppercase overflow-hidden",
              )}
            >
              <span className="text-[11px] leading-none">{initials}</span>
            </button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent side="bottom" className="text-left">
          <p className="text-xs font-semibold">MINHA CONTA</p>
          <p className="text-[11px] text-muted-foreground">{accountName || "Senha e sessão"}</p>
        </TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end" className="w-72 max-h-[75vh] overflow-y-auto">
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
        ) : (
          <>
            <div className="app-glass-scope flex items-center gap-1.5 pointer-events-auto">
              {logo}
              <div className="h-6 w-px bg-sidebar-border mx-1" />
              {groups.map((g) => renderGroupButton(g))}
            </div>
            {rightCluster}
          </>
        )}
      </nav>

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
