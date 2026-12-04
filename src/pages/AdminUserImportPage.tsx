import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AdminShell as MainLayout } from "@/components/platform/PlatformLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, CheckCircle2, Copy, Download, FileSpreadsheet, Link2, Loader2, RefreshCw, Trash2, Upload, Users } from "lucide-react";
import { toast } from "sonner";
import { db } from "@/integrations/supabase/untyped";
import { useHospital } from "@/contexts/HospitalContext";
import { downloadTemplate, firstAccessUrl, formatCpf, parseSheet, readSpreadsheet, ROLE_OPTIONS, type ParsedRow } from "@/lib/userImport";

interface ImportResult {
  row: number;
  ok: boolean;
  error: string | null;
  full_name: string;
  username: string | null;
  token: string | null;
}

interface Invite {
  id: string;
  full_name: string;
  username: string;
  role: string;
  status: string;
  expires_at: string;
  created_at: string;
}

const roleLabel = (value: string) => ROLE_OPTIONS.find((role) => role.value === value)?.label ?? value;

async function copyText(text: string, message: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(message);
  } catch {
    toast.error("Não foi possível copiar. Selecione o texto e copie manualmente.");
  }
}

/**
 * Importação da equipe por planilha. Cada pessoa importada recebe um link de
 * primeiro acesso: confirma o CPF e define a própria senha. O link só aparece
 * aqui, logo após a importação (ou ao gerar um novo).
 */
