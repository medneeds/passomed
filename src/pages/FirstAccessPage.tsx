import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowRight, CheckCircle2, Eye, EyeOff, IdCard, KeyRound, Loader2, ShieldCheck } from "lucide-react";
import logoLight from "@/assets/logo-p-cross-light.png";
import { db } from "@/integrations/supabase/untyped";
import { remember } from "@/lib/institutionSlug";
import { formatCpf, isValidCpf } from "@/lib/userImport";
import { unlockUnit } from "@/lib/unitAccess";

const glass =
  "border border-white/15 bg-white/[0.07] backdrop-blur-xl shadow-[inset_0_1px_0_0_rgba(255,255,255,0.18),0_24px_60px_-24px_rgba(4,14,32,0.7)]";
const field =
  "autofill-wrap mt-2 flex items-center gap-3 rounded-xl border border-white/15 bg-[#081a36]/60 px-4 transition-colors focus-within:border-[#d9b84a]/70";
const input = "autofill-navy w-full bg-transparent py-3.5 text-base text-white placeholder:text-white/35 focus:outline-none";
const label = "block text-[0.65rem] font-semibold uppercase tracking-[0.22em] text-white/55";

interface InviteInfo {
  first_name: string;
  unit_name: string;
  platform_name: string | null;
  slug: string | null;
}

/**
 * Primeiro acesso de quem foi importado pela coordenação: a pessoa abre o
 * link recebido, confirma o CPF e define a própria senha.
 */
