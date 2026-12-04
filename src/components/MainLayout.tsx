import { ReactNode, useEffect, useRef, useState } from "react";
import { whitelabel } from "@/config/whitelabel";
import { SidebarProvider } from "@/components/ui/sidebar";
import { AppTopNav } from "@/components/AppTopNav";
import { useUserPresence } from "@/hooks/useUserPresence";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import { KeyboardShortcutsDialog } from "@/components/KeyboardShortcutsDialog";
import { GlobalSearchDialog } from "@/components/GlobalSearchDialog";
import { PageTransition } from "@/components/PageTransition";
import { useLocation } from "react-router-dom";

<<<<<<< PASSOMED
=======
// Telas que já têm sua própria barra superior.
const ROUTES_WITH_OWN_HEADER = new Set(["/", "/documents", "/movements"]);

// Título curto mostrado na barra superior do celular nas demais telas.
const MOBILE_BAR_TITLES: Array<[string, string]> = [
  ["/repositorio", "REPOSITÓRIO"],
  ["/documents/", "DOCUMENTOS"],
  ["/dashboard", "DASHBOARD"],
  ["/user-management", "USUÁRIOS"],
  ["/audit-logs", "AUDITORIA"],
  ["/privacy", "PRIVACIDADE"],
  ["/admin/states", "ESTADOS"],
  ["/admin/units", "UNIDADES"],
  ["/admin/beds", "LEITOS"],
  ["/admin/coordinators", "COORDENADORES"],
  ["/admin/sepsis-protocols", "PROTOCOLOS SEPSE"],
  ["/admin/stroke-protocols", "PROTOCOLOS AVC"],
  ["/admin/chest-pain-protocols", "DOR TORÁCICA"],
  ["/handovers", "PASSAGEM DE PLANTÃO"],
  ["/sepsis-protocol", "PROTOCOLO SEPSE"],
  ["/dhd", "DHD"],
];

>>>>>>> HAPMAP
interface MainLayoutProps {
  children: ReactNode;
  onOpenHandover?: () => void;
}

export function MainLayout({ children, onOpenHandover }: MainLayoutProps) {
  useUserPresence();
  const { pathname } = useLocation();
  const needsMobileBar = !ROUTES_WITH_OWN_HEADER.has(pathname);
  const mobileBarTitle = MOBILE_BAR_TITLES.find(([prefix]) => pathname.startsWith(prefix))?.[1] ?? "";
  const [showShortcuts, setShowShortcuts] = useState(false);
  const activeGlassSurface = useRef<HTMLElement | null>(null);

  const handleGlassPointerMove = (event: React.PointerEvent<HTMLElement>) => {
    if (event.pointerType === "touch") return;
    const target = event.target instanceof Element ? event.target : null;
    const surface = target?.closest<HTMLElement>(
      ".app-glass-surface, .app-glass-header, .app-glass-scope .rounded-lg.border.bg-card, .app-glass-scope .rounded-xl.border.bg-card",
    );

    if (activeGlassSurface.current !== surface) {
      activeGlassSurface.current?.style.removeProperty("--app-glass-x");
      activeGlassSurface.current?.style.removeProperty("--app-glass-y");
      activeGlassSurface.current = surface ?? null;
    }
    if (!surface) return;

    const bounds = surface.getBoundingClientRect();
    surface.style.setProperty("--app-glass-x", `${((event.clientX - bounds.left) / bounds.width) * 100}%`);
    surface.style.setProperty("--app-glass-y", `${((event.clientY - bounds.top) / bounds.height) * 100}%`);
  };

  const resetGlassPointer = () => {
    activeGlassSurface.current?.style.removeProperty("--app-glass-x");
    activeGlassSurface.current?.style.removeProperty("--app-glass-y");
    activeGlassSurface.current = null;
  };

  // Reflexo suave dos botões acompanhando o cursor (global, herda a cor do setor)
  useEffect(() => {
    let active: HTMLElement | null = null;

    const clear = () => {
      active?.style.removeProperty("--btn-glass-x");
      active?.style.removeProperty("--btn-glass-y");
      active = null;
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const target = event.target instanceof Element ? event.target : null;
      const bar = target?.closest<HTMLElement>(".clinical-glass-bar") ?? null;
      if (bar) {
        const b = bar.getBoundingClientRect();
        if (b.width && b.height) {
          bar.style.setProperty("--clinical-glass-x", `${((event.clientX - b.left) / b.width) * 100}%`);
          bar.style.setProperty("--clinical-glass-y", `${((event.clientY - b.top) / b.height) * 100}%`);
        }
      }
      const button = target?.closest<HTMLElement>("button") ?? null;
      if (button !== active) clear();
      if (!button) return;
      active = button;
      const bounds = button.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      button.style.setProperty("--btn-glass-x", `${((event.clientX - bounds.left) / bounds.width) * 100}%`);
      button.style.setProperty("--btn-glass-y", `${((event.clientY - bounds.top) / bounds.height) * 100}%`);
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onMove);
      clear();
    };
  }, []);

  useKeyboardShortcuts({
    onShowHelp: () => setShowShortcuts(true),
  });

  return (
    <SidebarProvider defaultOpen={false}>
      <div className="min-h-screen flex w-full bg-background relative">
<<<<<<< PASSOMED
        <AppSidebar onOpenHandover={onOpenHandover} />
        <div className="flex-1 flex flex-col w-full">
          <main className="flex-1 overflow-auto">
=======
        <AppTopNav />
        
        <div className="flex-1 flex flex-col w-full min-w-0">
          {needsMobileBar && (
            <header className="app-glass-header md:hidden border-b border-sidebar-border text-sidebar-foreground flex items-center justify-center px-14 print:hidden">
              <span className="text-sm font-bold tracking-tight uppercase truncate">{mobileBarTitle}</span>
            </header>
          )}
          <main
            className="flex-1 md:overflow-auto"
            onPointerMove={handleGlassPointerMove}
            onPointerLeave={resetGlassPointer}
          >
>>>>>>> HAPMAP
            <PageTransition>
              {children}
            </PageTransition>
          </main>
          
          <footer className="px-4 pb-3 pt-1 text-right md:p-0 md:fixed md:bottom-2 md:right-4 z-50 pointer-events-none print:hidden">
            <p className="text-[10px] text-muted-foreground/40 italic">
              {whitelabel.credits.footerText}
            </p>
          </footer>
        </div>
      </div>

      <GlobalSearchDialog />
      <KeyboardShortcutsDialog open={showShortcuts} onOpenChange={setShowShortcuts} />
      
    </SidebarProvider>
  );
}
