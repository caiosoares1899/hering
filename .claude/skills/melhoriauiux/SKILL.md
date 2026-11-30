---
name: melhoriauiux
description: Rodada de melhoria de UI/UX e design de uma tela (ou de várias) do ecossistema Oceano — Maré Digital, Painel, Radar, Oceano, Escala, Intake — seguindo o padrão Marine Glass e o guia docs/GUIA_UI_UX.md. Audita renderizando a tela de verdade (1280 e 390 px, 3 temas, dados realistas e extremos), lista achados (bug × design × decisão de produto), corrige o que é claro reaproveitando os componentes da casa, testa e entrega no -dev. Use sempre que o usuário pedir "melhoria de UI/UX", "roda um /melhoriauiux", "melhora o design de X", "faz uma rodada de UI/UX", "tá confuso/feio/desalinhado", "melhora a experiência de X" — de preferência direcionada a uma tela; sem alvo, escolhe por critério. Não é o /monitorarbugs (comportamento errado) nem o /otimizaçãoderotina (bytes/leitura do Firebase).
---

# `/melhoriauiux` — rodada de UI/UX (a que o Caio pede sempre)

Nasceu do padrão de pedido que se repete: *"quero que você faça uma análise de UI/UX e melhore o design"* — a tela está confusa, é "tudo a mesma cor", os números repetem, o celular aperta, o tema claro some o texto. Esta skill transforma o método que funcionou (Painel › Visão e Fluxo, Radar › Dashboard, modal do card no celular, Escala, Oceano) em procedimento repetível.

**Antes de tudo, leia `docs/GUIA_UI_UX.md`** (a "aula": como se pensam fluxos, páginas e cores aqui) e `MARINE_GLASS.md` (identidade). Esta skill é o **procedimento**; o guia é o **raciocínio**. Não os duplique: se achar uma regra nova, ela entra no guia. Achado de transição ou animação: use o nome e a receita da tabela "Vocabulário de movimento" (guia §2.4), sem inventar um `@keyframes` novo.

## O que esta rotina NÃO é
- **Não é `/monitorarbugs`.** Aquela caça comportamento errado/inconsistente. Aqui o foco é **clareza, hierarquia, cor, fluxo, consistência, mobile, acessibilidade e copy**. Bug achado **de passagem** é corrigido e registrado em `BUGS_E_CORRECOES.md` (como o `renderFilterBar()` que nunca gerava o filtro de squad), mas não é o objetivo.
- **Não é `/otimizaçãoderotina`** (bytes e leitura do Firebase) — embora "ler só ao abrir" seja regra de design (guia, seção 10).
- **Não é licença para redesenhar o que está bom nem para trocar a identidade.** Marine Glass não muda; a tela se **adequa** a ele. Nada de biblioteca nova, fonte nova, paleta nova.
- **Não muda dado nem métrica em silêncio.** Se a regra de um número muda ("Item mais velho" → "Parado há mais tempo"), isso é **decisão de produto**: sinalize como *mudança de propósito* e peça confirmação quando for relevante.

## Quem faz o quê (Claude × Antigravity × Codex) — `docs/COORDENACAO_AGENTES.md` › *Roteamento por risco*
- **Antigravity:** ajuste **localizado** (1 página, 1 componente, até ~1 tela de mudança): espaçamento, alinhamento, cor/token, estado vazio, texto/copy, acessibilidade, mobile de uma tela. Usa os subagentes por produto (`agente-mare`, `agente-radar`, `agente-painel-oceano`), **sem terminal para ler/editar arquivo**, e fecha com **um** comando agrupado.
- **Claude:** redesenho de fluxo/página inteira, gráfico novo, módulo compartilhado (`mare-*-dev.js`), 3+ páginas, qualquer coisa que mude métrica ou permissão.
- Escalar **não é falha**: pare, registre em *Escalado* no `docs/QUADRO.md` com **print/descrição do problema e como reproduzir**, e siga com o resto.

## Passo 0 — Em dia e sem pisar no outro
1. `/seatualizar` (quadro, `version.json`, topo do `CHANGELOG.md`/`BUGS_E_CORRECOES.md`, `git log` recente). **Arquivo reservado no Quadro por outro agente = não toque** até o PR dele sair.
2. Declare no `docs/QUADRO.md` ("Em andamento": branch `claude/…` ou `antigravity/…`, arquivos que vai tocar) se a rodada for mexer em página grande.

