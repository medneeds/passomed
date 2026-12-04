import { useState } from "react";
import { AdminShell } from "@/components/platform/PlatformLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { FileText, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useHospital } from "@/contexts/HospitalContext";
import { useFieldSettings } from "@/hooks/useFieldSettings";
import { DOCUMENT_CATALOG, DOCUMENTS_SCOPE } from "@/lib/fieldSettings";

/** Atribuição de documentos: quais categorias a equipe desta instituição enxerga. */
export default function AdminDocumentsPage() {
  const { currentHospital } = useHospital();
  const { hiddenByDepartment, saveHiddenFields } = useFieldSettings();
  const [saving, setSaving] = useState<string | null>(null);
  const hidden = hiddenByDepartment[DOCUMENTS_SCOPE] ?? [];
  const visibleCount = DOCUMENT_CATALOG.filter((doc) => !doc.unavailable && !hidden.includes(doc.key)).length;

  const toggle = async (key: string, visible: boolean) => {
    setSaving(key);
    const { error } = await saveHiddenFields(DOCUMENTS_SCOPE, visible ? hidden.filter((k) => k !== key) : [...hidden, key]);
    setSaving(null);
    if (error) toast.error("Não foi possível salvar. Tente novamente.");
    else toast.success(visible ? "Documento atribuído à instituição." : "Documento retirado da instituição.");
  };

  return (
    <AdminShell>
      <div className="container mx-auto max-w-3xl space-y-6 p-4 md:p-6">
        <div className="flex items-center gap-3">
          <FileText className="h-7 w-7 text-primary" />
          <div>
            <h1 className="text-2xl font-bold">Documentos</h1>
            <p className="text-sm text-muted-foreground">
              {currentHospital?.name ?? "Unidade atual"} — escolha quais protocolos e formulários a equipe enxerga
              no menu e na central de documentos. Todos saem com a marca da instituição.
            </p>
          </div>
        </div>
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <CardTitle className="text-lg">Categorias atribuídas</CardTitle>
              <Badge variant="secondary" className="whitespace-nowrap">{visibleCount} de {DOCUMENT_CATALOG.length}</Badge>
            </div>
            <CardDescription>Conjunto da rede já implantado. Documentos próprios da instituição (arquivos enviados por ela) ainda estão em construção.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-1">
            {DOCUMENT_CATALOG.map((doc) => {
              const id = `doc-${doc.key}`;
              return (
                <label key={doc.key} htmlFor={id} className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-lg px-2 py-1.5 hover:bg-muted/50">
                  <span className="min-w-0">
                    <span className="block text-sm font-medium">{doc.label}</span>
                    {(doc.unavailable || doc.hint) && <span className="block text-xs text-muted-foreground">{doc.unavailable || doc.hint}</span>}
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    {saving === doc.key && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />}
                    <Switch id={id} checked={!doc.unavailable && !hidden.includes(doc.key)} disabled={saving !== null || !!doc.unavailable} onCheckedChange={(checked) => toggle(doc.key, checked)} />
                  </span>
                </label>
              );
            })}
          </CardContent>
        </Card>
      </div>
    </AdminShell>
  );
}
