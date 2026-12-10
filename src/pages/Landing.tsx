import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight, MessageCircle, Check, Shield, Bed, ClipboardList, Activity, Layers, Lock, ChevronDown, Repeat, LogIn, FileText, SlidersHorizontal, CalendarRange, BarChart3, BellRing, History, Sparkles, UsersRound } from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { ExperienceShowcase } from "@/components/landing/ExperienceShowcase";
import { LeadForm } from "@/components/landing/LeadForm";
import { SiteFooter } from "@/components/SiteFooter";
import { CookieNotice } from "@/components/CookieNotice";
import { Link } from "react-router-dom";
import { useHospital } from "@/contexts/HospitalContext";
import { BedPricingCalculator } from "@/components/landing/BedPricingCalculator";
import logoP from "@/assets/logo-p-cross.png";
import logoFull from "@/assets/passomed-full-logo.png";

/**
 * Landing comercial do PassoMed (SaaS).
 * Tipografia escopada: font-landing-display (DM Serif Display) + font-landing-sans (Fira Sans).
 * Tokens semânticos da paleta Emerald Prestige reaproveitados do app.
 */

const CONTACT_HREF = `https://wa.me/5598981659576?text=${encodeURIComponent(
  "Olá, Artur! Gostaria de mais informações sobre o PassoMed."
)}`;
// BASE_URL é "/" em produção; muda só quando o build é publicado em subpasta.
const AUTH_HREF = `${import.meta.env.BASE_URL}entrar`;
const LANDING_HREF = `${import.meta.env.BASE_URL}landing`;

const Eyebrow = ({ children }: { children: ReactNode }) => (
  <span className="inline-block text-[0.72rem] md:text-xs font-landing-sans font-semibold uppercase tracking-[0.28em] text-gold">
    {children}
  </span>
);

/**
 * Reveal — fade + translate ao entrar no viewport. Anima uma vez.
 */
const Reveal = ({
  children,
  delay = 0,
  className = "",
  as: As = "div",
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
  as?: "div" | "section" | "article" | "header";
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" },
    );
    obs.observe(ref.current);
    return () => obs.disconnect();
  }, []);
  return (
    <As
      ref={ref as never}
      style={{ transitionDelay: `${delay}ms` }}
      className={`transform-gpu transition-all duration-[900ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
        visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"
      } ${className}`}
    >
      {children}
    </As>
  );
};

/**
 * SectionShell — layout horizontal no desktop amplo (xl+).
 * Eyebrow + título + subtítulo na coluna esquerda (sticky), conteúdo à direita.
 * No mobile/tablet, tudo empilha naturalmente.
 */
