import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * Símbolo "hm" em vetor: fica nítido em qualquer tamanho e densidade de tela.
 * Substitui o uso de /logo-hm.png como máscara, que serrilhava quando reduzido.
 */
export function HmGlyph({ className, tone = "current", title = "HapMap" }: {
  className?: string;
  /** current = cor do texto; brand = degradê da cor primária do tema; royal = azul fixo da marca. */
  tone?: "current" | "brand" | "royal";
  title?: string;
}) {
  const id = useId();
  const stroke = tone === "current" ? "currentColor" : `url(#${id})`;
  return (
    <svg viewBox="211 220 629 524" role="img" aria-label={title} className={cn("block shrink-0", className)} fill="none" stroke={stroke} strokeWidth={34} strokeLinecap="round" strokeLinejoin="round">
      {tone !== "current" && (
        <defs>
          <linearGradient id={id} x1="211" y1="220" x2="840" y2="744" gradientUnits="userSpaceOnUse">
            {tone === "brand" ? (
              <>
                <stop offset="0" stopColor="hsl(var(--primary))" />
                <stop offset="1" stopColor="hsl(var(--primary) / 0.78)" />
              </>
            ) : (
              <>
                <stop offset="0" stopColor="#013ba6" />
                <stop offset="1" stopColor="#0152d4" />
              </>
            )}
          </linearGradient>
        </defs>
      )}
      <path d="M245 254V710M245 540A95 95 0 0 1 435 540V648A41 41 0 0 0 517 648V520A71.5 72 0 0 1 660 520V574M660 521A73 73 0 0 1 806 521V710" />
    </svg>
  );
}

/** Marca de registro e versão, no canto superior direito da marca. */
export function BrandMarks({ version, className, onDark = false }: { version: string; className?: string; onDark?: boolean }) {
  return (
    <span className={cn("inline-flex select-none items-start gap-1 leading-none", className)}>
      <span aria-label="marca registrada" className={cn("text-[0.95em] font-medium", onDark ? "text-white/70" : "text-muted-foreground")}>®</span>
      <span className={cn("rounded-full border px-[0.5em] py-[0.18em] text-[0.8em] font-semibold tracking-[0.08em] tabular-nums", onDark ? "border-white/30 bg-white/10 text-white/80 backdrop-blur-sm" : "border-primary/30 bg-primary/10 text-primary")}>{version}</span>
    </span>
  );
}

/**
 * Losango de vidro que abriga o símbolo sobre o fundo azul (login e carregamento):
 * quase transparente, com borda de luz, um eco externo para dar profundidade e brilho que atravessa.
 * `className` define o lado do losango (ex.: "h-16 w-16"); a peça ocupa ~1,4x isso na diagonal.
 */
export function HmGlassTile({ className }: { className?: string }) {
  return (
    <div className={cn("hm-diamond relative shrink-0", className)}>
      <span aria-hidden className="hm-diamond-echo" />
      <span aria-hidden className="hm-diamond-glass" />
      <span className="absolute inset-0 flex items-center justify-center" style={{ transform: "rotate(-45deg)" }}>
        <HmGlyph className="w-[70%] text-white drop-shadow-[0_2px_12px_rgba(0,20,80,0.45)]" />
      </span>
    </div>
  );
}
