import { useState } from "react";
import { useLocation } from "react-router-dom";
import { LogOut, RotateCcw, Sparkles } from "lucide-react";
import { exitDemo, isDemoMode, resetDemo } from "./demoMode";

/** Faixa fixa da demonstração: deixa claro que os dados são fictícios e oferece restaurar ou sair. */
export function DemoModeBar() {
  const { pathname } = useLocation();
  const [confirming, setConfirming] = useState(false);
  if (!isDemoMode() || pathname === "/landing") return null;
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-0 z-[70] flex justify-center px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] print:hidden">
      <div className="pointer-events-auto flex items-center gap-1 rounded-full border border-[#d9b84a]/50 bg-[#0c2244]/90 py-1 pl-3 pr-1 text-[11px] text-white shadow-lg backdrop-blur-xl">
        <Sparkles className="h-3.5 w-3.5 text-[#e7cf7e]" aria-hidden />
        <span className="font-semibold">Demonstração</span>
        <span className="hidden text-white/60 sm:inline">· Hospital Modelo · dados fictícios</span>
        {confirming ? (
          <>
            <span className="ml-2 text-white/80">Voltar ao início?</span>
            <button type="button" onClick={resetDemo} className="ml-1 rounded-full bg-white/15 px-2.5 py-1 font-semibold hover:bg-white/25">Sim</button>
            <button type="button" onClick={() => setConfirming(false)} className="rounded-full px-2.5 py-1 text-white/70 hover:bg-white/10">Não</button>
          </>
        ) : (
          <button type="button" onClick={() => setConfirming(true)} className="ml-2 inline-flex items-center gap-1 rounded-full px-2.5 py-1 hover:bg-white/10" title="Apaga o que foi mexido e volta os pacientes de exemplo">
            <RotateCcw className="h-3 w-3" /> Restaurar
          </button>
        )}
        <button type="button" onClick={() => exitDemo()} className="inline-flex items-center gap-1 rounded-full bg-[#d9b84a] px-3 py-1 font-semibold text-[#0c2244] hover:bg-[#e7cf7e]">
          <LogOut className="h-3 w-3" /> Sair
        </button>
      </div>
    </div>
  );
}

/** passomed.com.br/demo: abre a demonstração nesta aba (ou volta ao mapa, se já estiver nela). */
export function DemoEntry() {
  if (typeof window !== "undefined") {
    const target = new URLSearchParams(window.location.search).get("setor") === "uti" ? "UTI" : "URGÊNCIA E EMERGÊNCIA ADULTO";
    if (isDemoMode()) window.location.replace((import.meta.env.BASE_URL || "/").replace(/\/?$/, "/"));
    else void import("./demoMode").then((m) => m.enterDemo(target));
  }
  return null;
}
