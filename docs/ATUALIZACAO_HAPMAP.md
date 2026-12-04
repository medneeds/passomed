# Atualização do PassoMed com a estrutura do HapMap — em andamento

Branch `atualiza-hapmap`. **Não publicar**: há arquivos com marcas de conflito.

O HapMap (Hospital Guarás) faz parte do PassoMed e é a referência de experiência
(layout, cartões, navegação, fluxos). O PassoMed mantém a camada de plataforma
(instituições, marca, permissões, campos por unidade, enfermaria, gestão).

## Como foi feita a união

União de três vias, arquivo por arquivo:

- base: `medneeds/hapvidinha@11675fb` (04/07/2026), o ponto mais próximo de onde o PassoMed se separou
- PassoMed: `whitelabel@d56d449`
- HapMap: `medneeds/hapvidinha@c539449` (02/12/2026)

Script: a lógica está descrita abaixo; refazer com `git merge-file -L PASSOMED -L BASE -L HAPMAP`.

| Resultado | Arquivos |
| --- | --- |
| Iguais nos dois | 261 |
| Novos do HapMap, trazidos | 102 |
| Só o HapMap mudou, atualizados | 31 |
| Só o PassoMed mudou, mantidos | 103 |
| Os dois mudaram, unidos sem conflito | 11 |
| **Os dois mudaram, com conflito a resolver** | **28** |

## Conflitos a resolver (marcas `<<<<<<< PASSOMED` / `>>>>>>> HAPMAP`)

- [ ] `src/App.tsx` — 1 trecho(s)
- [ ] `src/components/AppSidebar.tsx` — 7 trecho(s)
- [ ] `src/components/BedSelectionDialog.tsx` — 1 trecho(s)
- [ ] `src/components/GlobalSearchDialog.tsx` — 1 trecho(s)
- [ ] `src/components/IndividualSignUpForm.tsx` — 1 trecho(s)
- [ ] `src/components/LoadingScreen.tsx` — 4 trecho(s)
- [ ] `src/components/MainLayout.tsx` — 2 trecho(s)
- [ ] `src/components/PatientCard.tsx` — 4 trecho(s)
- [ ] `src/components/SectorSection.tsx` — 4 trecho(s)
- [ ] `src/components/UtiPatientCard.tsx` — 13 trecho(s)
- [ ] `src/components/UtiSectorSection.tsx` — 2 trecho(s)
- [ ] `src/components/ViewPatientSnapshotDialog.tsx` — 1 trecho(s)
- [ ] `src/config/whitelabel.ts` — 3 trecho(s)
- [ ] `src/contexts/HospitalContext.tsx` — 1 trecho(s)
- [ ] `src/hooks/usePatients.ts` — 8 trecho(s)
- [ ] `src/hooks/useSectorBedCapacities.ts` — 8 trecho(s)
- [ ] `src/index.css` — 4 trecho(s)
- [ ] `src/integrations/supabase/types.ts` — 1 trecho(s)
- [ ] `src/main.tsx` — 2 trecho(s)
- [ ] `src/pages/AdminBedsPage.tsx` — 6 trecho(s)
- [ ] `src/pages/AuthPage.tsx` — 9 trecho(s)
- [ ] `src/pages/Index.tsx` — 10 trecho(s)
- [ ] `src/utils/bedCapacityStore.ts` — 4 trecho(s)
- [ ] `src/utils/bedVacancy.ts` — 1 trecho(s)
- [ ] `src/utils/chestPainProtocolPdf.ts` — 3 trecho(s)
- [ ] `src/utils/releaseBed.ts` — 1 trecho(s)
- [ ] `src/utils/strokeProtocolPdf.ts` — 3 trecho(s)
- [ ] `tailwind.config.ts` — 1 trecho(s)
- [ ] `src/utils/sepsisProtocolPdf.ts` — o HapMap apagou (trocou pela ficha sobre o PDF original, `sepsisFicha.ts`); o PassoMed alterou. Decidir.

## Regra para resolver

1. Experiência vem do HapMap: `AppTopNav` no lugar da barra lateral, cartões (`patient-card/`), `Index`, seções, fluxos novos.
2. Plataforma vem do PassoMed: `BrandingContext`, cores por variável (`brand-*`, `brandHex`) em vez de `#013ba6` fixo, `AdminRoute`, `untyped.ts`, enfermaria (`isInpatientDepartment`), campos por unidade (`useFieldSettings`), carregamento sob demanda das páginas em `App.tsx`, login por unidade.
3. O menu de gestão do PassoMed (importar equipe, leitos e plano, campos do leito, identidade visual, itens do operador) precisa entrar no `AppTopNav`.
4. `escapeHtml` do HapMap nas impressões vale sempre (segurança), junto com a cor da marca do PassoMed.
5. Nada do Hospital Guarás fica como padrão: logos, textos e formulários viram configuração da instituição.
6. O mapa só mostra setores e leitos cadastrados pela instituição (`sector_bed_capacities`).

## Depois dos conflitos

- [ ] `npx tsc --noEmit -p tsconfig.app.json` e `npx vite build` limpos; testes (`npx vitest run`)
- [ ] `src/main.tsx` do HapMap importa `@fontsource/comfortaa`, que o PassoMed não tem: manter as fontes do PassoMed
- [ ] Componentes novos do HapMap com cor fixa `#013ba6`: trocar por variável de marca
- [ ] Banco (`jbyincgtjnmzrzuloyks`): aplicar as migrações que só o HapMap tem (8 em `supabase/migrations`, 7 em `drizzle/migrations`), adaptadas para várias instituições (`hospital_unit_id` + RLS por unidade)
- [ ] Funções de servidor novas: `extract-patient-admin-data`, `verify-admin-panel-password` (esta não se aplica: o PassoMed usa papel, não senha compartilhada)
- [ ] Publicar em endereço de teste, validar, e só então unir em `whitelabel`
