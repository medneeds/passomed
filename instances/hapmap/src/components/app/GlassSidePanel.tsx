import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

const WIDTH = {
  md: "w-[min(28rem,96vw)]",
  lg: "w-[min(36rem,96vw)]",
  xl: "w-[min(48rem,96vw)]",
} as const;

/** O reflexo das superfícies segue o cursor também dentro do painel (ele abre fora do `main`). */
function followPointer(event: React.PointerEvent<HTMLElement>) {
  if (event.pointerType === "touch") return;
  const surface = (event.target as Element | null)?.closest?.<HTMLElement>(".app-glass-surface");
  if (!surface) return;
  const b = surface.getBoundingClientRect();
  if (!b.width || !b.height) return;
  surface.style.setProperty("--app-glass-x", `${((event.clientX - b.left) / b.width) * 100}%`);
  surface.style.setProperty("--app-glass-y", `${((event.clientY - b.top) / b.height) * 100}%`);
}

/**
 * Painel lateral padrão dos recursos (checklist, anotações, códigos, envios): entra da direita
 * para a esquerda, sem tirar o usuário da tela em que está, com a identidade espelhada.
 */
export function GlassSidePanel({ open, onOpenChange, icon: Icon, title, description, width = "md", footer, children, bodyClassName }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  icon?: LucideIcon;
  title: string;
  description?: ReactNode;
  width?: keyof typeof WIDTH;
  footer?: ReactNode;
  children: ReactNode;
  bodyClassName?: string;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        onPointerMove={followPointer}
        className={cn("side-flow app-glass-scope flex flex-col gap-0 border-l border-border/60 p-0 shadow-2xl sm:max-w-none", WIDTH[width])}
      >
        <SheetHeader className="space-y-1 border-b border-border/50 px-5 py-4 text-left">
          <SheetTitle className="flex items-center gap-2 text-base">
            {Icon && <Icon className="h-4 w-4 text-primary" />}
            {title}
          </SheetTitle>
          {description && <SheetDescription className="text-xs">{description}</SheetDescription>}
        </SheetHeader>
        <div className={cn("notes-scroll flex min-h-0 flex-1 flex-col overflow-y-auto px-5 py-4", bodyClassName)}>{children}</div>
        {footer && <div className="flex items-center justify-between gap-3 border-t border-border/50 px-5 py-3">{footer}</div>}
      </SheetContent>
    </Sheet>
  );
}
