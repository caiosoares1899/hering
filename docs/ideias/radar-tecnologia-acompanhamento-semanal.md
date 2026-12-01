# Radar Tecnologia — prazo do objetivo e acompanhamento semanal

Proposta para retomar com o Claude. A reunião de Tecnologia é semanal. O objetivo da squad pode atravessar várias semanas e tem a sua própria data-alvo. O Radar deve identificar a semana do acompanhamento automaticamente.

## Fluxo proposto

1. **Objetivo da squad.** Cadastre uma vez o objetivo, a iniciativa, o valor esperado e a data-alvo. Mantenha objetivos anteriores consultáveis quando houver mudança de ciclo. Cada epic conserva as próprias datas de plano e previsão no roadmap.
2. **Atualizar esta semana.** A ficha abre na semana atual. A squad registra farol, avanço, métricas, entregas e riscos. O Radar oferece os dados do objetivo e os epics em andamento como contexto. Uma squad só aparece como atualizada depois de salvar uma ficha daquela semana.
3. **Reunião.** A apresentação abre na semana atual e oferece seleção de semanas anteriores. A visão consolidada distingue squads atualizadas das que ainda não enviaram a atualização. Exibe a comparação com a semana anterior quando houver dados para isso. Uma semana sem atualização fica visível como tal.
4. **Histórico.** As semanas automáticas são a unidade de leitura e comparação. O gestor cadastra objetivos e squads. O fluxo normal de atualização dispensa cadastrar um período manualmente.

## Compatibilidade e decisões para implementação

