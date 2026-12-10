import { forwardRef, type ButtonHTMLAttributes, type HTMLAttributes, type InputHTMLAttributes, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Padrão de barra de ferramentas das páginas (repositório, escalas e próximos ambientes):
 * as mesmas superfícies espelhadas do mapa, com o reflexo que acompanha o cursor. Use estas
 * peças em vez de botões e campos soltos, para todo ambiente novo nascer com a mesma cara.
 * Precisam estar dentro de um contêiner `app-glass-scope`.
 */

// Superfície espelhada: `app-glass-surface` liga o vidro e o reflexo do cursor (ver index.css).
// Os filhos diretos viram `position: relative`; por isso nada aqui usa ícone em `absolute`.
const SURFACE = "app-glass-surface overflow-hidden rounded-xl border border-border/60 transition-[border-color,box-shadow,transform] duration-200";
const SURFACE_LIVE = "hover:border-primary/40 hover:shadow-md focus-within:border-primary/55 focus-within:shadow-md";

/** Painel espelhado (lista de pastas, blocos de conteúdo). */
export const GlassPanel = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn(SURFACE, className)} {...props} />
));
GlassPanel.displayName = "GlassPanel";

/** Campo de busca ou filtro, com ícone à esquerda. */
export const GlassField = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { icon?: LucideIcon; wrapperClassName?: string }>(
  ({ icon: Icon, className, wrapperClassName, ...props }, ref) => (
    <label className={cn(SURFACE, SURFACE_LIVE, "flex h-10 cursor-text items-center gap-2 px-3", wrapperClassName)}>
      {Icon && <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />}
      <input ref={ref} className={cn("h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground/70", className)} {...props} />
    </label>
  ),
);
GlassField.displayName = "GlassField";

/** Botão de ação. `primary` é a ação principal da página, no vidro tingido pela cor do setor. */
export const GlassAction = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { primary?: boolean; icon?: LucideIcon }>(
  ({ primary, icon: Icon, className, children, type = "button", ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cn(
        "inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border px-4 text-sm font-semibold shadow-sm backdrop-blur-md transition-[background-color,border-color,box-shadow,transform,color] duration-200",
        "hover:-translate-y-px hover:shadow-md active:translate-y-0 active:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:pointer-events-none disabled:opacity-50",
        primary
          ? "border-primary/35 bg-primary/10 text-primary hover:border-primary/60 hover:bg-primary/[0.16]"
          : "border-border/60 bg-card/70 text-foreground hover:border-primary/40",
        className,
      )}
      {...props}
    >
      {Icon && <Icon className="h-4 w-4 shrink-0" />}
      {children}
    </button>
  ),
);
GlassAction.displayName = "GlassAction";

/** Grupo de opções em que uma fica ativa (abrangência, período, modo de visão). */
export function GlassSegmented<T extends string>({ options, value, onChange, icon: Icon, label, className }: {
  options: readonly (readonly [T, ReactNode])[];
  value: T;
  onChange: (value: T) => void;
  icon?: LucideIcon;
  /** Nome do grupo para leitores de tela. */
  label: string;
  className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={cn(SURFACE, "flex h-10 items-center gap-0.5 p-1", className)}>
      {Icon && <Icon className="ml-1.5 mr-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />}
      {options.map(([key, text]) => (
        <button
          key={key}
          type="button"
          onClick={() => onChange(key)}
          aria-pressed={value === key}
          className={cn(
            "h-8 whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold transition-[background-color,color,box-shadow] duration-200",
            value === key
              ? "bg-background text-primary shadow-sm ring-1 ring-primary/25"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {text}
        </button>
      ))}
    </div>
  );
}