const SectionShell = ({
  id,
  eyebrow,
  title,
  subtitle,
  children,
  align = "left",
  variant = "default",
  className = "",
  fullWidthContent = false,
}: {
  id?: string;
  eyebrow?: string;
  title: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  align?: "left" | "center";
  variant?: "default" | "muted" | "emerald";
  className?: string;
  fullWidthContent?: boolean;
}) => {
  const isEmerald = variant === "emerald";
  const titleColor = isEmerald ? "text-primary-foreground" : "text-foreground";
  const subColor = isEmerald
    ? "text-primary-foreground/85"
    : "text-muted-foreground";
  const variantBg =
    variant === "muted"
      ? "bg-secondary/40 border-y border-border/60"
      : variant === "emerald"
      ? "relative overflow-hidden bg-gradient-emerald"
      : "";

  return (
    <section id={id} className={`${variantBg} ${className}`}>
      <div className="container py-20 md:py-28">
        <div
          className={
            fullWidthContent
              ? "space-y-12"
              : "grid gap-10 xl:grid-cols-12 xl:gap-16"
          }
        >
          <Reveal
            className={
              fullWidthContent
                ? `max-w-3xl ${align === "center" ? "mx-auto text-center" : ""}`
                : `xl:col-span-4 xl:sticky xl:top-28 xl:self-start ${
                    align === "center" ? "text-center xl:text-left" : ""
                  }`
            }
          >
            {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
            <h2
              className={`mt-4 font-landing-display text-3xl sm:text-4xl xl:text-[2.75rem] leading-[1.05] tracking-tight ${titleColor}`}
            >
              {title}
            </h2>
            {subtitle && (
              <p
                className={`mt-5 text-base md:text-lg leading-relaxed max-w-xl ${subColor} ${
                  align === "center" ? "mx-auto xl:mx-0" : ""
                }`}
              >
                {subtitle}
              </p>
            )}
            <div className="mt-7 hidden xl:flex items-center gap-2 opacity-60">
              <img src={logoP} alt="" aria-hidden className="h-5 w-5 object-contain" />
              <span className="h-px w-12 bg-gold/40" />
            </div>
          </Reveal>

          <Reveal
            delay={120}
            className={fullWidthContent ? "w-full" : "xl:col-span-8"}
          >
            {children}
          </Reveal>
        </div>
      </div>
    </section>
  );
};

export default function Landing() {
  // Operador da plataforma já logado: o botão leva à gestão, não ao login.
  const { isPlatformAdmin } = useHospital();
  useEffect(() => {
    const prevTitle = document.title;
    document.title =
      "PassoMed Clinical Pass — Plataforma de gestão de leitos";
    const desc =
      "Muito além do passômetro. O PassoMed Clinical Pass é a plataforma de gestão de leitos que reúne mapa em tempo real, movimentação de pacientes, pendências, passagem de plantão e os documentos da sua unidade.";
    const setMeta = (name: string, content: string, attr: "name" | "property" = "name") => {
      let el = document.querySelector(`meta[${attr}="${name}"]`);
      if (!el) {
        el = document.createElement("meta");
        el.setAttribute(attr, name);
        document.head.appendChild(el);
      }
      el.setAttribute("content", content);
    };
    setMeta("description", desc);
    setMeta("og:title", "PassoMed Clinical Pass — Plataforma de gestão de leitos", "property");
    setMeta("og:description", desc, "property");
    setMeta("twitter:title", "PassoMed Clinical Pass — Plataforma de gestão de leitos");
    setMeta("twitter:description", desc);

    let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.rel = "canonical";
      document.head.appendChild(canonical);
    }
    canonical.href = "https://www.passomed.com.br/";

    const ldId = "landing-jsonld";
    let ld = document.getElementById(ldId) as HTMLScriptElement | null;
    if (!ld) {
      ld = document.createElement("script");
      ld.type = "application/ld+json";
      ld.id = ldId;
      document.head.appendChild(ld);
    }
    ld.textContent = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: "PassoMed",
      applicationCategory: "MedicalApplication",
      operatingSystem: "Web",
      description: desc,
      offers: { "@type": "Offer", price: "19.90", priceCurrency: "BRL", description: "Por leito fixo, por mês" },
    });

    return () => {
      document.title = prevTitle;
      ld?.remove();
    };
  }, []);

  const scrollToPlatform = () => {
    document
      .getElementById("plataforma")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="min-h-screen scroll-smooth bg-background text-foreground font-landing-sans antialiased selection:bg-gold/30 selection:text-foreground">
      {/* ── NAV ─────────────────────────────────────────────── */}
      <header className="sticky top-0 z-50 border-b border-border/60 bg-background/85 backdrop-blur supports-[backdrop-filter]:bg-background/70">
        <div className="container flex h-16 items-center justify-between gap-4">
          <a href={LANDING_HREF} className="flex items-center gap-2.5 group">
            <img
              src={logoP}
              alt=""
              aria-hidden
              className="h-8 w-8 object-contain transition-transform duration-500 ease-out group-hover:rotate-[3deg]"
            />
            <span className="font-landing-display text-2xl tracking-tight text-foreground leading-none">
              PassoMed
            </span>
            <span className="hidden sm:inline text-[0.6rem] uppercase tracking-[0.22em] text-gold border-l border-border pl-2 ml-1">
              Clinical Pass
            </span>
          </a>
          <nav className="hidden lg:flex items-center gap-7 text-sm text-muted-foreground">
            <button onClick={scrollToPlatform} className="hover:text-foreground transition-colors">Plataforma</button>
            <a href="#modulos" className="hover:text-foreground transition-colors">Módulos</a>
            <a href="#diferenciais" className="hover:text-foreground transition-colors">Diferenciais</a>
            <a href="#novidades" className="hover:text-foreground transition-colors">Escalas</a>
            <a href="#contratar" className="hover:text-foreground transition-colors">Preço</a>
            <a href="#faq" className="hover:text-foreground transition-colors">FAQ</a>
          </nav>
          <div className="flex items-center gap-2 md:gap-3">
            <a
              href={isPlatformAdmin ? `${import.meta.env.BASE_URL}admin` : AUTH_HREF}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card/60 px-3.5 py-2 md:px-4 md:py-2.5 text-xs md:text-sm font-medium text-foreground hover:border-primary/40 hover:bg-accent transition-all"
            >
              <LogIn className="h-3.5 w-3.5" />
              {isPlatformAdmin ? "Gestão" : "Entrar"}
            </a>
            <a
              href="#cadastro"
              className="hidden sm:inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2.5 md:px-5 text-xs md:text-sm font-medium text-primary-foreground shadow-sm hover:shadow-glow transition-all"
            >
              Agendar demonstração
              <ArrowRight className="h-4 w-4" />
            </a>
          </div>
        </div>
      </header>

      {/* ── 01 HERO (split-screen) ──────────────────────────── */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-background via-background to-secondary/40 -z-10" />
        <div className="absolute -top-32 -right-32 h-[480px] w-[480px] rounded-full bg-primary/8 blur-3xl -z-10" />
        <div className="absolute -bottom-40 -left-32 h-[420px] w-[420px] rounded-full bg-gold/10 blur-3xl -z-10" />

        <div className="container pt-8 pb-16 md:pt-12 md:pb-20 space-y-10 md:space-y-12">
          <div className="max-w-4xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-gold/40 bg-gold/10 px-4 py-1.5 text-sm font-medium text-foreground">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-gold" aria-hidden />
              A sua unidade merece muito mais que um simples passômetro médico.
            </p>
            <h1 className="mt-5 font-landing-display text-[2.5rem] sm:text-5xl md:text-[3.5rem] xl:text-[4rem] leading-[1.02] tracking-tight text-foreground">
              Gestão de leitos em tempo real.{" "}
              <span className="text-primary">Pendências à vista.</span>{" "}
              Plantão passado sem ruído.
            </h1>
            <p className="mt-7 max-w-2xl text-base md:text-lg leading-relaxed text-muted-foreground">
              Planilha e passômetro só guardam texto. O PassoMed gerencia o setor: cada leito, cada movimentação, cada pendência e os documentos da sua unidade em um só lugar, com a marca do seu hospital.
            </p>

            <div className="mt-9 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <a
                href="#cadastro"
                className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full bg-primary px-7 py-3.5 text-sm md:text-base font-medium text-primary-foreground shadow-md hover:shadow-glow transition-all"
              >
                Agendar demonstração
                <ArrowRight className="h-4 w-4" />
              </a>
              <button
                onClick={scrollToPlatform}
                className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full border border-border bg-card px-7 py-3.5 text-sm md:text-base font-medium text-foreground hover:border-primary/40 hover:bg-accent transition-all"
              >
                Conhecer a plataforma
                <ChevronDown className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-4 text-xs text-muted-foreground">
              Demonstração de 20 minutos com a equipe.{" "}
              <a href="#contratar" className="font-medium text-foreground underline decoration-gold/60 underline-offset-4 hover:decoration-gold">
                Menos de R$ 1 por dia por leito — calcule o seu
              </a>
            </p>
          </div>

          {/* Vídeo de apresentação (1 minuto) */}
          <div className="w-full">
            <p className="mb-3 text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
              Conheça em 1 minuto
            </p>
            <video
              className="aspect-video w-full rounded-2xl border border-border bg-primary shadow-xl"
              controls
              playsInline
              preload="none"
              poster={`${import.meta.env.BASE_URL}media/passomed-apresentacao-capa.jpg`}
              aria-label="Vídeo de apresentação do PassoMed, com 1 minuto de duração"
            >
              <source src={`${import.meta.env.BASE_URL}media/passomed-apresentacao.mp4?v=2`} type="video/mp4" />
            </video>
          </div>

          {/* Demonstração navegável da plataforma */}
          <div className="w-full">
            <p className="mb-3 text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
              Toque nas áreas para ver como é usar
            </p>
            <ExperienceShowcase />
          </div>
        </div>
      </section>

      {/* ── 02 CREDIBILIDADE ─────────────────────────────────── */}
      <section className="border-y border-border/60 bg-secondary/30">
        <div className="container py-8 md:py-10 grid md:grid-cols-3 gap-6 md:gap-12 text-center md:text-left">
          {[
            "Leitos, movimentações e pendências em tempo real",
            "Documentos e protocolos da unidade em um só lugar",
            "Isolamento de dados por unidade hospitalar",
          ].map((t) => (
            <div key={t} className="flex items-center justify-center md:justify-start gap-3">
              <span className="h-1.5 w-1.5 rounded-full bg-gold flex-shrink-0" />
              <p className="text-sm font-medium text-muted-foreground">{t}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── 03 PROBLEMA ─────────────────────────────────────── */}
      <SectionShell
        id="plataforma"
        eyebrow="O contexto"
        title={<>O dia a dia médico está espalhado em ferramentas que não foram feitas para a clínica.</>}
        subtitle="Três sintomas que aparecem em quase todo plantão — independentemente do porte da unidade."
      >
        <div className="grid sm:grid-cols-2 xl:grid-cols-1 gap-5">
          {[
            {
              n: "01",
              title: "Passagem de plantão fragmentada",
              body: "Caderno, WhatsApp, papel impresso, planilhas improvisadas e drives desorganizados convivendo no mesmo plantão. Cada turno reconstrói a informação do zero.",
            },
            {
              n: "02",
              title: "Gerenciamento clínico de leitos no escuro",
              body: "Sem visão única de quem está em qual leito, há quanto tempo, em que condição e com qual conduta vigente.",
            },
            {
              n: "03",
              title: "Ruído entre turnos",
              body: "Informação clínica relevante se perde entre quem entra e quem sai. O risco mora exatamente nesse intervalo.",
            },
          ].map((c) => (
            <article
              key={c.n}
              className="group relative rounded-2xl border border-border bg-card p-6 xl:p-7 hover:border-primary/30 hover:shadow-md hover:-translate-y-0.5 transition-all duration-500"
            >
              <div className="flex items-baseline gap-4">
                <span className="font-landing-display text-3xl text-gold/80">{c.n}</span>
                <h3 className="font-landing-display text-xl text-foreground leading-snug">{c.title}</h3>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{c.body}</p>
            </article>
          ))}
        </div>
      </SectionShell>

      {/* ── 04 ALÉM DO PASSÔMETRO ───────────────────────────── */}
      <SectionShell
        variant="emerald"
        fullWidthContent
        eyebrow="A proposta"
        title={<>Você já tem uma planilha. O que falta é gestão.</>}
        subtitle="O passômetro registra o que foi dito. O PassoMed mostra o que precisa ser feito, por quem e em qual leito."
      >
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[
            {
              before: "Planilha que alguém precisa atualizar",
              title: "Mapa de leitos vivo",
              body: "Ocupação, tempo de permanência e conduta de cada leito, atualizados para a equipe inteira no mesmo instante.",
            },
            {
              before: "Transferência avisada por mensagem",
              title: "Movimentação com histórico",
              body: "Transferir entre setores, realocar, permutar leitos e dar alta saem do próprio leito, sem sair do mapa. As notas e o histórico acompanham o paciente.",
            },
            {
              before: "Pendência perdida no meio do texto",
              title: "Pendências que não somem",
              body: "Cada pendência é marcada como pendente ou concluída em um clique, e a linha do tempo mostra desde quando ela espera. O que foi destacado no turno vira a lista de quem assume.",
            },
            {
              before: "Colunas fixas que ninguém preenche",
              title: "Setores e campos do jeito da unidade",
              body: "A gestão define os setores, o nome e os leitos de cada ala e o que cada setor registra. Não usa uma coluna ou uma função? Ela sai. Emergência adulto e pediátrica, UTI e enfermaria, cada uma com o seu formato.",
            },
            {
              before: "Paciente que saiu e sumiu da planilha",
              title: "Histórico de desfechos",
              body: "Altas, óbitos e transferências externas ficam registrados com data, hora e responsável, prontos para consulta e relatório.",
            },
            {
              before: "Ficha procurada em pasta e grupo",
              title: "Documentos da sua unidade",
              body: "Protocolos, termos e fichas em um lugar só. A gestão escolhe quais categorias a equipe de cada unidade enxerga.",
            },
          ].map((c) => (
            <article key={c.title} className="rounded-2xl border border-white/15 bg-white/[0.06] p-6">
              <p className="text-xs text-primary-foreground/60 line-through decoration-gold/70">{c.before}</p>
              <h3 className="mt-3 font-landing-display text-xl leading-snug text-primary-foreground">{c.title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-primary-foreground/80">{c.body}</p>
            </article>
          ))}
        </div>
      </SectionShell>

      {/* ── 05 COMO FUNCIONA ───────────────────────────────── */}
      <SectionShell
        eyebrow="Como funciona"
        title={<>Três movimentos, um único sistema.</>}
        subtitle="Do mapa à rendição do plantão — a operação inteira em um só fluxo."
      >
        <div className="grid sm:grid-cols-3 gap-6 lg:gap-8 relative">
          <div className="hidden sm:block absolute top-7 left-[10%] right-[10%] h-px bg-gradient-to-r from-transparent via-gold/40 to-transparent" />
          {[
            {
              step: "01",
              title: "Mapeia",
              body: "Cada setor, cada ala, cada leito e cada paciente visíveis em uma única tela, em lista ou em grade. Emergência, UTI e enfermaria, com os campos que a gestão de cada unidade escolhe registrar.",
            },
            {
              step: "02",
              title: "Conduz & atualiza",
              body: "Hipóteses, exames, plano terapêutico, pendências e notas clínicas registrados dentro do fluxo do plantão. Movimentação, realocação e solicitações abrem ao lado, sem sair do mapa.",
            },
            {
              step: "03",
              title: "Rende o plantão",
              body: "A passagem para o turno seguinte sai pronta, organizada e legível. O colega que entra começa onde o colega que sai parou.",
            },
          ].map((m) => (
            <div key={m.step} className="relative">
              <div className="relative inline-flex items-center justify-center h-14 w-14 rounded-full bg-card border-2 border-gold/60 font-landing-display text-lg text-gold shadow-sm">
                {m.step}
              </div>
              <h3 className="mt-5 font-landing-display text-2xl text-foreground">{m.title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{m.body}</p>
            </div>
          ))}
        </div>
      </SectionShell>

      {/* ── 06 MÓDULOS ─────────────────────────────────────── */}
      <SectionShell
        id="modulos"
        variant="muted"
        eyebrow="Módulos"
        title={<>O que está incluído.</>}
        subtitle="Seis frentes integradas, desenhadas para conviver no mesmo plantão, sem alternar sistemas."
      >
        <div className="grid sm:grid-cols-2 gap-5">
          {[
              { icon: Bed, title: "Mapa de leitos", body: "Visão única do setor em tempo real." },
              { icon: ClipboardList, title: "Passagem de plantão", body: "Registro estruturado da rendição do turno." },
              { icon: Activity, title: "Protocolos clínicos", body: "Adaptados por unidade hospitalar — apenas os que a unidade configurar." },
              { icon: Layers, title: "Movimentação de leitos", body: "Entradas, transferências, permutas e desfechos refletidos no mapa." },
              { icon: FileText, title: "Notas clínicas", body: "Admissão, evolução e intercorrência com autor e horário, que acompanham o paciente." },
              { icon: SlidersHorizontal, title: "Painel do gestor", body: "Setores, alas, leitos, campos, equipe e documentos configurados pela própria unidade." },
          ].map(({ icon: Icon, title, body }) => (
            <div key={title} className="rounded-2xl border border-border bg-card p-6 hover:border-primary/30 hover:shadow-md hover:-translate-y-0.5 transition-all duration-500">
              <div className="inline-flex items-center justify-center h-11 w-11 rounded-xl bg-primary/10 text-primary">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="mt-5 font-landing-display text-xl text-foreground">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
            </div>
          ))}
        </div>
      </SectionShell>

      {/* ── 07 O QUE MUDA ──────────────────────────────────── */}
      <SectionShell
        eyebrow="O que muda"
        title={<>O que muda quando o setor opera com o PassoMed.</>}
        subtitle="Dois efeitos que aparecem nas primeiras semanas de operação."
      >
        <div className="grid sm:grid-cols-2 gap-6">
          {[
            { title: "Decisões mais rápidas", body: "Informação clínica acessível no momento em que precisa ser usada." },
            { title: "Plantões mais seguros", body: "Rendição organizada, legível e sem reconstrução manual a cada turno." },
          ].map((p) => (
            <div key={p.title} className="rounded-2xl border border-border bg-card p-7 lg:p-8 hover:-translate-y-0.5 hover:shadow-md transition-all duration-500">
              <h3 className="font-landing-display text-2xl md:text-3xl text-primary leading-tight">{p.title}</h3>
              <p className="mt-3 text-sm md:text-base leading-relaxed text-muted-foreground">{p.body}</p>
            </div>
          ))}
        </div>
      </SectionShell>

      {/* ── 08 DIFERENCIAIS ────────────────────────────────── */}
      <SectionShell
        id="diferenciais"
        variant="muted"
        eyebrow="Por que PassoMed é diferente"
        title={<>O que sustenta a escolha.</>}
        subtitle="Três princípios não-negociáveis na construção da plataforma."
      >
        <div className="grid sm:grid-cols-3 xl:grid-cols-1 gap-5">
          {[
              { title: "Beira leito, não retaguarda", body: "Desenhado para quem prescreve, evolui e passa o plantão. Não é um sistema administrativo adaptado." },
              { title: "Isolamento por unidade", body: "Cada hospital ou rede opera em dados próprios. Nada vaza entre instituições." },
              { title: "Conformidade desde a primeira linha", body: "LGPD e segurança como ponto de partida, não como remendo." },
          ].map((d) => (
            <div key={d.title} className="rounded-2xl border border-border bg-card p-6 xl:p-7 hover:border-primary/30 hover:shadow-md transition-all duration-500">
              <h3 className="font-landing-display text-xl text-foreground leading-snug">{d.title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{d.body}</p>
            </div>
          ))}
        </div>
      </SectionShell>

      {/* ── 10 SEGURANÇA ───────────────────────────────────── */}
      <SectionShell
        eyebrow="Segurança & Compliance"
        title={<>Construído desde o primeiro dia para tratar dado clínico com a seriedade que ele exige.</>}
        subtitle="LGPD, isolamento por unidade e criptografia em trânsito e em repouso: fundação, não checklist."
      >
        <div className="grid sm:grid-cols-2 gap-4">
          {[
              { icon: Shield, title: "LGPD desde a fundação", body: "Termo de uso aceito no primeiro acesso e política de privacidade publicada." },
              { icon: Lock, title: "Isolamento por unidade (RLS)", body: "Cada unidade só enxerga os próprios dados. Sempre." },
              { icon: Check, title: "Sessão controlada", body: "Timeout de inatividade e rastreamento de presença por usuário." },
              { icon: Shield, title: "Criptografia em trânsito e repouso", body: "Dado clínico protegido no tráfego e no armazenamento." },
          ].map(({ icon: Icon, title, body }) => (
            <div key={title} className="rounded-xl border border-border bg-card p-5 hover:border-primary/30 transition-all duration-500">
              <Icon className="h-5 w-5 text-primary" />
              <h4 className="mt-3 font-landing-sans font-semibold text-sm text-foreground">{title}</h4>
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{body}</p>
            </div>
          ))}
        </div>
      </SectionShell>

      {/* ── 11 COMO CONTRATAR ──────────────────────────────── */}
      <SectionShell
        id="sua-marca"
        eyebrow="Com a marca do seu hospital"
        title={<>A equipe abre a plataforma e vê o hospital dela.</>}
        subtitle="Nome, logo e cores da instituição nas telas e nos documentos impressos. O coordenador ajusta no painel, sem depender de programador."
      >
        <div className="grid sm:grid-cols-3 gap-5">
          {[
            { name: "Hospital Santa Clara", from: "#13315E", to: "#1B4788", tag: "Azul (padrão)" },
            { name: "Instituto Vida", from: "#5B1A2E", to: "#8A2F47", tag: "Vinho" },
            { name: "Hospital Regional", from: "#064E3B", to: "#0D7A5F", tag: "Esmeralda" },
          ].map((brand) => (
            <div key={brand.name} className="overflow-hidden rounded-2xl border border-border bg-card">
              <div
                className="flex h-28 items-end p-5"
                style={{ background: `linear-gradient(135deg, ${brand.from}, ${brand.to})` }}
              >
                <span className="font-landing-display text-xl leading-tight text-white">{brand.name}</span>
              </div>
              <div className="flex items-center justify-between gap-3 p-5">
                <span className="text-sm text-muted-foreground">{brand.tag}</span>
                <span
                  className="rounded-full px-3 py-1 text-xs font-medium text-white"
                  style={{ backgroundColor: brand.from }}
                >
                  Botão
                </span>
              </div>
            </div>
          ))}
        </div>
        <p className="mt-6 text-sm leading-relaxed text-muted-foreground max-w-3xl">
          Nomes de exemplo. Cada instituição entra pelo próprio endereço (passomed.com.br/nome-da-instituicao) e dá o nome
          que usa a cada setor e ala. As cores de gravidade (vermelha, amarela, azul) e os alertas clínicos são iguais em toda
          instituição: quem troca de hospital não precisa reaprender o mapa. Os dados de cada instituição ficam isolados no banco de dados.
        </p>
      </SectionShell>

      {/* ── NOVIDADES: ESCALAS E INDICADORES (EM PILOTO) ───── */}
      <SectionShell
        id="novidades"
        eyebrow="Em desenvolvimento · piloto"
        title={<>A gestão não para no leito: escalas médicas e indicadores.</>}
        subtitle="Estamos levando para o PassoMed a organização da escala médica e os números que o gestor precisa para decidir. Os módulos abaixo estão em piloto e chegam primeiro às unidades parceiras."
      >
        <div className="grid gap-5 sm:grid-cols-2">
          {[
            { icon: CalendarRange, title: "Escala médica sem planilha", body: "O gestor monta o mês arrastando os médicos, define os plantões fixos de cada um e vê a projeção do mês seguinte antes de publicar." },
            { icon: UsersRound, title: "Furos à vista, antes de furar", body: "Cada turno tem o seu mínimo por dia da semana. O que falta aparece em vermelho na grade, no painel e no PDF da escala." },
            { icon: History, title: "Trocas com autor e horário", body: "Oferta, permuta e passagem de plantão pedidas pelo próprio médico. O colega aceita, a gestão aprova e o histórico fica no plantão." },
            { icon: BarChart3, title: "Indicadores para decidir", body: "Taxa de adesão aos plantões por turno, em fins de semana e feriados, horas ofertadas, ranking dos médicos e mapa de onde a escala fura." },
            { icon: BellRing, title: "Central de notificações", body: "Cada movimentação vira um aviso classificado por criticidade: três estrelas exige ação hoje, uma estrela é só para acompanhar." },
            { icon: Sparkles, title: "Relatório mensal e IA", body: "Relatório em PDF para a diretoria com os números do mês. A IA do PassoMed, para perguntar em português sobre a escala, está em construção." },
          ].map((f) => (
            <div key={f.title} className="rounded-2xl border border-border bg-card p-6 hover:border-primary/30 hover:shadow-md transition-all duration-500">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><f.icon className="h-5 w-5" /></span>
              <h3 className="mt-4 font-landing-display text-xl text-foreground leading-snug">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.body}</p>
            </div>
          ))}
        </div>
        <div className="mt-8 rounded-2xl border border-border bg-card p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold">Exemplo do painel do gestor</p>
            <p className="text-xs text-muted-foreground">Números ilustrativos</p>
          </div>
          <div className="mt-4 grid gap-6 sm:grid-cols-[auto_1fr] sm:items-center">
            <div>
              <p className="font-landing-display text-5xl leading-none text-foreground">91%</p>
              <p className="mt-1 text-sm text-muted-foreground">adesão geral aos plantões</p>
            </div>
            <div className="space-y-2.5">
              {[["Manhã", 94], ["Tarde", 92], ["Noite", 88], ["Feriados", 78]].map(([label, value]) => (
                <div key={label as string} className="grid grid-cols-[5rem_1fr_2.75rem] items-center gap-3 text-sm">
                  <span className="text-muted-foreground">{label}</span>
                  <span className="h-2 overflow-hidden rounded-full bg-secondary"><span className={`block h-full rounded-full ${(value as number) < 85 ? "bg-gold" : "bg-primary"}`} style={{ width: `${value}%` }} /></span>
                  <span className="text-right font-semibold tabular-nums text-foreground">{value}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>
        <p className="mt-6 text-sm text-muted-foreground max-w-3xl">
          Quer participar do piloto de escalas na sua unidade?{" "}
          <a href="#cadastro" className="font-medium text-foreground underline decoration-gold/60 underline-offset-4 hover:decoration-gold">Fale com a gente</a>.
          Os módulos em piloto não fazem parte da contratação padrão por leito.
        </p>
      </SectionShell>

      {/* ── 11 PREÇO ───────────────────────────────────────── */}
      <SectionShell
        id="contratar"
        variant="muted"
        fullWidthContent
        eyebrow="Preço · oferta de lançamento"
        title={<>Menos de R$ 1 por dia por leito.</>}
        subtitle="É o que custa tirar o plantão da planilha. Na oferta de lançamento, o leito sai pela metade da tabela: de R$ 39,80 por R$ 19,90 ao mês (R$ 0,65 por dia na média anual) ou R$ 0,55 por dia no plano anual, com 2 meses grátis e implantação isenta. Sem taxa por usuário. Contrato mínimo de 10 leitos; no plano mensal, implantação de R$ 998 por R$ 499, paga uma única vez."
      >
        <BedPricingCalculator />
      </SectionShell>

      {/* ── 12 FAQ ─────────────────────────────────────────── */}
      <SectionShell
        id="faq"
        eyebrow="Perguntas frequentes"
        title={<>O que costumam perguntar antes da primeira conversa.</>}
        subtitle="Se a sua dúvida não estiver aqui, é só escrever."
      >
        <Accordion type="single" collapsible className="w-full">
          {[
              {
                q: "O PassoMed substitui o prontuário eletrônico do hospital?",
                a: "Não. O PassoMed é uma camada clínica de beira leito que convive com o prontuário existente. Ele cobre o que prontuários administrativos não cobrem bem: mapa de leitos, passagem de plantão estruturada e protocolos clínicos da unidade.",
              },
              {
                q: "Como o PassoMed se integra ao sistema atual da unidade?",
                a: "Opera de forma autônoma na operação de beira leito da unidade. Integrações com sistemas hospitalares são desenhadas caso a caso conforme a maturidade da instituição.",
              },
              {
                q: "Quanto tempo leva para um setor entrar em operação?",
                a: "Por ser uma plataforma compacta e de giro rápido, uma unidade pode entrar em operação em poucos dias após a configuração inicial dos setores e usuários.",
              },
              {
                q: "Os dados do paciente ficam armazenados na plataforma?",
                a: "O PassoMed é compacto e de giro rápido, voltado à operação ativa do leito (da admissão ao desfecho). Não retém histórico clínico de longo prazo para fins de auditoria — isso permanece com o prontuário da instituição.",
              },
              {
                q: "Quem é o dono dos dados gerados na unidade?",
                a: "Os dados pertencem integralmente à instituição. O PassoMed apenas processa e disponibiliza dentro do escopo contratado, com isolamento por unidade.",
              },
              {
                q: "O PassoMed funciona em emergência, UTI e enfermaria ao mesmo tempo?",
                a: "Sim. São quatro formatos de setor: emergência adulto, emergência pediátrica, UTI e enfermaria. A unidade ativa os que tem, dá o nome que usa a cada ala (sala vermelha, observação, fora das alas) e define a quantidade de leitos de cada uma.",
              },
              {
                q: "Posso escolher quais campos aparecem em cada leito?",
                a: "Sim. Colunas, dados do cabeçalho (tempo de permanência, admissão, status do PSM), notas clínicas e ações como movimentação e impressão do caso são ligados ou desligados por setor. Se a sua gestão não quer um fluxo, ele simplesmente não aparece.",
              },
              {
                q: "Quanto custa?",
                a: "Menos de R$ 1 por dia por leito. O preço de tabela é R$ 39,80 por leito; na oferta de lançamento sai por R$ 19,90 por leito fixo, por mês (R$ 0,65 por dia na média anual), com contrato mínimo de 10 leitos. Uma UTI de 10 leitos paga R$ 199 por mês; uma emergência com 5 leitos de sala vermelha e 10 de observação paga R$ 298,50. No plano anual à vista você paga 10 meses e usa 12, o que dá R$ 0,55 por dia por leito, e a implantação de R$ 499 sai isenta. Não há cobrança por usuário.",
              },
              {
                q: "Existe taxa de implantação?",
                a: "Sim: de R$ 998 por R$ 499 por unidade na oferta de lançamento, uma única vez, cobrindo o cadastro de setores, leitos e usuários, a aplicação da marca do hospital e o treinamento remoto da equipe. No plano anual a implantação é isenta. Treinamento presencial é orçado à parte.",
              },
              {
                q: "Como os leitos são contados?",
                a: "Contam os leitos fixos configurados em cada setor. Leitos extras abertos em dia de superlotação não são cobrados. Se a unidade crescer, o contrato é ampliado e o novo leito passa a aparecer no mapa.",
              },
              {
                q: "Cada instituição tem um endereço próprio?",
                a: "Sim. A equipe entra por passomed.com.br/nome-da-instituicao, já com a marca do hospital, e só enxerga os dados da própria instituição.",
              },
              {
                q: "A plataforma pode ter a marca do meu hospital?",
                a: "Sim. Nome, logo e cores da instituição aparecem nas telas e nos documentos impressos, e o próprio coordenador ajusta isso no painel.",
              },
          ].map((item, i) => (
            <AccordionItem key={i} value={`item-${i}`} className="border-border">
              <AccordionTrigger className="text-left font-landing-sans font-medium text-base text-foreground hover:no-underline">
                {item.q}
              </AccordionTrigger>
              <AccordionContent className="text-sm leading-relaxed text-muted-foreground">
                {item.a}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </SectionShell>

      {/* ── 13 CADASTRO ─────────────────────────────────────── */}
      <section id="cadastro" className="relative scroll-mt-20 overflow-hidden bg-gradient-emerald">
        <div className="container grid gap-10 py-16 md:py-24 lg:grid-cols-[1fr_1.15fr] lg:items-start">
          <div>
            <Eyebrow>
              <span className="text-gold">Vamos conversar</span>
            </Eyebrow>
            <h2 className="mt-5 font-landing-display text-3xl sm:text-4xl md:text-5xl leading-[1.05] tracking-tight text-primary-foreground">
              Pronto para ver o seu setor em uma única tela?
            </h2>
            <p className="mt-5 max-w-md text-base md:text-lg leading-relaxed text-primary-foreground/85">
              Preencha o cadastro e a equipe entra em contato para uma demonstração de 20 minutos, com os setores e a
              quantidade de leitos da sua unidade.
            </p>
            <ul className="mt-6 space-y-3 text-sm text-primary-foreground/85">
              {["Resposta pelo WhatsApp informado", "Proposta com o valor exato por leito", "Sem compromisso de contratação"].map((line) => (
                <li key={line} className="flex items-center gap-2.5">
                  <Check className="h-4 w-4 shrink-0 text-gold" aria-hidden /> {line}
                </li>
              ))}
            </ul>
            <a
              href={CONTACT_HREF}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-8 inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-white/30 px-6 text-sm font-medium text-primary-foreground transition-colors hover:bg-white/10"
            >
              <MessageCircle className="h-4 w-4" aria-hidden /> Prefere tirar uma dúvida antes? WhatsApp
            </a>
          </div>
          <LeadForm whatsappHref={CONTACT_HREF} />
        </div>
      </section>

      {/* Dúvidas rápidas: WhatsApp sempre à mão */}
      <a
        href={CONTACT_HREF}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Tirar dúvidas pelo WhatsApp"
        className="fixed bottom-5 right-5 z-40 inline-flex h-14 items-center gap-2 rounded-full bg-[#128C7E] px-4 text-sm font-semibold text-white shadow-lg transition-transform hover:scale-105 sm:px-5"
      >
        <MessageCircle className="h-6 w-6" aria-hidden />
        <span className="hidden sm:inline">Dúvidas? WhatsApp</span>
      </a>

      {/* ── 14 FOOTER ──────────────────────────────────────── */}
      <footer className="border-t border-border bg-background">
        <div className="container py-12 grid md:grid-cols-3 gap-8 text-sm">
          <div>
            <div className="flex items-center gap-2.5">
              <img src={logoP} alt="" aria-hidden className="h-7 w-7 object-contain" />
              <span className="font-landing-display text-2xl text-foreground leading-none">PassoMed</span>
            </div>
            <p className="mt-4 text-muted-foreground max-w-xs">
              PassoMed Clinical Pass. Plataforma de gestão de leitos, desenhada para quem cuida do setor e passa o plantão.
            </p>
            <img
              src={logoFull}
              alt="PassoMed"
              className="mt-6 h-8 w-auto object-contain opacity-50 hidden md:block"
            />
          </div>
          <div>
            <h4 className="font-semibold text-foreground">Navegar</h4>
            <ul className="mt-3 space-y-2 text-muted-foreground">
              <li><button onClick={scrollToPlatform} className="hover:text-foreground transition-colors">Plataforma</button></li>
              <li><a href="#modulos" className="hover:text-foreground transition-colors">Módulos</a></li>
              <li><a href="#diferenciais" className="hover:text-foreground transition-colors">Diferenciais</a></li>
              <li><a href="#contratar" className="hover:text-foreground transition-colors">Preço</a></li>
              <li><a href="#faq" className="hover:text-foreground transition-colors">FAQ</a></li>
            </ul>
          </div>
          <div>
            <h4 className="font-semibold text-foreground">Conformidade</h4>
            <ul className="mt-3 space-y-2 text-muted-foreground">
              <li>LGPD — Lei nº 13.709/2018</li>
              <li>Isolamento por unidade hospitalar</li>
              <li><Link to="/privacidade" className="hover:text-foreground transition-colors">Política de Privacidade</Link></li>
              <li><Link to="/termos" className="hover:text-foreground transition-colors">Termos de Uso</Link></li>
              <li><a href={CONTACT_HREF} target="_blank" rel="noopener noreferrer" className="hover:text-foreground transition-colors">WhatsApp: (98) 98165-9576</a></li>
            </ul>
          </div>
        </div>
        <SiteFooter />
      </footer>
      <CookieNotice />
    </div>
  );
}