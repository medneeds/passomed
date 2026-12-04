/**
 * Unidades habilitadas na tela "Selecione sua unidade" (/entrar).
 *
 * Cadastro de uma nova unidade: acrescente uma entrada aqui. O código da
 * unidade nunca fica em texto: guarde só o resumo SHA-256 de
 * `passomed:<slug>:<CÓDIGO EM MAIÚSCULAS, SEM ESPAÇOS>`.
 *   node -e 'console.log(require("crypto").createHash("sha256").update("passomed:SLUG:CODIGO").digest("hex"))'
 *
 * Este código é um primeiro filtro de cortesia (evita curiosos na tela de
 * login); a proteção real dos dados é o usuário e a senha de cada profissional.
 */
export interface UnitEntry {
  /** Identificador da unidade; nas unidades internas é o slug da instituição. */
  slug: string;
  /** Nome do hospital. */
  name: string;
  /** Nome da plataforma naquela instituição, quando tem marca própria. */
  product?: string;
  location?: string;
  /** Etiqueta curta ao lado do nome (ex.: "Ambiente de teste"). */
  tag?: string;
  /** Termos extras que também encontram a unidade na busca. */
  keywords?: string[];
  codeHash: string;
  /** Instância com endereço próprio. Sem isso, o login é o desta plataforma (/auth?i=slug). */
  externalLoginUrl?: string;
}

export const UNITS: UnitEntry[] = [
  {
    slug: "hapmap",
    name: "Hospital Guarás",
    product: "HapMap",
    location: "Maranhão",
    keywords: ["guaras", "hap map", "hapvida"],
    codeHash: "de259891f38a45e986ea41f205cf9f27fcf2ef51d6dd981794a4d5056876ff3f",
    externalLoginUrl: "https://hapmap.passomed.com.br/auth",
  },
  {
    slug: "demo",
    name: "Hospital Demonstração",
    product: "PassoMed",
    tag: "Ambiente de teste",
    keywords: ["teste", "demo", "demonstracao"],
    codeHash: "43f5c5f3eeadf9153ab407acf7f616a9d35df661e0285aecdd9ec743e7d0540d",
  },
];
