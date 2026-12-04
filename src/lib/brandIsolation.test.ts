import { describe, expect, it } from "vitest";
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

const sources = import.meta.glob(["/src/**/*.ts", "/src/**/*.tsx", "/src/**/*.css"], {
  query: "?raw", import: "default", eager: true,
}) as Record<string, string>;

describe("isolamento de marca", () => {
  it("nenhuma tela da base cita a marca de uma instituição", () => {
    const offenders = Object.entries(sources)
      .map(([p, text]) => [p.replace(/^\//, ""), text] as const)
      .filter(([p, text]) => !ALLOWED.has(p) && FORBIDDEN.test(text))
      .map(([p]) => p);
    expect(Object.keys(sources).length).toBeGreaterThan(100);
    expect(offenders).toEqual([]);
  });
});