## Passo 1 — Escopo: direcionada (ideal) ou geral
- **Direcionada** ("melhora a aba Fluxo", "o modal de Comunicados", "a home do Oceano"): o escopo é essa tela **e** o que ela compartilha (modal que ela abre, componente que ela usa). Diga o escopo na primeira linha da resposta.
- **Geral** (sem alvo): **não** tente a página inteira de uma vez (kanban tem ~39 mil linhas). Escolha 1–2 telas, nesta ordem:
  1. telas **alteradas há pouco** (`git log --oneline -20 -- <página>-dev.html`) — código fresco, desenho fresco;
  2. telas **mais usadas** (Maré board/card, Oceano home, Painel Visão) ainda sem rodada no **histórico** abaixo;
  3. telas com **relato** do usuário em `BUGS_E_CORRECOES.md`/chamados do plantão;
  4. se nada se destacar, **pergunte** qual tela.
- **Pergunta de partida** (guia 1.1): quem usa, por que abre, qual a ação mais frequente. Se o papel/ação não estiver claro, **pergunte** antes de desenhar.

## Passo 2 — Reconstituir o contexto sem ler o arquivo inteiro
`CODE_MAP_FAST.md` → âncora da tela → `grep -an` do nome → **leia a função/CSS inteiros** (não trechos). `grep` os **irmãos** (como a mesma coisa é feita em outra página) antes de decidir. Para o CSS, procure o bloco da tela e os `@media` dela; confira se usa `var(--…)` ou cor crua.

## Passo 3 — Auditar renderizando de verdade (o passo que mais rende)
Não opine por leitura de código. Boot real + Firebase falso (`docs/arezzo/testes/fakefb.js`; copie o início de `test_menu_kanban.js`, `test_painel_fluxo.js` ou `test_okr_dashboard.js`) com **dados realistas e extremos**:
- **Quantidade:** vazio · poucos · muitos (≥ 4 squads, 50+ itens).
- **Texto:** nome longo, título longo, emoji, HTML no texto (deve aparecer como texto).
- **Papéis:** membro × PO × ADM × externo (só leitura), se a tela muda por papel.
- **Telas:** **1280 × 900** e **390 × 800** (e **834 × 1112** se for tela de uso em tablet/toque).
- **Temas:** Abrolhos (padrão), Lençóis (`data-theme="light"`), Vice City (`data-theme="vice"`).
- Tire **screenshot** de cada combinação relevante e **olhe** (Read na imagem). Rode o **harness de medição** do guia (seção 12.3): rolagem lateral (falha objetiva), alvos de toque, onde olhar o contraste. Se não consegue ver imagem, meça por DOM (caixas, overflow, cores computadas).

## Passo 4 — Avaliar com a rubrica (guia 12.2) e classificar
> Inclua o **acabamento (guia 2.5)** e as **microinterações/composição inspiradas no Arc UI (`uiarc.dev`, guia 2.4, 6.3 e 9)**: raios aninhados, moldura quieta + um elemento brilhante, ritmo de espaço, sem pulso em elemento parado, variação sempre com referência, `tabular-nums` em números que mudam, `:focus-visible` só no teclado, um botão primário por superfície, tabela larga rolando dentro do card e estado sem overshoot. **Nunca** rode um removedor genérico de "cara de IA" nas páginas: ele tira os emojis semânticos, o vidro e os tokens dos 3 temas.
Para cada falha: **regra violada**, **cenário concreto** (dado/papel/tamanho), **quem sofre e quanto**, e a classe:
- 🐞 **bug** (comportamento errado) → corrige e registra em `BUGS_E_CORRECOES.md`;
- 🎨 **design** (confuso, repetido, desalinhado, ilegível, só-hover, sem estado vazio…) → corrige;
- 🧭 **decisão de produto** (muda métrica, fluxo, permissão, nomenclatura) → **pergunta**; não implementa de bandeja.
Priorize por **impacto × esforço**: primeiro o que confunde a ação principal e o que quebra no celular/tema claro; depois polimento.

