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
    externalLoginUrl: "https://www.passomed.com.br/hapmap/auth",
  },
  {
    slug: "upa-aracagy",
    name: "UPA Araçagy",
    location: "São José de Ribamar · MA",
    tag: "Rede estadual · Grande Ilha",
    keywords: ["upa", "upa 24h", "grande ilha", "aracagi", "aracagy", "araçagi"],
    codeHash: "a23e5f9d4696c6d32e0247def169a5e1e94861111fc2bb1d71b6431a6064dcf7",
  },
  {
    slug: "upa-itaqui-bacanga",
    name: "UPA Itaqui-Bacanga",
    location: "São Luís · MA",
    tag: "Rede estadual · Grande Ilha",
    keywords: ["upa", "upa 24h", "grande ilha", "bacanga", "itaqui", "anjo da guarda"],
    codeHash: "813acb12d458f02e035243185dcffdd1ea458c0ca70646207094109d0615f1ae",
  },
  {
    slug: "upa-cidade-operaria",
    name: "UPA Cidade Operária",
    location: "São Luís · MA",
    tag: "Rede estadual · Grande Ilha",
    keywords: ["upa", "upa 24h", "grande ilha", "cidade operaria", "operaria"],
    codeHash: "4a794f31b96b9ae8022dd0cb9dd419fbf9f74bd119860b25e10757a164f21bbf",
  },
  {
    slug: "upa-parque-vitoria",
    name: "UPA Parque Vitória",
    location: "São Luís · MA",
    tag: "Rede estadual · Grande Ilha",
    keywords: ["upa", "upa 24h", "grande ilha", "parque vitoria", "vitoria"],
    codeHash: "4c7b3b789c725f1e0e3a8994e869bbb191d29ac664923e3b33088146475e3204",
  },
  {
    slug: "upa-vinhais",
    name: "UPA Vinhais",
    location: "São Luís · MA",
    tag: "Rede estadual · Grande Ilha",
    keywords: ["upa", "upa 24h", "grande ilha", "vinhais"],
    codeHash: "e03505d87bbe5718674b72dd963119bcfbb01265d16d49f9866235fa996ba753",
  },
  {
    slug: "upa-paco-do-lumiar",
    name: "UPA Paço do Lumiar",
    location: "Paço do Lumiar · MA",
    tag: "Rede estadual · Grande Ilha",
    keywords: ["upa", "upa 24h", "grande ilha", "paco", "lumiar", "maiobao"],
    codeHash: "be25e13393ea7699f3b422366d37c2d0db62fb7a6f1cb0eaa4f6cb61e1f33e7a",
  },
  {
    slug: "hospital-carlos-macieira",
    name: "Hospital Dr. Carlos Macieira",
    location: "São Luís · MA",
    tag: "Rede estadual · UTIs",
    keywords: ["macieira", "carlos macieira", "hospital macieira", "uti", "coronariana", "hcm"],
    codeHash: "7d713c8cac5c3969fe29e8883e4d1459ed9a92c974a0809886c12275fa23064c",
  },
];
