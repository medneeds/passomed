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
