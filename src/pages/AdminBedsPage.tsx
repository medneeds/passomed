import { useState } from "react";
import { AdminShell as MainLayout } from "@/components/platform/PlatformLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Loader2, BedDouble, Save } from "lucide-react";
import { toast } from "sonner";
import { isInpatientDepartment, inpatientSectorLabel } from "@/utils/departments";
import { DEPARTMENTS, DEPARTMENT_LABELS, Department } from "@/contexts/DepartmentContext";
import { useHospital } from "@/contexts/HospitalContext";
import { useSectorBedCapacities } from "@/hooks/useSectorBedCapacities";
import { CONFIGURABLE_SECTORS, getBedPrefix, getSectorGroup, padBed } from "@/utils/bedCapacityStore";
import { supabase } from "@/integrations/supabase/client";
import { BedPlanSummary } from "@/components/BedPlanSummary";
import { Link } from "react-router-dom";
import { Switch } from "@/components/ui/switch";
import { usePlatformInstitution } from "@/components/platform/PlatformLayout";
import { useFieldSettings } from "@/hooks/useFieldSettings";
import {
  isSectorEnabled, isSubsectorEnabled, sectorDisplayName, SECTOR_FORMATS, SECTOR_NAMES_SCOPE, SECTORS_SCOPE,
  SUBSECTOR_DEFAULTS, SUBSECTOR_NAMES_SCOPE, SUBSECTORS_SCOPE, subsectorDisplayName, subsectorNameEntry, subsectorToggleList,
} from "@/lib/fieldSettings";
import { useAutoDraft } from "@/hooks/useAutoDraft";


const SECTOR_LABELS: Record<string, string> = {
  red: "Sala Vermelha",
  yellow: "Observação Amarela",
  blue: "Observação Azul",
};

const UTI_SECTOR_LABELS: Record<string, string> = {
  blue: "UTI 1",
  yellow: "UTI 2",
};