- O [PR #2088](https://github.com/caiosoares1899/hering/pull/2088) já entrou na main com rótulo e datas sugeridos para o cadastro manual. O fluxo acima substitui esse passo no uso diário, depois de validado.
- Preserve períodos, fichas e links existentes, inclusive fechados. Os períodos antigos podem ter datas livres ou cobrir mais de uma semana. Devem continuar acessíveis no histórico com seus rótulos e datas de origem.
- Defina a semana de segunda a domingo no fuso de negócio do Radar. Propõe-se `America/Sao_Paulo`. Uma mesma semana deve ter uma identidade única em todas as abas, inclusive na virada do ano.
- Defina com Caio e Rafael se a atualização fecha automaticamente ou se o gestor mantém a ação de fechar, e como a apresentação identifica a versão usada na reunião. Fechamentos existentes permanecem definitivos.
- Desenhe a mudança de dados e regras antes de implementar. A trava solicitada no [PR #2085](https://github.com/caiosoares1899/hering/pull/2085) deve continuar protegendo a edição da mesma ficha, identificada por squad e semana. O Digital e o agendamento da reunião seguem fluxos próprios.

## Critérios de aceite

- Sem ação prévia do gestor, uma squad autorizada consegue gravar a atualização da semana para um objetivo já cadastrado.
- Reabrir a mesma semana mostra a atualização salva. Duas abas não criam duas fichas para a mesma squad e semana.
- Ao virar a semana, a squad aparece como pendente até atualizar. O objetivo e seu prazo continuam visíveis.
- A apresentação abre na semana atual, permite consultar histórico e exibe ausência de atualização ou de base de comparação de forma explícita.
- Links antigos abrem seus relatórios. Dados de períodos fechados e permissões de gestores, responsáveis e leitores são preservados.
- Valide a virada de domingo para segunda, a virada de ano, um período legado que cruza semanas e o acesso simultâneo antes de promover.

## Proposta de implementação (Claude, 01/12/2026)

Estado atual, como ponto de partida:
- O dado é `kanban/tec*/periodos/{per}` (`rotulo`, `inicio`, `fim`, `status`, `anterior`) com `relatorios/{per}/{sq}/{info,epics}`.
- A trava (`travas/{per}/{sq}`) e o marcador `uso/{sq}` estão no ar.
- Hoje só o gestor cria período, com a sugestão semanal da #2088 e o "Fechar e criar" da #2097.
- A regra exige `anterior` fechado, e o plano do epic trava comparando com o mesmo epic no `anterior`.
- O deck lê `periodos` + `relatorios` e abre no período aberto mais recente ou no `?per=`.

### 1. Como identificar a semana
- **Id da semana = semana ISO**, de segunda a domingo, no horário de Brasília (fuso `America/Sao_Paulo`). O formato é `w2026-49`.
- **Cálculo:** pega-se a data civil com `Intl` (`timeZone:'America/Sao_Paulo'`), nunca o `Date` local do notebook, e faz-se a conta ISO em UTC sobre essa data.
- **O ano conta também:** 2026 tem 53 semanas ISO. De 28/12/2026 a 03/01/2027 vale `w2026-53` (01/01/2027 cai nela), e 04/01/2027 abre `w2027-01`.
- **Rótulo com as datas**, por exemplo "Semana 53 · 28/12 a 03/01", para o "2026" no dia 1º de janeiro não confundir ninguém.
- **A semana é um período como os de hoje**, no mesmo nó `periodos/{id}`: `{rotulo, inicio, fim, inicioMs, fimMs, status:'aberto', tipo:'semana', criadoPor, criadoEm}`. Relatórios, trava, `uso`, links e deck continuam no mesmo caminho.
- **Quem atualiza primeiro abre a semana.** É uma criação única (`!data.exists()`). Se duas pessoas criarem ao mesmo tempo, a segunda recebe "já existe", e o navegador trata isso como sucesso e relê.
- **Ordem:** criar a semana, depois pegar a trava, depois gravar. As regras leem o estado de antes da gravação.
- **Mesma squad e mesma semana = mesmo caminho**, então duas abas nunca criam duas atualizações. A trava existente garante uma única sessão de edição.
- **Semana não tem `anterior`.** O navegador deriva a semana anterior (W-1) pelo id, para comparar métricas e herdar epics. Isso tira a armadilha da #2097: a W-1 pode estar aberta.
- **Transição:** se a W-1 não existe (primeira semana), herda e compara com o último período antigo.

### 2. Plano original do epic (pré-requisito)
- Sem `anterior`, a regra atual cai no ramo "1ª gravação é livre": a cada semana nova, um responsável poderia replanejar.
- **Novo nó `planos/{sq}/{eid}`** = `{planoIni, planoFim}`:
  - nasce na criação do epic;
  - o responsável não altera, só o gestor;
  - a regra do epic, em semana, exige o plano igual ao de `planos`.
- Os períodos antigos ficam com a regra de hoje.
- **Vai na MESMA PR que deixa o editor criar semana, nunca depois.**

### 3. Objetivo da squad
- **Nó `objetivos/{sq}`** = `{objetivo, iniciativa, valorEsperado, prazo (data-alvo), desde (id da semana), atualizadoPor, atualizadoEm}`. Os anteriores ficam em `objetivos/{sq}/historico/{id}` quando o objetivo muda de ciclo.
- Editam os responsáveis da squad e os gestores.
- **Cada atualização semanal grava uma cópia** de objetivo, iniciativa, valor esperado e prazo no `info` daquela semana, e só quando mudou, mantendo o Salvar campo a campo. O deck e o histórico por semana ficam iguais, sem precisar consultar outro nó.
- `prazo` entra na regra de `info`, que hoje recusa campo novo.
- O `valorRealizado` continua sendo da semana.

### 4. Apresentação
- **Abre na semana atual** pelo id, mesmo que ninguém tenha atualizado ainda. Nesse caso monta a semana "virtual" e mostra todas as squads como ⏳ aguardando.
- **Seletor de semana** que também lista os períodos antigos. `?per=p-…` continua abrindo o período antigo, inclusive os fechados, porque o nó é o mesmo.
- **Consolidado:** contador "aguardando atualização" ao lado dos faróis.
- **Comparação estritamente com a W-1.** Sem dado na W-1, o texto é "sem atualização na semana anterior".

### 5. Fronteira
- **Editor criando período é uma fronteira nova.** A regra confere:
  - o formato do id;
  - a criação única;
  - `fimMs - inicioMs` = 6 dias;
  - `inicioMs` dentro de [agora-8 dias, agora+1 dia];
  - `status` aberto;
  - ausência de `anterior`.
- A regra não consegue conferir que o id bate com as datas; a janela de tempo limita o estrago.
- **Escalonamento igual ao da trava:** exigência ligada só no `tec_dev`, e no `tec` junto com a promoção da página.

### 6. Para decisão do Caio
- **Fechamento da semana:**
  - **(a) automático no prazo:** a regra só aceita gravar enquanto `agora <= fimMs + prazo de atualização`. Não há gravação de "fechar"; o "fechado" é derivado. Não dá para preencher atrasado, e o "ADM só fecha" perde a função.
  - **(b) manual**, como hoje.
  - **(c) automático, e o gestor também pode fechar antes.**
- **Dia e hora da reunião e prazo da atualização.** Sem isso não dá para definir o fechamento automático nem qual versão a reunião usou.
- Em qualquer opção, o "Fechar e criar" da #2097 fica só para os períodos antigos.

### 7. PRs (todas de dev, com base na `main`)

| PR | Conteúdo | Testes |
|---|---|---|
| 1 · R3 | Helper da semana (funções puras); regras: semana criada pelo editor, `planos`, `objetivos`, `prazo`, e o fechamento escolhido | Virada de semana (domingo 23:59 × segunda 00:00 em São Paulo = 02:59Z × 03:00Z), virada de ano (`w2026-53` → `w2027-01`), duas pessoas criando a mesma semana, responsável tentando replanejar epic numa semana nova (negado), simulador de regras por papel. Revisão cruzada do Codex no Quadro. |
| 2 | "Atualizar esta semana" no quadro (cria a semana, trava, ficha) e o cartão do objetivo (prazo e histórico) | Mesma semana em duas abas, trava entre duas pessoas, cópia do objetivo, ficha que relê ao virar a semana |
| 3 | Deck: semana atual, seletor, ⏳ aguardando, comparação com a W-1 | Links antigos (`?per=p-…`, inclusive fechados), semana sem nenhuma atualização, W-1 vazia |
| 4 | Migração (`planos` e `objetivos` a partir do último relatório de cada squad/epic), promoção e ligar no `tec` | Script idempotente, conferido no dev antes do prod |

## Decisões do Caio (01/12/2026) e o que mudou na proposta

- **Reunião às quintas, das 8h30 às 10h.**
- **Fechamento manual, como na semanal do Digital.** Nada bloqueia por prazo; o gestor ou o ADM fecham quando quiserem.
- **A semana deixa de ser a semana ISO e vira a "semana da reunião":** de quinta 12h a quinta 12h, no horário de Brasília.
  - O id é a data da quinta: `s2026-12-03` = "Semana da reunião de 03/12".
  - Quem atualiza na sexta, logo depois da reunião, já conta para a quinta seguinte.
  - A virada de ano fica trivial: 31/12/2026 é uma quinta de reunião, e 01/01/2027 já é a semana de 07/01/2027.
  - A função `tecSemanaDe` mora no bloco `<semana-tec>` do `okr-dev.html`, com teste em `functions/okr/__tests__/semanaTec.test.js`.
- **PR 1 (regras), feita:**
  - **Abrir a semana:** quem tem acesso abre a semana (criação única, 7 dias exatos, `inicioMs` entre agora-8 dias e agora+1 dia, sem `anterior`, `criadoPor` = quem cria). Gestor e ADM fecham à mão, sem mexer nas datas.
  - **Plano por epic:** `planos/{sq}/{ep}` nasce com o epic e só o gestor altera ou apaga. Em semana, o plano do epic tem de bater com ele, no mesmo Salvar ou antes.
  - **Objetivo:** `objetivos/{sq}/atual` (com `prazo`) e `objetivos/{sq}/historico/{id}` (só criação).
  - **Relatório:** `info.prazo` entra como cópia da data-alvo.
  - **Períodos antigos (`p-…`):** seguem com a regra de hoje. O prod (v2.170) nunca grava id de semana, por isso não precisa de escalonamento.
- **Risco:** o `database.rules.json` foi de ~225 KB para ~242 KB, e o limite do Firebase é ~256 KB. Antes da próxima regra grande é preciso enxugar, por exemplo tirar a repetição das expressões de gestor e de acesso nos blocos `tec` e `tec_dev`.
