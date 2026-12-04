import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

/**
 * A PassoMed é a plataforma; HapMap/Hospital Guarás é UMA instituição dentro dela.
 * Nenhuma tela da base pode trazer a marca de uma instituição escrita no código:
 * a marca vem sempre do cadastro (institution_branding).
 */
const ALLOWED = new Set([
  "src/config/units.ts",            // lista de unidades da tela "Entrar"
  "src/lib/unitAccess.test.ts",
  "src/lib/brandIsolation.test.ts",
  "src/integrations/supabase/app-client.ts", // só comentário
  "src/utils/hemoRequest.ts",       // nome de formulário oficial da rede
]);
const FORBIDDEN = /hapmap|hapvida|logo-hm|notredame/i;

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(tsx?|css)$/.test(name)) out.push(p);
  }
  return out;
}

describe("isolamento de marca", () => {
  it("nenhuma tela da base cita a marca de uma instituição", () => {
    const offenders = walk("src")
      .map((p) => p.replace(/\\/g, "/"))
      .filter((p) => !ALLOWED.has(p) && FORBIDDEN.test(readFileSync(p, "utf8")));
    expect(offenders).toEqual([]);
  });
});
