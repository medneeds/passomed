import { useEffect } from "react";
import { CalendarClock, CalendarDays, LockKeyhole, ShieldCheck, UserCheck, Users } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { getDepartmentLabel, useDepartment } from "@/contexts/DepartmentContext";
import { canAccessSchedules } from "@/lib/schedulesAccess";

const PROFILES = [
  { icon: ShieldCheck, title: "Gestor da escala", text: "Monta e publica a escala do setor, aprova trocas e define quem enxerga o quê." },
  { icon: UserCheck, title: "Profissional escalado", text: "Consulta os próprios plantões, confirma presença e pede troca." },
  { icon: Users, title: "Equipe do setor", text: "Vê quem está de plantão hoje e nos próximos dias." },
];

/** Ambiente de Escalas: entrada do recurso, com cadeado. O conteúdo ainda será construído. */
export default function SchedulesPage() {
  const { user } = useAuth();
  const { currentDepartment } = useDepartment();
  const released = canAccessSchedules(user);

  useEffect(() => {
    const previous = document.title;
    document.title = "Escalas | HAPMAP";
    return () => { document.title = previous; };
  }, []);

  if (!released) {
    return (
      <div className="app-glass-scope container mx-auto grid min-h-[60vh] max-w-md place-items-center px-4 py-10 text-center">
        <div>
          <span className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-primary/10 text-primary"><LockKeyhole className="h-6 w-6" /></span>
          <h1 className="text-xl font-bold tracking-tight">Escalas</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Este ambiente é um recurso adicional, com acesso por senha. A liberação é feita pelo gestor da escala e ainda não está disponível para o seu usuário.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="app-glass-scope container mx-auto max-w-5xl px-3 py-4 md:px-4 md:py-6">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Escalas</p>
          <h1 className="text-xl font-bold tracking-tight md:text-2xl">{getDepartmentLabel(currentDepartment)}</h1>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs text-muted-foreground">
          <LockKeyhole className="h-3.5 w-3.5 text-primary" /> Acesso liberado para o seu usuário
        </span>
      </header>

      <section className="app-glass-surface overflow-hidden rounded-2xl border border-dashed border-border px-5 py-10 text-center">
        <CalendarClock className="mx-auto mb-3 h-9 w-9 text-primary/70" />
        <h2 className="text-base font-semibold">Ambiente em construção</h2>
        <p className="mx-auto mt-1 max-w-lg text-sm text-muted-foreground">
          A entrada do ambiente já está no menu, com cadeado. A escala do setor, as permissões e a senha de acesso entram aqui nas próximas etapas.
        </p>
      </section>

      <section className="mt-6">
        <h2 className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          <CalendarDays className="h-3.5 w-3.5" /> Perfis de acesso previstos
        </h2>
        <ul className="grid gap-3 md:grid-cols-3">
          {PROFILES.map(({ icon: Icon, title, text }) => (
            <li key={title} className="rounded-xl border border-border/60 bg-card p-4 transition-[box-shadow,transform,border-color] duration-200 hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-lg">
              <Icon className="mb-2 h-5 w-5 text-primary" />
              <p className="text-sm font-semibold">{title}</p>
              <p className="mt-1 text-xs text-muted-foreground">{text}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
