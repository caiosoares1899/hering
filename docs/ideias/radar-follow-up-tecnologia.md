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

## Decisões do Caio (30/11/2026)

| # | Decisão |
|---|---|
| T1 | **Visual "carta náutica"** (o protótipo da #2051 ficou "IA demais"). É papel com toque de azul e tinta azul-marinho, fios finos, números em serifa (sondagens) e monoespaçada só em datas e %. Ele se diferencia do deck de OKR (vidro escuro) e continua da família marinha. A exceção está registrada no `MARINE_GLASS.md` §9. |
| T2 | **Mesmo motor:** a apresentação de Tecnologia é um **segundo deck dentro da `okr-apresentacao.slide.html`**. Ganha de uma vez tela cheia, setas, controle flutuante, anotações, sala ao vivo e relógio, e qualquer melhoria futura vale para os dois. |

**Como o protótipo já nasce no formato do motor:**
- **Funções puras:** o deck é `slidesTecnologia(estado) → [{key, title, render()}]`, só funções do estado.
- **Chaves com prefixo `tec:`:** `tec:consolidado`, `tec:roadmap` e `tec:squad:<id>`. A sala ao vivo e as anotações (`reuniao_notas/{data}/{id}`) usam a chave do slide, e o prefixo impede colisão com os ids de Objetivo.
- **CSS isolado:** todo o CSS do deck fica sob `.tec-deck`, com tokens `--tc-*`. O teste confere que nada vaza para `:root`.
- **Editor neutro:** no Radar ele vira o formulário Marine Glass da torre de Tecnologia.

**Carta náutica sem fantasia: todo elemento náutico carrega dado.**
- A grade do roadmap é a escala de semanas, cada uma rotulada pela segunda-feira.
- "Hoje" é uma linha de rumo, que só aparece se a data cai no trimestre (`?hoje=AAAA-MM-DD` fixa a data para captura e teste).
- O farol é uma luz **mais** o rótulo em texto.
- Sem coordenada inventada, rosa dos ventos ou brilho.

**Métricas estruturadas,** como nos modelos (número + referência anterior, GUIA_UI_UX §2.5.5). Este é o formato que a fase 2 herda:
- `entrega {previsib, anterior, leadTime}`;
- `estabilidade {incidentes, anterior, falhaMudanca}`;
- `custo {usado, avanco}`, com o alerta **calculado** (`usado > avanco`), não digitado.

**Áreas de Tecnologia** (passadas pelo Caio em 30/11; são as raias do roadmap e a coluna Área do consolidado):
1. Varejo Físico, B2B e Digital
2. RetailSync
3. Cross: Customer Success, Arquitetura, Infraestrutura e Segurança da Informação
4. Dados
5. Sistemas internos: Produto e Produção, sistemas corporativos, sistemas de logística
6. Governança de TI

No protótipo, cada área tem uma squad de exemplo. Em "Cross" e "Sistemas internos" a área agrupa várias squads; a raia mostra o nome curto ("Cross", "Sistemas internos") e cada squad aparece com o próprio nome. **A confirmar na fase 2:** a lista de squads de cada área e quem responde por cada uma.

## Sequência (uma fase por vez, com aprovação do Caio entre elas)

1. **Protótipo visual** (este, em `docs/ideias/`): o Caio aprova as capturas.
2. **Modelo de dados e regras** (R3, pelo plano do Codex abaixo): nó por período e squad, baseline × atual, fechamento, permissões de Caio e Rafael. Tudo no simulador **antes** de qualquer tela.
3. **Deck no motor:** o deck `tec` entra na `okr-apresentacao.slide.html` com o deck de OKR **intocado**. Essa página não tem par -dev e publica no merge, então entra atrás de um parâmetro (`?deck=tecnologia`) e com teste do deck de OKR inalterado. O editor vai para o `okr-dev` (torre de Tecnologia).

## Integração proposta ao Claude

1. Confirmar a lista de squads e responsáveis, a cadência e as permissões de Caio e Rafael. A proposta é edição limitada às squads autorizadas, leitura transversal explícita para quem acompanha a diretoria e fechamento do período por papel específico.
2. Desenhar o nó por período e squad, com identificadores estáveis por epic. Guardar baseline e previsão atual em campos distintos. Usar datas ISO sem horário, percentuais de 0 a 100 e valor com unidade. Guardar o fechamento com autoria e versão para detectar colisões de edição.
3. Aprovar primeiro a fronteira no simulador de regras. Cobrir leitura/escrita por squad, leitura transversal, acesso externo, relatório fechado e valores inválidos. Só então integrar formulário e apresentação ao Radar dev. A apresentação recebe um retrato do período carregado e usa o mesmo modelo do formulário.
4. Calcular tendência a partir do ciclo anterior quando houver comparação. Tratar primeira edição como “sem anterior”. Exibir alerta de custo apenas quando consumo e avanço forem comparáveis na mesma unidade de escopo. Validar as definições de previsibilidade, incidentes e lead time com Tecnologia.
5. Validar com Caio, Rafael e uma squad piloto antes da promoção. Testar navegação por teclado, títulos longos, estados vazios, datas que atravessam o trimestre, dois usuários editando e preservação do período fechado.

## Prova para revisão

Abra [o protótipo](radar-follow-up-tecnologia.html?hoje=2027-02-05), edite uma linha e clique em **Apresentar**. Navegue pelas setas (F = tela cheia). Alterar um epic ou farol deve atualizar o consolidado, o roadmap e o detalhe a partir do mesmo estado. Recarregar restaura os exemplos. A integração compartilhada com o Radar foi encaminhada em *Escalado* no Quadro.

| Captura | Projeção (1920 × 1080) | Notebook (1280 × 720) | Celular (390 px) |
|---|---|---|---|
| Consolidado | [1920](../capturas/radar-follow-up-tecnologia/consolidado-1920.png) | [1280](../capturas/radar-follow-up-tecnologia/consolidado-1280.png) | [390](../capturas/radar-follow-up-tecnologia/consolidado-390.png) |
| Roadmap | [1920](../capturas/radar-follow-up-tecnologia/roadmap-1920.png) | [1280](../capturas/radar-follow-up-tecnologia/roadmap-1280.png) | [390](../capturas/radar-follow-up-tecnologia/roadmap-390.png) |
| Squad | [1920](../capturas/radar-follow-up-tecnologia/squad-1920.png) | [1280](../capturas/radar-follow-up-tecnologia/squad-1280.png) | [390](../capturas/radar-follow-up-tecnologia/squad-390.png) |
| Editor (neutro) | — | [1280](../capturas/radar-follow-up-tecnologia/edicao-1280.png) | — |

Com o repositório servido em localhost, rode `BASE_URL=http://127.0.0.1:8941 node docs/arezzo/testes/test_radar_follow_up_tecnologia.js`. Para regenerar as imagens, use também `CAPTURAS=docs/capturas/radar-follow-up-tecnologia`.

A primeira versão (#2051, Codex) usou como referências as tabelas e os indicadores de [BoardUI](https://www.boardui.com/), as linhas e controles de [Arc UI](https://uiarc.dev/) e [Kobra](https://kobra.systems/), e a hierarquia de dashboard de [Watermelon UI](https://ui.watermelon.sh/). A implementação é em HTML, CSS e JavaScript do próprio protótipo. O redesenho de 30/11 (carta náutica) segue os modelos de slide do Caio e a regra de tradução da `/melhoriauiux`: só HTML/CSS/JS puro, sem fontes nem bibliotecas de fora (serifa e monoespaçada do sistema).
