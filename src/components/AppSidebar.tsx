import { useLeadsSummary } from "@/hooks/useLeadsSummary";
import {
  Users,
  BookOpen,
  LogOut,
  ClipboardCheck,
  LayoutDashboard,
  User,
  FolderOpen,
  BarChart3,
  LockKeyhole,
  Shield,
  Bell,
  KeyRound,
  ArrowRightLeft,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useHospital } from "@/contexts/HospitalContext";
import { whitelabel } from "@/config/whitelabel";
import { useState } from "react";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarHeader,
  SidebarFooter,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { ChevronDown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";
import { usePendingPasswordResets } from "@/hooks/usePendingPasswordResets";
import { ChangeOwnPasswordDialog } from "@/components/ChangeOwnPasswordDialog";

export function AppSidebar({ 
  onOpenHandover
}: { 
  onOpenHandover?: () => void;
}) {
  const { openMobile, setOpenMobile, state } = useSidebar();
  const navigate = useNavigate();
  const { signOut, user, role } = useAuth();
  const { isPlatformAdmin } = useHospital();
  const { summary: leadsSummary } = useLeadsSummary({ notify: true });
  const isMobile = useIsMobile();
  const isCollapsed = state === "collapsed";
  const [showPasswordDialog, setShowPasswordDialog] = useState(false);
  const [showChangeOwnPassword, setShowChangeOwnPassword] = useState(false);
  const [password, setPassword] = useState("");
  
  // Hook for pending password reset requests
  const { pendingCount: pendingResets } = usePendingPasswordResets();
  
  // Privileged access is determined by server-enforced role only
  const isCoordinator = role === "admin";

  // Gestor Master = admin role (full access without password gates)
  const isGestorMaster = role === "admin";

  // Check if user is BIGDOOR (porta role)
  const isDoorUser = role === "porta";

  // Coordenador Médico tier removed in favor of single admin role
  const isCoordenadorMedico = false;

  // Check if user is Recepção or Enfermagem (view-only roles)
  const isRecepcao = role === "recepcao";
  const isEnfermagem = role === "enfermagem";
  const isViewOnlyRole = isRecepcao || isEnfermagem;

  const allMenuItems = [
    {
      title: "MAPA",
      icon: LayoutDashboard,
      link: "/",
    },
    {
      title: "MOVIMENTAÇÕES",
      icon: ArrowRightLeft,
      link: "/movements",
    },
    {
      title: "DOCUMENTOS",
      icon: FolderOpen,
      link: "/documents",
    },
    {
      title: "PAINEL ADMIN",
      icon: BarChart3,
      // Sem senha compartilhada: o painel só existe para o coordenador da
      // unidade (papel admin), e cada tela é protegida de novo no banco.
      adminOnly: true,
      requiresPassword: false,
      items: [
        { name: "DASHBOARD DE GESTÃO", link: "/dashboard" },
        { name: "GESTÃO DE USUÁRIOS", link: "/user-management", badge: pendingResets > 0 ? pendingResets : undefined },
        { name: "IMPORTAR EQUIPE", link: "/admin/users/import" },
        { name: "LEITOS E PLANO", link: "/admin/beds" },
        { name: "CAMPOS DO LEITO", link: "/admin/fields" },
        { name: "IDENTIDADE VISUAL", link: "/admin/branding" },
        { name: "TRILHA DE AUDITORIA", link: "/audit-logs" },
        { name: "PRIVACIDADE LGPD", link: "/privacy" },
        { name: "PROTOCOLOS SEPSE", link: "/admin/sepsis-protocols" },
        { name: "PROTOCOLOS AVC", link: "/admin/stroke-protocols" },
        { name: "PROTOCOLOS DOR TORÁCICA", link: "/admin/chest-pain-protocols" },
        // Só o operador da plataforma (implantação de novas instituições)
        ...(isPlatformAdmin
          ? [
              { name: "CADASTROS DA LANDING", link: "/admin/leads", badge: leadsSummary?.new ? leadsSummary.new : undefined },
              { name: "INSTITUIÇÕES E RECEITA", link: "/admin/institutions" },
              { name: "CADASTRAR ESTADOS", link: "/admin/states" },
              { name: "CADASTRAR UNIDADES", link: "/admin/units" },
              { name: "GERENCIAR COORDENADORES", link: "/admin/coordinators" },
            ]
          : []),
      ],
    },
  ];

  // Filtra itens de menu baseado no papel do usuário
  const baseMenuItems = isDoorUser 
    ? allMenuItems.filter(item => item.title === "MAPA")
    : isRecepcao
    ? allMenuItems.filter(item => item.title === "MAPA")
    : isEnfermagem
    ? allMenuItems.filter(item => item.title === "MAPA" || item.title === "MOVIMENTAÇÕES" || item.title === "DOCUMENTOS")
    : isCoordenadorMedico
    ? allMenuItems.map(item => {
        if (item.title === "PAINEL ADMIN") {
          return {
            ...item,
            items: item.items?.filter(sub => sub.name === "DASHBOARD DE GESTÃO"),
          };
        }
        return item;
      })
    : allMenuItems;

  const menuItems = baseMenuItems.filter(item => !(item as { adminOnly?: boolean }).adminOnly || isCoordinator);

  const [pendingNavigation, setPendingNavigation] = useState<string | null>(null);
  const [selectedSection, setSelectedSection] = useState<string | null>(null);
  const [unlockedSections, setUnlockedSections] = useState<string[]>([]);
  const [adminSectionOpen, setAdminSectionOpen] = useState<Record<string, boolean>>({});

  const handleAdminSectionClick = (sectionTitle: string) => {
    // Gestor Master has instant access without password
    if (isGestorMaster) {
      if (!unlockedSections.includes(sectionTitle)) {
        setUnlockedSections(prev => [...prev, sectionTitle]);
      }
      return;
    }
    setSelectedSection(sectionTitle);
    setShowPasswordDialog(true);
  };

  const handlePasswordSubmit = () => {
    // A senha compartilhada do painel foi aposentada; o acesso é pelo papel.
    if (isGestorMaster) {
      // Unlock the section
      if (selectedSection && !unlockedSections.includes(selectedSection)) {
        setUnlockedSections(prev => [...prev, selectedSection]);
      }
      
      setShowPasswordDialog(false);
      setPassword("");
      setSelectedSection(null);
      
      // If there was a pending navigation (from clicking a subitem), navigate to it
      if (pendingNavigation) {
        navigate(pendingNavigation);
        setPendingNavigation(null);
      }
      
      if (isMobile) {
        setOpenMobile(false);
      }
      
      toast.success("Acesso ao Painel Admin liberado");
    } else {
      toast.error("Senha incorreta");
      setPassword("");
    }
  };

  const handleItemClick = (item: string | { name: string; link?: string | null; action?: string; subsections?: any[] }, parentSection?: any) => {
    // Check if parent section requires password (Gestor Master bypasses)
    if (parentSection?.requiresPassword && !isGestorMaster) {
      setPendingNavigation(typeof item === 'string' ? item : (item.link || null));
      setSelectedSection(parentSection.title);
      setShowPasswordDialog(true);
      return;
    }
    // Handle direct string links (like from section.link)
    if (typeof item === 'string') {
      navigate(item);
      if (isMobile) {
        setOpenMobile(false);
      }
      return;
    }
    
    // Handle object items
    if (typeof item === 'object') {
      // Skip if item has subsections (it's a collapsible parent)
      if (item.subsections) {
        return;
      }
      
      if (item.action === 'openHandover' && onOpenHandover) {
        onOpenHandover();
        if (isMobile) {
          setOpenMobile(false);
        }
      } else if (item.action === 'openSepsisProtocol') {
        navigate('/sepsis-protocol');
        if (isMobile) {
          setOpenMobile(false);
        }
      } else if (item.link) {
        navigate(item.link);
        if (isMobile) {
          setOpenMobile(false);
        }
      }
    }
  };

  const sidebarContent = (
    <>
       <SidebarHeader className="border-b border-sidebar-border px-3 py-3 bg-sidebar relative overflow-hidden min-h-[76px] flex justify-center">
        {/* Subtle gradient accent line at top */}
        <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-gold/70 to-transparent" />
        
        <div className="flex items-center justify-between relative">
          <div className="flex items-center justify-center flex-1">
            {!isCollapsed ? (
              <div className="flex flex-col items-center gap-1.5 animate-fade-in w-full">
                {/* Main logo text */}
                <div className="flex items-baseline gap-1.5">
                  <h1 className="text-3xl tracking-tight inline-flex items-baseline font-display">
                    <span className="font-semibold bg-gradient-to-br from-primary via-primary to-primary-glow bg-clip-text text-transparent drop-shadow-sm">
                      {whitelabel.platform.name.slice(0, 5)}
                    </span>
                    <span className="font-light italic text-muted-foreground/80 ml-0.5">
                      {whitelabel.platform.name.slice(5)}
                    </span>
                  </h1>
                  <span className="text-[7px] font-semibold text-gold tracking-widest border border-gold/40 rounded-full px-2 py-0.5 self-start mt-1.5 backdrop-blur-sm">
                    {whitelabel.platform.version}
                  </span>
                </div>
                {/* Decorative divider */}
                <div className="flex items-center gap-2 w-full px-2">
                  <div className="flex-1 h-px bg-gradient-to-r from-transparent via-gold/40 to-transparent" />
                  <div className="h-1 w-1 rounded-full bg-gold/60" />
                  <div className="flex-1 h-px bg-gradient-to-r from-transparent via-gold/40 to-transparent" />
                </div>
                {/* Slogan micro-text */}
                <p className="text-[8px] text-muted-foreground/70 tracking-[0.2em] font-light italic text-center leading-tight px-1 uppercase">
                  {whitelabel.platform.slogan.split('.')[0]}
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-0.5">
                <span className="text-2xl font-display font-semibold bg-gradient-to-br from-primary to-primary-glow bg-clip-text text-transparent tracking-tight leading-none">
                  {whitelabel.platform.name.slice(0, 1)}
                </span>
                <div className="h-0.5 w-3 rounded-full bg-gradient-to-r from-gold/60 to-gold/20" />
              </div>
            )}
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent className="gap-0 py-2">
        {menuItems.map((section, index) => (
          <div key={section.title}>
            {/* Direct link item (without subitems) */}
            {section.link && !section.items && (
              <SidebarGroup className="py-0 my-0">
                <SidebarMenu>
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      onClick={() => handleItemClick(section.link)}
                      className={cn(
                        "transition-all duration-200 hover:bg-accent/80 hover:scale-105",
                        "justify-start px-4 py-3 h-auto",
                        "border-b border-border/50"
                      )}
                    >
                      <section.icon className="h-5 w-5 text-primary transition-all duration-200" />
                      <span className="text-xs font-medium uppercase tracking-wide text-foreground">
                        {section.title}
                      </span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroup>
            )}

            {/* Collapsible section (with subitems) */}
            {section.items && (
            <Collapsible
              defaultOpen={section.title === "MAPA"}
              open={section.requiresPassword 
                ? (isGestorMaster || unlockedSections.includes(section.title)) 
                  ? (adminSectionOpen[section.title] ?? false)
                  : false
                : undefined}
              onOpenChange={(isOpen) => {
                if (section.requiresPassword) {
                  if (!isGestorMaster && !unlockedSections.includes(section.title) && isOpen) {
                    handleAdminSectionClick(section.title);
                  } else {
                    setAdminSectionOpen(prev => ({ ...prev, [section.title]: isOpen }));
                  }
                }
              }}
              className="group/collapsible"
            >
              <SidebarGroup className="py-0 my-0">
                {section.requiresPassword && !isGestorMaster && !unlockedSections.includes(section.title) ? (
                  // Locked: show button that triggers password dialog
                  <SidebarGroupLabel 
                    className={cn(
                      "transition-all duration-200 hover:bg-accent/80 cursor-pointer !opacity-100 !mt-0",
                      isCollapsed ? "justify-center px-2 py-3" : "justify-between px-4 py-3 hover:scale-105",
                      "h-auto border-b border-border/50"
                    )}
                    onClick={() => handleAdminSectionClick(section.title)}
                  >
                    <div className={cn(
                      "flex items-center w-full",
                      isCollapsed ? "justify-center" : "gap-3"
                    )}>
                      <section.icon className={cn(
                        "text-primary transition-all duration-200",
                        isCollapsed ? "h-5 w-5" : "h-5 w-5"
                      )} />
                      {!isCollapsed && (
                        <>
                          <span className="text-xs font-medium uppercase tracking-wide text-foreground flex-1 text-left">
                            {section.title}
                          </span>
                          <LockKeyhole className="h-3 w-3 opacity-60" />
                        </>
                      )}
                    </div>
                  </SidebarGroupLabel>
                ) : (
                  // Unlocked or not password-protected: normal collapsible trigger
                  <CollapsibleTrigger className="w-full">
                    <SidebarGroupLabel 
                      className={cn(
                        "transition-all duration-200 hover:bg-accent/80 cursor-pointer !opacity-100 !mt-0",
                        isCollapsed ? "justify-center px-2 py-3" : "justify-between px-4 py-3 hover:scale-105",
                        "h-auto border-b border-border/50"
                      )}
                    >
                    <div className={cn(
                      "flex items-center w-full",
                      isCollapsed ? "justify-center" : "gap-3"
                    )}>
                      <section.icon className={cn(
                        "text-primary transition-all duration-200",
                        isCollapsed ? "h-5 w-5" : "h-5 w-5"
                      )} />
                      {!isCollapsed && (
                        <>
                          <span className="text-xs font-medium uppercase tracking-wide text-foreground flex-1 text-left">
                            {section.title}
                          </span>
                          <ChevronDown className="h-4 w-4 text-muted-foreground transition-transform duration-200 group-data-[state=open]/collapsible:rotate-180" />
                        </>
                      )}
                    </div>
                  </SidebarGroupLabel>
                </CollapsibleTrigger>
                )}
                <CollapsibleContent className="transition-all duration-300 data-[state=open]:animate-accordion-down data-[state=closed]:animate-accordion-up">
                  <SidebarGroupContent className="px-2">
                    <SidebarMenu>
                      {section.items.map((item, itemIndex) => {
                        const itemName = typeof item === 'string' ? item : item.name;
                        const itemKey = typeof item === 'string' ? item : item.name;
                        const hasSubsections = typeof item === 'object' && 'subsections' in item && item.subsections;
                        
                        // If item has subsections, render as nested collapsible
                        if (hasSubsections) {
                          return (
                            <Collapsible key={itemKey} className="group/nested">
                              <CollapsibleTrigger className="w-full">
                                <SidebarMenuItem>
                                  <SidebarMenuButton
                                    className="group/item hover:bg-accent/80 hover:border-l-2 hover:border-l-primary/50 transition-all duration-200 uppercase text-[11px] rounded-lg hover:shadow-sm cursor-pointer gap-3 mb-1 justify-between"
                                    tooltip={itemName}
                                  >
                                    <div className="flex items-center gap-3 flex-1">
                                      <div className="rounded-full bg-primary/20 transition-all duration-200 group-hover/item:scale-150 flex-shrink-0 h-2 w-2 ml-1" />
                                      <span className="flex-1 text-left font-medium ml-1 animate-fade-in">
                                        {itemName}
                                      </span>
                                    </div>
                                    <ChevronDown className="h-3 w-3 text-muted-foreground transition-transform duration-200 group-data-[state=open]/nested:rotate-180 mr-2" />
                                  </SidebarMenuButton>
                                </SidebarMenuItem>
                              </CollapsibleTrigger>
                              <CollapsibleContent className="transition-all duration-300 data-[state=open]:animate-accordion-down data-[state=closed]:animate-accordion-up">
                                <SidebarMenu className="ml-4 border-l border-border/30 pl-2">
                                  {item.subsections && Array.isArray(item.subsections) && item.subsections.map((subitem: any) => (
                                    <SidebarMenuItem key={subitem.name}>
                                      <SidebarMenuButton
                                        className="group/subitem hover:bg-accent/60 transition-all duration-200 uppercase text-[10px] rounded-lg cursor-pointer gap-2 hover:translate-x-1 mb-1"
                                        tooltip={subitem.name}
                                        onClick={() => handleItemClick(subitem)}
                                      >
                                        <div className="rounded-full bg-primary/10 transition-all duration-200 group-hover/subitem:scale-150 flex-shrink-0 h-1.5 w-1.5" />
                                        <span className="flex-1 text-left font-normal animate-fade-in">
                                          {subitem.name}
                                        </span>
                                      </SidebarMenuButton>
                                    </SidebarMenuItem>
                                  ))}
                                </SidebarMenu>
                              </CollapsibleContent>
                            </Collapsible>
                          );
                        }
                        
                        // Regular item without subsections
                        const itemBadge = typeof item === 'object' && 'badge' in item ? (item as any).badge : undefined;
                        
                        return (
                          <SidebarMenuItem key={itemKey}>
                                     <SidebarMenuButton
                                        className="group/item hover:bg-accent/80 hover:border-l-2 hover:border-l-primary/50 transition-all duration-200 uppercase text-[11px] rounded-lg hover:shadow-sm cursor-pointer gap-3 hover:translate-x-1 mb-1"
                                        tooltip={itemName}
                                        onClick={() => handleItemClick(item, section)}
                                      >
                              <div className="rounded-full bg-primary/20 transition-all duration-200 group-hover/item:scale-150 flex-shrink-0 h-2 w-2 ml-1" />
                              <span className="flex-1 text-left font-medium ml-1 animate-fade-in">
                                {itemName}
                              </span>
                              {itemBadge !== undefined && (
                                <Badge 
                                  variant="destructive" 
                                  className="h-5 min-w-5 px-1.5 text-[10px] font-bold animate-pulse"
                                >
                                  {itemBadge}
                                </Badge>
                              )}
                            </SidebarMenuButton>
                          </SidebarMenuItem>
                        );
                      })}
                    </SidebarMenu>
                  </SidebarGroupContent>
                </CollapsibleContent>
              </SidebarGroup>
            </Collapsible>
            )}
            {index < menuItems.length - 1 && (
              <div className="h-px bg-gradient-to-r from-transparent via-border to-transparent my-3 mx-4" />
            )}
          </div>
        ))}
      </SidebarContent>

      <SidebarFooter className="border-t border-border/50 p-2 bg-muted/30">
        <div className={cn(
          "rounded-xl transition-all duration-200",
          isCollapsed
            ? "flex flex-col items-center gap-1 p-1"
            : "flex items-center gap-3 p-2 bg-card/50"
        )}>
          {!isCollapsed && (
            <>
              <div className="bg-primary/10 rounded-full flex items-center justify-center h-9 w-9 flex-shrink-0">
                <User className="text-primary h-4 w-4" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold truncate">
                  {user?.user_metadata?.username || user?.email?.split('@')[0]}
                </p>
                <p className="text-[10px] text-muted-foreground truncate">
                  {user?.email}
                </p>
              </div>
            </>
          )}
          <div className={cn(
            "flex items-center",
            isCollapsed ? "flex-col gap-1 w-full" : "gap-1"
          )}>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setShowChangeOwnPassword(true)}
              className={cn(
                "hover:bg-primary/10 hover:text-primary transition-all duration-200 flex-shrink-0",
                isCollapsed ? "h-8 w-8" : "h-9 w-9"
              )}
              title="Alterar minha senha"
            >
              <KeyRound className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={signOut}
              className={cn(
                "hover:bg-destructive/10 hover:text-destructive transition-all duration-200 flex-shrink-0",
                isCollapsed ? "h-8 w-8" : "h-9 w-9"
              )}
              title="Sair"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
        <ChangeOwnPasswordDialog
          open={showChangeOwnPassword}
          onOpenChange={setShowChangeOwnPassword}
        />
      </SidebarFooter>
    </>
  );

  if (isMobile) {
    return (
      <Drawer open={openMobile} onOpenChange={setOpenMobile} modal={true}>
        <DrawerContent className="max-h-[85vh]">
          <DrawerHeader className="border-b pb-3 pt-2">
            <DrawerTitle className="text-center text-sm font-semibold uppercase tracking-wide">Menu de Navegação</DrawerTitle>
          </DrawerHeader>
          <div className="overflow-y-auto flex-1 px-2">
            {sidebarContent}
          </div>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <>
      <Sidebar 
        collapsible="icon" 
        className="border-r border-sidebar-border bg-sidebar transition-all duration-300 data-[state=collapsed]:w-[72px]"
      >
        {sidebarContent}
      </Sidebar>

      <AlertDialog open={showPasswordDialog} onOpenChange={setShowPasswordDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Acesso Restrito - Painel Admin</AlertDialogTitle>
            <AlertDialogDescription>
              Digite a senha de coordenador para acessar {selectedSection || "o Painel Admin"}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="py-4">
            <Input
              type="password"
              placeholder="Senha de coordenador"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  handlePasswordSubmit();
                }
              }}
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setPassword("")}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handlePasswordSubmit}>Acessar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
