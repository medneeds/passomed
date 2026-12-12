import { useCallback, useEffect, useState } from "react";
import { Check, Copy, Loader2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { db } from "@/integrations/supabase/untyped";
import { firstAccessUrl, isValidCpf, onlyDigits, parseBirthDate } from "@/lib/userImport";
import { clearDraft, useAutoDraft } from "@/hooks/useAutoDraft";

interface Invite { id: string; full_name: string; username: string; status: string; expires_at: string }

/**
 * Cadastro da coordenação de uma instituição, dentro da implantação: gera o convite de primeiro
 * acesso pelo mesmo caminho da importação da equipe (a pessoa define a própria senha no link).
 */
export function CoordinatorInviteCard({ unitId, unitName }: { unitId: string; unitName: string }) {
  const [form, setForm] = useState({ full_name: "", cpf: "", birth: "", email: "", crm: "", crm_state: "" });
  const [saving, setSaving] = useState(false);
  const [created, setCreated] = useState<{ name: string; username: string; link: string } | null>(null);
  const [pending, setPending] = useState<Invite[]>([]);
  const set = (patch: Partial<typeof form>) => setForm((current) => ({ ...current, ...patch }));
  // Rascunho automático do convite, sem o CPF (documento pessoal não fica guardado no navegador).
  const draftKey = `convite-coordenacao:${unitId}`;
  const { cpf: _cpf, ...draftable } = form;
  useAutoDraft(draftKey, draftable, {
    ready: true,
    onRestore: (d) => setForm((current) => ({ ...current, ...d })),
    isEmpty: (v) => !Object.values(v).some((x) => String(x).trim()),
  });

  const loadPending = useCallback(async () => {
    const { data, error } = await db
      .from("user_invites")
      .select("id, full_name, username, status, expires_at")
      .eq("hospital_unit_id", unitId)
      .eq("role", "admin")
      .in("status", ["pending", "locked"])
      .order("created_at", { ascending: false });
    if (!error) setPending((data || []) as Invite[]);
  }, [unitId]);
  useEffect(() => { loadPending(); }, [loadPending]);

  const name = form.full_name.trim().replace(/\s+/g, " ");
  const birth = parseBirthDate(form.birth);
  const problem =
    name.length < 5 || !name.includes(" ") ? "Informe o nome completo."
    : !isValidCpf(form.cpf) ? "CPF inválido."
    : !birth ? "Informe a data de nascimento (dia/mês/ano)."
    : form.email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email.trim()) ? "E-mail inválido."
    : form.crm_state.trim() && !/^[A-Za-z]{2}$/.test(form.crm_state.trim()) ? "UF do CRM com duas letras."
    : null;
  const touched = Object.values(form).some((value) => value.trim());

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (problem || saving) return;
    setSaving(true);
    const { data, error } = await db.rpc("import_unit_users", {
      p_hospital_unit_id: unitId,
      p_rows: [{
        full_name: name, cpf: onlyDigits(form.cpf), birth_date: birth, email: form.email.trim().toLowerCase(),
        phone: "", crm: form.crm.trim().toUpperCase(), crm_state: form.crm_state.trim().toUpperCase(), role: "admin", departments: [],
      }],
    });
    setSaving(false);
    const result = ((data || []) as Array<{ ok: boolean; error: string | null; full_name: string; username: string | null; token: string | null }>)[0];
    if (error || !result?.ok || !result.token) {
      toast.error("Convite não criado: " + (error?.message || result?.error || "tente novamente."));
      return;
    }
    setCreated({ name: result.full_name, username: result.username ?? "", link: firstAccessUrl(result.token) });
    setForm({ full_name: "", cpf: "", birth: "", email: "", crm: "", crm_state: "" });
    clearDraft(draftKey);
    toast.success("Convite criado. Envie o link de primeiro acesso.");
    loadPending();
  };

  const copy = async () => {
    if (!created) return;
    try { await navigator.clipboard.writeText(`${created.name} — usuário ${created.username}\n${created.link}`); toast.success("Link copiado"); } catch { toast.error("Não foi possível copiar"); }
  };

  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg"><UserPlus className="h-5 w-5 text-primary" /> Cadastrar a coordenação</CardTitle>
        <CardDescription>
          Quem responde por {unitName} e libera a equipe. A pessoa recebe um link, confere os dados e define a própria senha.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {created && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4" role="status">
            <p className="flex items-center gap-2 text-sm font-medium"><Check className="h-4 w-4 text-emerald-600" /> Convite de {created.name} criado · usuário {created.username}</p>
            <p className="mt-2 break-all rounded-md bg-background px-3 py-2 font-mono text-xs">{created.link}</p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <Button type="button" size="sm" onClick={copy}><Copy className="mr-1.5 h-3.5 w-3.5" /> Copiar link</Button>
              <span className="text-xs text-muted-foreground">O link aparece só agora. Se perder, gere outro em Equipe.</span>
            </div>
          </div>
        )}

        <form onSubmit={submit} className="grid gap-3 sm:grid-cols-6">
          <div className="space-y-1.5 sm:col-span-6">
            <Label htmlFor="coord-name">Nome completo</Label>
            <Input id="coord-name" value={form.full_name} onChange={(e) => set({ full_name: e.target.value })} autoComplete="off" />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="coord-cpf">CPF</Label>
            <Input id="coord-cpf" inputMode="numeric" placeholder="000.000.000-00" value={form.cpf} onChange={(e) => set({ cpf: e.target.value })} autoComplete="off" />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="coord-birth">Data de nascimento</Label>
            <Input id="coord-birth" inputMode="numeric" placeholder="dd/mm/aaaa" value={form.birth} onChange={(e) => set({ birth: e.target.value })} autoComplete="off" />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="coord-email">E-mail (opcional)</Label>
            <Input id="coord-email" type="email" value={form.email} onChange={(e) => set({ email: e.target.value })} autoComplete="off" />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="coord-crm">CRM (opcional)</Label>
            <Input id="coord-crm" value={form.crm} onChange={(e) => set({ crm: e.target.value })} autoComplete="off" />
          </div>
          <div className="space-y-1.5 sm:col-span-1">
            <Label htmlFor="coord-uf">UF</Label>
            <Input id="coord-uf" maxLength={2} value={form.crm_state} onChange={(e) => set({ crm_state: e.target.value })} autoComplete="off" />
          </div>
          <div className="flex flex-wrap items-center gap-3 sm:col-span-6">
            <Button type="submit" disabled={!!problem || saving}>
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <UserPlus className="mr-2 h-4 w-4" />}
              Criar convite
            </Button>
            {touched && problem && <span className="text-sm text-muted-foreground" aria-live="polite">{problem}</span>}
          </div>
        </form>

        {pending.length > 0 && (
          <div className="border-t pt-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Aguardando o primeiro acesso</p>
            <ul className="mt-2 space-y-1 text-sm">
              {pending.map((invite) => (
                <li key={invite.id} className="flex flex-wrap justify-between gap-2">
                  <span className="font-medium">{invite.full_name}</span>
                  <span className="text-muted-foreground">usuário {invite.username.toUpperCase()} · vence em {new Date(invite.expires_at).toLocaleDateString("pt-BR")}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
