# Atualização do PassoMed com a estrutura do HapMap

Branch `atualiza-hapmap`. Conflitos resolvidos, compila e gera build; em validação no endereço de teste antes de unir em `whitelabel`.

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

## Situação em 04/12/2026

Feito:

- [x] 28 arquivos com conflito resolvidos (experiência do HapMap, plataforma do PassoMed)
- [x] `tsc` e `vite build` limpos; 99 testes passando
- [x] Navegação nova (`AppTopNav`) com o menu de gestão do PassoMed e a hierarquia por papel, sem senha compartilhada
- [x] Cartão da UTI do HapMap com campos por unidade e rótulos de enfermaria
- [x] Um único cliente do Supabase (`app-client.ts` reexporta `client.ts`)
- [x] Banco `jbyincgtjnmzrzuloyks`: aplicada `20261204000200_hapmap_features_multi_tenant.sql` (prioridades da UTI, checklist, anotações, códigos, trânsito para UTI, ficha de sepse), com acesso por unidade
- [x] Migrações originais do HapMap guardadas em `supabase/referencia-hapmap/` só como referência (não aplicar: reescrevem o acesso em modo de instituição única)

Falta:

- [ ] Validar no endereço de teste, com login real, mapa da emergência e da UTI, trânsito, checklist, notas, códigos, impressão
- [ ] Leitos fixos do Hospital Guarás ainda não existem no mapa (0 linhas em `patients`); conferir se nascem ao abrir o mapa
- [ ] Trânsito para UTI cria leito com setor `outside`: conferir contra os gatilhos de leito fixo e de leitos contratados
- [ ] Cor fixa `#013ba6` e logos da Hapvida nas telas novas: trocar por marca da instituição
- [ ] Colunas ocultas no cartão da UTI: a grade ainda reserva as 5 colunas
- [ ] Campo Dieta e histórico de admissão (editor rico) do cartão antigo do PassoMed não foram reaplicados no cartão novo
- [ ] `src/main.tsx`: sessão por aba do HapMap (evita rotação concorrente do token em computadores compartilhados) não foi trazida
- [ ] Funções de servidor: `extract-patient-admin-data` (leitura por IA) precisa ser publicada no projeto; `verify-admin-panel-password` não se aplica
- [ ] `handle_new_user`: revisar a regra antiga que dá papel de coordenador ao usuário `COORDENADOR`
- [ ] Mapa mostrar só setores e leitos cadastrados pela instituição
