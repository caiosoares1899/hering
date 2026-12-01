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

## Implementação (Claude, 01/12/2026; versão com as decisões do Caio)

**Decisões do Caio (01/12):**
- A reunião é às quintas, das 8h30 às 10h, no horário de Brasília.
- O fechamento é **manual**, como na semanal do Digital: nada bloqueia por prazo, e o gestor ou o ADM fecham quando quiserem.

> A 1ª versão desta proposta usava a semana ISO (`w2026-49`, de segunda a domingo). **Foi substituída** pela semana da reunião, abaixo.

### 1. Como identificar a semana
- **Semana da reunião:** de quinta 12h a quinta 12h, no horário de Brasília (fuso `America/Sao_Paulo`, UTC-3, sem horário de verão).
- **Id:** a data da quinta, `s2026-12-03` = "Semana da reunião de 03/12".
  - Quem atualiza na sexta, depois da reunião, já conta para a quinta seguinte.
  - Na virada de ano, 31/12/2026 é quinta de reunião, e 01/01/2027 já é a semana de 07/01/2027.
- **A conta:** função `tecSemanaDe` / `tecSemanaAnterior` no bloco `<semana-tec>` do `okr-dev.html` (a cópia idêntica vai para o deck na PR 3). Teste: `functions/okr/__tests__/semanaTec.test.js`, com a virada da quinta 11h59 × 12h, a virada de ano e o notebook em outros fusos.
- **A semana é um período**, no mesmo nó `periodos/{id}`: `{rotulo, inicio, fim, inicioMs, fimMs, status:'aberto', tipo:'semana', criadoPor, criadoEm}`. Relatórios, trava, `uso`, links e deck continuam no mesmo caminho.
- **Quem abre:** qualquer pessoa com acesso abre a semana na 1ª atualização, numa criação única.
- **Uma atualização por squad e semana:** mesma squad e mesma semana gravam no mesmo caminho, então duas abas nunca criam duas atualizações, e a trava existente garante uma única sessão de edição.
- **Sem `anterior`:** a semana anterior é derivada do id (W-1).
  - **Herança dos epics:** vem do **relatório mais recente da squad antes desta semana**. O navegador volta semana a semana e depois pelos períodos antigos; ids e planos vêm de `planos`. Squads vão pular semanas: se a herança viesse só da W-1, os epics sumiriam na semana seguinte a uma semana sem atualização.
  - **Comparação de métricas:** estritamente com a W-1; sem dado nela, mostra "sem atualização na semana anterior".

### 2. Plano original por epic
- `planos/{sq}/{ep}` = `{planoIni, planoFim}`. Nasce com o epic; só o gestor altera ou apaga.
- **Em semana, o plano do epic tem de bater com `planos`, para todos** (o gestor replaneja gravando os dois juntos).
- Períodos antigos seguem a regra de hoje.
- **Preenchimento:** `docs/arezzo/testes/console_tec_semear_planos.js`, rodado como gestor.
  - O plano vem do relatório mais recente de cada epic, e o replanejamento do gestor vence.
  - Ele sobrescreve o que estiver diferente e pode ser repetido.
  - Teste: `test_tec_semear_planos.js`.

### 3. Objetivo da squad
- `objetivos/{sq}/atual` = `{objetivo, iniciativa, valorEsperado, prazo, desde, atualizadoPor, atualizadoEm}`, e `objetivos/{sq}/historico/{id}` (só criação).
- Editam os responsáveis da squad e os gestores.
- Cada atualização semanal copia objetivo, iniciativa, valor esperado e `prazo` para o `info` daquela semana, só quando mudou.
- O `valorRealizado` continua sendo da semana.

### 4. Apresentação (PR 3)
- Abre na semana atual pelo id, mesmo sem atualização ainda: monta a semana "virtual" e mostra ⏳ aguardando.
- Seletor de semana que também lista os períodos antigos; `?per=p-…` continua abrindo, inclusive os fechados.
- Contador "aguardando atualização".
- Comparação estritamente com a W-1; sem dado nela, o texto é "sem atualização na semana anterior".

### 5. Fronteira
- **Nova: quem tem acesso cria período (a semana).** A regra confere:
  - o formato do id;
  - a criação única;
  - os 7 dias exatos;
  - `inicioMs` entre agora-8 dias e agora+1 dia;
  - `status` aberto;
  - a ausência de `anterior`;
  - `criadoPor` igual a quem cria.
- A regra não confere que o id bate com as datas: a janela de tempo limita o estrago.
- O `rulesSim` provou os casos. Nunca rodaram contra o RTDB real: a subida por 6 níveis de `newData.parent()` e a janela com `now`. O script de console da PR 1 faz essa prova.
- O prod (v2.170) nunca grava id de semana, então as regras novas não quebram a página no ar.

### 6. PRs (todas de dev, base `main`) e passo a passo

| PR | Conteúdo | Testes |
|---|---|---|
| 1 · R3 (feita) | Função da semana; regras de semana, `planos`, `objetivos` e `info.prazo`; script de preenchimento dos planos | `tecRules` (27 casos, sabotagens), `semanaTec` (virada da quinta, de ano, fusos), `test_tec_semear_planos`. Revisão cruzada do Codex (Quadro) |
| 2 · (feita, okr-dev v2.174) | "Atualizar esta semana" no quadro e cartão do objetivo | `test_radar_tecnologia_editor` (bloco 🗓️ Semanal): abrir a semana (validada pelas regras), duas pessoas abrindo juntas, squad que pulou a semana herda os epics, objetivo + prazo + 🔁 histórico, `planos` de epic novo e herdado, semana que vira com a ficha aberta; a trava entre duas pessoas segue no teste da PR 0; `test_radar_tecnologia_ui` adaptado à semana |
| 3 | Deck na semana atual, seletor, ⏳ aguardando, W-1 | Links antigos (`?per=p-…`, fechados), semana vazia, W-1 vazia |
| 4 | Promoção para o prod | Script de preenchimento de novo no prod |

**Passo a passo do deploy:**
1. Revisão cruzada do Codex (R3).
2. Merge e `firebase deploy --only database`.
3. Script de preenchimento no `okr-dev`.
4. Prova no servidor real: `docs/arezzo/testes/console_tec_prova_semana.js`, como gestor, **só no dev**. Ele abre a semana atual, confere as recusas e fecha a semana de teste no fim; até quinta 12h, a semana do dev fica fechada.
5. O script de preenchimento de novo antes do merge da PR 2 e no prod, na promoção.

**Contrato da PR 2** (para quem implementa e para a revisão):
- `livre()` também pula ids de epic que já existem em `planos/{sq}` (epics concluídos ou apagados não liberam o id).
- O gestor que exclui um epic apaga também o `planos/{sq}/{ep}` no mesmo update.
- Criação da semana:
  - recusada e, ao reler, a semana existe: conta como "já existe" e segue;
  - recusada e a semana não existe: recusa de verdade, com a mensagem "não foi possível abrir".
- Ordem do Salvar: criar a semana, pegar a trava, gravar. Epic novo leva o `planos` no mesmo update.
- Herança a partir do relatório mais recente da squad (ver seção 1). Teste: squad que pula uma semana continua com os epics na semana seguinte.
- Com o fluxo semanal no ar, não se criam mais períodos `p-…`. O "Fechar e criar" da #2097 fica só para os antigos.
- PR 2 e PR 3 não devem precisar de regra nova. Se precisarem, primeiro enxugar o arquivo de regras.

**Risco:** o `database.rules.json` está com 242 KB cru e 205 KB compacto, perto do limite de ~256 KB do Firebase (não está claro se o limite conta espaços).
