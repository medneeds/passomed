import { useState } from "react";
import { AdminShell as MainLayout } from "@/components/platform/PlatformLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Loader2, SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";
import { useUnitSectors } from "@/hooks/useUnitSectors";
import { useHospital } from "@/contexts/HospitalContext";
import { useFieldSettings } from "@/hooks/useFieldSettings";
import { fieldCatalog, SECTOR_FORMATS } from "@/lib/fieldSettings";

/**
 * Painel da gestão: quais campos do leito cada setor da unidade registra.
 * Desligar um campo o tira do mapa para toda a equipe; o que já foi escrito
 * fica guardado e volta ao religar.
 */
export default function AdminFieldsPage() {
  const { currentHospital } = useHospital();
  const { hiddenByDepartment, saveHiddenFields } = useFieldSettings();
  const { enabledDepartments, sectorName } = useUnitSectors();
  const [saving, setSaving] = useState<string | null>(null);

  const toggle = async (department: string, key: string, visible: boolean) => {
    const current = hiddenByDepartment[department] ?? [];
    const next = visible ? current.filter((k) => k !== key) : [...current, key];
    setSaving(`${department}|${key}`);
    const { error } = await saveHiddenFields(department, next);
    setSaving(null);
    if (error) toast.error("Não foi possível salvar. Tente novamente.");
    else toast.success(visible ? "Campo ligado para a equipe." : "Campo desligado para a equipe.");
  };

  return (
    <MainLayout>
      <div className="container mx-auto max-w-5xl p-4 md:p-6 space-y-6">
        <div className="flex items-center gap-3">
          <SlidersHorizontal className="h-7 w-7 text-primary" />
          <div>
            <h1 className="text-2xl font-bold">Campos e funções</h1>
            <p className="text-sm text-muted-foreground">
              {currentHospital?.name ?? "Unidade atual"} — a decisão do gestor, setor por setor: quais colunas, dados do
              cabeçalho, registros e ações existem no cartão do paciente. O que for desligado some para toda a equipe;
              o que já foi escrito continua guardado e volta se você religar.
            </p>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          {enabledDepartments.map((department) => {
            const hidden = hiddenByDepartment[department] ?? [];
            const options = fieldCatalog(department);
            const visibleCount = options.filter((o) => o.locked || !hidden.includes(o.key)).length;
            return (
              <Card key={department}>
                <CardHeader>
                  <div className="flex items-center justify-between gap-3">
                    <CardTitle className="text-lg">{sectorName(department)}</CardTitle>
                    <Badge variant="secondary" className="whitespace-nowrap">
                      {visibleCount} de {options.length} ligados
                    </Badge>
                  </div>
                  <CardDescription>Formato: {SECTOR_FORMATS.find((format) => format.key === department)?.label ?? department}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-1">
                  <CardPreview columns={options.filter((o) => o.area === "coluna" && (o.locked || !hidden.includes(o.key))).map((o) => o.label)} header={options.filter((o) => o.area === "cabeçalho" && !hidden.includes(o.key)).map((o) => o.label)} />
                  {Array.from(new Set(options.map((o) => o.group ?? "Campos"))).map((group) => (
                    <section key={group} aria-label={group} className="pt-2">
                      <h3 className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{group}</h3>
                    {options.filter((o) => (o.group ?? "Campos") === group).map((option) => {
                    const id = `field-${department}-${option.key}`;
                    const visible = option.locked || !hidden.includes(option.key);
                    const busy = saving === `${department}|${option.key}`;
                    return (
                      <label
                        key={option.key}
                        htmlFor={id}
                        className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-lg px-2 py-1.5 hover:bg-muted/50"
                      >
                        <span className="min-w-0">
                          <span className="block text-sm font-medium">
                            {option.label}
                            {option.area && option.area !== "coluna" && <span className="ml-2 text-[10px] font-normal uppercase tracking-wide text-muted-foreground">{option.area === "cabeçalho" ? "no cabeçalho" : "ao expandir"}</span>}
                          </span>
                          {(option.hint || option.locked) && (
                            <span className="block text-xs text-muted-foreground">
                              {option.locked ? "Campo essencial, sempre visível" : option.hint}
                            </span>
                          )}
                        </span>
                        <span className="flex shrink-0 items-center gap-2">
                          {busy && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />}
                          <Switch
                            id={id}
                            checked={visible}
                            disabled={option.locked || saving !== null}
                            onCheckedChange={(checked) => toggle(department, option.key, checked)}
                          />
                        </span>
                      </label>
                    );
                    })}
                    </section>
                  ))}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </MainLayout>
  );
}

/** Miniatura do cartão do paciente: mostra as colunas que a equipe vai ver, na ordem do mapa. */
function CardPreview({ columns, header }: { columns: string[]; header: string[] }) {
  return (
    <div className="mb-3 rounded-xl border border-border/70 bg-muted/30 p-2.5" aria-label="Prévia do cartão do paciente">
      <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
        <span className="rounded bg-foreground/10 px-1.5 py-0.5 font-bold">L01</span>
        <span className="font-semibold uppercase">Paciente</span>
        <span className="ml-auto flex flex-wrap gap-1">
          {header.map((label) => <span key={label} className="rounded-md border border-border px-1.5 py-0.5 text-muted-foreground">{label}</span>)}
        </span>
      </div>
      <div className="mt-2 grid gap-px overflow-hidden rounded-lg border border-border/60 bg-border/60" style={{ gridTemplateColumns: `repeat(${Math.max(columns.length, 1)}, minmax(0, 1fr))` }}>
        {columns.map((label) => (
          <div key={label} className="bg-card px-1.5 py-2">
            <p className="text-[9px] font-medium leading-tight text-muted-foreground">{label}</p>
            <div className="mt-1.5 h-1 w-4/5 rounded bg-muted-foreground/20" />
            <div className="mt-1 h-1 w-3/5 rounded bg-muted-foreground/15" />
          </div>
        ))}
      </div>
    </div>
  );
}
