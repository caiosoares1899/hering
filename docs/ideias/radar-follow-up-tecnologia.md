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
2. **Modelo de dados e regras** (R3; feito em 30/11, seção "Fase 2" acima): nó por período e squad, baseline × atual, fechamento, permissões de Caio e Rafael. Tudo no simulador **antes** de qualquer tela.
3. **Deck no motor:** o deck `tec` entra na `okr-apresentacao.slide.html` com o deck de OKR **intocado**. Essa página não tem par -dev e publica no merge, então entra atrás de um parâmetro (`?deck=tecnologia`) e com teste do deck de OKR inalterado. O editor vai para o `okr-dev` (torre de Tecnologia).

## Fase 2 — dados e regras (30/11/2026, R3)

**Decisões do Caio:**

| # | Decisão |
|---|---|
| T3 | **Edição:** os responsáveis de cada squad editam a squad deles. Os **gestores de Tecnologia** (Caio e Rafael) editam todas e cuidam da configuração e dos períodos. |
| T4 | **Leitura:** Tecnologia + diretoria. Só lê quem está na lista `acesso` e os gestores. Não é aberto à empresa toda. |
| T5 | **Cadência semanal:** o cadastro em dev sugere sete dias e preenche o rótulo. O gestor pode ajustar as datas e confirma a criação de cada período. |
| T6 | **Fechamento:** qualquer ADM fecha o período. É a única permissão do ADM, que não lê relatório. **Fechado é final:** ninguém edita, reabre ou apaga, nem gestor nem ADM. |
| T7 | **Farol "Impedido"** (`block`, 30/11): roxo, distinto do vermelho; é o **pior** estado na tendência (Crítico → Impedido = ▼ piorou); contador próprio no consolidado, legenda e barra no roadmap. O protótipo (`docs/ideias/…html`) só conhece o rótulo, sem cor: é referência, o deck do motor é o que vale. |
| T8 | ~~Ficha viva~~ (30/11): esteve só no dev (v2.161, #2072) e foi **substituída pela T10**. O Caio achou "tudo da mesma cor, nada explicativo". |
| T9 | **Gestão numa tela só** (30/11): tabela de squads (nome, área, responsáveis em chips com busca), faixa de períodos (+ Período / Fechar) e lista de leitura; edição direta, grava sozinho. Squad não se apaga: arquiva (`ativo:false`). |
| T10 | **Lista no padrão da aba Digital + modal da squad** (30/11, protótipo `radar-tecnologia-lista.html` aprovado): uma linha por squad, agrupada por área; o modal tem as cores das seções do Radar e uma frase explicando cada seção, e grava com **💾 Salvar** (só o que mudou). O menu ⋯ (ou o botão direito) em epics e itens edita, duplica, move e exclui com "Desfazer". Epic já salvo, só o gestor exclui (opção B, sem mudar a regra). |
| T11 | **Quadros separados** (30/11): Digital e Tecnologia são quadros diferentes, como os squads no Maré. "🗂️ Trocar quadro ▾" no título, só para quem tem acesso à Tecnologia; no quadro da Tecnologia não aparece nada do Digital. Pega o núcleo útil da proposta "Radar por times" (#2073: um quadro com acesso próprio), sem o quadro de etapas, que é trabalho do Maré. |

**Nós** (`kanban/tec` no prod, `kanban/tec_dev` nas páginas -dev; mesmas regras, conferidas por teste; só o `tec` vai para o backup diário):
```
tec/config/gestores/{uid}: true            só gestor grava (semente: o e-mail do Caio vale sem estar na lista)
tec/config/acesso/{uid}: true              quem lê; só gestor grava
tec/config/editores/{squad}/{uid}: true    responsáveis; exige acesso/{uid} e a squad existir
tec/config/squads/{squad}: {nome, area, ordem?, ativo?}
tec/periodos/{per}: {rotulo, inicio, fim, anterior?, status: aberto|fechado, criadoPor, criadoEm, fechadoPor?, fechadoEm?}
tec/relatorios/{per}/{squad}/info: {farol, tipo, decisao, po, techLead, objetivo, iniciativa, valorEsperado, valorRealizado,
    entrega{previsib, leadTime}, estabilidade{incidentes, falhaMudanca}, custo{usado, avanco},
    entregas[], proximas[], riscos[], atualizadoPor, atualizadoEm}
tec/relatorios/{per}/{squad}/epics/{eN}: {nome, avanco, planoIni, planoFim, ini, fim, farol}
```

**Travas** (cada uma com caso no `functions/rules/__tests__/tecRules.test.js`):
- **Permissão em dois lugares:** em `info` (os campos simples, regravados de uma vez) e em cada epic. Um `set` no relatório inteiro é recusado. O cliente grava `info` e os epics com `update` multi-caminho.
- **`acesso` é a chave-mestra:** o responsável só grava se também está em `acesso`. Tirar a leitura tira a edição.
- **Epics:** o responsável cria e atualiza, mas **não apaga**. Só o gestor apaga.
- **Plano original (`planoIni`/`planoFim`):**
  - se o epic existe no período `anterior`, o plano tem de ser igual ao de lá;
  - se não existe, é definido na criação e fica imutável;
  - apagar só o campo também é recusado;
  - o gestor replaneja.
- **Período:** só o gestor cria e edita, e só enquanto aberto. Nunca se apaga. `anterior` tem de apontar para um período fechado. Fechar é só `aberto → fechado`, sem mexer em mais nada, e com `fechadoPor` = quem fecha.
- **Formato:** id de squad e de período em `[a-z0-9_-]`, epic `e0`–`e99`, listas com até 100 itens de até 200 caracteres, % de 0 a 100, data `AAAA-MM-DD` e campo estranho recusado.
- **Ordem das datas fica no formulário, não na regra:** início antes do fim, no período e no epic. Comparar strings (`<`, `<=`) não aparece em nenhuma regra que já está no ar (todas as comparações de lá são numéricas). Se o compilador do Firebase recusar, o deploy do arquivo **inteiro** falha. É higiene de dado, não segurança.

**Sabotagem:** 17 versões das regras, cada uma sem uma das travas, rodadas contra o teste.
- **15 derrubam o teste.**
- **2 não derrubam porque outra cláusula também barra** (segunda camada, mantida de propósito):
  - apagar período: o valor novo também precisa ter status "aberto";
  - campo estranho direto no relatório: nenhuma regra dá permissão a campo fora de `info` e `epics`.

**Tamanho do arquivo de regras:** ~176 KB → ~208 KB (os blocos `tec` e `tec_dev`) → ~217 KB com a reunião. Agrupar os campos em `info` evitou repetir a permissão de gravar em cada campo; antes eram ~230 KB. O limite do Firebase para o arquivo de regras **não está documentado** nas páginas de limites e de sintaxe (conferido em 30/11; lembro de 256 KB); se o deploy acusar tamanho, o primeiro corte é o `tec_dev`.

**Reunião de Tecnologia** (acrescentado na fase 3, 30/11): a apresentação de Tecnologia é **outra apresentação** (pedido do Caio), com sala ao vivo, anotações e agenda **próprias**, e não as do OKR (`kanban/okr/…`, que toda a Hering lê):
```
tec/apresentacao_live                  gestor ou acesso lê e grava (mesmo modelo do OKR: o motor confere o conteúdo na leitura)
tec/reuniao_notas/{data}/{id}          {texto, autorUid, ts}: quem tem acesso cria a SUA; o autor edita e apaga; o gestor só apaga a dos outros
tec/reuniao_agenda/{data}              {inicio "HH:MM", fim, ts}: só gestor
```
Sem ramo de ADM: no modo Tecnologia, os poderes de ADM do motor (assumir a sala, apagar anotação alheia, configurar a agenda) passam para o gestor.

**Calculado, não gravado:** a **tendência** (farol contra o período anterior; o 1º período mostra "sem anterior") e o **"ant."** das métricas (previsibilidade e incidentes do relatório da mesma squad no período `anterior`). No protótipo eles ainda aparecem como campos só para ilustrar.

**Para a fase 3 (deck no motor):**
- **A trava do plano original vale por id de epic.** Num período novo, se o responsável não trouxer o `e1` e criar um `e7` para o mesmo trabalho, nasce um "plano original" novo. Por isso:
  - o editor **carrega os epics do período `anterior` automaticamente**, com os mesmos ids;
  - o deck sinaliza o epic que não tem par no período anterior.
- Com leitura restrita, quem está na sala ao vivo precisa estar em `acesso`.
- Um erro de permissão no ouvinte do deck `tec` **não** pode disparar `_okrDenyAccess` (a tela inteira de "sem permissão") para quem só usa o deck de OKR.
- O visualizador externo (`painel_viewers`) fica fora: as regras exigem conta Google @ciahering em tudo.
- A restauração de backup (🛟, só ADM) devolve a config inteira do `tec`. Restaurar um backup antigo pode trazer de volta um acesso já revogado. Vale conferir a lista `acesso` depois de restaurar.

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

## Fase 3 — divisão e contrato do editor (30/11/2026)

| Parte | Quem | Arquivos |
|---|---|---|
| Regras da reunião (sala, anotações, agenda) | Claude | `database.rules.json` (#2061) |
| **Editor** numa aba nova do Radar | **Codex**, pelo contrato abaixo | `okr-dev.html` |
| **Deck** "outra apresentação" no motor | Claude | `okr-apresentacao.slide.html` |

**Interface fixa entre editor e deck** (não mudar sem combinar): o editor abre a apresentação em
`okr-apresentacao.slide.html?deck=tecnologia&amb=dev&per=<id do período>`. No `okr.html` de prod, quando for promovido, vai sem `amb`. O deck lê `kanban/tec_dev` com `amb=dev` e `kanban/tec` sem ele. Sem `per`, abre o período aberto mais recente.

### Contrato para o Codex (colar na janela dele)

```
Objetivo: aba "🛰️ Tecnologia" no Radar dev (okr-dev.html) para preencher o acompanhamento de entregas de Tecnologia — gestor cadastra squads, pessoas e períodos; responsáveis preenchem a sua squad; qualquer ADM fecha o período; botão abre a apresentação de Tecnologia. Só dev (grava em kanban/tec_dev).

Risco: R3 (grava em nó com regras novas)  ·  Modelo e esforço: Sol high  ·  Orçamento: ~3 h; estourou, para e relata

Contexto:
- Leia antes, inteiro: docs/ideias/radar-follow-up-tecnologia.md (decisões T1–T6, seção "Fase 2", "Reunião de Tecnologia", "Para a fase 3"), docs/GUIA_UI_UX.md (1–6), MARINE_GLASS.md (o editor é Marine Glass NORMAL; só o deck é "carta náutica").
- Regras: database.rules.json › kanban.tec_dev (iguais às de tec). Teste das regras: functions/rules/__tests__/tecRules.test.js — os casos dele são o contrato de quem pode o quê.
- Protótipo do formulário (campos, listas, métricas): docs/ideias/radar-follow-up-tecnologia.html (o editor de lá é neutro; aqui ganha os componentes da casa: .panel, .ov, chips, uiConfirm, showToast).
- O Radar não tem "torre de Tecnologia" (MARE_SO_HERING: torre única). A entrada é uma ABA nova em #okr-tabs, ao lado de 📈 Data Studio, que só aparece para quem lê kanban/tec_dev/config (gestor ou acesso). Quem não tem acesso não vê a aba; o erro de permissão nunca vira tela de erro.

Obrigatório:
1. GRAVAÇÃO: só update multi-caminho nos filhos — relatorios/{per}/{sq}/info (o objeto info inteiro) e relatorios/{per}/{sq}/epics/{eN}. NUNCA set em relatorios/{per}/{sq}. info sempre com farol, tipo, atualizadoPor (= uid) e atualizadoEm (= Date.now()).
2. PERÍODO NOVO: anterior = o último período FECHADO. Ao abrir uma squad num período novo, os epics do período anterior vêm AUTOMATICAMENTE, com os MESMOS ids (eN) e o mesmo plano (planoIni/planoFim) — a regra recusa plano diferente para epic que existe no anterior. Epic novo ganha o próximo eN livre.
3. CALCULADO, NÃO DIGITADO: tendência (farol vs. período anterior; 1º período = "sem anterior") e o "ant." de previsibilidade e incidentes vêm do relatório da mesma squad no período anterior. Não há campo para digitar.
4. ORDEM DAS DATAS no formulário (as regras não conferem): início ≤ fim no período e no epic (plano e atual). Mensagem clara no campo.
5. TELAS DO GESTOR (gestor = kanban/tec_dev/config/gestores/{uid} ou o e-mail do Caio):
   - squads (nome, área — as 6 áreas do plano —, ordem, ativo);
   - pessoas: acesso (leitura) e responsáveis por squad. Responsável novo grava acesso/{uid} E editores/{sq}/{uid} NO MESMO update (a regra exige acesso). Tirar o acesso tira a edição: avise na tela.
   - períodos: criar (rótulo, início, fim, anterior = último fechado), editar enquanto aberto.
   Busca de pessoa pelo diretório público (kanban/usuarios_publicos), nunca kanban/usuarios.
6. ADM (role adm no PRÓPRIO cadastro) que não é gestor vê na aba SÓ os períodos e o botão "Fechar período" (com uiConfirm: "fechado é final, ninguém edita depois"). Fechar = set em periodos/{per} com os mesmos campos + status 'fechado', fechadoPor = uid, fechadoEm = Date.now().
7. Responsável vê só as squads dele para editar; lê todas (tem acesso).
8. Botão "🎥 Apresentar" abre okr-apresentacao.slide.html?deck=tecnologia&amb=dev&per=<id> em aba nova (o deck é do Claude, em paralelo; até ele entrar, a página ignora o parâmetro e abre o OKR — tudo bem).
9. Texto de pessoa só por textContent/esc(); nada de innerHTML com dado.

Arquivos: okr-dev.html (+ bump: node scripts/mare-cli.js bump okr-dev) · teste novo docs/arezzo/testes/test_radar_tecnologia_editor.js · CHANGELOG.md (log --type feature, "SÓ DEV").
Reservados por outros (não tocar): okr-apresentacao.slide.html (Claude, deck), database.rules.json; conferir o Em andamento do Quadro.

Critérios de aceite:
- PROVA DAS REGRAS (a principal): o fakefb NÃO aplica regras. O teste captura TODAS as gravações que o editor faz (window.__log / interceptar _set/_update) e REPASSA cada uma pelo rulesSim.update contra database.rules.json, como gestor, responsável, diretoria e ADM — toda gravação que a tela permite tem de passar; toda que a tela esconde tem de ser recusada. (Precedente: docs/arezzo/testes/test_monitorar_3011.js importa o rulesSim.)
- Período novo traz os epics do anterior com os mesmos ids e plano; mudar o plano como responsável fica bloqueado na tela (e a regra recusa).
- Responsável de A não vê edição de B; diretoria (só acesso) não vê botão de salvar; ADM só fecha; conta sem acesso não vê a aba (e nenhum erro na tela).
- 1280 e 390 px, 3 temas (Abrolhos, Lençóis, Vice), sem rolagem lateral; capturas em docs/capturas/radar-tecnologia-editor/.
- node scripts/checar.js e cd functions && npm test verdes.

Não fazer: deploy, merge, promoção para okr.html, mexer em database.rules.json (se a regra recusar algo legítimo, PARE e relate), ler kanban/usuarios, mexer no deck.

Prova: saída do teste (incluindo a tabela gravação × papel × regra) · capturas · o que NÃO verificou.

Entrega: branch codex/radar-tecnologia-editor a partir de origin/main + PR (sem merge) + resumo com o que fez, a Prova, "Fronteira:" (texto de pessoa → DOM; quem grava o quê) e "Dica:" (provável sim: a aba nova).
```

### Deck no motor — feito (30/11/2026)
Em `okr-apresentacao.slide.html`, atrás de `?deck=tecnologia` (`amb=dev` → `kanban/tec_dev`; `per=` escolhe o período; sem `per`, o aberto mais recente). **Sem o parâmetro, nada muda:** o teste compara os caminhos lidos e gravados pelo deck de OKR com os da `main`.

**O que muda no modo Tecnologia:**
- Nenhum ouvinte do OKR é ligado.
- Sala, anotações e agenda gravam em `kanban/tec…` (`LIVE_PATH`, `NOTAS_PATH`, `AGENDA_PATH`).
- Os poderes de ADM do motor (`_isAdmOkr`) passam ao **gestor**: assumir a sala, apagar anotação alheia, configurar a agenda, abrir o Bastidor.
- Erro de permissão mostra a mensagem de Tecnologia.
- **Sem tela para o público e sem visualizador externo.**
- Os links de convite e do Bastidor mantêm `deck`/`amb`/`per`.
- Os filtros de torre e tag ficam escondidos.

**Slides e dados:**
- Os slides são as funções puras do protótipo (CSS sob `.tec-deck`, numa IIFE).
- Squad sem relatório aparece com "—", e epic sem data fica fora do roadmap.
- Tendência e "ant." vêm do relatório do período `anterior`.

Teste: `docs/arezzo/testes/test_apresentacao_tecnologia.js`, com repasse de **toda** gravação do modo Tecnologia ao simulador de regras. Capturas em `docs/capturas/radar-tecnologia-deck/`.

**Entrada:** o botão "🎥 Apresentar" da aba 🛰️ Tecnologia, que é do contrato do Codex. Até lá, só pelo link.

### Quadros, lista e modal — feito no dev (30/11/2026, okr-dev v2.162; substitui a ficha viva)
- **Quadro:** `_okrSetView('tecnologia')` liga `body.okr-espaco-tec`, e o CSS esconde o que é só do Digital (vence os `style.display` inline do `renderOkrObjetivos`). O botão da antiga aba continua existindo, escondido, como marcador de acesso. A escolha fica em `localStorage` (`okr_quadro`) e na URL (`?okr=tecnologia`, com `replaceState`).
- **Salvar:** um `update` só, com `info/<campo>` de cada campo mudado, mais `atualizadoPor`/`atualizadoEm`. Epics mudados ou novos vão inteiros; o gestor exclui com `null`. Relatório novo leva `farol` e `tipo` (exigidos pela regra). Uma métrica pela metade não salva, e a mensagem diz qual.
- **Epics:** os do período anterior entram sozinhos, com o mesmo id e o mesmo plano. Um epic novo nunca reaproveita um id do anterior, porque o plano trava pelo id. Epic não tem Subir/Descer: a ordem é a do id.
- **Excluir:** o responsável exclui só o que criou e ainda não salvou; o gestor exclui o que já está salvo, menos o herdado. O herdado reaparece enquanto existir no anterior: para encerrá-lo, marca-se 100% ou muda-se o farol.
- Testes: `test_radar_tecnologia_editor.js` (cada gravação no simulador de regras, por papel; sabotagens de autor trocado e de plano herdado alterado) e `test_radar_tecnologia_ui.js` (quadros, filtros, lembrança, link, 1280/390 px nos 3 temas).

#### Ficha viva (histórico: só no dev, v2.161)
- **Gravação por campo:** cada campo grava `info/<campo>` + `atualizadoPor`/`atualizadoEm`, e só ele. A ficha não se redesenha depois da própria gravação; só ao trocar de período ou abrir a aba.
- **Relatório novo:** o resto da ficha fica travado (`inert`) até o farol existir, porque a regra exige `farol` e `tipo` em `info`.
- **Métricas:** gravam o par; com um valor só, aparece "falta o outro valor".
- **Epics que já existem:** gravam sozinhos ao sair do campo.
- **Epic novo ou herdado:** só nasce no "Criar epic", com o aviso "confira o plano original". O gestor apaga com ✕ e confirmação; o responsável não apaga.
- **Gestão:**
  - o id da squad nasce do nome (slug, sem acento) e renomear não muda o id;
  - squad não se apaga, arquiva (`ativo:false`);
  - o ✕ no chip do responsável tira só a edição; tirar da lista de leitura tira acesso e edição, com confirmação.
- **Busca de pessoa:** lê `usuarios_publicos` só quando se abre a busca.

## Redesenho da aba no padrão da Digital (30/11/2026, protótipo)
O Caio achou a ficha viva ainda ruim ("tudo da mesma cor, nada explicativo e didático"). A direção dele: **"uma experiência muito parecida com a aba Digital, mas em formato de lista, sem inventar tanto"**, e **"usa as cores para diferenciar, que nem no Radar"**.

Protótipo: [radar-tecnologia-lista.html](radar-tecnologia-lista.html), sem banco e com dados de exemplo. Capturas em `docs/capturas/radar-tecnologia-lista/`.

**Lista:**
- busca, filtro por área e por farol;
- faixa ⭐ Pra você;
- contadores por farol;
- squads agrupadas por área (como as gerências);
- uma linha por squad: farol na borda e na bolinha, tipo, PO e Tech lead, barra dos epics por farol, decisão pendente.

**Modal**, igual ao do Objetivo:
- atalhos coloridos com contagem;
- caixa de contexto com o farol em botões grandes coloridos (com o significado de cada um) e o tipo de trabalho;
- seções com as cores do Radar:

| Seção | Cor (equivalente no Radar) |
|---|---|
| 🎯 Objetivo e valor | azul (Indicadores) |
| 📊 Métricas | rosa (Atingimento) |
| 🧩 Epics | turquesa (Marcos) |
| ✅ Entregas | verde (Progressos) |
| ➡️ Próximas | índigo (Próximos passos) |
| ⚠️ Riscos e decisão | âmbar (Riscos) |

- uma frase explicando cada seção, e cada métrica com a explicação e a comparação com a quinzena anterior;
- listas com "+ Add", ✕ e clique para editar;
- **Salvar explícito no rodapé**, como no Radar. Isso substitui a gravação automática da ficha viva, que fica fora: no Radar, o padrão é Salvar.