export default function AdminBedsPage() {
  const { currentHospital } = useHospital();
  const { loading, saveCapacity, getCount } = useSectorBedCapacities();
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<string | null>(null);

  const scoped = usePlatformInstitution();
  const { hiddenByDepartment, saveHiddenFields } = useFieldSettings();
  const [names, setNames] = useState<Record<string, string>>({});
  const disabled = hiddenByDepartment[SECTORS_SCOPE] ?? [];
  const enabledCount = DEPARTMENTS.filter((dept) => isSectorEnabled(hiddenByDepartment, dept)).length;

  const toggleSector = async (dept: string, on: boolean) => {
    if (!on && enabledCount <= 1) { toast.error("A instituição precisa de pelo menos um setor ativo."); return; }
    const { error } = await saveHiddenFields(SECTORS_SCOPE, on ? disabled.filter((d) => d !== dept) : [...disabled, dept]);
    if (error) toast.error("Não foi possível salvar. Tente novamente.");
    else toast.success(on ? "Setor ativado nesta instituição." : "Setor desativado: some do mapa, os dados continuam guardados.");
  };
  const saveName = async (dept: string) => {
    const others = (hiddenByDepartment[SECTOR_NAMES_SCOPE] ?? []).filter((item) => !item.startsWith(`${dept}=`));
    const { error } = await saveHiddenFields(SECTOR_NAMES_SCOPE, [...others, `${dept}=${names[dept] ?? ""}`]);
    if (error) toast.error("Não foi possível salvar o nome.");
    else { toast.success("Nome do setor atualizado."); setNames((n) => { const next = { ...n }; delete next[dept]; return next; }); }
  };

  const [areaNames, setAreaNames] = useState<Record<string, string>>({});
  const toggleArea = async (dept: string, sector: string, on: boolean) => {
    const current = hiddenByDepartment[SUBSECTORS_SCOPE] ?? [];
    const activeInDept = Object.keys(SUBSECTOR_DEFAULTS[dept] ?? {}).filter((s) => s !== "outside" && isSubsectorEnabled(hiddenByDepartment, dept, s)).length;
    if (!on && sector !== "outside" && activeInDept <= 1) { toast.error("O setor precisa de pelo menos uma ala ativa."); return; }
    const { error } = await saveHiddenFields(SUBSECTORS_SCOPE, subsectorToggleList(current, dept, sector, on));
    if (error) toast.error("Não foi possível salvar. Tente novamente.");
    else toast.success(on ? "Ala ativada." : "Ala desativada: some do mapa quando não tiver paciente.");
  };
  const saveAreaName = async (dept: string, sector: string) => {
    const k = `${dept}|${sector}`;
    const others = (hiddenByDepartment[SUBSECTOR_NAMES_SCOPE] ?? []).filter((item) => !item.startsWith(`${k}=`));
    const { error } = await saveHiddenFields(SUBSECTOR_NAMES_SCOPE, [...others, subsectorNameEntry(dept, sector, areaNames[k] ?? "")]);
    if (error) toast.error("Não foi possível salvar o nome.");
    else { toast.success("Nome da ala atualizado."); setAreaNames((n) => { const next = { ...n }; delete next[k]; return next; }); }
  };

  const keyOf = (dept: string, sector: string) => `${dept}|${sector}`;

  // Rascunho automático do que foi digitado e ainda não salvo (cada item some do rascunho ao salvar).
  useAutoDraft(currentHospital?.id ? `leitos:${currentHospital.id}` : null, { drafts, names, areaNames }, {
    ready: !loading,
    onRestore: (d) => { setDrafts(d.drafts ?? {}); setNames(d.names ?? {}); setAreaNames(d.areaNames ?? {}); },
    isEmpty: (v) => !Object.keys(v.drafts).length && !Object.keys(v.names).length && !Object.keys(v.areaNames).length,
  });

  const handleSave = async (dept: Department, sector: string) => {
    const k = keyOf(dept, sector);
    const raw = drafts[k];
    const value = raw === undefined ? getCount(dept, sector) : parseInt(raw, 10);
    if (Number.isNaN(value) || value < 0 || value > 60) {
      toast.error("Informe um número entre 0 e 60.");
      return;
    }
    setSaving(k);
    const ok = await saveCapacity(dept, sector, value);
    setSaving(null);
    if (ok) {
      toast.success("Quantitativo de leitos atualizado.");
      // Alerta sobre leitos OCUPADOS acima do novo quantitativo (não são removidos)
      try {
        const prefix = getBedPrefix(dept, sector);
        const { data } = await supabase
          .from("patients")
          .select("bed_number, is_vacant")
          .eq("hospital_unit_id", currentHospital?.id ?? "")
          .eq("department", dept)
          .eq("sector", sector)
          .eq("is_vacant", false);
        const blocked = (data || [])
          .map((p: any) => p.bed_number as string)
          .filter((bn) => {
            if (!bn?.startsWith(prefix)) return false;
            const n = parseInt(bn.slice(prefix.length), 10);
            return !Number.isNaN(n) && n > value;
          });
        if (blocked.length > 0) {
          toast.warning(
            `Leitos ocupados acima do novo limite permanecem no mapa: ${blocked.sort().join(", ")}. Eles serão removidos ao ficarem vagos.`,
            { duration: 8000 },
          );
        }
      } catch {
        /* aviso é opcional */
      }
      setDrafts((d) => {
        const next = { ...d };
        delete next[k];
        return next;
      });
    }

  };

  return (
    <MainLayout>
      <div className="container mx-auto max-w-5xl p-4 md:p-6 space-y-6">
        <div className="flex items-center gap-3">
          <BedDouble className="h-7 w-7 text-primary" />
          <div>
            <h1 className="text-2xl font-bold">Setores e leitos</h1>
            <p className="text-sm text-muted-foreground">
              {currentHospital?.name ?? "Unidade atual"} — ative os setores que a instituição tem, dê o nome
              que ela usa e, em cada ala, o nome e a quantidade de leitos. Quando o contrato aumentar, é aqui
              que se ajusta. São quatro formatos de mapa: emergência adulto, emergência pediátrica, UTI e enfermaria.
            </p>
          </div>
        </div>

        <BedPlanSummary />
        {scoped && (
          <p className="text-sm text-muted-foreground">
            Plano, valor e situação do contrato ficam em{" "}
            <Link to={`/admin/institutions/${scoped.id}/contrato`} className="font-medium text-foreground underline underline-offset-4">Contrato</Link>.
            O que cada setor registra fica em{" "}
            <Link to={`/admin/institutions/${scoped.id}/campos`} className="font-medium text-foreground underline underline-offset-4">Campos e funções</Link>.
          </p>
        )}

        {loading ? (
          <div className="flex items-center gap-2 text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Carregando configuração...
          </div>
        ) : (
          DEPARTMENTS.map((dept) => {
            const sectors = CONFIGURABLE_SECTORS[getSectorGroup(dept)];
            const format = SECTOR_FORMATS.find((item) => item.key === dept);
            const active = isSectorEnabled(hiddenByDepartment, dept);
            const savedName = sectorDisplayName(hiddenByDepartment, dept);
            const nameDraft = names[dept] ?? savedName;
            const totalBeds = sectors.reduce((sum, sector) => sum + getCount(dept, sector), 0);
            return (
              <Card key={dept} className={active ? undefined : "opacity-70"}>
                <CardHeader>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <CardTitle className="text-lg">{savedName}</CardTitle>
                        <Badge variant="outline" className="whitespace-nowrap">Formato: {format?.label ?? DEPARTMENT_LABELS[dept]}</Badge>
                        {active && <Badge variant="secondary" className="whitespace-nowrap tabular-nums">{totalBeds} leitos</Badge>}
                      </div>
                      <CardDescription className="mt-1">{format?.format}</CardDescription>
                    </div>
                    <label className="flex shrink-0 cursor-pointer items-center gap-2 text-sm">
                      <span className="text-muted-foreground">{active ? "Ativo" : "Desativado"}</span>
                      <Switch checked={active} onCheckedChange={(on) => toggleSector(dept, on)} aria-label={`Setor ${savedName} ativo nesta instituição`} />
                    </label>
                  </div>
                </CardHeader>
                {active && <CardContent className="space-y-4">
                  <div className="flex flex-wrap items-end gap-2">
                    <label className="min-w-[220px] flex-1 text-xs font-medium text-muted-foreground">
                      Nome do setor nesta instituição
                      <Input className="mt-1" maxLength={40} value={nameDraft} onChange={(e) => setNames((n) => ({ ...n, [dept]: e.target.value }))} />
                    </label>
                    <Button size="sm" variant="outline" onClick={() => saveName(dept)} disabled={nameDraft.trim() === savedName}>
                      <Save className="h-4 w-4" /><span className="ml-1">Salvar nome</span>
                    </Button>
                  </div>
                  {sectors.map((sector) => {
                    const k = keyOf(dept, sector);
                    const current = getCount(dept, sector);
                    const draft = drafts[k] ?? String(current);
                    const prefix = getBedPrefix(dept, sector);
                    const count = parseInt(draft, 10);
                    const preview =
                      Number.isNaN(count) || count <= 0
                        ? "Nenhum leito fixo"
                        : `${padBed(prefix, 1)} — ${padBed(prefix, count)}`;
                    const label = subsectorDisplayName(hiddenByDepartment, dept, sector);
                    const areaActive = isSubsectorEnabled(hiddenByDepartment, dept, sector);
                    const areaDraft = areaNames[k] ?? label;
                    return (
                      <div
                        key={sector}
                        className={`flex flex-wrap items-end justify-between gap-3 rounded-lg border p-3 ${areaActive ? "" : "opacity-60"}`}
                      >
                        <div className="flex min-w-[240px] flex-1 items-end gap-2">
                          <Switch checked={areaActive} onCheckedChange={(on) => toggleArea(dept, sector, on)} aria-label={`Ala ${label} ativa`} className="mb-2" />
                          <label className="flex-1 text-xs text-muted-foreground">
                            Ala · prefixo <Badge variant="secondary">{prefix}</Badge> · {preview}
                            <span className="mt-1 flex gap-2">
                              <Input maxLength={40} value={areaDraft} disabled={!areaActive} onChange={(e) => setAreaNames((n) => ({ ...n, [k]: e.target.value }))} />
                              <Button size="sm" variant="outline" className="h-10" onClick={() => saveAreaName(dept, sector)} disabled={!areaActive || areaDraft.trim() === label}>Salvar nome</Button>
                            </span>
                          </label>
                        </div>
                        <div className="flex items-center gap-2">
                          <Input
                            type="number"
                            min={0}
                            max={60}
                            className="w-24"
                            aria-label={`Leitos fixos em ${label}`}
                            disabled={!areaActive}
                            value={draft}
                            onChange={(e) =>
                              setDrafts((d) => ({ ...d, [k]: e.target.value }))
                            }
                          />
                          <Button
                            size="sm"
                            onClick={() => handleSave(dept, sector)}
                            disabled={saving === k || draft === String(current)}
                          >
                            {saving === k ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Save className="h-4 w-4" />
                            )}
                            <span className="ml-1">Salvar leitos</span>
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                  {SUBSECTOR_DEFAULTS[dept]?.outside && (() => {
                    const k = `${dept}|outside`;
                    const label = subsectorDisplayName(hiddenByDepartment, dept, "outside");
                    const areaActive = isSubsectorEnabled(hiddenByDepartment, dept, "outside");
                    const areaDraft = areaNames[k] ?? label;
                    return (
                      <div className={`flex flex-wrap items-end gap-3 rounded-lg border border-dashed p-3 ${areaActive ? "" : "opacity-60"}`}>
                        <Switch checked={areaActive} onCheckedChange={(on) => toggleArea(dept, "outside", on)} aria-label={`${label} ativa`} className="mb-2" />
                        <label className="min-w-[240px] flex-1 text-xs text-muted-foreground">
                          Fora das alas · sem leito fixo, para pacientes em vigilância aguardando alocação
                          <span className="mt-1 flex gap-2">
                            <Input maxLength={40} value={areaDraft} disabled={!areaActive} onChange={(e) => setAreaNames((n) => ({ ...n, [k]: e.target.value }))} />
                            <Button size="sm" variant="outline" className="h-10" onClick={() => saveAreaName(dept, "outside")} disabled={!areaActive || areaDraft.trim() === label}>Salvar nome</Button>
                          </span>
                        </label>
                      </div>
                    );
                  })()}
                </CardContent>}
              </Card>
            );
          })
        )}
      </div>
    </MainLayout>
  );
}