export default function FirstAccessPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("c") || "";
  const [info, setInfo] = useState<InviteInfo | null | undefined>(undefined);
  const [cpf, setCpf] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ username: string; slug: string | null } | null>(null);

  useEffect(() => {
    const previous = document.title;
    document.title = "Primeiro acesso · PassoMed";
    return () => { document.title = previous; };
  }, []);

  useEffect(() => {
    let active = true;
    if (!token) { setInfo(null); return; }
    db.rpc("peek_user_invite", { p_token: token }).then(({ data, error: rpcError }: { data: InviteInfo | null; error: unknown }) => {
      if (active) setInfo(rpcError || !data ? null : data);
    });
    return () => { active = false; };
  }, [token]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (!isValidCpf(cpf)) return setError("Confira o CPF digitado.");
    if (password.length < 8) return setError("A senha precisa ter pelo menos 8 caracteres.");
    if (password !== confirm) return setError("As duas senhas não são iguais.");
    setBusy(true);
    setError(null);
    const { data, error: rpcError } = await db.rpc("activate_user_invite", { p_token: token, p_cpf: cpf, p_password: password });
    setBusy(false);
    if (rpcError || !data) return setError("Não foi possível concluir agora. Tente de novo em instantes.");
    if (!data.ok) return setError(data.error || "Não foi possível concluir.");
    setPassword("");
    setConfirm("");
    setDone({ username: data.username, slug: data.slug ?? null });
  };

  const goToLogin = () => {
    if (done?.slug) {
      // Quem acabou de ativar o cadastro já provou o vínculo com a unidade.
      unlockUnit(done.slug);
      remember(done.slug);
      window.location.assign(`${import.meta.env.BASE_URL}auth?i=${done.slug}`);
    } else {
      window.location.assign(`${import.meta.env.BASE_URL}entrar`);
    }
  };

  const place = info ? (info.platform_name && info.platform_name !== "PassoMed" ? `${info.platform_name} · ${info.unit_name}` : info.unit_name) : "";

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-[#0c2244] font-landing-sans text-white">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(120%_80%_at_50%_-10%,#1b4788_0%,#13315e_38%,#0a1c39_100%)]" />
        <div className="absolute left-1/2 top-[-18rem] h-[36rem] w-[36rem] -translate-x-1/2 rounded-full bg-[#d9b84a]/10 blur-[120px]" />
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#d9b84a]/50 to-transparent" />
      </div>

      <header className="relative z-10 mx-auto flex w-full max-w-5xl items-center px-5 py-5 sm:px-8">
        <a href={import.meta.env.BASE_URL} className="flex items-center gap-2.5" aria-label="PassoMed — página inicial">
          <img src={logoLight} alt="" className="h-8 w-auto" />
          <span className="font-landing-display text-xl tracking-tight">PassoMed</span>
        </a>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 pb-16 sm:px-8">
        {info === undefined ? (
          <p className="flex items-center justify-center gap-2 text-sm text-white/60"><Loader2 className="h-4 w-4 animate-spin" /> Conferindo o link</p>
        ) : done ? (
          <section className="text-center animate-in fade-in slide-in-from-bottom-2 duration-500">
            <CheckCircle2 className="mx-auto h-10 w-10 text-[#d9b84a]" aria-hidden />
            <h1 className="mt-5 font-landing-display text-[2.1rem] leading-[1.1] tracking-tight">Cadastro concluído</h1>
            <p className="mx-auto mt-4 max-w-sm text-sm leading-relaxed text-white/60">Guarde o seu usuário. Você entra com ele e com a senha que acabou de definir.</p>
            <div className={`mt-8 rounded-2xl px-5 py-5 ${glass}`}>
              <p className={label}>Seu usuário</p>
              <p className="mt-2 font-landing-display text-3xl tracking-wide">{done.username}</p>
            </div>
            <button type="button" onClick={goToLogin} className="mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#d9b84a] px-6 text-sm font-semibold text-[#0c2244] transition-all hover:bg-[#e7cf7e]">
              Ir para o login <ArrowRight className="h-4 w-4" />
            </button>
          </section>
        ) : info === null ? (
          <section className="text-center">
            <h1 className="font-landing-display text-[2.1rem] leading-[1.1] tracking-tight">Link indisponível</h1>
            <p className="mx-auto mt-4 max-w-sm text-sm leading-relaxed text-white/60">
              Este link de primeiro acesso é inválido, venceu ou já foi utilizado. Peça um novo à coordenação da sua unidade.
            </p>
            <a href={`${import.meta.env.BASE_URL}entrar`} className="mt-7 inline-flex min-h-11 items-center rounded-full border border-[#d9b84a]/60 px-5 text-sm font-medium text-[#f0dc97] transition-colors hover:bg-[#d9b84a] hover:text-[#0c2244]">
              Já tenho usuário e senha
            </a>
          </section>
        ) : (
          <section className="animate-in fade-in slide-in-from-bottom-2 duration-500">
            <p className="text-center text-[0.65rem] font-semibold uppercase tracking-[0.28em] text-[#d9b84a]">Primeiro acesso</p>
            <h1 className="mt-4 text-center font-landing-display text-[2.1rem] leading-[1.1] tracking-tight sm:text-5xl">Olá, {info.first_name}</h1>
            <p className="mx-auto mt-4 max-w-sm text-center text-sm leading-relaxed text-white/60">
              Seu cadastro em <strong className="font-medium text-white">{place}</strong> está pronto. Confirme o CPF e defina a sua senha.
            </p>

            <form onSubmit={submit} className={`mt-9 rounded-2xl p-5 sm:p-6 ${glass}`}>
              <label htmlFor="fa-cpf" className={label}>CPF</label>
              <div className={field}>
                <IdCard className="h-4 w-4 shrink-0 text-white/45" aria-hidden />
                <input id="fa-cpf" inputMode="numeric" autoComplete="off" value={cpf} onChange={(event) => { setCpf(formatCpf(event.target.value)); setError(null); }} placeholder="000.000.000-00" className={input} required />
              </div>

              <label htmlFor="fa-pass" className={`mt-4 ${label}`}>Crie sua senha</label>
              <div className={field}>
                <KeyRound className="h-4 w-4 shrink-0 text-white/45" aria-hidden />
                <input id="fa-pass" type={show ? "text" : "password"} autoComplete="new-password" value={password} onChange={(event) => { setPassword(event.target.value); setError(null); }} placeholder="Mínimo de 8 caracteres" className={input} required />
                <button type="button" onClick={() => setShow((value) => !value)} className="shrink-0 text-white/50 hover:text-white" aria-label={show ? "Ocultar senha" : "Mostrar senha"}>
                  {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              <label htmlFor="fa-confirm" className={`mt-4 ${label}`}>Repita a senha</label>
              <div className={field}>
                <KeyRound className="h-4 w-4 shrink-0 text-white/45" aria-hidden />
                <input id="fa-confirm" type={show ? "text" : "password"} autoComplete="new-password" value={confirm} onChange={(event) => { setConfirm(event.target.value); setError(null); }} placeholder="Digite de novo" className={input} required />
              </div>

              <p role="status" className="mt-2 min-h-[1.25rem] text-xs text-[#ffb4a8]">{error}</p>
              <button type="submit" disabled={busy || !cpf || !password || !confirm} className="mt-2 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#d9b84a] px-6 text-sm font-semibold text-[#0c2244] transition-all hover:bg-[#e7cf7e] disabled:cursor-not-allowed disabled:opacity-40">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {busy ? "Concluindo" : "Concluir cadastro"}
                {!busy && <ArrowRight className="h-4 w-4" />}
              </button>
            </form>
          </section>
        )}
      </main>

      <footer className="relative z-10 pb-6 text-center text-[0.7rem] text-white/40">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
          Só você conhece a sua senha · LGPD
        </span>
      </footer>
    </div>
  );
}
