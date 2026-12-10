import { useEffect, useState } from "react";
import { Save, StickyNote } from "lucide-react";
import { useUnitSharedNotes } from "@/hooks/useUnitSharedNotes";
import { GlassSidePanel } from "@/components/app/GlassSidePanel";
import { GlassAction, GlassPanel } from "@/components/app/GlassToolbar";
import { uppercaseKeepingCaret } from "@/utils/uppercaseInput";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}

/** Bloco de anotações compartilhado da unidade, em painel lateral. */
export function QuickNotesDialog({ open, onOpenChange }: Props) {
  const { content, updatedAt, updatedByEmail, saveNote, isSaving } = useUnitSharedNotes();
  const [draft, setDraft] = useState(content);

  useEffect(() => {
    if (open) setDraft(content);
  }, [open, content]);

  const dirty = draft !== content;

  return (
    <GlassSidePanel
      open={open}
      onOpenChange={onOpenChange}
      icon={StickyNote}
      title="Anotações da unidade"
      description="Bloco compartilhado da equipe: recados de passagem, lembretes e observações gerais."
      width="lg"
      footer={
        <>
          <p className="min-w-0 text-[11px] text-muted-foreground">
            {dirty
              ? "Alterações ainda não salvas."
              : updatedAt
                ? `Salvo em ${new Date(updatedAt).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}${updatedByEmail ? ` por ${updatedByEmail}` : ""}`
                : "Nada salvo ainda."}
          </p>
          <GlassAction primary icon={Save} onClick={() => saveNote(draft)} disabled={!dirty || isSaving}>{isSaving ? "Salvando..." : "Salvar"}</GlassAction>
        </>
      }
    >
      <GlassPanel className="flex min-h-[16rem] flex-1 focus-within:border-primary/55">
        <textarea
          value={draft}
          onChange={(e) => setDraft(uppercaseKeepingCaret(e.currentTarget, (e.nativeEvent as InputEvent).isComposing))}
          placeholder="Escreva aqui"
          aria-label="Anotações da unidade"
          className="notes-scroll h-full min-h-[16rem] w-full flex-1 resize-none bg-transparent p-4 font-mono text-sm leading-relaxed outline-none placeholder:font-sans placeholder:text-muted-foreground/70"
        />
      </GlassPanel>
    </GlassSidePanel>
  );
}
