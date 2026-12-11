import { useEffect, useState } from "react";
import { getActiveBranding, PLATFORM_IDENTITY } from "@/config/whitelabel";
import logoPCross from "@/assets/logo-p-cross-light.png";

interface LoadingScreenProps {
  onComplete?: () => void;
  duration?: number;
}

/**
 * Tela de carregamento com a identidade do PassoMed: azul-marinho, dourado e branco, o "P" com a
 * cruz e o nome na mesma fonte da página institucional. Sem partículas, sem selo de versão.
 * É sempre a marca da plataforma: o nome de produto e o slogan que a instituição usa por dentro
 * (ex.: "HapMap") não entram aqui; da instituição aparece só o nome dela, em uma linha discreta.
 */
export function LoadingScreen({ onComplete, duration = 2500 }: LoadingScreenProps) {
  const [isVisible, setIsVisible] = useState(true);
  const [started, setStarted] = useState(false);
  const institutionName = getActiveBranding()?.display_name?.trim() || null;

  useEffect(() => {
    // A linha dourada percorre o tempo de espera em uma única transição.
    const frame = requestAnimationFrame(() => setStarted(true));
    const timer = setTimeout(() => {
      setIsVisible(false);
      setTimeout(() => onComplete?.(), 400);
    }, duration);
    return () => { cancelAnimationFrame(frame); clearTimeout(timer); };
  }, [duration, onComplete]);

  return (
    <div
      role="status"
      aria-label={`${PLATFORM_IDENTITY.name}: ${PLATFORM_IDENTITY.loadingText.toLowerCase()}`}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-[#0c2244] font-landing-sans text-white transition-opacity duration-500 ${
        isVisible ? "opacity-100" : "pointer-events-none opacity-0"
      }`}
    >
      <div aria-hidden className="pointer-events-none absolute -right-40 -top-40 h-[34rem] w-[34rem] rounded-full bg-[#d9b84a]/15 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-48 -left-32 h-[30rem] w-[30rem] rounded-full bg-[#3b6fc4]/20 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#d9b84a]/60 to-transparent" />

      <div className="relative flex flex-col items-center px-6 text-center animate-in fade-in slide-in-from-bottom-3 duration-700">
        <img src={logoPCross} alt="" width={112} height={112} className="h-24 w-auto sm:h-28" />
        <h1 className="mt-6 font-landing-display text-5xl tracking-tight sm:text-6xl">{PLATFORM_IDENTITY.name}</h1>
        <p className="mt-3 max-w-xs text-sm leading-relaxed text-white/60">{PLATFORM_IDENTITY.slogan}</p>
        {institutionName && <p className="mt-5 max-w-sm text-xs font-medium uppercase tracking-[0.2em] text-white/80">{institutionName}</p>}

        <div className="mt-10 h-px w-56 overflow-hidden rounded-full bg-white/15">
          <div
            className="h-full origin-left rounded-full bg-[#d9b84a] ease-out"
            style={{ transform: `scaleX(${started ? 1 : 0})`, transitionProperty: "transform", transitionDuration: `${duration}ms` }}
          />
        </div>
        <p className="mt-4 text-[0.65rem] font-semibold uppercase tracking-[0.32em] text-[#e7cf7e]">{PLATFORM_IDENTITY.loadingText}</p>
      </div>

      <p className="absolute bottom-7 text-[0.65rem] uppercase tracking-[0.24em] text-white/35">De médico para médicos · Grupo MedNeeds</p>
    </div>
  );
}
