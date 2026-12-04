import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Building2, CalendarCheck, ChevronRight, KeyRound, Loader2, Search, ShieldCheck } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import logoLight from "@/assets/logo-p-cross-light.png";
import type { UnitEntry } from "@/config/units";
import { findUnit, searchUnits, unitLoginUrl, unlockUnit, verifyUnitCode } from "@/lib/unitAccess";
import { remember } from "@/lib/institutionSlug";

const HOME_HREF = import.meta.env.BASE_URL;
const DEMO_HREF = `${import.meta.env.BASE_URL}#cadastro`;
const MAX_ATTEMPTS = 5;
const LOCK_SECONDS = 30;

const glass =
  "border border-white/15 bg-white/[0.07] backdrop-blur-xl shadow-[inset_0_1px_0_0_rgba(255,255,255,0.18),0_24px_60px_-24px_rgba(4,14,32,0.7)]";

function Monogram({ unit }: { unit: UnitEntry }) {
  const letters = (unit.product || unit.name)
    .split(/\s+/)
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#d9b84a]/40 bg-[#d9b84a]/10 font-landing-display text-base text-[#e7cf7e]">
      {letters}
    </span>
  );
}

function UnitLabel({ unit }: { unit: UnitEntry }) {
  return (
    <span className="min-w-0 flex-1 text-left">
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="truncate text-[0.95rem] font-medium text-white">{unit.product && unit.product !== "PassoMed" ? unit.product : unit.name}</span>
        {unit.tag && (
          <span className="rounded-full border border-white/20 px-2 py-0.5 text-[0.6rem] font-medium uppercase tracking-[0.14em] text-white/70">
            {unit.tag}
          </span>
        )}
      </span>
      <span className="mt-0.5 block truncate text-xs text-white/55">
        {[unit.product && unit.product !== "PassoMed" ? unit.name : null, unit.location].filter(Boolean).join(" · ") || "PassoMed"}
      </span>
    </span>
  );
}

