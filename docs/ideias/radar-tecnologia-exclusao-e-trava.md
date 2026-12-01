# Radar Tecnologia — exclusão de squad e trava de edição

Pedido do Caio para o Claude. A implementação envolve autorização e concorrência no Firebase. Este documento descreve o comportamento esperado e os testes de aceite.

## Excluir uma squad cadastrada por engano

Na seção **Gestão do acompanhamento → Squads e responsáveis**, o gestor precisa conseguir excluir uma squad sem relatórios, ativa ou arquivada. A confirmação identifica a squad e explica que a exclusão é definitiva.

A operação deve remover o cadastro e seus vínculos de responsáveis de forma atômica. O acesso de leitura ao acompanhamento e os vínculos com outras squads devem ser preservados. Se houver relatório em qualquer período, inclusive fechado, o fluxo oferece **Arquivar** e explica que o histórico será preservado. Uma checagem no servidor deve proteger também a corrida entre um primeiro salvamento e a exclusão.

## Uma pessoa editando por vez

Em Tecnologia, o objetivo faz parte da ficha da squad. A trava deve cobrir a ficha inteira para a combinação **período + squad**, incluindo alterações em objetivo, métricas, entregas e epics. Squad ou período diferente continua editável em paralelo.

Use o comportamento dos Objetivos do Digital como referência. A primeira sessão com permissão que adquire a trava pode editar. A segunda abre em modo leitura e vê quem está editando. O servidor também verifica a posse ao gravar, inclusive após expiração ou troca de sessão. Libere a trava ao sair e defina expiração para desconexões. Se a pessoa perder a posse com mudanças locais, preserve o rascunho na tela e explique por que ele ainda não pôde ser salvo.

O Digital já tem uma trava de Objetivos. Inclua um teste de regressão com duas contas abrindo o mesmo Objetivo e confirme o comportamento antes de propor qualquer alteração nesse quadro.

## Aceite

- Gestor exclui uma squad de teste sem relatórios. Cancelar deixa o cadastro intacto. Conta sem permissão recebe recusa no servidor.
- Squad com relatório em período aberto ou fechado mantém o histórico. Em teste concorrente, um primeiro salvamento aceito nunca fica órfão, e uma exclusão aceita impede gravações atrasadas.
- Duas sessões abrem a mesma ficha simultaneamente. Só uma adquire edição, e o servidor recusa escrita sem posse. Teste também expiração, troca de conta, duas abas da mesma conta e tentativa de gravar após perder a trava.
- Período fechado continua em leitura. A regra de acesso e as travas dos Objetivos do Digital seguem cobertas pelos testes.
- Valide no Radar dev com dados sintéticos, no simulador de regras e em teste de concorrência no emulador antes da promoção.