export default function AdminUserImportPage() {
  const { currentHospital } = useHospital();
  const unitName = currentHospital?.name ?? "";
  const fileRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [missing, setMissing] = useState<string[]>([]);
  const [reading, setReading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [results, setResults] = useState<ImportResult[] | null>(null);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [freshLinks, setFreshLinks] = useState<Record<string, string>>({});
  const [busyInvite, setBusyInvite] = useState<string | null>(null);

  const loadInvites = useCallback(async () => {
    if (!currentHospital?.id) return;
    const { data, error } = await db
      .from("user_invites")
      .select("id, full_name, username, role, status, expires_at, created_at")
      .eq("hospital_unit_id", currentHospital.id)
      .in("status", ["pending", "locked"])
      .order("created_at", { ascending: false });
    if (!error) setInvites((data || []) as Invite[]);
  }, [currentHospital?.id]);

  useEffect(() => { loadInvites(); }, [loadInvites]);

  const valid = useMemo(() => rows.filter((row) => row.errors.length === 0), [rows]);
  const invalid = rows.length - valid.length;

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setReading(true);
    setResults(null);
    try {
      const parsed = parseSheet(await readSpreadsheet(file), unitName);
      setRows(parsed.rows);
      setMissing(parsed.missingColumns);
      setFileName(file.name);
      if (parsed.missingColumns.length === 0 && parsed.rows.length === 0) toast.error("A planilha não tem nenhuma pessoa preenchida.");
    } catch {
      toast.error("Não foi possível ler o arquivo. Use o modelo em .xlsx ou um .csv.");
    } finally {
      setReading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const runImport = async () => {
    if (!currentHospital?.id || valid.length === 0 || importing) return;
    setImporting(true);
    const { data, error } = await db.rpc("import_unit_users", {
      p_hospital_unit_id: currentHospital.id,
      p_rows: valid.map((row) => row.data),
    });
    setImporting(false);
    if (error) {
      toast.error("Importação não concluída: " + error.message);
      return;
    }
    // O banco numera pelo que recebeu; aqui volta para a linha da planilha.
    const mapped = ((data || []) as ImportResult[]).map((result) => ({ ...result, row: valid[result.row - 1]?.line ?? result.row }));
    setResults(mapped);
    setRows([]);
    setFileName("");
    const done = mapped.filter((result) => result.ok).length;
    if (done > 0) toast.success(`${done} ${done === 1 ? "pessoa importada" : "pessoas importadas"}. Envie os links de primeiro acesso.`);
    else toast.error("Nenhuma pessoa foi importada. Veja o motivo em cada linha.");
    loadInvites();
  };

  const okResults = (results || []).filter((result) => result.ok && result.token);
  const linksText = okResults
    .map((result) => `${result.full_name} — usuário ${result.username}\n${firstAccessUrl(result.token!)}`)
    .join("\n\n");

  const reissue = async (invite: Invite) => {
    setBusyInvite(invite.id);
    const { data, error } = await db.rpc("reissue_user_invite", { p_invite_id: invite.id });
    setBusyInvite(null);
    if (error || !data) {
      toast.error("Não foi possível gerar um novo link.");
      return;
    }
    const url = firstAccessUrl(data as string);
    setFreshLinks((current) => ({ ...current, [invite.id]: url }));
    copyText(url, "Novo link copiado. O anterior deixou de valer.");
    loadInvites();
  };

  const cancel = async (invite: Invite) => {
    setBusyInvite(invite.id);
    const { error } = await db.rpc("cancel_user_invite", { p_invite_id: invite.id });
    setBusyInvite(null);
    if (error) toast.error("Não foi possível cancelar o convite.");
    else {
      toast.success("Convite cancelado.");
      loadInvites();
    }
  };

  return (
    <MainLayout>
      <div className="container mx-auto max-w-6xl space-y-6 p-4 md:p-6">
        <div className="flex items-center gap-3">
          <Users className="h-7 w-7 text-primary" />
          <div>
            <h1 className="text-2xl font-bold">Importar equipe</h1>
            <p className="text-sm text-muted-foreground">
              Unidade: <strong className="text-foreground">{unitName || "nenhuma selecionada"}</strong>. Cada pessoa define a própria senha no primeiro acesso.
            </p>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base"><FileSpreadsheet className="h-4 w-4 text-primary" /> 1. Baixe o modelo</CardTitle>
              <CardDescription>Planilha padrão do PassoMed, com as colunas certas, uma linha de exemplo e as instruções.</CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="outline" disabled={!unitName} onClick={() => downloadTemplate(unitName).catch(() => toast.error("Não foi possível gerar o modelo."))}>
                <Download className="mr-2 h-4 w-4" /> Baixar modelo (.xlsx)
              </Button>
              <p className="mt-3 text-xs text-muted-foreground">
                Colunas: nome completo, CPF, data de nascimento, e-mail, telefone, CRM, UF do CRM, hospital, papel e setores.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base"><Upload className="h-4 w-4 text-primary" /> 2. Envie a planilha preenchida</CardTitle>
              <CardDescription>Nada é gravado ao enviar: primeiro você confere as linhas, depois confirma.</CardDescription>
            </CardHeader>
            <CardContent>
              <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(event) => onFile(event.target.files?.[0])} />
              <Button disabled={!unitName || reading} onClick={() => fileRef.current?.click()}>
                {reading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
                Escolher arquivo
              </Button>
              {fileName && <p className="mt-3 text-xs text-muted-foreground">Arquivo: {fileName}</p>}
            </CardContent>
          </Card>
        </div>

        {missing.length > 0 && (
          <Card className="border-destructive/40">
            <CardContent className="flex items-start gap-3 pt-6 text-sm">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
              <p>A planilha não tem {missing.length === 1 ? "a coluna" : "as colunas"} <strong>{missing.join(", ")}</strong>. Use o modelo padrão sem renomear o cabeçalho.</p>
            </CardContent>
          </Card>
        )}

        {rows.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">3. Confira e confirme</CardTitle>
              <CardDescription>
                {valid.length} {valid.length === 1 ? "linha pronta" : "linhas prontas"}
                {invalid > 0 ? ` · ${invalid} com erro (${invalid === 1 ? "fica" : "ficam"} de fora; corrija na planilha e envie de novo)` : ""}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="max-h-[26rem] overflow-auto rounded-lg border">
                <table className="w-full min-w-[720px] text-sm">
                  <thead className="sticky top-0 bg-muted text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2">Linha</th><th className="px-3 py-2">Nome</th><th className="px-3 py-2">CPF</th>
                      <th className="px-3 py-2">Nascimento</th><th className="px-3 py-2">CRM</th><th className="px-3 py-2">Papel</th>
                      <th className="px-3 py-2">Setores</th><th className="px-3 py-2">Situação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.line} className={`border-t ${row.errors.length ? "bg-destructive/5" : ""}`}>
                        <td className="px-3 py-2 tabular-nums text-muted-foreground">{row.line}</td>
                        <td className="px-3 py-2 font-medium">{row.data.full_name || "—"}</td>
                        <td className="px-3 py-2 tabular-nums">{row.data.cpf ? formatCpf(row.data.cpf) : "—"}</td>
                        <td className="px-3 py-2 tabular-nums">{row.data.birth_date ? row.data.birth_date.split("-").reverse().join("/") : "—"}</td>
                        <td className="px-3 py-2">{[row.data.crm, row.data.crm_state].filter(Boolean).join("/") || "—"}</td>
                        <td className="px-3 py-2">{row.roleLabel || "—"}</td>
                        <td className="px-3 py-2 text-xs">{row.data.departments.join(", ") || "—"}</td>
                        <td className="px-3 py-2">
                          {row.errors.length === 0
                            ? <span className="inline-flex items-center gap-1 text-emerald-700"><CheckCircle2 className="h-3.5 w-3.5" /> Pronta</span>
                            : <span className="text-xs text-destructive">{row.errors.join("; ")}</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Button disabled={valid.length === 0 || importing} onClick={runImport}>
                  {importing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Users className="mr-2 h-4 w-4" />}
                  Importar {valid.length} {valid.length === 1 ? "pessoa" : "pessoas"} para {unitName}
                </Button>
                <Button variant="ghost" disabled={importing} onClick={() => { setRows([]); setFileName(""); }}>Descartar</Button>
              </div>
            </CardContent>
          </Card>
        )}

        {results && (
          <Card className="border-primary/40">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base"><Link2 className="h-4 w-4 text-primary" /> Links de primeiro acesso</CardTitle>
              <CardDescription>
                Copie agora: por segurança eles não ficam guardados e não aparecem de novo. Cada link vale por 30 dias e só funciona com o CPF da pessoa.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {okResults.length > 0 && (
                <Button onClick={() => copyText(linksText, "Todos os links copiados.")}><Copy className="mr-2 h-4 w-4" /> Copiar todos ({okResults.length})</Button>
              )}
              <ul className="divide-y rounded-lg border">
                {results.map((result) => (
                  <li key={result.row} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2.5 text-sm">
                    <span className="w-14 shrink-0 text-xs tabular-nums text-muted-foreground">Linha {result.row}</span>
                    <span className="min-w-0 flex-1 truncate font-medium">{result.full_name}</span>
                    {result.ok && result.token ? (
                      <>
                        <Badge variant="outline">{result.username}</Badge>
                        <Button size="sm" variant="outline" onClick={() => copyText(firstAccessUrl(result.token!), `Link de ${result.full_name.split(" ")[0]} copiado.`)}>
                          <Copy className="mr-1.5 h-3.5 w-3.5" /> Copiar link
                        </Button>
                      </>
                    ) : (
                      <span className="text-xs text-destructive">{result.error}</span>
                    )}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Aguardando o primeiro acesso</CardTitle>
            <CardDescription>Quem já foi importado e ainda não definiu a senha. Gerar um novo link invalida o anterior.</CardDescription>
          </CardHeader>
          <CardContent>
            {invites.length === 0 ? (
              <p className="text-sm text-muted-foreground">Ninguém pendente nesta unidade.</p>
            ) : (
              <ul className="divide-y rounded-lg border">
                {invites.map((invite) => (
                  <li key={invite.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2.5 text-sm">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{invite.full_name}</p>
                      <p className="text-xs text-muted-foreground">
                        {invite.username.toUpperCase()} · {roleLabel(invite.role)} · vence em {new Date(invite.expires_at).toLocaleDateString("pt-BR")}
                      </p>
                      {freshLinks[invite.id] && <p className="mt-1 break-all text-xs text-primary">{freshLinks[invite.id]}</p>}
                    </div>
                    {invite.status === "locked" && <Badge variant="destructive">Bloqueado por tentativas</Badge>}
                    <Button size="sm" variant="outline" disabled={busyInvite === invite.id} onClick={() => reissue(invite)}>
                      <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Novo link
                    </Button>
                    <Button size="sm" variant="ghost" disabled={busyInvite === invite.id} onClick={() => cancel(invite)} aria-label={`Cancelar convite de ${invite.full_name}`}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  );
}