export default function UnitSelectPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<UnitEntry | null>(() => findUnit(searchParams.get("unidade")));
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [lockedFor, setLockedFor] = useState(0);
  const searchRef = useRef<HTMLInputElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);

  const results = useMemo(() => searchUnits(query), [query]);
  const typedEnough = query.trim().length >= 2;

  // Esta tela é da plataforma: esquece a marca da última unidade visitada.
  useEffect(() => {
    remember(null);
    const previous = document.title;
    document.title = "Selecione sua unidade · PassoMed";
    return () => {
      document.title = previous;
    };
  }, []);

  useEffect(() => {
    (selected ? codeRef : searchRef).current?.focus();
  }, [selected]);

  useEffect(() => {
    if (lockedFor <= 0) return;
    const timer = window.setTimeout(() => setLockedFor((seconds) => seconds - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [lockedFor]);

  const choose = (unit: UnitEntry | null) => {
    setSelected(unit);
    setCode("");
    setError(null);
    setAttempts(0);
    setSearchParams(unit ? { unidade: unit.slug } : {}, { replace: true });
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selected || checking || lockedFor > 0) return;
    setChecking(true);
    const ok = await verifyUnitCode(selected, code).catch(() => false);
    if (ok) {
      unlockUnit(selected.slug);
      window.location.assign(unitLoginUrl(selected));
      return;
    }
    setChecking(false);
    const next = attempts + 1;
    setAttempts(next);
    if (next >= MAX_ATTEMPTS) {
      setAttempts(0);
      setLockedFor(LOCK_SECONDS);
      setError(null);
    } else {
      setError("Código não confere. Confira com a coordenação da sua unidade.");
    }
    setCode("");
    codeRef.current?.focus();
  };

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-[#0c2244] font-landing-sans text-white">
      {/* fundo: azul-marinho com um brilho dourado discreto */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(120%_80%_at_50%_-10%,#1b4788_0%,#13315e_38%,#0a1c39_100%)]" />
        <div className="absolute left-1/2 top-[-18rem] h-[36rem] w-[36rem] -translate-x-1/2 rounded-full bg-[#d9b84a]/10 blur-[120px]" />
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#d9b84a]/50 to-transparent" />
      </div>

      <header className="relative z-10 mx-auto flex w-full max-w-5xl items-center justify-between px-5 py-5 sm:px-8">
        <a href={HOME_HREF} className="flex items-center gap-2.5" aria-label="PassoMed — página inicial">
          <img src={logoLight} alt="" className="h-8 w-auto" />
          <span className="font-landing-display text-xl tracking-tight">PassoMed</span>
        </a>
        <a href={HOME_HREF} className="inline-flex items-center gap-1.5 text-xs text-white/60 transition-colors hover:text-white">
          <ArrowLeft className="h-3.5 w-3.5" />
          Voltar ao site
        </a>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-5 pb-16 pt-6 sm:px-8">
        {!selected ? (
          <section aria-labelledby="unit-title" className="animate-in fade-in slide-in-from-bottom-2 duration-500">
            <p className="text-center text-[0.65rem] font-semibold uppercase tracking-[0.28em] text-[#d9b84a]">Acesso à plataforma</p>
            <h1 id="unit-title" className="mt-4 text-center font-landing-display text-[2.1rem] leading-[1.1] tracking-tight sm:text-5xl">
              Selecione sua unidade
            </h1>
            <p className="mx-auto mt-4 max-w-sm text-center text-sm leading-relaxed text-white/60">
              Busque pelo nome do hospital ou da plataforma da sua instituição.
            </p>

            <div className={`autofill-wrap mt-9 flex items-center gap-3 rounded-2xl px-4 transition-colors focus-within:border-[#d9b84a]/60 ${glass}`}>
              <Search className="h-5 w-5 shrink-0 text-white/50" aria-hidden />
              <input
                ref={searchRef}
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Nome da unidade"
                aria-label="Buscar unidade"
                autoComplete="off"
                spellCheck={false}
                className="h-14 w-full bg-transparent text-base text-white placeholder:text-white/40 focus:outline-none [&::-webkit-search-cancel-button]:hidden autofill-navy"
              />
            </div>

            <div className="mt-3 min-h-[5.5rem]" aria-live="polite">
              {results.length > 0 && (
                <ul className={`overflow-hidden rounded-2xl ${glass}`}>
                  {results.map((unit) => (
                    <li key={unit.slug} className="border-b border-white/10 last:border-b-0">
                      <button
                        type="button"
                        onClick={() => choose(unit)}
                        className="flex w-full items-center gap-3.5 px-4 py-3.5 transition-colors hover:bg-white/[0.06] focus-visible:bg-white/[0.08] focus-visible:outline-none"
                      >
                        <Monogram unit={unit} />
                        <UnitLabel unit={unit} />
                        <ChevronRight className="h-4 w-4 shrink-0 text-white/40" aria-hidden />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {typedEnough && results.length === 0 && (
                <div className={`rounded-2xl px-5 py-5 text-center ${glass}`}>
                  <Building2 className="mx-auto h-5 w-5 text-white/50" aria-hidden />
                  <p className="mt-2 text-sm text-white">Não encontramos essa unidade.</p>
                  <p className="mt-1 text-xs text-white/55">Ela pode ainda não usar o PassoMed.</p>
                </div>
              )}
            </div>

            <div className="mt-8 flex flex-col items-center gap-3 border-t border-white/10 pt-8">
              <p className="text-sm text-white/60">Sua unidade ainda não usa o PassoMed?</p>
              <a
                href={DEMO_HREF}
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#d9b84a]/60 px-5 text-sm font-medium text-[#f0dc97] transition-colors hover:bg-[#d9b84a] hover:text-[#0c2244]"
              >
                <CalendarCheck className="h-4 w-4" />
                Agendar demonstração
              </a>
            </div>
          </section>
        ) : (
          <section aria-labelledby="code-title" className="animate-in fade-in slide-in-from-bottom-2 duration-500">
            <p className="text-center text-[0.65rem] font-semibold uppercase tracking-[0.28em] text-[#d9b84a]">Unidade selecionada</p>
            <h1 id="code-title" className="mt-4 text-center font-landing-display text-[2.1rem] leading-[1.1] tracking-tight sm:text-5xl">
              Código da unidade
            </h1>
            <p className="mx-auto mt-4 max-w-sm text-center text-sm leading-relaxed text-white/60">
              Informe o código de acesso fornecido pela coordenação. Em seguida você entra com seu usuário e senha.
            </p>

            <form onSubmit={submit} className={`mt-9 rounded-2xl p-5 sm:p-6 ${glass}`}>
              <div className="flex items-center gap-3.5">
                <Monogram unit={selected} />
                <UnitLabel unit={selected} />
                <button
                  type="button"
                  onClick={() => choose(null)}
                  className="shrink-0 rounded-full px-2 py-1 text-xs text-white/60 underline decoration-white/30 underline-offset-4 transition-colors hover:text-white"
                >
                  Trocar
                </button>
              </div>

              <label htmlFor="unit-code" className="mt-6 block text-[0.65rem] font-semibold uppercase tracking-[0.22em] text-white/55">
                Código de acesso
              </label>
              <div className="autofill-wrap mt-2 flex items-center gap-3 rounded-xl border border-white/15 bg-[#081a36]/60 px-4 transition-colors focus-within:border-[#d9b84a]/70">
                <KeyRound className="h-4 w-4 shrink-0 text-white/45" aria-hidden />
                <input
                  id="unit-code"
                  ref={codeRef}
                  type="password"
                  value={code}
                  onChange={(event) => {
                    setCode(event.target.value);
                    setError(null);
                  }}
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  disabled={lockedFor > 0}
                  aria-invalid={!!error}
                  aria-describedby="unit-code-help"
                  className="w-full bg-transparent py-3.5 text-base tracking-[0.3em] text-white placeholder:tracking-normal placeholder:text-white/35 focus:outline-none disabled:opacity-50 autofill-navy"
                  placeholder="Digite o código"
                />
              </div>
              <p id="unit-code-help" role="status" className={`mt-2 min-h-[1.25rem] text-xs ${error || lockedFor > 0 ? "text-[#ffb4a8]" : "text-white/45"}`}>
                {lockedFor > 0
                  ? `Muitas tentativas. Aguarde ${lockedFor}s para tentar de novo.`
                  : error || "Não diferencia maiúsculas de minúsculas."}
              </p>

              <button
                type="submit"
                disabled={checking || lockedFor > 0 || !code.trim()}
                className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#d9b84a] px-6 text-sm font-semibold text-[#0c2244] transition-all hover:bg-[#e7cf7e] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {checking ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {checking ? "Conferindo" : "Continuar"}
                {!checking && <ArrowRight className="h-4 w-4" />}
              </button>
            </form>

            <p className="mt-6 text-center text-xs text-white/50">
              Não tem o código?{" "}
              <a href={DEMO_HREF} className="text-[#f0dc97] underline decoration-[#d9b84a]/50 underline-offset-4 hover:decoration-[#d9b84a]">
                Agendar demonstração
              </a>
            </p>
          </section>
        )}
      </main>

      <footer className="relative z-10 pb-6 text-center text-[0.7rem] text-white/40">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
          Acesso restrito a profissionais autorizados · LGPD
        </span>
      </footer>
    </div>
  );
}
