import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AdminShell, PlatformLayout, usePlatformInstitution } from "@/components/platform/PlatformLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowRight, Building2, Loader2, Pencil, Plus } from "lucide-react";
import { clearDraft, readDraft, writeDraft } from "@/lib/localDraft";
import { toast } from "sonner";
import { db } from "@/integrations/supabase/untyped";
import { useFieldSettings } from "@/hooks/useFieldSettings";
import { isSectorEnabled, isSubsectorEnabled, sectorDisplayName, subsectorDisplayName } from "@/lib/fieldSettings";
import {
  annualCents, billableBeds, BillingCycle, CONTRACT_STATUS_LABEL, formatBRL, monthlyCents,
  PRICE_PER_BED_CENTS, SETUP_FEE_CENTS,
} from "@/lib/billing";

interface OverviewRow {
  hospital_unit_id: string;
  hospital_name: string;
  state_abbreviation: string | null;
  slug: string | null;
  status: string | null;
  contracted_beds: number | null;
  configured_beds: number;
  price_per_bed_cents: number;
  monthly_cents: number;
  started_on: string | null;
  billing_cycle?: BillingCycle | null;
  billable_beds?: number | null;
}

const UE = "URGÊNCIA E EMERGÊNCIA ADULTO";
const UE_PED = "URGÊNCIA E EMERGÊNCIA PEDIÁTRICA";

/** Setores que podem ser contratados, na ordem em que aparecem no formulário. */
const SECTORS: { department: string; sector: string; label: string }[] = [
  { department: UE, sector: "red", label: "UE Adulto · Sala Vermelha" },
  { department: UE, sector: "yellow", label: "UE Adulto · Observação Amarela" },
  { department: UE, sector: "blue", label: "UE Adulto · Observação Azul" },
  { department: UE_PED, sector: "red", label: "UE Pediátrica · Sala Vermelha" },
  { department: UE_PED, sector: "yellow", label: "UE Pediátrica · Observação Amarela" },
  { department: UE_PED, sector: "blue", label: "UE Pediátrica · Observação Azul" },
  { department: "UTI", sector: "blue", label: "UTI 1" },
  { department: "UTI", sector: "yellow", label: "UTI 2" },
  { department: "UTI", sector: "green", label: "UTI 3" },
  { department: "UTI", sector: "purple", label: "UTI 4" },
  { department: "ENFERMARIA", sector: "blue", label: "Enfermaria 1" },
  { department: "ENFERMARIA", sector: "yellow", label: "Enfermaria 2" },
  { department: "ENFERMARIA", sector: "green", label: "Enfermaria 3" },
  { department: "ENFERMARIA", sector: "purple", label: "Enfermaria 4" },
];
const keyOf = (department: string, sector: string) => `${department}|${sector}`;

