import { useMemo, useState } from "react";
import { BookMarked, ChevronDown, Copy, Plus, Search, Trash2 } from "lucide-react";
import { useMedicalCodes } from "@/hooks/useMedicalCodes";
import { useToast } from "@/hooks/use-toast";
import { GlassSidePanel } from "@/components/app/GlassSidePanel";
import { GlassAction, GlassField, GlassPanel, GlassSegmented } from "@/components/app/GlassToolbar";
import { cn } from "@/lib/utils";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}

const KNOWN_CATEGORIES = ["EXAMES", "PROCEDIMENTOS", "MATERIAIS", "MEDICAÇÕES"];

export function MedicalCodesDialog({ open, onOpenChange }: Props) {
  const { codes, addCustom, removeCustom, isLoading } = useMedicalCodes();
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<string>("ALL");

  // New code form
  const [newCategory, setNewCategory] = useState<string>("EXAMES");
  const [newCode, setNewCode] = useState("");
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");

  const categories = useMemo(() => {
    const set = new Set<string>(KNOWN_CATEGORIES);
    codes.forEach((c) => set.add(c.category.toUpperCase()));
    return Array.from(set);
  }, [codes]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return codes.filter((c) => {
      if (activeTab !== "ALL" && c.category.toUpperCase() !== activeTab) return false;
      if (!term) return true;
      return (
        c.code.toLowerCase().includes(term) ||
        c.name.toLowerCase().includes(term) ||
        (c.system_description ?? "").toLowerCase().includes(term)
      );
    });
  }, [codes, search, activeTab]);

  const copy = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: "Copiado!", description: text });
  };

  const submitNew = () => {
    if (!newCode.trim() || !newName.trim()) return;
    addCustom({
      category: newCategory,
      code: newCode.trim().toUpperCase(),
      name: newName.trim().toUpperCase(),
      system_description: newDesc.trim().toUpperCase(),
    });
    setNewCode("");
    setNewName("");
    setNewDesc("");
  };

  const tabs: [string, string][] = [["ALL", `Todos (${codes.length})`], ...categories.map((c): [string, string] => [c, c])];

  return (
    <GlassSidePanel
      open={open}
      onOpenChange={onOpenChange}
      icon={BookMarked}
      title="Códigos e procedimentos"
      description="Base institucional e códigos da unidade. Clique em um item para copiar."
      width="xl"
    >
      <GlassField icon={Search} placeholder="Buscar por código, nome ou descrição" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Buscar códigos" autoFocus />
      <GlassSegmented label="Categoria" value={activeTab} onChange={setActiveTab} options={tabs} className="notes-scroll mt-2 max-w-full !overflow-x-auto" />

      <p className="mt-3 text-xs text-muted-foreground">{filtered.length} {filtered.length === 1 ? "código" : "códigos"}</p>
      <GlassPanel className="mt-1.5 flex-1">
        {isLoading ? (
          <p className="p-4 text-sm text-muted-foreground">Carregando...</p>
        ) : filtered.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">Nenhum código encontrado.</p>
        ) : (
          <ul className="divide-y divide-border/50">
            {filtered.map((c) => (
              <li key={`${c.source}-${c.id}`} className="group flex items-start gap-2 transition-colors hover:bg-primary/[0.04]">
                <button type="button" onClick={() => copy(`${c.code} - ${c.name}`)} title="Copiar código e nome" className="flex min-w-0 flex-1 items-start gap-3 px-3 py-2.5 text-left">
                  <code className="mt-0.5 shrink-0 rounded-md bg-primary/10 px-1.5 py-0.5 text-xs font-bold text-primary">{c.code}</code>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium leading-snug">{c.name}</span>
                    {c.system_description && <span className="mt-0.5 block text-[11px] leading-snug text-muted-foreground">{c.system_description}</span>}
                  </span>
                  <span className={cn("mt-0.5 shrink-0 rounded border px-1.5 text-[9px] font-semibold uppercase tracking-wide", c.source === "custom" ? "border-primary/40 text-primary" : "border-border/70 text-muted-foreground")}>
                    {c.source === "custom" ? "Da unidade" : c.category}
                  </span>
                  <Copy className="mt-1 h-3.5 w-3.5 shrink-0 text-muted-foreground opacity-50 transition-opacity group-hover:opacity-100" />
                </button>
                {c.source === "custom" && (
                  <button type="button" onClick={() => removeCustom(c.id)} title="Remover" aria-label={`Remover ${c.code}`} className="mr-2 mt-2 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:text-destructive">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </GlassPanel>

      <details className="group/new mt-3 shrink-0">
        <summary className="flex cursor-pointer list-none items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground hover:text-foreground">
          <ChevronDown className="h-3.5 w-3.5 transition-transform group-open/new:rotate-180" /> Adicionar código da unidade
        </summary>
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-[10rem_8rem_1fr]">
          <label className="app-glass-surface flex h-10 items-center overflow-hidden rounded-xl border border-border/60 px-3">
            <select value={newCategory} onChange={(e) => setNewCategory(e.target.value)} aria-label="Categoria" className="h-full w-full bg-transparent text-sm outline-none">
              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <GlassField placeholder="Código" value={newCode} onChange={(e) => setNewCode(e.target.value)} className="uppercase placeholder:normal-case" aria-label="Código" />
          <GlassField placeholder="Nome" value={newName} onChange={(e) => setNewName(e.target.value)} className="uppercase placeholder:normal-case" aria-label="Nome" />
        </div>
        <div className="mt-2 flex gap-2">
          <GlassField placeholder="Descrição (opcional)" value={newDesc} onChange={(e) => setNewDesc(e.target.value)} className="uppercase placeholder:normal-case" wrapperClassName="flex-1" aria-label="Descrição" />
          <GlassAction primary icon={Plus} onClick={submitNew} disabled={!newCode.trim() || !newName.trim()}>Adicionar</GlassAction>
        </div>
      </details>
    </GlassSidePanel>
  );
}
