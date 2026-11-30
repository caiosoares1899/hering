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
