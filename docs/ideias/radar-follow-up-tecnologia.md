# Radar · Acompanhamento de entregas de Tecnologia

Caio e Rafael acompanharão a diretoria de Tecnologia em ciclos recorrentes. As squads preenchem o acompanhamento no Radar e o Radar monta a apresentação a partir dos mesmos dados. Os três modelos enviados orientam o conteúdo. As informações do protótipo são fictícias.

## Fluxo

1. Na torre de Tecnologia, entrar em **Acompanhamento de entregas**, com uma linha por squad e filtro de período. A linha mostra área, epic principal, tipo, farol, tendência e decisão pendente.
2. Abrir a linha para editar responsáveis, objetivo, iniciativa e ganho de valor. Registrar epics, previsão original, datas atuais, percentual, métricas, entregas do período, próximas entregas e riscos.
3. Clicar em **Apresentar** para abrir a visão consolidada, o roadmap trimestral e um slide de detalhe por squad. Os três modelos são tipos de slide. Com duas squads, por exemplo, a apresentação tem quatro slides.
4. Ao fechar o período, manter sua versão para consulta e comparação. Trazer a previsão original e o último retrato para o próximo ciclo.

## Visões geradas

| Visão | Informação |
|---|---|
| Consolidado | Contagem por farol, linhas por área e squad, epic principal, Run/Grow/Transform, tendência e decisão. |
| Roadmap | Raias por área, epics do trimestre, intervalo atual e traço fino para o plano original. A linha de hoje só aparece no trimestre que inclui a data atual. |
| Detalhe | Pessoas responsáveis, período, objetivo, iniciativa, valor esperado e realizado, tabela de epics, métricas de entrega, estabilidade e custo, entregas, próximos passos e riscos. |

A apresentação usa azul profundo, linhas finas e cabeçalhos monoespaçados. O texto do farol acompanha a cor. O quadro de edição usa linhas expansíveis para reduzir a altura quando há muitas squads. No celular, cada linha do consolidado e da tabela de epics mostra os rótulos junto dos valores. O roadmap tem rolagem dentro da própria área. O seletor no topo abre qualquer slide pelo título ou pelo nome da squad.

## Integração proposta ao Claude

1. Confirmar a lista de squads e responsáveis, a cadência e as permissões de Caio e Rafael. A proposta é edição limitada às squads autorizadas, leitura transversal explícita para quem acompanha a diretoria e fechamento do período por papel específico.
2. Desenhar o nó por período e squad, com identificadores estáveis por epic. Guardar baseline e previsão atual em campos distintos. Usar datas ISO sem horário, percentuais de 0 a 100 e valor com unidade. Guardar o fechamento com autoria e versão para detectar colisões de edição.
3. Aprovar primeiro a fronteira no simulador de regras. Cobrir leitura/escrita por squad, leitura transversal, acesso externo, relatório fechado e valores inválidos. Só então integrar formulário e apresentação ao Radar dev. A apresentação recebe um retrato do período carregado e usa o mesmo modelo do formulário.
4. Calcular tendência a partir do ciclo anterior quando houver comparação. Tratar primeira edição como “sem anterior”. Exibir alerta de custo apenas quando consumo e avanço forem comparáveis na mesma unidade de escopo. Validar as definições de previsibilidade, incidentes e lead time com Tecnologia.
5. Validar com Caio, Rafael e uma squad piloto antes da promoção. Testar navegação por teclado, títulos longos, estados vazios, datas que atravessam o trimestre, dois usuários editando e preservação do período fechado.

## Prova para revisão

Abra [o protótipo](radar-follow-up-tecnologia.html), edite uma linha e clique em **Apresentar**. Navegue pelas setas. Alterar um epic ou farol deve atualizar o consolidado, o roadmap e o detalhe a partir do mesmo estado. Recarregar restaura os exemplos. A integração compartilhada com o Radar foi encaminhada em *Escalado* no Quadro.

| Captura | Desktop | Celular |
|---|---|---|
| Editor por squad | [1280 px](../capturas/radar-follow-up-tecnologia/edicao-1280.png) | [390 px](../capturas/radar-follow-up-tecnologia/edicao-390.png) |
| Consolidado | [1280 px](../capturas/radar-follow-up-tecnologia/consolidado-1280.png) | [390 px](../capturas/radar-follow-up-tecnologia/consolidado-390.png) |
| Roadmap | [1280 px](../capturas/radar-follow-up-tecnologia/roadmap-1280.png) | [390 px](../capturas/radar-follow-up-tecnologia/roadmap-390.png) |
| Detalhe da squad | [1280 px](../capturas/radar-follow-up-tecnologia/squad-1280.png) | [390 px](../capturas/radar-follow-up-tecnologia/squad-390.png) |

Com o repositório servido em localhost, rode `BASE_URL=http://127.0.0.1:8941 node docs/arezzo/testes/test_radar_follow_up_tecnologia.js`. Para regenerar as imagens, use também `CAPTURAS=docs/capturas/radar-follow-up-tecnologia`.

A revisão visual usa como referências as tabelas e os indicadores de [BoardUI](https://www.boardui.com/), as linhas e controles de [Arc UI](https://uiarc.dev/) e [Kobra](https://kobra.systems/), e a hierarquia de dashboard de [Watermelon UI](https://ui.watermelon.sh/). A implementação é em HTML, CSS e JavaScript do próprio protótipo.
