import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { whitelabel } from "@/config/whitelabel";
import logoPCross from "@/assets/logo-p-cross-light.png";

interface LoadingScreenProps {
  onComplete?: () => void;
  duration?: number;
}

export function LoadingScreen({ onComplete, duration = 1400 }: LoadingScreenProps) {
  const [isVisible, setIsVisible] = useState(true);
  const [progress, setProgress] = useState(0);

  // Se onComplete não é passado, tratamos como "gate" — o ring cicla suavemente
  // e o componente NÃO se auto-esconde: some apenas quando o pai o desmonta.
  const isGate = !onComplete;

  useEffect(() => {
<<<<<<< PASSOMED
    // Smooth progress animation
    const progressInterval = setInterval(() => {
      setProgress(prev => {
        if (prev >= 100) {
          clearInterval(progressInterval);
          return 100;
        }
        return prev + 2;
      });
    }, duration / 60);
=======
    // Gate mode: ring é 100% CSS (indeterminate elegante). Não precisamos animar
    // o progresso por rAF — evita jank e deixa a curva realmente fluida.
    if (isGate) return;

    const start = performance.now();
    let raf = 0;
    const tick = () => {
      const elapsed = performance.now() - start;
      const pct = Math.min(100, (elapsed / duration) * 100);
      setProgress(pct);
      if (pct < 100) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
>>>>>>> HAPMAP

    const timer = setTimeout(() => {
      setIsVisible(false);
      setTimeout(() => {
        onComplete?.();
      }, 300);
    }, duration);

    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
  }, [duration, onComplete, isGate]);

<<<<<<< PASSOMED
=======
  // Circular progress ring math
  const ringSize = 210;
  const stroke = 3.5;
  const radius = (ringSize - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (progress / 100) * circumference;


>>>>>>> HAPMAP
  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-gradient-to-br from-brand-deep via-brand-mid to-brand-bright transition-all duration-400 ${
        isVisible ? "opacity-100 scale-100" : "opacity-0 scale-105 pointer-events-none"
      }`}
    >
      {/* Animated background orbs */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div 
          className="absolute top-1/4 -left-32 w-[500px] h-[500px] bg-white/5 rounded-full blur-3xl"
          style={{ animation: 'pulse 4s ease-in-out infinite' }}
        />
        <div 
          className="absolute bottom-1/4 -right-32 w-[500px] h-[500px] bg-white/5 rounded-full blur-3xl"
          style={{ animation: 'pulse 4s ease-in-out infinite 1s' }}
        />
        <div 
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] bg-white/3 rounded-full blur-3xl"
          style={{ animation: 'pulse 5s ease-in-out infinite 2s' }}
        />
      </div>

      {/* Floating particles */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {[...Array(8)].map((_, i) => (
          <div
            key={i}
            className="absolute bg-white/30 rounded-full"
            style={{
              width: `${4 + Math.random() * 4}px`,
              height: `${4 + Math.random() * 4}px`,
              left: `${10 + Math.random() * 80}%`,
              top: `${10 + Math.random() * 80}%`,
              animation: `float ${5 + Math.random() * 5}s ease-in-out infinite ${Math.random() * 3}s`
            }}
          />
        ))}
      </div>

      {/* Content */}
      <div className="relative z-10 flex flex-col items-center gap-10">
        {/* Logo P + cruz médica */}
        <div
          className="flex justify-center"
          style={{
            animation: 'fadeSlideUp 0.8s ease-out 0s forwards',
            opacity: 0,
          }}
        >
<<<<<<< PASSOMED
          <img
            src={logoPCross}
            alt={`${whitelabel.platform.name} logo`}
            width={176}
            height={176}
            className="h-40 w-40 sm:h-44 sm:w-44 drop-shadow-[0_12px_32px_rgba(201,168,76,0.45)]"
          />
        </div>
=======
          <div className="flex items-center justify-center gap-5">
            {/* Logo losango with progress ring */}
            <div
              className="relative flex items-center justify-center shrink-0"
              style={{
                width: ringSize,
                height: ringSize,
                animation: "logoEntrance 0.9s cubic-bezier(0.22,1,0.36,1) 0.1s both",
              }}
            >
              {/* Progress ring — rotação lenta e majestosa (20s) */}
              <svg
                width={ringSize}
                height={ringSize}
                className="absolute inset-0"
                aria-hidden="true"
                style={{
                  animation: isGate ? "ringSpin 20s linear infinite" : undefined,
                  transformOrigin: "center",
                }}
              >
                <defs>
                  <linearGradient id="ringGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="rgba(255,255,255,0.98)" />
                    <stop offset="60%" stopColor="rgba(255,255,255,0.75)" />
                    <stop offset="100%" stopColor="rgba(255,255,255,0.25)" />
                  </linearGradient>
                  <filter id="ringGlow" x="-30%" y="-30%" width="160%" height="160%">
                    <feGaussianBlur stdDeviation="3.2" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>
                {/* Track */}
                <circle
                  cx={ringSize / 2}
                  cy={ringSize / 2}
                  r={radius}
                  fill="none"
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth={stroke}
                />
                {/* Progress arc */}
                <circle
                  cx={ringSize / 2}
                  cy={ringSize / 2}
                  r={radius}
                  fill="none"
                  stroke="url(#ringGradient)"
                  strokeWidth={stroke}
                  strokeLinecap="round"
                  filter="url(#ringGlow)"
                  style={
                    isGate
                      ? {
                          // Animação única, progressiva e elegante: o traço "respira"
                          // desenhando lentamente ao longo do anel — 7s por ciclo.
                          strokeDasharray: circumference,
                          transform: "rotate(-90deg)",
                          transformOrigin: "center",
                          animation: `ringDraw 7s cubic-bezier(0.65, 0, 0.35, 1) infinite`,
                          // CSS custom prop para o keyframe usar o perímetro exato
                          ["--ring-c" as any]: `${circumference}`,
                        }
                      : {
                          strokeDasharray: circumference,
                          strokeDashoffset: dashOffset,
                          transition: "stroke-dashoffset 600ms cubic-bezier(0.4,0,0.2,1)",
                          transform: "rotate(-90deg)",
                          transformOrigin: "center",
                        }
                  }
                />
              </svg>


              {/* Inner soft glow behind losango */}
              <div
                className="absolute rounded-full pointer-events-none"
                style={{
                  inset: "12%",
                  background:
                    "radial-gradient(circle, rgba(255,255,255,0.25) 0%, rgba(255,255,255,0) 70%)",
                  animation: "haloPulse 4s ease-in-out infinite",
                }}
              />


              {/* Losango */}
              <div
                aria-label="HapMap"
                className="w-[68%] h-[68%] bg-white flex items-center justify-center rounded-[28%]"
                style={{
                  transform: "rotate(42deg)",
                  boxShadow:
                    "0 20px 40px -12px rgba(0,0,0,0.35), inset 0 2px 8px rgba(1,59,166,0.08)",
                }}
              >
                <div
                  className="w-[80%] h-[80%] bg-gradient-to-br from-[#013ba6] via-[#0146bd] to-[#0152d4]"
                  style={{
                    transform: "rotate(-42deg)",
                    WebkitMaskImage: "url(/logo-hm.png)",
                    maskImage: "url(/logo-hm.png)",
                    WebkitMaskRepeat: "no-repeat",
                    maskRepeat: "no-repeat",
                    WebkitMaskPosition: "center",
                    maskPosition: "center",
                    WebkitMaskSize: "contain",
                    maskSize: "contain",
                  }}
                />
              </div>
            </div>
>>>>>>> HAPMAP

        {/* Brand Name - PassoMed 1.0 */}
        <div 
          className="flex flex-col items-center gap-4"
          style={{ 
            animation: 'fadeSlideUp 0.8s ease-out 0.2s forwards',
            opacity: 0
          }}
        >
          <div className="inline-flex items-baseline gap-2">
            <h1 className="text-7xl sm:text-8xl md:text-9xl tracking-tighter inline-flex items-baseline">
              <span className="font-black bg-gradient-to-br from-white via-white to-white/70 bg-clip-text text-transparent drop-shadow-lg">
                {whitelabel.platform.name.slice(0, 5)}
              </span>
              <span className="font-light text-white/80 -ml-0.5">
                {whitelabel.platform.name.slice(5)}
              </span>
            </h1>
            <span className="text-[10px] font-medium text-white/40 tracking-wider border border-white/20 rounded-full px-2 py-0.5 self-start mt-2">
              {whitelabel.platform.version}
            </span>
          </div>
          
          {/* Elegant divider */}
          <div className="flex items-center justify-center gap-3">
            <div className="h-px w-12 bg-gradient-to-r from-transparent to-white/40" />
            <Sparkles className="h-3 w-3 text-white/50" />
            <div className="h-px w-12 bg-gradient-to-l from-transparent to-white/40" />
          </div>
          
          {/* Slogan */}
          <p className="text-white/50 text-sm sm:text-base font-light tracking-wide italic text-center px-4">
            {whitelabel.platform.slogan}
          </p>
        </div>

        {/* Loading Progress */}
        <div 
          className="flex flex-col items-center gap-4 w-64"
          style={{ 
            animation: 'fadeSlideUp 0.8s ease-out 0.4s forwards',
            opacity: 0
          }}
        >
<<<<<<< PASSOMED
          {/* Progress bar */}
          <div className="w-full h-1 bg-white/10 rounded-full overflow-hidden">
            <div 
              className="h-full bg-gradient-to-r from-white/60 via-white to-white/60 rounded-full transition-all duration-100 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>
          
          {/* Loading text */}
          <p className="text-xs text-white/40 font-light tracking-widest uppercase">
            {whitelabel.platform.loadingText}
          </p>
        </div>
=======
          {isGate
            ? whitelabel.platform.loadingText
            : `${whitelabel.platform.loadingText} · ${Math.round(progress)}%`}
        </p>

      </div>
>>>>>>> HAPMAP

        {/* Developer Badge */}
        <div 
          className="mt-6"
          style={{ 
            animation: 'fadeSlideUp 0.8s ease-out 0.6s forwards',
            opacity: 0
          }}
        >
          <div className="flex flex-col items-center gap-2">
            <p className="text-[10px] text-white/30 uppercase tracking-widest">{whitelabel.credits.developerLabel}</p>
            <div className="bg-white/5 backdrop-blur-sm border border-white/10 rounded-lg px-4 py-2">
              <p className="text-sm font-semibold text-white/70 tracking-wide">
                {whitelabel.credits.developerName}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Custom keyframes */}
      <style>{`
        @keyframes fadeSlideUp {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        
        @keyframes float {
          0%, 100% {
            transform: translateY(0) translateX(0);
          }
          25% {
            transform: translateY(-15px) translateX(5px);
          }
          50% {
            transform: translateY(-5px) translateX(-5px);
          }
          75% {
            transform: translateY(-20px) translateX(3px);
          }
        }
        
        @keyframes pulse {
          0%, 100% {
            opacity: 0.5;
            transform: scale(1);
          }
          50% {
            opacity: 0.8;
            transform: scale(1.05);
          }
        }
        @keyframes ringSpin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes haloPulse {
          0%, 100% { opacity: 0.55; transform: scale(1); }
          50% { opacity: 0.9; transform: scale(1.06); }
        }
        /* Animação única e progressiva do anel: um traço luminoso que se
           desenha lentamente, respira e desliza — sensação de "carregando com calma" */
        @keyframes ringDraw {
          0% {
            stroke-dasharray: 1px var(--ring-c);
            stroke-dashoffset: 0;
          }
          50% {
            stroke-dasharray: calc(var(--ring-c) * 0.55) var(--ring-c);
            stroke-dashoffset: calc(var(--ring-c) * -0.18);
          }
          100% {
            stroke-dasharray: 1px var(--ring-c);
            stroke-dashoffset: calc(var(--ring-c) * -1);
          }
        }

      `}</style>
    </div>
  );
}