export default function AdminInstitutionsPage() {
  // Dentro de uma instituição, a tela mostra só o contrato dela.
  const scoped = usePlatformInstitution();
  const Shell = scoped ? AdminShell : PlatformLayout;
  const [allRows, setRows] = useState<OverviewRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<OverviewRow | null>(null);
  const [beds, setBeds] = useState<Record<string, string>>({});
  const [status, setStatus] = useState("trial");
  const [price, setPrice] = useState("19,90");
  const [cycle, setCycle] = useState<BillingCycle>("monthly");
  const [saving, setSaving] = useState(false);
  // Dentro da instituição, o contrato mostra os nomes que ela deu aos setores e alas.
  const { hiddenByDepartment } = useFieldSettings();
  const sectorLabel = (department: string, sector: string, fallback: string) =>
    scoped ? `${sectorDisplayName(hiddenByDepartment, department)} · ${subsectorDisplayName(hiddenByDepartment, department, sector)}` : fallback;

  const rows = useMemo(() => (scoped ? allRows.filter((row) => row.hospital_unit_id === scoped.id) : allRows), [allRows, scoped]);

  const load = useCallback(async () => {
    const { data, error } = await db.rpc("platform_billing_overview");
    if (error) toast.error("Não foi possível carregar as instituições: " + error.message);
    else setRows((data || []) as OverviewRow[]);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const totals = useMemo(() => {
    const billable = rows.filter((row) => row.status === "active");
    return {
      institutions: rows.length,
      activeInstitutions: billable.length,
      activeBeds: billable.reduce((sum, row) => sum + (row.contracted_beds ?? 0), 0),
      mrrCents: billable.reduce((sum, row) => sum + row.monthly_cents, 0),
    };
  }, [rows]);

  const openEditor = async (row: OverviewRow) => {
    setEditing(row);
    setStatus(row.status ?? "trial");
    setCycle(row.billing_cycle === "annual" ? "annual" : "monthly");
    // Sem contrato ainda: começa no preço de tabela.
    const cents = row.contracted_beds === null ? PRICE_PER_BED_CENTS : (row.price_per_bed_cents ?? PRICE_PER_BED_CENTS);
    setPrice((cents / 100).toFixed(2).replace(".", ","));
    const { data } = await db
      .from("sector_bed_capacities")
      .select("department, sector, fixed_bed_count")
      .eq("hospital_unit_id", row.hospital_unit_id);
    const next: Record<string, string> = {};
    SECTORS.forEach(({ department, sector }) => {
      const found = (data || []).find((c: { department: string; sector: string }) => c.department === department && c.sector === sector);
      // Sem contrato ainda: começa zerado para o operador digitar só o que foi vendido.
      next[keyOf(department, sector)] = found ? String(found.fixed_bed_count) : "0";
    });
    baseline.current = JSON.stringify({
      beds: next, status: row.status ?? "trial",
      price: (cents / 100).toFixed(2).replace(".", ","),
      cycle: row.billing_cycle === "annual" ? "annual" : "monthly",
    });
    // Contrato que ficou pela metade neste navegador volta como estava.
    const kept = readDraft<{ beds: Record<string, string>; status: string; price: string; cycle: BillingCycle }>(`contract.${row.hospital_unit_id}`);
    if (kept) {
      setBeds({ ...next, ...kept.beds });
      setStatus(kept.status); setPrice(kept.price); setCycle(kept.cycle);
      setDraftRestored(true);
    } else {
      setBeds(next);
      setDraftRestored(false);
    }
    setDraftReady(row.hospital_unit_id);
  };
  const baseline = useRef("");
  const [draftRestored, setDraftRestored] = useState(false);
  const [draftReady, setDraftReady] = useState<string | null>(null);
  useEffect(() => {
    if (!editing || draftReady !== editing.hospital_unit_id) return;
    // Só vira rascunho o que difere do que está gravado.
    const now = { beds, status, price, cycle };
    if (JSON.stringify(now) === baseline.current) clearDraft(`contract.${editing.hospital_unit_id}`);
    else writeDraft(`contract.${editing.hospital_unit_id}`, now);
  }, [beds, status, price, cycle, editing, draftReady]);
  const discardDraft = () => {
    if (!editing) return;
    clearDraft(`contract.${editing.hospital_unit_id}`);
    setDraftReady(null);
    void openEditor(editing);
  };

  // Dentro da instituição o contrato lista só o que ela usa; ala desligada com leitos continua à vista.
  const [showAllSectors, setShowAllSectors] = useState(false);
  const isOff = (department: string, sector: string) =>
    !!scoped && (!isSectorEnabled(hiddenByDepartment, department) || !isSubsectorEnabled(hiddenByDepartment, department, sector));
  const hasBeds = (department: string, sector: string) => parseInt(beds[keyOf(department, sector)] ?? "0", 10) > 0;
  const offSectors = SECTORS.filter(({ department, sector }) => isOff(department, sector) && !hasBeds(department, sector));
  const hiddenCount = offSectors.length;
  const visibleSectors = showAllSectors ? SECTORS : SECTORS.filter((item) => !offSectors.includes(item));

  const draftTotal = SECTORS.reduce((sum, { department, sector }) => {
    const value = parseInt(beds[keyOf(department, sector)] ?? "0", 10);
    return sum + (Number.isNaN(value) ? 0 : Math.max(0, value));
  }, 0);
  const priceCents = Math.round(parseFloat(price.replace(",", ".")) * 100);
  const priceValid = Number.isFinite(priceCents) && priceCents >= 0;

  const draftBillable = billableBeds(draftTotal);
  const draftSummary = !priceValid
    ? ""
    : cycle === "annual"
      ? `${formatBRL(annualCents(draftBillable, priceCents))} por ano, implantação isenta`
      : `${formatBRL(monthlyCents(draftBillable, priceCents))} por mês + implantação de ${formatBRL(SETUP_FEE_CENTS)}`;

  const handleSave = async () => {
    if (!editing) return;
    if (!priceValid) {
      toast.error("Informe um preço por leito válido.");
      return;
    }
    const invalid = SECTORS.some(({ department, sector }) => {
      const value = parseInt(beds[keyOf(department, sector)] ?? "0", 10);
      return Number.isNaN(value) || value < 0 || value > 60;
    });
    if (invalid) {
      toast.error("Cada setor aceita de 0 a 60 leitos.");
      return;
    }
    setSaving(true);
    const { error } = await db.rpc("provision_unit_beds", {
      p_hospital_unit_id: editing.hospital_unit_id,
      p_beds: SECTORS.map(({ department, sector }) => ({
        department, sector, beds: parseInt(beds[keyOf(department, sector)] ?? "0", 10),
      })),
      p_status: status,
      p_price_per_bed_cents: priceCents,
      p_billing_cycle: cycle,
    });
    setSaving(false);
    if (error) {
      toast.error("Não foi possível salvar o contrato: " + error.message);
      return;
    }
    clearDraft(`contract.${editing.hospital_unit_id}`);
    setDraftReady(null);
    toast.success(`Contrato salvo: ${draftTotal} leitos, ${draftSummary}.`);
    setEditing(null);
    load();
  };

  return (
    <Shell>
      <div className="container mx-auto max-w-6xl p-4 md:p-6 space-y-6">
        <div className="flex items-center gap-3">
          <Building2 className="h-7 w-7 text-primary" />
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-bold">{scoped ? "Contrato" : "Instituições"}</h1>
            <p className="text-sm text-muted-foreground">
              {scoped
                ? `Plano, leitos contratados, valor e situação do contrato de ${scoped.name}.`
                : "Unidades cadastradas, leitos contratados e mensalidade. Abra uma instituição para cuidar da marca, dos leitos, do coordenador e da equipe dela."}
            </p>
          </div>
          {!scoped && (
            <Button asChild>
              <Link to="/admin/units"><Plus className="h-4 w-4" /><span className="ml-1.5">Cadastrar unidade</span></Link>
            </Button>
          )}
        </div>

        {!scoped && <div className="grid gap-3 sm:grid-cols-3">
          <Stat label="Instituições" value={`${totals.activeInstitutions} ativas de ${totals.institutions}`} />
          <Stat label="Leitos em contratos ativos" value={String(totals.activeBeds)} />
          <Stat label="Receita mensal recorrente" value={formatBRL(totals.mrrCents)} />
        </div>}

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">{scoped ? "Contrato" : "Unidades cadastradas"}</CardTitle>
            <CardDescription>
              Só contratos com situação “Ativo” entram na receita e geram fatura mensal.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center gap-2 text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Carregando…
              </div>
            ) : rows.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nenhuma unidade cadastrada. Comece em “Cadastrar unidade”.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <tr className="border-b">
                      <th className="py-2 pr-3 font-medium">Instituição</th>
                      <th className="hidden py-2 pr-3 font-medium sm:table-cell">Situação</th>
                      <th className="py-2 pr-3 text-right font-medium">Leitos</th>
                      <th className="hidden py-2 pr-3 text-right font-medium md:table-cell">Configurados</th>
                      <th className="py-2 pr-3 text-right font-medium">Receita/mês</th>
                      <th className="py-2 font-medium"><span className="sr-only">Ações</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.hospital_unit_id} className="border-b last:border-0">
                        <td className="min-w-0 py-2 pr-3">
                          {scoped ? <p className="font-medium">{row.hospital_name}</p> : <Link to={`/admin/institutions/${row.hospital_unit_id}`} className="font-medium hover:underline">{row.hospital_name}</Link>}
                          <div className="mt-1 sm:hidden"><StatusBadge status={row.status} /></div>
                          <p className="break-all text-xs text-muted-foreground">
                            {[row.state_abbreviation, row.slug ? `/auth?i=${row.slug}` : null].filter(Boolean).join(" · ")}
                          </p>
                        </td>
                        <td className="hidden py-2 pr-3 sm:table-cell">
                          <StatusBadge status={row.status} />
                        </td>
                        <td className="py-2 pr-3 text-right tabular-nums">{row.contracted_beds ?? "—"}</td>
                        <td className="hidden py-2 pr-3 text-right tabular-nums md:table-cell">{row.configured_beds}</td>
                        <td className="py-2 pr-3 text-right tabular-nums">
                          {row.contracted_beds === null ? "—" : formatBRL(row.monthly_cents)}
                          {row.billing_cycle === "annual" && (
                            <span className="block text-[11px] font-normal text-muted-foreground">plano anual ÷ 12</span>
                          )}
                        </td>
                        <td className="py-2 text-right">
                          <Button variant={scoped && row.contracted_beds === null ? "default" : "outline"} size="sm" onClick={() => openEditor(row)}>
                            <Pencil className="h-3.5 w-3.5" />
                            <span className="ml-1.5 hidden sm:inline">{scoped && row.contracted_beds === null ? "Definir contrato" : "Contrato"}</span>
                            <span className="sr-only sm:hidden">Editar contrato de {row.hospital_name}</span>
                          </Button>
                          {!scoped && (
                            <Button asChild size="sm" className="ml-2">
                              <Link to={`/admin/institutions/${row.hospital_unit_id}`}>Gerenciar <ArrowRight className="ml-1 h-3.5 w-3.5" /></Link>
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={!!editing} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Contrato — {editing?.hospital_name}</DialogTitle>
            <DialogDescription>
              Informe os leitos vendidos por setor. O hospital não consegue configurar mais leitos do que o total daqui.
            </DialogDescription>
            {draftRestored && (
              <p className="rounded-md border border-amber-300/60 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                Recuperamos o que você tinha preenchido e ainda não salvou.{" "}
                <button type="button" className="font-medium underline underline-offset-2" onClick={discardDraft}>Descartar</button>
              </p>
            )}
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Situação</Label>
                <Select value={status} onValueChange={setStatus}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(CONTRACT_STATUS_LABEL).map(([value, label]) => (
                      <SelectItem key={value} value={value}>{label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="price">Preço por leito (R$)</Label>
                <Input id="price" inputMode="decimal" value={price} aria-invalid={!priceValid}
                  onChange={(e) => setPrice(e.target.value)} />
              </div>
              <div className="col-span-2 space-y-1.5 sm:col-span-1">
                <Label>Plano</Label>
                <Select value={cycle} onValueChange={(value) => setCycle(value as BillingCycle)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="monthly">Mensal</SelectItem>
                    <SelectItem value="annual">Anual à vista</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              {visibleSectors.map(({ department, sector, label }) => (
                <div key={keyOf(department, sector)} className="flex items-center justify-between gap-3">
                  <Label htmlFor={keyOf(department, sector)} className={`font-normal ${isOff(department, sector) ? "text-muted-foreground" : ""}`}>
                    {sectorLabel(department, sector, label)}
                    {isOff(department, sector) && <span className="ml-1.5 text-xs">(desativado)</span>}
                  </Label>
                  <Input
                    id={keyOf(department, sector)} type="number" min={0} max={60} className="w-24"
                    value={beds[keyOf(department, sector)] ?? "0"}
                    onChange={(e) => setBeds((current) => ({ ...current, [keyOf(department, sector)]: e.target.value }))}
                  />
                </div>
              ))}
            </div>

            {scoped && hiddenCount > 0 && (
              <button type="button" onClick={() => setShowAllSectors((value) => !value)} className="text-xs font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground">
                {showAllSectors ? "Mostrar só os setores ativos" : `Mostrar também ${hiddenCount} ${hiddenCount === 1 ? "ala desativada" : "alas desativadas"}`}
              </button>
            )}

            <div className="rounded-lg border bg-muted/40 p-3 text-sm">
              <span className="font-medium">{draftTotal} leitos</span>
              {draftBillable !== draftTotal && draftTotal > 0 && (
                <span className="text-muted-foreground"> (fatura pelo mínimo de {draftBillable})</span>
              )}
              {priceValid && draftTotal > 0 && (
                <> × {formatBRL(priceCents)} = <span className="font-semibold">{draftSummary}</span></>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>Cancelar</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Salvar contrato
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Shell>
  );
}

function StatusBadge({ status }: { status: string | null }) {
  if (!status) return <span className="text-xs text-muted-foreground">Sem contrato</span>;
  return (
    <Badge variant={status === "active" ? "default" : "secondary"} className="whitespace-nowrap">
      {CONTRACT_STATUS_LABEL[status] ?? status}
    </Badge>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className="mt-1 text-2xl font-bold tabular-nums">{value}</p>
      </CardContent>
    </Card>
  );
}
