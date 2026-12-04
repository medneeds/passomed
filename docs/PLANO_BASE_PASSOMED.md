# PassoMed — estrutura base para implantação nas instituições

Registro do direcionamento dado por Artur em 04/12/2026. O PassoMed é a continuidade do que
começou como HapMap; o HapMap (Hospital Guarás) é uma instituição dentro do PassoMed e, por
enquanto, não é alterado. Todo desenvolvimento parte da branch `atualiza-hapmap`.

## Princípio

O que a landing vende é o que a implantação entrega: a instituição escolhe setores, tipos de leito,
colunas do leito, cores e marca, e o sistema nasce assim no onboarding.

## 1. Cabeçalho da instituição

Menu superior, igual para todas as instituições, com o conteúdo de cada uma:

- Mapa de leitos
- Histórico de movimentações (altas, óbitos, transferências) e caminho do paciente
- Documentos institucionais
- Protocolos institucionais
- Calculadoras institucionais
- Painel Admin (só coordenação) e itens de plataforma (só gestão PassoMed)

## 2. Mapa de leitos

- Barra de busca por paciente junto ao cabeçalho, filtrando o mapa enquanto digita
- Contadores: leitos ocupados, leitos livres, total
- Filtro "só ocupados"
- Alternar visualização em lista e em grade
- Botão para compactar e expandir todos os cartões
- Só aparecem setores e leitos cadastrados pela instituição

## 3. Notas clínicas no cartão do paciente

Cinco tipos, nesta ordem de fluxo: admissão, avaliação, evolução, intercorrência, complementar.

- Cada nota com data, hora e autor gravados pelo sistema
- No cartão: resumo recolhido por tipo (última nota + quantidade), que expande para o histórico
- Histórico por paciente em linha do tempo
- Nota não é apagada: correção é feita por nova nota ou retificação que preserva a original

## 4. Colunas por tipo de leito

Três perfis de leito, cada um com seu conjunto de colunas configurável pela instituição:

- Observação de emergência
- UTI
- Enfermaria

Base já existente: `unit_field_settings` e a tela "Campos do leito". Falta: perfis por tipo de
leito no onboarding, e a grade do cartão se ajustar às colunas ligadas.

## 5. Identidade e impressos

- Cores e logo da instituição em todas as telas (hoje ainda há azul e logos fixos nas telas vindas do HapMap)
- Documento impresso com marca d'água da instituição cadastrada
- Formulários e protocolos próprios da instituição como dado dela, não como padrão da plataforma

## 6. Onboarding de implantação

Passo a passo único na gestão (`/admin`), espelhando a landing:

1. Instituição (estado, unidade, endereço de acesso)
2. Marca (nome, cores, logo, marca d'água)
3. Setores e tipos de leito, com quantidade por setor (conforme a proposta)
4. Colunas de cada tipo de leito
5. Documentos, protocolos e calculadoras
6. Coordenador
7. Equipe (planilha padrão + primeiro acesso) — pronto
8. Revisão e ativação

## 7. Versão demo

Instituição fictícia implantada por esse onboarding, com dados fictícios, para mostrar a
implantação de ponta a ponta e servir de ambiente de demonstração comercial.

## Ordem proposta

1. Validar a atualização com o HapMap no endereço de teste e levar para o `www`
2. Mapa: busca, contadores, só ocupados, lista/grade, compactar, setores só se cadastrados
3. Marca da instituição nas telas novas e marca d'água nos impressos
4. Notas clínicas
5. Colunas por tipo de leito
6. Cabeçalho: documentos, protocolos, calculadoras e histórico por instituição
7. Onboarding único
8. Demo

## Pontos a confirmar com Artur

- "Retração das notas clínicas": entendido como exibição recolhida no cartão, que expande ao clicar
- Calculadoras institucionais: quais entram na base (ex.: escores de UTI e emergência) e quais são por instituição
- Caminho do paciente: linha do tempo por paciente a partir das movimentações já registradas

## Complemento de 04/12/2026 (madrugada)

### Feito
- Notas clínicas no cartão (emergência e UTI), no lugar do campo único de história admissional:
  registro em ~77% da largura, histórico lateral com filtro por tipo, leitura da nota ao clicar,
  retificação que preserva a original. Banco: `clinical_notes` (migração `20261204000300`),
  aplicada e testada em `jbyincgtjnmzrzuloyks`. O texto antigo de história admissional aparece
  no histórico como "Admissão · registro anterior", só para leitura.
- Pendente nas notas: conferir a tela com paciente real; a realocação de leito feita no navegador
  (fora das funções de transferência) ainda não leva as notas junto.

### Direcionamento novo de Artur
- Navegação: avaliar voltar para barra lateral esquerda, elegante, com botão de retrair discreto
  embutido na própria coluna. Recomendação registrada: trilho lateral estreito (só ícones) que
  expande, e cabeçalho só com o contexto do mapa (setor, busca, contadores, visualização).
- Linguagem visual: vidro/espelhado, "experiência Apple" de controle de pacientes.
- Identidade do setor em tudo que é do paciente: ao passar o mouse em ações da sala vermelha
  (ex.: alocar), a cor é a do setor, não o azul padrão.
- Barra do título do setor: o efeito ao passar o mouse precisa cobrir a barra inteira, não só a
  faixa do texto.
- Edição avançada do paciente: redesenhar como o lugar de ver o caso e as notas clínicas.
- Solicitação de hemocomponentes: reorganizar a tela.
- Calculadoras por realidade do setor, com base em evidência e validadas por Artur antes de publicar:
  - Emergência e UTI adulto: infusão de drogas vasoativas e sedoanalgesia (dose ↔ mL/h), função
    renal e ajuste de dose, distúrbios eletrolíticos (sódio, potássio, cálcio corrigido, déficit de
    água livre), ânion gap e osmolaridade, relação PaO2/FiO2, peso predito e volume corrente,
    escores (Glasgow, qSOFA/SOFA, NEWS2, CURB-65, Wells, HEART, NIHSS, CHA2DS2-VASc).
  - Pediatria: estimativa de peso, hidratação de manutenção (Holliday-Segar), dose por kg, Glasgow
    pediátrico, escore de alerta pediátrico, função renal (Schwartz), tubo traqueal, critérios de
    sepse pediátrica.
- Programações e pendências, por item: fixar no topo; marcar como pendência (sinalização) e como
  concluída; linha do tempo do item. Cuidar para não conflitar com o ciclo de PSM que já existe.
- Linha do tempo do paciente (notas, pendências, movimentações em uma só sequência).
- Visualização em grade: cartão pequeno só com número do leito, nome, idade e tempo de
  permanência no setor (TPS); clicar abre o cartão completo.
