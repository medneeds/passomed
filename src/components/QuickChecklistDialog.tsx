import { useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Eraser, ListChecks, Plus, Trash2 } from "lucide-react";
import { useUnitChecklist } from "@/hooks/useUnitChecklist";
import { GlassSidePanel } from "@/components/app/GlassSidePanel";
import { GlassAction, GlassField, GlassPanel } from "@/components/app/GlassToolbar";
import { cn } from "@/lib/utils";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}

/** Checklist compartilhado da unidade, em painel lateral. */
export function QuickChecklistDialog({ open, onOpenChange }: Props) {
  const { items, addItem, toggleItem, removeItem, clearCompleted, isLoading } = useUnitChecklist();
  const [text, setText] = useState("");

  const submit = () => {
    if (!text.trim()) return;
    addItem(text);
    setText("");
  };

  const pending = items.filter((i) => !i.completed).length;
  const done = items.length - pending;

  return (
    <GlassSidePanel
      open={open}
      onOpenChange={onOpenChange}
      icon={ListChecks}
      title="Checklist da unidade"
      description="Lista compartilhada da equipe, visível a todos os plantonistas."
    >
      <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="flex items-center gap-2">
        <GlassField value={text} onChange={(e) => setText(e.target.value)} placeholder="Novo item" className="uppercase placeholder:normal-case" wrapperClassName="flex-1" aria-label="Novo item do checklist" />
        <GlassAction primary type="submit" disabled={!text.trim()} className="w-10 justify-center px-0" aria-label="Adicionar item"><Plus className="h-4 w-4" /></GlassAction>
      </form>

      <div className="mt-3 flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <p>
          <strong className="font-semibold text-foreground">{pending}</strong> {pending === 1 ? "pendente" : "pendentes"}
          <span aria-hidden> · </span>
          {done} {done === 1 ? "concluído" : "concluídos"}
        </p>
        {done > 0 && (
          <button type="button" onClick={() => clearCompleted()} className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 hover:text-foreground">
            <Eraser className="h-3.5 w-3.5" /> Limpar concluídos
          </button>
        )}
      </div>

      <GlassPanel className="mt-3 flex-1">
        {isLoading ? (
          <p className="p-4 text-sm text-muted-foreground">Carregando...</p>
        ) : items.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">Nenhum item ainda. Adicione o primeiro no campo de cima.</p>
        ) : (
          <ul className="divide-y divide-border/50">
            {items.map((item) => (
              <li key={item.id} className="group flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-primary/[0.04]">
                <Checkbox checked={item.completed} onCheckedChange={() => toggleItem(item)} aria-label={item.text} />
                <div className="min-w-0 flex-1">
                  <p className={cn("text-sm font-medium leading-snug", item.completed && "text-muted-foreground line-through")}>{item.text}</p>
                  <p className="truncate text-[10px] text-muted-foreground">
                    {item.completed && item.completed_by_email ? `Concluído por ${item.completed_by_email}` : item.created_by_email ? `Criado por ${item.created_by_email}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => removeItem(item.id)}
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground opacity-60 transition-opacity hover:text-destructive group-hover:opacity-100 md:opacity-0"
                  aria-label={`Remover ${item.text}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </GlassPanel>
    </GlassSidePanel>
  );
}
