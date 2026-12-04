import { supabase } from "./app-client";

/**
 * Acesso sem tipagem gerada às tabelas criadas depois do `types.ts`
 * (por exemplo `clinical_notes`). Usa o mesmo cliente do restante do HapMap.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const db = supabase as any;