## Referências visuais e de interação (quando consultar cada uma)
> **Regra de tradução para o Marine Glass (inegociável):** estas bibliotecas usam React/Tailwind/`shadcn`/`motion`. No ecossistema Oceano, **extraia apenas o desenho de interação, a composição, a hierarquia e o ritmo** — traduzindo sempre para **HTML/CSS/JS puro + SVG inline** (página única self-contained, zero bibliotecas externas, zero fontes/ícones de fora), mantendo **100 % da identidade Marine Glass** (`var(--…)` nos 3 temas Abrolhos/Lençóis/Vice City, vidro lapidado `--specular` sem empilhar `backdrop-filter`, emojis semânticos, Syne/DM Sans, alvos ≥ 44 px em `(hover:none) and (pointer:coarse)`, `:focus-visible` no teclado e `prefers-reduced-motion`). Respeite a divisão **ferramenta diária × experiência** (guia §2.4 e §6.2) e o orçamento de GPU (zero animação contínua em tela parada).

| Referência | Foco real | Quando consultar no Oceano |
|---|---|---|
| [Arc UI (`uiarc.dev`)](https://uiarc.dev) | Microinterações discretas em produto, escolha de controle (`tabular-nums`, `:focus-visible`, `scale(.97)` fora de âncora, estados sem overshoot; guia §2.4, §6.3 e §9) | Transversal em todas as telas e componentes |
| [BoardUI (`boardui.com`)](https://boardui.com) | Design system para dashboards densos em dados e produtos agênticos (grids escaneáveis, cartões de gráfico sem repetir dado, listas de tarefa e estados de agente) | Painel, Radar, aba 📊 Dados do Maré, Agente Ágil e Polvo |
| [Kobra (`kobra.systems`)](https://kobra.systems) | Componentes com movimento curto, teclado completo (padrão Base UI), menus de comando, toasts empilhados, tabelas interativas e inputs segmentados | Acessibilidade de teclado, modais, Central de Ajuda (`Ctrl+K`), Sino e tabelas |
| [Bencho (`bencho.dev`)](https://bencho.dev) | Blocos interativos e microinterações finas (seletores, sliders, estados de conclusão/check, cartões) | Acabamento pontual de controles (Checklist, Timer, Ilha Dinâmica, Escala) |
| [affectUI (`affectui.com`)](https://affectui.com) | Componentes, telas e ilustrações artesanais pensados **contra a estética genérica de IA** (inspetores de execução, trilhas de histórico, roteadores e fluxos) | Agente Ágil, Polvo e páginas do regime *experiência* (`oceano`, `ecossistema`, `maredigital`) |
| [beUI Pro (`pro.beui.dev`)](https://pro.beui.dev) | Blocos e fluxos animados (web e celular) focados em interfaces de agentes (compositor de prompt, aprovação de ação, atividade) e adaptação responsiva | Compositor da Concha, chat do Radar/Polvo e fluxos mobile (390 px) |
| [Watermelon UI (`ui.watermelon.sh`)](https://ui.watermelon.sh) | Blocos abertos e práticos: controles de ação com feedback no próprio elemento, carrosséis enxutos, sliders e seções de dashboard | Vitrine do Oceano, Travessia, guias de boas-vindas (`guia-mare`, `guia-okr`) e blocos de resumo |
| [Libraries.dev (`libraries.dev`)](https://libraries.dev) | Catálogo de efeitos para interfaces de IA (*thinking indicators*, bordas ativas, visualizadores de voz) | **Com parcimônia:** só para estado transitório **ao vivo de verdade** ("pensando…") em CSS leve — nunca loop contínuo parado nem shader/WebGL |

## Passo 5 — Corrigir (regras de implementação)
1. **Só no `-dev`** (nunca `kanban.html`/`painel.html`/`oceano.html`… direto). Bug de produção urgente é outro fluxo (`/subirproprod`).
2. **Tokens, não cores cruas** (`var(--accent)`, `rgba(var(--surface-rgb),.97)`…); **componentes da casa** (`showToast`, `uiConfirm`, `.ov/.panel`, `<details class="pt-bucket">`, chips/abas do arquivo). Componente novo só se nenhum serve — e aí nasce nos 3 temas e no celular.
3. **Uma cor = um significado; estado = cor + ícone + texto; uma informação em um lugar só** (guia 3 e 1.3). Corte o que repete.
4. **Todos os estados** (vazio, carregando, erro, sem permissão, muito dado) com texto no tom da casa (guia 5.2 e 11).
5. **Mobile/toque:** uma coluna, alvos ≥ 44 px, nada só-hover, campos 16 px, zero rolagem lateral; use `(hover:none) and (pointer:coarse)` para toque, não só largura (guia 8).
6. **Acessibilidade:** teclado, foco preservado ao redesenhar (por `data-*`, nunca por texto de `onclick`), `aria-label` em ícone-botão, `prefers-reduced-motion` em animação nova (guia 9).
7. **Sem refatorar além do necessário**; sem mexer em dado/métrica sem declarar. Mudou texto/ícone numa página? `grep` as páginas irmãs (a cópia esquecida é o achado mais comum).
8. **Não leia mais dado no boot** do que antes; leitura nova é **sob demanda** (guia 10).
9. **Segurança:** o que a tela mostra como restrição precisa existir em `database.rules.json` (guia 1.5). Valor que vai para atributo/JS inline usa `jsq()`/`esc()`.

## Passo 6 — Testar
- **Teste novo** em `docs/arezzo/testes/test_<tela>_ui.js` (boot real + Firebase falso): o que foi corrigido **e** os casos extremos (vazio, N squads, texto longo), em **1280 e 390 px**, nos **3 temas**; assert de **sem rolagem lateral**. Mantenha as suítes vizinhas sem regressão.
- `node --check` nos `<script>` (ou `node scripts/checar.js`, que já faz) e `cd functions && npm test` se tocou em `functions/`.
- Compare **antes × depois** (screenshots) — guarde o que for útil para a descrição do PR.
- **Mexeu em movimento? Olhe os quadros do meio, não só o fim.** Pause as animações e posicione instantes fixos (`document.getAnimations().forEach(a => { a.pause(); a.currentTime = t; })`, a ideia do `seek(t)`) em 0/60/120/180/260/360/480/700 ms e junte tudo numa imagem só (modelo: `docs/arezzo/testes/contact_transicao_apresentacao.js`). Procure texto sobreposto, bloco que aparece antes do título e salto de layout. Na resposta, diga quais instantes olhou, o que achou e o que corrigiu. Sem isso, não diga que "a animação ficou boa" (lição de 09/11: a legenda da torre aparecia sozinha no quadro 0 e nenhum teste de DOM pegou).

## Passo 7 — Registrar e entregar (guia 15)
1. **Versão** do `-dev` + `version.json` (`node scripts/mare-cli.js bump <alvo>`); `?v=` se mexeu em módulo (aí é Claude).
2. **`CHANGELOG.md`** (`node scripts/mare-cli.js log --type feature …`, "SÓ DEV") com **o que estava ruim → o que ficou**, e **`BUGS_E_CORRECOES.md`** para o bug achado de passagem (data · arquivo real · versão real). Nomes de arquivo e versão **só depois de conferir** (`ls`/`grep`).
3. **Dica?** (regra 7 do `CLAUDE.md`) — diga **"dica: sim, X"** ou **"dica: não, porque Y"** (redesenho de tela que já é usada costuma ser **não**).
4. **Ajuda in-app** (`/atualizarhelpcontent`) se o comportamento descrito mudou; `CODE_MAP.md`/`CODE_MAP_FAST.md` (`mare-cli.js map`) se nasceu âncora.
5. **Script de teste de console** em português (só leitura, só nomes que existem no `-dev`, `console.table` ✅/❌ — `/monitorarbugs`, Passo 6) para o Caio/ADM validar **antes** de promover.
6. Commit com trailer `Agent: claude`/`Agent: antigravity`, branch `claude/…`/`antigravity/…`, **PR** (nunca merge do próprio PR). Promoção só após validação explícita (**correção sobe na hora; redesenho entra no lote diário**).

## Formato da resposta final
1. **Escopo** (1 linha) e **para quem** é a tela.
2. **Achados** (tabela: tela · o que estava ruim · por quê (regra do guia) · classe 🐞/🎨/🧭 · feito?).
3. **O que mudou** (antes → depois, em termos de uso, não de código) + prints/descrição.
4. **Decisões de produto pendentes** (perguntas objetivas) e **o que não foi feito e por quê**.
5. **Como validar** (passos curtos, no `-dev`, em celular e no tema claro) + o script de console.
6. **Dica:** sim/não + versões e PR.

## Como conduzir a rodada sem demorar nem errar (lições de 06/11/2026, apresentação do Radar)
1. **Divida antes de começar** (`docs/COORDENACAO_AGENTES.md` › *Roteamento por risco* e *Contrato de tarefa (v2)*): correção localizada com teste → Codex; docs, capturas, CHANGELOG → Antigravity; diagnóstico, design e revisão → você. Rodada que mistura **correção** (fps) e **redesenho** vira **2 PRs**; a correção sobe primeiro.
2. **Se o pedido cita lentidão/fps, meça primeiro e no cenário real** (tracing, não `requestAnimationFrame`; sessão ao vivo ligada, não só tela parada): `docs/arezzo/testes/perf_apresentacao.js`. Procure **animação infinita** e `backdrop-filter` sobre fundo estático (guia 2.3 e 2.5 regra 4).
3. **Baseline honesto:** compare com a `main` por `page.route` (`PAGINA_ALT`), nunca trocando o arquivo no disco; número antes = depois é erro de método (BUGS Armadilha 16).
4. **Redesenho muda o tamanho do conteúdo:** meça **o que piorou** contra a `main` (texto renderizado, conteúdo atrás de rolagem, caso cheio de itens) antes do PR; o ajuste automático de escala (`fitSlideContent`) devolve texto menor se o cartão ficou mais alto.
5. **Consulte o advisor antes de abrir o PR** (não só no fim): ele pegou três regressões que três suítes verdes não pegaram.
6. **Bateria da CI inteira antes do PR:** `checar.js` + `cd functions && npm test`; entrada do CHANGELOG nasce "SÓ DEV" (página sem par `-dev` também) — BUGS Armadilha 15.
7. **Comando longo = `timeout` + segundo plano**; nada que troque arquivo do repo sem `timeout`.

## Armadilhas desta rotina (aprendidas)
- **Dado de exemplo mente:** renderize com poucos **e** muitos itens; a 3ª squad que "nunca aparecia" só aparecia assim.
- **Cor repetida ≠ identidade:** cor de coluna usada como identidade de squad virou "tudo a mesma cor".
- **Esticar o vizinho para alinhar** deforma com 2 itens — alinhe o **topo**.
- **`title=` não existe em toque:** botão só-ícone precisa de texto visível/ajuda.
- **`innerHTML` perde foco e rascunho:** sincronize antes ou atualize no lugar.
- **Seletor montado com o texto de um `onclick`/`jsq()` nunca casa** (aspas escapadas): use `data-*` + `CSS.escape`.
- **Redesign que muda número**: declare a mudança; a pessoa compara com o que lembrava.
- **Fake Firebase:** reabrir um 2º card com o `fakefb` entra em laço síncrono no `_checkCardLock` (artefato do teste); para "trocar de card" use `openNewCard()`.
- **Empilhar `backdrop-filter`** pesa no celular; o vidro de dentro não leva blur.

## Histórico de rodadas (não repetir análise já feita)
Formato: data · tela · achados · versão. Consulte também `CHANGELOG.md` (busque "UI/UX") e `docs/changelog-archive-2026-07-a-09.md`.
- **2026-09-02 · modal do card (celular):** redesenho estilo Trello sem rolagem lateral (v8.30.541-dev).
- **2026-09-23 · iPad/toque (Maré):** zoom de campo < 16 px, botões só-hover invisíveis, teclado virtual cobrindo campo; critério passou a ser `(hover:none) and (pointer:coarse)` (v8.30.734-dev). Sinalizado e não corrigido: 278 `title=` como única explicação de botão só-ícone.
- **2026-10-01 · Radar/OKR (aba e modal):** histórico recolhido quando longo, "Cards vinculados" recolhido quando vazio, status do Marco reforçado por borda lateral (painel-dev v3.85–v3.86).
- **2026-10-05/06 · Radar:** modais com seções coloridas e paleta do Vice City; 📈 Histórico semanal redesenhado (v3.97–v4.3).
- **2026-10-09 · Radar › Dashboard:** KPIs repetidos cortados, um número grande + linha no desenho do atingimento, sem eixo duplo, tabela por pior situação (okr-dev v2.58).
- **2026-10-10 · Painel › Visão e Fluxo:** cor = squad (cheia/clara/vermelha), uma pergunta por visão, "Parado há mais tempo" (mudança de métrica **de propósito**), filtro de squad que nunca nascia (painel-dev v5.36–v5.37).
- **2026-10-16 · Oceano:** plantão separado por audiência (usuário no Oceano, ADM no Painel); cartão da Meta alinhado pelo topo (oceano v1.48–v1.50). **Metas:** projeção como "volta fantasma" no anel e linha no gráfico (mare-metas v16).
- **2026-10-23 · Travessia (inteira):** "cara de checkbox, tudo quadradão" → cantos grandes, pílulas, interruptor, hero, anel do farol, medidor do termômetro, Baú em cartões, Diário em linha do tempo, barra inferior no celular (travessia-dev, PR desta rodada; teste `test_travessia_ui.js`).
- **2026-11-06 · Painel › Saúde dos cards:** lista plana sem hierarquia → fila de ação em 3 abas (precisam de você · restaurados · resolvidos), acordeão com causa/autor só se provado, Resolver / Resolver os antigos (marcador, nunca apaga) e bolinha de saúde do guardião (painel-dev v5.90).
- **2026-11-06 · Radar › Apresentação (`okr-apresentacao.slide.html`):** queda de fps (pulso infinito + `backdrop-filter` sobre fundo estático → 60 quadros/s parado; agora ~1, inclusive com a sessão ao vivo ligada) e leitura em Full HD (texto de 12–15 px em ~65% da largura → unidade `--u`), capa com protagonista, cartões sem faixa lateral. Medição: `perf_apresentacao.js` (tracing, não rAF); teste `test_apresentacao_ui.js`.
- **2026-11-09 · Radar › Apresentação (movimento):** troca de slide era corte seco (render() recria os slides; a transição nunca rodava) → cascata dos blocos, barras crescendo e contagem na capa/torre, só ao navegar; slide inteiro e véu do detalhe sem animação (camada de tela cheia = ~520 ms/s de GPU). Teste `test_apresentacao_movimento.js`, PR #1658.
- **2026-10-16 · Maré › Atalhos:** foco do botão "Definir" (bug) + combinações reservadas do navegador (v8.30.875-dev).

- **2026-11-09 · Maré › Modal do card:** campos sem rolagem lateral, rodapé quebrando no tablet, grupos de checklist separados, alvos de toque e nomes acessíveis; foco preservado ao recolher por teclado (kanban-dev v8.30.915-dev, PR #1661). Teste `test_card_modal_ui.js`.

- **2026-11-11 · Maré › Ilha Dinâmica (painel aberto):** 8 abas espremidas + sem visão geral + 🐞 Ajustes rolando para o lado → "estúdio" no estilo Vorssaint (botões redondos nas laterais, cartão no centro, Resumo com um bloco por módulo), Ajustes com interruptores, faixa de botões embaixo no celular, token "ao vivo" para o Vice. Teste `test_ilha_ux.js`.

- **2026-11-11 · Travessia (inteira, 2ª rodada):** "muito quadrada, cara de IA, pouco Marine Glass" → peixinhos e bolhas do Oceano (🐟 desliga; pausam ociosos), vidro lapidado sem desfoque nos cartões, botões/abas/avatares sem gradiente, saudação sem caixa nem barquinho balançando, seções de consulta abertas (linha fina, como o Oceano), nada de caixa dentro de caixa, cor do estado só no farol, "trancado" deixou de ser amarelo e o alerta de apoio continuou. Teste `test_travessia_marine.js`.

- **2026-11-11 · Guia do Maré (`guia-mare.html`):** telas "simuladas" genéricas → **telas reais** do board: `scripts/guia-mare-telas.js` abre o `kanban-dev` com o Firebase falso, captura o HTML visível + só o CSS usado (`@media` resolvido no tamanho da captura — senão o layout de celular do Maré entra na moldura) e o guia mostra em Shadow DOM, com destaque no alvo e aproximação no celular. Textos dos passos revistos contra a tela real. Teste `test_guia_mare_pagina.js`.

- **2026-11-12 · Maré › 📅 Calendário (barras de período, PR #1746):** barra sem tag na cor da coluna (= cor do 📎) → neutra tracejada; avatar comendo o título em barra de 1–2 dias; barra de 18 px como alvo de toque → no toque, o dia abre a lista (44 px); ✕ no meio do cabeçalho no celular → canto; 📎 sem teclado. Teste `test_calendario_periodo.js`.

- **2026-11-12 · Maré › Modal do card (datas do PR 1a):** coluna do Prazo virou torre (Hora sozinha embaixo, larguras diferentes) e Período solto com rótulo em 2 níveis → bloco "📅 Datas" em grade (Prazo|Hora, Início|Fim, legenda "Período no ar"), Prioridade ao lado do Responsável. Armadilha da rodada: recorte de HTML por script achou `        </div>` DENTRO de `          </div>` e deixou uma div aberta — o Checklist pulou de coluna; conferir balanço de `<div>` e tirar print depois de todo recorte. v8.30.956-dev.

- **2026-11-12 · Maré › Modal do card (2ª):** o bloco "📅 Datas" ainda pareceu bagunçado ao Caio — campos novos foram para um cartão `.cl-sec` "📅 Período e hora" embaixo de Riscos (registrado em `CARD_SECTIONS`, o PO esconde por padrão) e a esquerda voltou byte a byte ao pré-1a. **Lição:** campo novo numa tela que o time já usa vai para um bloco PRÓPRIO, sem reordenar os conhecidos — mexer no que a pessoa já sabe onde está lê como bagunça. v8.30.957-dev.

- **2026-11-13 · Maré › 📊 Gantt (abas + 📌 Datas-chave):** rótulo de data de 1 dia começava na borda da coluna e a linha ficava no meio do dia ("ficou torto", print do Caio) → nome centrado na linha, medido por DOM (±2 px) nas 3 abas, inclusive no Comercial largo; "Hoje" ganhou rótulo na linha 📌; destaque ⚠️ do ADM nas barras dos calendários (nó próprio, sobrevive a reenviar a planilha); filtro "mostrar só" por grupo de linhas; "Site e App". **Lição:** alinhamento se prova medindo centro × centro no DOM, não só olhando o print do caso fácil. Teste `test_gantt_ui.js`. v8.30.963-dev.

- **2026-11-16 · Gantt › popup do dia (🧭 Digital, Maré e Radar):** "desorganizado, informações jogadas" → parede de "Linha: TEXTO (período)" vira calendário → linha (bolinha da cor da régua, nome uma vez) → item com o "quando" (Só hoje / Começa hoje / Termina hoje / período), ⚠️/★ como na régua, vazio compacto no fim, cabeçalho fixo; renderizador único `MareGCal.diaHtml` (antes 2 cópias). **Lição:** dado de exemplo com 3 ações escondia o problema — com 11 ações em 3 calendários o popup virava parede de texto. kanban v8.30.989-dev, okr v2.136-dev, mare-gcal v9.

- **2026-11-16 · Maré › tema 🔥 Black Friday + semana BF como padrão (23–29/11):** auditor novo `auditar_tema_bf.js` (BF × Abrolhos, 8 telas, desktop/celular). A fita OFERTA em `::before` mesclava com o selo "seu card" (pílula sobre o título); o tema sumia no F5; `--teal`/`--accent`/`--warn` como texto davam 1,3–3,8:1. Resultado: BF nunca abaixo do Abrolhos. Padrão por data no `<head>` sem gravar `mare_theme`, saída por ano, virada com a aba aberta, modo de teste com chaves próprias. **Lição:** tema sazonal com data precisa de um modo de teste que NÃO use as chaves reais, e o `fakefb` tem que neutralizar o relógio real, senão a suíte muda de tema na semana. kanban v8.30.992-dev.

Atualize esta seção a cada rodada nova (1–3 linhas: tela, achados, versão/PR).

- **2026-11-24 · 🐚 Concha (inteira, "vidro e mar"):** painéis 82 % opacos sem peixes → mar em camada própria (o fundo do `body` pinta POR CIMA dos peixes de z-index negativo; o mar vai numa `.ocean` fixa) com os peixes do Oceano na preferência 🐟 de lá; ações da mensagem em pílula de ícones num vão reservado (Tab alcança — antes `display:none`) e, no toque (celular e iPad deitado), só na mensagem tocada. **Lições:** (1) painel que cobre a tela com `backdrop-filter` + peixes nadando atrás = ~3× o custo de pintura do Maré — o painel grande fica translúcido SEM desfoque (o mar é degradê; o desfoque quase não aparecia) e aí os peixes passam a se ver até no Abrolhos; (2) contraste sobre vidro se mede no PIOR pixel do fundo com o mar atrás (`contraste_concha.js`), não na cor computada; (3) "não cobre o texto" se prova por retângulo no DOM, não no olho. Testes `test_concha_ui.js`, `perf_concha.js`. cardume-dev v0.18.

- **2026-11-16 · Maré, toolbar (Black Friday e três temas):** folga vertical de 4 px evita recorte de bordas/foco pelo scroll; mantém 44 px no celular. 24 cenários antes/depois; kanban v8.30.993-dev.

- **2026-11-17 · Maré (critérios do Arc UI, transversal):** "✓ Salvo" do autosave caía no "Salvar impedimento" escondido (1º `.btn-p` do modal) e grudava com 2 saves seguidos → `#btn-save-card` e rótulo recalculado; hover levantava card/botão no toque do iPad (o `transform:none` só valia em tela estreita) → bloco `@media (hover:none)`; contadores/métricas/sino com `tabular-nums`. Já estava bom: foco por teclado visível nos 3 temas; o "passa do ponto" (overshoot) só no pop de notificação. **Lição:** teste de hover/transição precisa esperar a `transition` terminar — ler o estilo logo após forçar `:hover` devolve o valor inicial (deu verde falso na `main`). Auditoria reutilizável: `auditar_arc_mare.js` (`KANBAN_HTML=` compara com a `main`). kanban v8.30.999-dev.

- **2026-11-18 · Maré › Modal do card (hierarquia visual):** removidos botões `.btn-teal` concorrentes (`+ Add` de Participantes e `🤖 Insights`) para destacar `💾 Salvar` como primário único, removido `backdrop-filter` aninhado em `#m-tag-add-list`, `--specular` nos submenus flutuantes do modal, `:focus-visible` unificado nos botões do `#card-ov` e `tabular-nums` em `#m-atraso-info`. Teste `test_card_modal_ui.js` (0 falhas); `kanban-dev v8.30.1012-dev (#1842)`.

- **2026-11-19 · Radar › Bastidor em aba própria (`okr-bastidor.html`, print do Caio):** bloco da janela flutuante pequena centralizado numa página larga (fonte do sistema, botões iguais, Encerrar ao lado de Copiar link, Iniciar cru do navegador, alvos de 32 px, linha de FPS sem uso) → duas colunas com a identidade dos slides, "Agora / A seguir", quem apresenta, Próximo como primário e Encerrar isolado. **Lição:** quando a mesma marcação serve a uma janela pequena e a uma aba larga, a aba precisa da própria composição; e o CSS injetado depois no `<head>` vence empate de especificidade, então prefixe com o id do contêiner. Teste `test_bastidor_ui.js`.

- **2026-11-23 · Escala › resumo do dia e cadastro (pedido do time):** dia vazio sem caminho para cadastrar e com JPG vazio → ➕ Cadastrar + orientação; lista sem como editar → ✏️ por pessoa (só quem pode); cadastro sobre dia preenchido dizia "Cadastrar" → Editar/Salvar; dias da semana não mexiam em De/Até (🐞); Limpar colado no primário; foco perdido ao abrir/fechar; alvos de 30 px e campos de 13,5 px no toque. **Lição:** o Chromium do Playwright não abre no sandbox do Mac (erro -88) — a rodada foi auditada pelo código e o teste `test_escala_dia_ui.js` ficou para rodar fora do sandbox. escala-dev v1.13, PR #1908.

- **2026-11-27 · 🐚 Concha (lista, conversa e compositor — "tela cheia de coisas, falta inteligência"):** princípio único "cada elemento só quando tem algo a dizer": navegação sem caixa, canal lido quieto × com novidade aceso, "Sem canal (ADM)" recolhida (aberta se o ADM não tem canal), faixa de assuntos só com assuntos (＋ Assunto no cabeçalho), compositor numa linha (Aa abre a formatação), e a conversa abre na linha "Novas mensagens". Área das mensagens 60→75 % (1280) e 55→74 % (390) num canal simples. **Lições:** (1) meça a área útil antes e depois contra a `main` — dá número ao "está cheio"; (2) a posição de leitura tem de ser guardada ANTES do marcar-lido e DEPOIS de `lidas`/`lidas_a` chegarem (abrir pelo link chega antes delas); (3) recolher por padrão um grupo que é o único caminho (ADM sem canal) esconde a saída. Teste `test_concha_uiux.js`. cardume-dev v0.63.

- **2026-11-30 · Radar › aba 🛰️ Tecnologia (editor recém-entregue pelo Codex):** 12 caixas iguais com as ferramentas do gestor antes do trabalho → período no topo, squads por área com chip de farol, ⚙️ Gestão recolhida no fim (aberta no 1º uso), campos longos com largura, métricas lado a lado, epics recolhíveis com resumo, Salvar fixo; responsável no celular ~4,5 mil → ~3,1 mil px. **Lição:** "salvar fecha tudo" vinha do *Carregando…* que limpa a aba ANTES do render — guarde o aberto/fechado onde a limpeza acontece, não no render. Teste `test_radar_tecnologia_ui.js`. okr-dev v2.160.
