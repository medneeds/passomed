import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * Coluna que acompanha a rolagem em telas largas (a equipe ao lado da grade). É presa à janela
 * por posição fixa, porque o `main` do app tem rolagem própria e anula o `sticky`.
 */
export function FloatingRail({ children, className }: { children: ReactNode; className?: string }) {
  const holder = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ left: number; width: number; top: number } | null>(null);
  useEffect(() => {
    const update = () => {
      const el = holder.current;
      if (!el || window.innerWidth < 1024) { setBox(null); return; }
      const r = el.getBoundingClientRect();
      setBox((prev) => { const next = { left: Math.round(r.left), width: Math.round(r.width), top: Math.max(16, Math.round(r.top)) }; return prev && prev.left === next.left && prev.width === next.width && prev.top === next.top ? prev : next; });
    };
    update();
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    document.addEventListener("transitionend", update);
    const observer = new ResizeObserver(update);
    if (holder.current?.parentElement) observer.observe(holder.current.parentElement);
    return () => { window.removeEventListener("scroll", update, true); window.removeEventListener("resize", update); document.removeEventListener("transitionend", update); observer.disconnect(); };
  }, []);
  return (
    <div ref={holder} className={className}>
      {box ? createPortal(
        <div data-floating-rail className="app-glass-scope notes-scroll fixed z-30 space-y-3 overflow-y-auto pb-1 pr-0.5 print:hidden" style={{ left: box.left, width: box.width, top: box.top, maxHeight: `calc(100vh - ${box.top + 16}px)` }}>{children}</div>,
        document.body,
      ) : <div className="space-y-3">{children}</div>}
    </div>
  );
}
