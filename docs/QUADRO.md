# Quadro: o estado do dia

> **O único arquivo de coordenação que os agentes editam no dia a dia.** As regras ficam em [`COORDENACAO_AGENTES.md`](COORDENACAO_AGENTES.md) e o que já foi feito, em [`historico/`](historico/).
> **Formato fixo** (o `mare-cli.js brief` lê estas tabelas): uma linha por item, até ~200 caracteres; o detalhe vai num link (`quadro/…`, PR ou doc). Arquivos sempre entre crases, separados por vírgula.
> Ao **começar**: linha em *Em andamento* com os arquivos que vai tocar (arquivo reservado = ninguém mais toca até o merge). Ao **terminar**: tire a linha. Item resolvido sai da tabela; a confirmação vai para o histórico.

## Em andamento

| Agente | Branch | Arquivos | Desde |
|---|---|---|---|


## Fila

Contratos prontos, na ordem. O Caio manda uma linha ("pegue o próximo da sua fila"); o agente pega o 1º, move para *Em andamento* e segue o contrato (formato em [Contrato de tarefa](COORDENACAO_AGENTES.md#contrato-de-tarefa-v2)). O Antigravity continua sendo acionado por mensagem do Caio.

| Agente | Risco | Tarefa | Contrato |
|---|---|---|---|
| Codex | R3 | 🛰️ Radar: aba "Tecnologia" no `okr-dev.html` — editor do acompanhamento de entregas (gestor, responsáveis, ADM fecha) gravando em `kanban/tec_dev`; o Caio decide a ordem na fila | [contrato](ideias/radar-follow-up-tecnologia.md#contrato-para-o-codex-colar-na-janela-dele) |
| Codex | R3 | 🔍 Revisão cruzada das regras do acompanhamento de Tecnologia (`kanban/tec`, `tec_dev`: gestores, acesso, responsáveis, plano original travado, fechado é final; sala, anotações e agenda da reunião) — só revisar, comentar no PR | [fase 2](ideias/radar-follow-up-tecnologia.md#fase-2--dados-e-regras-30112026-r3) |
| Antigravity | R3 | 🛡️ `/auditoriaseguranca` do acompanhamento de Tecnologia (leitura restrita de custo/incidentes; ADM só fecha; restauração de backup) | [fase 2](ideias/radar-follow-up-tecnologia.md#fase-2--dados-e-regras-30112026-r3) |
| Codex | R3 | 🔍 Revisão cruzada do 📝 Minhas notas (canal `eu-{uid}`: terceiro tipo nas regras, ninguém além da dona lê/grava, nem ADM; `notas/{uid}`) — só revisar, comentar no PR | [desenho](ideias/cardume-v0-banco.md#-minhas-notas--o-canal-só-seu-26112026-r3) |
| Antigravity | R3 | 🛡️ `/auditoriaseguranca` do 📝 Minhas notas (privacidade das notas; ramos de ADM e PO retirados para `eu-*`) | [desenho](ideias/cardume-v0-banco.md#-minhas-notas--o-canal-só-seu-26112026-r3) |
| Codex | R3 | 🔍 Revisão cruzada do ⭐ Favoritos da Concha (`fav_tags`, `fav_msgs`: só a dona, nem ADM; salvar só com leitura do canal; tirar sempre) — só revisar, comentar no PR | [desenho](ideias/cardume-v0-banco.md#-favoritos--tags-favoritas-e-mensagens-salvas-27112026-r3) |
| Antigravity | R3 | 🛡️ `/auditoriaseguranca` do ⭐ Favoritos (privacidade dos salvos; salvar sem acesso ao canal; #tags com nome de protótipo) | [desenho](ideias/cardume-v0-banco.md#-favoritos--tags-favoritas-e-mensagens-salvas-27112026-r3) |
| Codex | R3 | 🔍 Revisão cruzada das 🏷️ Etiquetas da Concha (`etiquetas/{canal}/{uid}`: só a própria grava, membro de canal ativo; ADM só tira) — só revisar, comentar no PR | [desenho](ideias/cardume-v0-banco.md#️-etiquetas-por-pessoa-por-canal-27112026-r3) |
| Codex | R3 | 🔍 Revisão cruzada da 🧹 limpeza da Concha (`cardumeLimpeza`: o que sai, órfãos, temático inteiro, Minhas notas fora do backup) — só revisar, comentar no PR | [contrato](ideias/cardume-v0-banco.md#etapa-6--contrato-28112026-r3) |
| Antigravity | R3 | 🛡️ `/auditoriaseguranca` da 🧹 limpeza da Concha (apagar dado real: canal permanente/nota nunca sai, retenção mínima, backup sem notas) | [contrato](ideias/cardume-v0-banco.md#etapa-6--contrato-28112026-r3) |

## Escalado

| Quem achou | O que | Detalhe | Data |
|---|---|---|---|
| Codex → Claude | R3 · Radar: acompanhamento de entregas de Tecnologia. Fase 1 (protótipo "carta náutica") na `main`; **fase 2** (dados e regras) em PR; depois a fase 3 (deck no motor + editor no `okr-dev`) | [Plano e protótipo](ideias/radar-follow-up-tecnologia.md) | 30/11/2026 |
| Codex → Claude | R3 · #oceano: avisos de promoção enviados pelo perfil de sistema Agente Ágil, com publicação acionada por ADM. | [escopo](quadro/escalados.md#concha-agente-ágil-como-remetente) | 26/11/2026 |
| Codex | 🏖️ UI/UX Férias: **UI01, UI02 e UI04 resolvidos em 16/11** (tela cheia); faltam UI03 (foco preso na 🧳), UI05 (títulos cortados na 🧳), UI06 (alvos de toque) e UI07 (fonte no tablet do Radar) — módulo é do Claude | [auditoria](FERIAS_UI_AUDITORIA_2026-11-13.md) | 13/11/2026 |
| Antigravity | `database.rules.json`: `humor`/`humor_comp` da Travessia aceitam nota decimal (ex.: `1.5`); exigir inteiro | [escalados](quadro/escalados.md#travessia-humor-inteiro) | 11/11/2026 |
| Codex | Radar: recalcular espaço do detalhe após #1866, reduzir vazios no rodapé e preservar Marcos; Progressos pode rolar | [escopo](quadro/escalados.md#apresentacao-sem-rolagem) | 18/11/2026 |
| Caio | Radar: gráfico de Evolução do atingimento com a meta como linha d’água na apresentação | [escopo](quadro/escalados.md#apresentacao-linha-dagua) | 18/11/2026 |
| Antigravity | Segurança das regras (`/auditoriaseguranca` do Painel): C1/C2 feitos; **faltam C3, C4, D7/D8**. Cuidado com externos e `painel_viewers` | [escalados](quadro/escalados.md#seguranca-regras-c3-c4) | 11/11/2026 |
| Codex | Radar: relógio opcional, encerramento após sala vazia e previsão de tempo por pauta | [desenho](quadro/escalados.md#radar-tempo-da-reuniao) | 19/11/2026 |

| Codex → Claude | GIFs com KLIPY no Cardume dev. Piloto na squad Dados, com novo campo de mensagem e validação das regras (R3) | [desenho](quadro/escalados.md#gifs-no-cardume-com-klipy) | 24/11/2026 |

## Pendente de deploy

Só o Caio roda, depois do resync do clone. O agente que deixa um deploy para trás acrescenta a linha com o comando completo; quando o Caio confirma, a linha sai daqui e a confirmação vai para o histórico.

| Quem adicionou | O que mudou | Comando | Data |
|---|---|---|---|
| Claude | 🛰️ Radar · acompanhamento de Tecnologia: regras de `kanban/tec` e `tec_dev`, inclusive sala, anotações e agenda (nós novos, só acrescentam) — da `main`, depois do merge da última PR de regras | `firebase deploy --only database --project hering-onboarding` | 30/11/2026 |
| Claude | 👤 Perfil e 🛰️ Tecnologia: backup com os nós `kanban/perfis` e `kanban/tec` (regras do Perfil já no ar desde 30/11; falta só a função) | `firebase deploy --only functions:backupCompletoSemanal,functions:backupGlobalDiario --project hering-onboarding` | 30/11/2026 |
| Claude | 🧠 Conhecimento do Agente Ágil com o FAQ do Oceano de prod (👤 cartão), da promoção de 28/11 — **depois do merge** | `firebase deploy --only functions:agenteAgilMencao,functions:agenteAgilMencaoDados,functions:agenteAgilIntake,functions:agenteAgilAnalisePO,functions:okrAgenteChat --project hering-onboarding` | 28/11/2026 |
| Antigravity | 🐙 Oceano · Polvo (`oceanoGenie` + nó fechado `kanban/genie`): ~~1) regras~~ (no ar desde 30/11, junto da fase C); **2)** 4 segredos no Secret Manager; **3)** função ([desenho](ideias/genie-oceano.md)) | `firebase functions:secrets:set DATABRICKS_HOST` (e `GENIE_SPACE_ID`, `DATABRICKS_CLIENT_ID`, `DATABRICKS_CLIENT_SECRET`) · `firebase deploy --only functions:oceanoGenie --project hering-onboarding` | 27/11/2026 |
| Claude | 🛟 Restaurar comentários sem reativar o Agente Ágil e alarmes de ADM também por `adm_emails` (#1874) | `firebase deploy --only functions:backupCompletoApi,functions:backupVigia,functions:vtexStatus,functions:githubStatus,functions:firebaseStatus --project hering-onboarding` | 19/11/2026 |

## Backlog

| Ideia | Dono | Detalhe |
|---|---|---|
| 🐚 Concha: 🧷 `@card:` só funciona com o **Maré dev** aberto no aparelho (só o `kanban-dev.html` grava a lista `oceano_cards_<squad>_dev`). Na promoção da Concha: levar `_gravarIndiceConcha()` ao `kanban.html` e a Concha aceitar também a lista do prod (mesmo `kanban/squads/<sq>/dados`). Decisão do Caio (25/11): esperar a promoção | Claude | [desenho](ideias/cardume.md) |
| 🐚 Concha: links de mensagens, Salvos, fixados, histórico, fios e outras ideias inspiradas no Slack e concorrentes | Caio escolhe | [comparativo](quadro/backlog.md#concha-comparativo) |
| 🔎 Histórico do período/hora do card: já existe — conferir se algum caminho não registra | Claude | [escopo](quadro/escalados.md#periodo-historico) |
| 🪟 Diagrama `.arq` interativo + rodapé/mapa nas abas institucionais do Oceano (o vidro lapidado ficou pronto na #1806) | Claude | [backlog](quadro/backlog.md#vidro-lapidado) |
| 🏝️ Ilha Dinâmica no Oceano (lobby + host) — o Maré foi validado pelo Caio em 16/11 | Claude | [backlog](quadro/backlog.md#ilha-dinamica) |
| 🧭 Plano da consultoria (guardado em 10/11); próximo: T4 da Travessia | Claude | [backlog](quadro/backlog.md#consultoria) |
| 🔬 Dossiê de concorrência do Antigravity (34 ideias em 4 levas) | Caio escolhe | [backlog](quadro/backlog.md#dossie-concorrencia) |
| 🧲 Ideias do Kanbanize: ícone de link, tempo por coluna, Monte Carlo, fila × ativa, causas de impedimento e ponte com a TI | Claude · ponte: Caio com a TI | [backlog](quadro/backlog.md#ideias-kanbanize) |
| 🐚 Concha (ex-Cardume; arquivo e banco seguem `cardume`): chat do time no Oceano (canal = squad, thread = card); piloto `dados`; regras (oficiais + temáticos) no ar em 24/11; etapas 3 (card ↔ conversa) e 4 (menções + push) validadas pelo Caio em 24/11; GIF, ↩️ Responder, Marine Glass e 😀 reações no dev (25/11); próximas ideias: [escrever melhor](quadro/backlog.md#cardume-texto), [aviso de mensagem nova com 🔕 silenciar](quadro/backlog.md#cardume-avisos), [`@card:` e `@objetivo:`](quadro/backlog.md#cardume-citar), [📳 chamar atenção (zumbido do MSN)](quadro/backlog.md#cardume-zumbido) **Decisão do Caio (26/11): ainda não sobe para o prod; quando subir, o arquivo de prod nasce como `concha.html` (não `cardume.html`).** Na promoção, trocar o nome também em: `mare-notif` (`PAGES.cardume` do prod = `concha.html`), URLs dos pushes em `functions/oceano/conchaAvisos.js` e `functions/common/cardumePush.js`, links do Oceano/menu ⋮⋮⋮, `firebase-messaging-sw.js`, alvo no `promover.js` (`cardume-dev.html` → `concha.html`), chave do `version.json` e `docs/BIBLIOTECA.md`; o banco segue `kanban/cardume`. Auditorias e revisões R3 fechadas em 26/11 (#2001, #2003). | Claude | [ideia](ideias/cardume.md) |
| 🔔 **Sino unificado:** um Sino só (componente no `mare-notif`) com os layouts por família do Maré, em todos os apps; fase 1 = Cardume, depois Oceano → Radar → Painel → Maré | Claude · Codex | [plano](ideias/sino-unificado.md) |
| 🧪 Ferramentas de teste visual (`CENARIO=`, Chrome do `~/hering-tools`, contact sheet) | Claude | [backlog](quadro/backlog.md#ferramentas-teste-visual) |
| 🎬 Gerador de vídeo/GIF de release (sem Remotion) | Caio decide | [backlog](quadro/backlog.md#video-release) |
