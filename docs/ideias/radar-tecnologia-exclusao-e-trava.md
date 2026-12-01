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

## Feito no dev (01/12/2026, okr-dev v2.170)

- **Trava:** `kanban/tec*/travas/{per}/{sq}` = `{uid, who, sid, ts}`.
  - `ts` é o horário do servidor (`ServerValue.TIMESTAMP`, regra `ts === now`), então um notebook com relógio errado não toma nem perde a trava no servidor. A tela usa a diferença de relógio que o próprio Firebase informa (`.info/serverTimeOffset`).
  - **Pegar:** quem edita a ficha pega a trava se ela estiver livre, se já for sua ou se tiver vencido (5 min sem renovar).
  - **Soltar:** só a dona solta (ou qualquer editor, se já venceu). Ao fechar, ao sair (`pagehide`) e ao cair a conexão (`onDisconnect`).
  - **Renovar:** a cada 60 s, só com a aba visível e alguma ação nos últimos 10 min. Uma ficha esquecida aberta não prende ninguém.
- **No servidor (só `tec_dev` por enquanto):** gravar relatório exige a trava viva e o marcador `uso/{sq}` no mesmo update. O Salvar renova a trava **antes** de gravar, porque a regra lê o estado anterior.
- **Duas abas da mesma conta:** o servidor só vê o `uid`. Quem separa as abas é o `sid`, no navegador: a aba que não segura a trava abre em leitura.
- **Exclusão:** `config/squads/{sq}` só se apaga sem `uso/{sq}`. O marcador nasce com o 1º Salvar e nunca sai. Nas duas ordens da corrida (Salvar × exclusão), o segundo é recusado.
- **Limites:**
  - não há emulador do Firebase aqui; a corrida e as regras foram provadas no simulador `rulesSim`, e as duas sessões, com o banco falso (`__fakeExterno`);
  - relatórios gravados antes do marcador precisam da migração abaixo; até lá, o navegador também confere os relatórios período a período antes de excluir.
- **Para ligar no prod:**
  1. `TRAVA_EXIGIDA["tec"] = True` em `scripts/gera_regras_tec.py`;
  2. regerar as regras;
  3. promover o `okr.html` no mesmo PR (o nó `tec`/`tec_dev` e o `amb=dev` já saem do endereço da página: a promoção não mexe nisso);
  4. deploy das regras junto com o merge;
  5. rodar **de novo** a migração do `uso` no prod, logo depois do deploy (squads que ganharem o 1º relatório até lá ficam sem o marcador).
- **Se a gravação da trava falhar sem ninguém segurando** (sem rede, ou o dev antes do deploy das regras), a ficha diz "Não foi possível abrir para edição agora", sem inventar um nome.
