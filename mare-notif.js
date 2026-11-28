/* ══════════════════════════════════════════════════════════════════════════
   mare-notif.js — SINO ÚNICO do Maré Digital (módulo compartilhado, PRODUÇÃO)
   Carregado por painel / okr (e kanban, quando promovido). Cópia de mare-notif.js (que as páginas -dev carregam) — o código é o mesmo (o ambiente dev/prod é decidido pelo pathname); mudou um, mude o outro e suba o ?v= nas páginas.
   Fica na raiz do domínio, como firebase-messaging-sw.js e favicon.png: é a única exceção à regra "sem import entre páginas".

   O que é "um só":
   • Notificações PESSOAIS: já eram um nó só (kanban/usuarios/{uid}/notificacoes); cada página lê o mesmo nó e agora mostra TODOS os tipos.
   • FEED da torre (aviso novo no Mural, 🆕 Objetivo criado, ✅ Marco concluído…): kanban/notif_feed/{id}, 1 escrita por evento
     (sem fan-out por pessoa), lido por qualquer página e filtrado pela torre da pessoa. "Lido": kanban/notif_feed_seen/{uid}
     = {ts (marcar tudo), lidos:{id:true}}; o visualizador externo (não escreve no Firebase) guarda igual no localStorage.
   • ROTEADOR de tipos: ícone e destino (URL entre páginas) de cada tipo de notificação ficam aqui, não repetidos em cada página.

   Rodapé do sino (🔊 som · permissão deste aparelho · 🔕 Não Perturbe): MareNotif.rodapeHtml(esq) + rodapeRender(); MareNotif.novas(idsNãoLidos) toca o som.
   Uso (cada página, depois do login):  MareNotif.start({user, isViewer, isAdm, onChange});  MareNotif.items()/unread()/markOne()/markAll()/open().
   Depende só dos helpers que as 3 páginas já expõem em window: _db _ref _onValue _query _limitToLast _set _update.
   ══════════════════════════════════════════════════════════════════════════ */
(function(){
  'use strict';
  if(window.MareNotif) return;

  const FEED = 'kanban/notif_feed', SEEN = 'kanban/notif_feed_seen', FEED_LIMIT = 60;
  const IS_DEV = /-dev\.html/.test(location.pathname);
  const PAGES = IS_DEV
    ? {okr:'okr-dev.html', kanban:'kanban-dev.html', painel:'painel-dev.html', oceano:'oceano-dev.html', escala:'escala-dev.html', travessia:'travessia-dev.html', cardume:'cardume-dev.html'}
    : {okr:'okr.html', kanban:'kanban.html', painel:'painel.html', oceano:'oceano.html', escala:'escala.html', travessia:'travessia.html', cardume:'cardume.html'};

  // Ícone de cada tipo (pessoais + feed). As páginas podem ter o próprio mapa; este é o de referência.
  const ICONS = {
    assigned:'👤', mention:'💬', unblocked:'✅', risk:'⚠️', due_today:'📅', due_overdue:'🔴', done:'🏁', checklist:'☑️', moved:'➡️',
    intake:'📥', recorrente:'🔁', reuniao:'🎥', gcal_pending:'📅', gcal_approved:'✅', kudos:'⭐', kudos_monitor:'⭐', reacao:'👍', gantt_cal:'📊', gantt_pedido:'📣',
    feedback:'🐛', painel_broadcast:'📢', rascunho:'📝',
    okr_editado:'🎯', okr_prazo:'⏰', okr_reuniao:'🎥', okr_cobranca:'📦', okr_agente:'🤖', okr_mencao:'💬', okr_evento:'🗓️',
    mural:'📢', obj_criado:'🆕', marco_concluido:'✅', meta_lembrete:'🐟', card_resgatado:'🛡️', travessia_apoio:'🫶', escala:'🗓️', cardume_mencao:'🐚', cardume_reacao:'🐚', backup_falhou:'🛟', plantao_bug:'🐞', timer_criado:'⏲', timer_zero:'⏲', timer_esquecido:'⏲', timer_encerrado:'⏲', vtex_incidente:'🚨', vtex_monitor_falhou:'🛰️', github_incidente:'🐙', github_monitor_falhou:'🛰️', firebase_incidente:'🔥', firebase_monitor_falhou:'🛰️',
  };
  // Só aparecem no painel (o sino do board já os filtrava).
  const SO_PAINEL = new Set(['rascunho']);
  // Quanto tempo uma notificação PESSOAL continua na lista — o MESMO critério do sino do kanban (NOTIF_TTL_DAYS/NOTIF_TTL_UNREAD_DAYS em
  // kanban-dev.html; mantenha os dois em sincronia): lida some em 3 dias, não lida em 30. Sem isto, OKR/painel mostravam (e contavam no selo)
  // notificações que o kanban já escondia — o "sino único" mostrava listas diferentes.
  const TTL_LIDA_MS = 3*86400000, TTL_NAO_LIDA_MS = 30*86400000;
  // SÓ o prazo (TTL). O interruptor do tipo (Central de Notificações) NÃO entra aqui: as páginas montam a lista pessoal com viva() quando o snapshot chega e
  // refiltram por sinoLigado() a cada desenho — com o filtro dentro de viva(), a config chegando DEPOIS do snapshot (ou o ADM religando o tipo ao vivo)
  // deixava a notificação descartada da lista até o próximo snapshot.
  // `dismissed` (grava-se { read:true, dismissed:true } em vez de apagar a chave quando a notificação tem noTTLDelete: apagar deixaria o createNotif com idOverride recriá-la como NÃO lida): nunca volta ao sino.
  function viva(n){ if(n && n.dismissed) return false; const t = new Date(n && n.ts).getTime(); return !isNaN(t) && (Date.now()-t) < (n.read ? TTL_LIDA_MS : TTL_NAO_LIDA_MS); }
  // O ícone do evento vem do banco (qualquer pessoa da empresa grava no feed): só texto curto, sem nada que vire HTML.
  function iconeSeguro(x){ return String(x||'').replace(/[<>&"'`\\]/g,'').slice(0,16); }


  // ═══ 🔔 CENTRAL DE NOTIFICAÇÕES (Painel → aba 🔔 Notificações) ═══════════════════════════════════════════════════════════════════
  // CATÁLOGO de todos os tipos de notificação do Maré: o que são, QUANDO disparam, QUEM recebe e ONDE nascem — mais os INTERRUPTORES que o ADM
  // liga/desliga: kanban/notif_config/{tipo} = {sino?:bool, push?:bool, por, em} (ausente = padrão: sino ligado; push ligado só nos tipos do PUSH_PADRAO).
  //   • sino: as páginas escondem do sino (e do selo) o que está desligado — sinoLigado() nos desenhos do sino e items() abaixo; a notificação continua gravada (ex.: com o push ligado).
  //   • push: lido pela Cloud Function (sendPushOnNotification/sendPushOnMural, functions/common/notifConfig.js): `false` bloqueia, `true` libera mesmo fora do PUSH_TYPES.
  // Tipo novo = 1 entrada aqui (+ ICONS acima, + PUSH_TYPES de functions/index.js se for virar push por padrão). O teste test_notificacoes.js confere o PUSH_PADRAO com o PUSH_TYPES.
  const AREAS = [
    {id:'board',   icone:'📋', nome:'Cards do board',            desc:'O que acontece com os cards no Maré Digital'},
    {id:'prazos',  icone:'⏰', nome:'Prazos e rotinas',          desc:'Avisos que nascem do tempo passando'},
    {id:'pessoas', icone:'⭐', nome:'Pessoas e reconhecimento',  desc:'Estrelas do Mar, reações, mensagens ao ADM'},
    {id:'radar',   icone:'📡', nome:'Radar (OKR)',               desc:'Objetivos, Marcos, reuniões e Mural do Radar'},
    {id:'agenda',  icone:'🎥', nome:'Calendário e reuniões',     desc:'Agendas do Google e lembretes de reunião'},
    {id:'gente',   icone:'⛵', nome:'Travessia (gente)',          desc:'Avisos de apoio ao time e de avaliação'},
    {id:'sistema', icone:'📢', nome:'Painel e sistema',          desc:'Avisos do Painel e entradas de fora'},
  ];
  // Espelho do PUSH_TYPES de functions/index.js (+ 'mural', que tem função própria: sendPushOnMural). O teste compara os dois.
  const PUSH_PADRAO = new Set(['assigned','mention','unblocked','risk','recorrente','painel_broadcast','intake','okr_editado','okr_prazo','okr_reuniao','okr_cobranca','card_resgatado','okr_agente','okr_mencao','feedback','reuniao','due_today','due_overdue','mural','meta_lembrete','escala','backup_falhou','plantao_bug','vtex_incidente','vtex_monitor_falhou','github_incidente','github_monitor_falhou','firebase_incidente','firebase_monitor_falhou','timer_criado','timer_zero','timer_esquecido','timer_encerrado','gantt_cal','gantt_pedido','cardume_mencao']);
  // fonte: 'pessoal' = notificação gravada na caixa de cada pessoa (kanban/usuarios/{uid}/notificacoes); 'feed' = evento único da torre (kanban/notif_feed).
  const TIPOS = [
    // ── Cards do board ──
    {id:'mention', familia:'pessoal', rotulo:'Menção', area:'board', fonte:'pessoal', nome:'Menção (@)',
      quando:'Alguém escreve @nome, @iniciais ou @todos na descrição, num comentário, no checklist, nos riscos ou no campo de PO. Também quando o Agente Ágil te marca ou responde num card.',
      quem:'A pessoa mencionada (nunca quem escreveu). @todos avisa todo o squad.',
      onde:'Maré: parseMentions() a cada Salvar/autosave (id fixo cardId+pessoa: não repete). Servidor: Agente Ágil (agente-agil/notifications.js, mentionTrigger).'},
    {id:'assigned', familia:'pessoal', rotulo:'Atribuição', area:'board', fonte:'pessoal', nome:'Card atribuído a você',
      quando:'O responsável de um card passa a ser você (salvar o card, arrastar, atalho de atribuição, Automação, ação em massa).',
      quem:'O novo responsável (nunca quem atribuiu).', onde:'Maré: notifAssigned().'},
    {id:'unblocked', familia:'pessoal', rotulo:'Desbloqueio', area:'board', fonte:'pessoal', nome:'Card desbloqueado',
      quando:'O impedimento de um card acaba (sai da coluna Impedimentos ou a tag de impedimento é removida).',
      quem:'Responsável, participantes e demandante (menos quem desbloqueou).', onde:'Maré: notifUnblocked().'},
    {id:'done', familia:'pessoal', rotulo:'Conclusão', area:'board', fonte:'pessoal', nome:'Card concluído',
      quando:'Um card vai para a coluna de conclusão.', quem:'Responsável, participantes e demandante (menos quem moveu).', onde:'Maré: notifDone().'},
    {id:'moved', familia:'pessoal', rotulo:'Mudança de coluna', area:'board', fonte:'pessoal', nome:'Card mudou de coluna',
      quando:'Um card muda de coluna (exceto Concluído, que tem o aviso próprio acima).', quem:'Responsável e participantes (menos quem moveu).', onde:'Maré: notifMoved().'},
    {id:'risk', familia:'pessoal', rotulo:'Risco', area:'board', fonte:'pessoal', nome:'Risco mapeado',
      quando:'Um risco é adicionado a um card (pelo Salvar ou pelo autosave).', quem:'PO, Organizadores e ADM do squad.', onde:'Maré: notifRisk() (cache de 5 min da lista de PO/Organizador).'},
    {id:'checklist', familia:'pessoal', rotulo:'Checklist', area:'board', fonte:'pessoal', nome:'Checklist concluída',
      quando:'O checklist do card chega a 100%.', quem:'O responsável do card.', onde:'Maré: notifChecklistDone().'},
    {id:'recorrente', familia:'pessoal', rotulo:'Recorrência', area:'board', fonte:'pessoal', nome:'Card recorrente / agendado',
      quando:'Um card recorrente ou agendado entra no quadro — ou fica um tempo sem ser aberto.', quem:'O responsável configurado no item recorrente/agendado.',
      onde:'Maré: processRecorrentes() / processAgendamentos() / lembrete de "ainda não aberto".'},
    {id:'intake', familia:'pessoal', rotulo:'Novo pedido', area:'board', fonte:'pessoal', nome:'Novo pedido (intake)',
      quando:'Chega um pedido pelo formulário público do squad (ou o Agente Ágil registra um).', quem:'Todos os inscritos no squad do formulário.',
      onde:'Servidor: functions/intake/submit.js (intakeSubmit) e o intakeTrigger do Agente Ágil. Clicar abre o painel de Intake.'},
    // ── Prazos e rotinas ──
    {id:'due_today', familia:'calendario', rotulo:'Vence hoje', area:'prazos', fonte:'pessoal', nome:'Prazo é hoje',
      quando:'No dia do prazo de um card ainda aberto. Checagem 1x por dia, a partir das 09:00 (São Paulo), quando alguém abre o board; o servidor também varre os squads com Agente Ágil.',
      quem:'O responsável do card.', onde:'Maré: checkDueNotifs() (id fixo por card/dia). Servidor: agenteAgilDueOverdueScan.'},
    {id:'due_overdue', familia:'calendario', rotulo:'Prazo atrasado', area:'prazos', fonte:'pessoal', nome:'Prazo atrasado',
      quando:'No 1º dia depois do prazo, se o card segue aberto (avisa uma vez só, não repete todo dia).', quem:'O responsável do card.', onde:'Maré: checkDueNotifs(). Servidor: agenteAgilDueOverdueScan.'},
    {id:'meta_lembrete', familia:'pessoal', rotulo:'Atualizar meta', area:'prazos', fonte:'pessoal', nome:'Lembrete: atualizar a meta', pushPossivel:true,
      quando:'Uma meta ou desafio (🐟 O mar tá pra peixe) pede lembrete de preenchimento: a cada 1–4 h, 1× por dia ou em horários exatos, no horário de Brasília — só dentro do período da meta, enquanto ela não bateu 100 % e se ninguém atualizou há pouco.',
      quem:'Os responsáveis marcados na meta; sem ninguém marcado, PO e Organizadores da squad (ou os ADMs, nas metas do Digital).',
      onde:'Servidor: metasLembretes (functions/metas/lembretes.js, agendada de 15 em 15 min). Clicar abre a aba 📊 Dados do Maré.'},
    {id:'timer_criado', familia:'pessoal', rotulo:'Nova atividade', area:'board', fonte:'pessoal', nome:'Atividade criada para você (timer)', pushPossivel:true,
      quando:'Alguém cria, no modal de um card, uma atividade de Timer e Produtividade em seu nome. Quem cria uma atividade para si mesmo não se avisa.',
      quem:'A pessoa que vai executar a atividade.', onde:'Maré: tmCriar() (kanban-dev.html). Clicar abre o card.'},
    {id:'timer_encerrado', familia:'pessoal', rotulo:'Atividade encerrada', area:'board', fonte:'pessoal', nome:'Atividade encerrada (timer)', pushPossivel:true,
      quando:'A pessoa encerra uma atividade que OUTRA pessoa criou para ela — o aviso traz o tempo registrado. Atividade que a pessoa criou para si mesma não avisa ninguém.',
      quem:'Quem criou a atividade.', onde:'Maré: tmAcao() (kanban-dev.html). Clicar abre o card.'},
    {id:'timer_zero', familia:'pessoal', rotulo:'Timer zerou', area:'prazos', fonte:'pessoal', nome:'Timer chegou a zero', pushPossivel:true,
      quando:'Um timer (com duração) que está rodando esgota o tempo. 1 aviso por timer, no máximo 1 minuto depois de zerar, mesmo com a aba fechada.',
      quem:'Quem está executando a atividade.', onde:'Servidor: timersVigia (functions/timers/vigia.js, agendada a cada minuto). Clicar abre o card.'},
    {id:'timer_esquecido', familia:'pessoal', rotulo:'Timer rodando', area:'prazos', fonte:'pessoal', nome:'Timer esquecido rodando', pushPossivel:true,
      quando:'Uma atividade segue rodando, sem pausa, há 4 horas — e de novo aos 8 e 12 horas (depois disso para de avisar). Pausar e retomar reinicia a contagem.',
      quem:'Quem está executando a atividade.', onde:'Servidor: timersVigia (functions/timers/vigia.js). Clicar abre o card.'},
    {id:'cardume_mencao', familia:'pessoal', rotulo:'Concha', area:'board', fonte:'pessoal', nome:'Menção na Concha (@)', pushPossivel:true,
      quando:'Alguém escreve @seu nome numa mensagem de um canal da 🐚 Concha em que você está.',
      quem:'A pessoa mencionada, se for membro do canal (nunca quem escreveu).', onde:'Concha (cardume-dev.html → avisarMencoes()). O aviso é genérico (sem canal nem trecho); clicar abre o canal direto na mensagem. Só vira push com o registro privado da menção (functions/common/cardumePush.js).'},
    {id:'cardume_reacao', familia:'pessoal', rotulo:'Concha', area:'board', fonte:'pessoal', nome:'Reação na Concha (😀)', pushPossivel:false,
      quando:'Alguém reage com emoji a uma mensagem sua num canal da 🐚 Concha. Um aviso por mensagem e pessoa (reagir de novo ou trocar o emoji não repete).',
      quem:'Quem escreveu a mensagem, se for membro do canal (nunca quem reagiu à própria mensagem).', onde:'Concha (cardume-dev.html → avisarReacao()). O aviso é genérico (sem canal, trecho nem emoji) e só aparece no Sino — nunca vira push. Clicar abre a Concha.'},
    {id:'escala', familia:'calendario', rotulo:'Escala', area:'agenda', fonte:'pessoal', nome:'Sua escala foi cadastrada', pushPossivel:true,
      quando:'PO, Organizador ou ADM cadastra (ou limpa) a escala de trabalho/plantão/folga de OUTRA pessoa — uma notificação por cadastro, com o período e o tipo. Quem cadastra a própria escala não se avisa.',
      quem:'A pessoa dona da escala.', onde:'Escala (escala-dev.html → avisarPessoa()). Clicar abre a Escala na semana cadastrada.'},
    // ── Painel e sistema ──
    {id:'card_resgatado', familia:'sistema', rotulo:'Guardião', area:'board', fonte:'pessoal', nome:'Card restaurado pelo guardião', pushPossivel:true,
      quando:'Um card SAIU do quadro sem ninguém ter excluído (gravação de uma aba velha/offline, por exemplo) e o guardião do servidor o restaurou da cópia de segurança em segundos — ou não conseguiu (sem cópia, sumiço em massa ou card que some de novo).',
      quem:'Os ADMs e os POs da squad do card.', onde:'Servidor: cardsGuardiao (functions/cards/guardiao.js). Clicar abre o card (ou a squad). Todo mundo com a squad aberta também vê um aviso na tela.'},
    {id:'backup_falhou', familia:'sistema', rotulo:'Falha no backup', area:'sistema', fonte:'pessoal', nome:'Backup com problema', pushPossivel:true,
      quando:'O vigia dos backups (todo dia 09:00, horário de Brasília) confere o RESULTADO no Cloud Storage e acha um problema: o backup completo diário de hoje não foi gerado ou teve erro, o completo semanal está velho (> 8 dias) ou com erro, ou o backup do quadro de algum squad está atrasado. No máximo 1 aviso por dia.',
      quem:'Os ADMs.', onde:'Servidor: backupVigia (functions/backup/vigia.js). Clicar abre o Painel; os detalhes estão no próprio aviso e no manifesto.json da pasta do backup no Storage.'},
    {id:'plantao_bug', familia:'sistema', rotulo:'Plantão de bugs', area:'sistema', fonte:'pessoal', nome:'Bug no plantão', pushPossivel:true,
      quando:'Plantão de Bugs (férias do Caio): (1) chegou um bug novo pelo Assistente Férias do Oceano; ou (2) um bug está PARADO — aguardando há mais de 2h (🔴), 6h (🟠) ou 24h (demais), ou em análise/PR/teste/escalado há mais de 24h. (3) a PR do conserto abriu e está pronta para testar (ou abriu sem script de teste); (4) o Antigravity parou de buscar bugs há mais de 2h com bug esperando. Bug repetido é juntado ao original e não avisa. Vigia de 3 em 3 horas, só das 08h às 20h (Brasília), no máximo 1 aviso por bug por dia.',
      quem:'Os ADMs.', onde:'Servidor: plantaoBugNovo e plantaoVigia (functions/plantao/plantao.js). Clicar abre o card do bug na coluna 🐛 Bugs da squad Dados. Pausar tudo: kanban/config/plantao_ativo = false. Passo a passo: docs/PLANTAO_BUGS.md.'},
    {id:'vtex_incidente', familia:'sistema', rotulo:'Incidente VTEX', area:'sistema', fonte:'pessoal', nome:'Incidente na VTEX', pushPossivel:true,
      quando:'A página de status da VTEX (status.vtex.com) registra um incidente ou manutenção EM ANDAMENTO. Também publica um Comunicado 🚨 (popup que reaparece até o incidente ser resolvido) pra todo mundo. Uma notificação por incidente; atualizações da VTEX só editam o aviso. Manutenção apenas agendada vira aviso comum, sem push.',
      quem:'Todo mundo (menos convidados e visualizadores externos).', onde:'Servidor: vtexStatus (functions/vtex/statusVtex.js, a cada 5 min). Clicar abre o Maré, onde o popup mostra a situação e o link da VTEX. Desligar tudo: kanban/config/vtex_status_off = true.'},
    {id:'vtex_monitor_falhou', familia:'sistema', rotulo:'Monitor VTEX', area:'sistema', fonte:'pessoal', nome:'Monitor da VTEX sem resposta', pushPossivel:true,
      quando:'A função vtexStatus não consegue ler o feed de status da VTEX (fora do ar, vazio ou com formato diferente) por ~1 hora seguida. Enquanto isso, os avisos automáticos de incidente ficam parados. Um aviso por queda.',
      quem:'Os ADMs.', onde:'Servidor: vtexStatus (functions/vtex/statusVtex.js). Clicar abre o Painel; o motivo vem no próprio aviso e o batimento fica em kanban/vtex_saude.'},
    {id:'github_incidente', familia:'sistema', rotulo:'Incidente GitHub', area:'sistema', fonte:'pessoal', nome:'Incidente no GitHub / GitHub Pages (ADMs)', pushPossivel:true,
      quando:'A página oficial de status do GitHub (githubstatus.com) registra um incidente em andamento ou degradação no componente Pages (GitHub Pages, onde o Maré Digital e a família Oceano ficam hospedados). Uma notificação por incidente; não cria Comunicado para todos os usuários.',
      quem:'Só os ADMs.', onde:'Servidor: githubStatus (functions/github/statusGithub.js, a cada 5 min). Clicar abre a aba 🔋 Status do Painel. Desligar tudo: kanban/config/github_status_off = true.'},
    {id:'github_monitor_falhou', familia:'sistema', rotulo:'Monitor GitHub', area:'sistema', fonte:'pessoal', nome:'Monitor do GitHub sem resposta', pushPossivel:true,
      quando:'A função githubStatus não consegue ler o summary.json do GitHub Status por ~1 hora seguida. Um aviso por queda.',
      quem:'Só os ADMs.', onde:'Servidor: githubStatus (functions/github/statusGithub.js). Clicar abre a aba 🔋 Status do Painel; o batimento fica em kanban/github_saude.'},
    {id:'firebase_incidente', familia:'sistema', rotulo:'Incidente Firebase', area:'sistema', fonte:'pessoal', nome:'Incidente no Firebase — serviços em uso (ADMs)', pushPossivel:true,
      quando:'O painel oficial de status do Firebase (status.firebase.google.com) registra um incidente em andamento em um dos 6 serviços usados pelo Maré Digital (Realtime Database, Authentication, Cloud Messaging, Cloud Functions, Cloud Storage ou Hosting). Incidentes em outros produtos do Firebase (Crashlytics, AdMob, Test Lab etc.) são ignorados. Não cria Comunicado para todos os usuários.',
      quem:'Só os ADMs.', onde:'Servidor: firebaseStatus (functions/firebase/statusFirebase.js, a cada 5 min). Clicar abre a aba 🔋 Status do Painel. Desligar tudo: kanban/config/firebase_status_off = true.'},
    {id:'firebase_monitor_falhou', familia:'sistema', rotulo:'Monitor Firebase', area:'sistema', fonte:'pessoal', nome:'Monitor do Firebase sem resposta', pushPossivel:true,
      quando:'A função firebaseStatus não consegue ler o incidents.json do Firebase Status por ~1 hora seguida. Um aviso por queda.',
      quem:'Só os ADMs.', onde:'Servidor: firebaseStatus (functions/firebase/statusFirebase.js). Clicar abre a aba 🔋 Status do Painel; o batimento fica em kanban/firebase_saude.'},
    // ── Pessoas e reconhecimento ──
    {id:'kudos', familia:'pessoal', rotulo:'Estrela do Mar', area:'pessoas', fonte:'pessoal', nome:'Estrela do Mar',
      quando:'Alguém te envia uma ⭐ Estrela do Mar, ou reage à Estrela que você enviou.', quem:'Quem recebeu a Estrela / quem a enviou.', onde:'Maré: addKudos() e toggleKudosReaction().'},
    {id:'kudos_monitor', familia:'pessoal', rotulo:'Monitor de Estrelas', area:'pessoas', fonte:'pessoal', nome:'Monitor de Estrelas',
      quando:'Qualquer Estrela do Mar é emitida no squad (monitoramento).', quem:'ADM e PO do squad (menos remetente e destinatário).', onde:'Maré: addKudos().'},
    {id:'reacao', familia:'pessoal', rotulo:'Reação', area:'pessoas', fonte:'pessoal', nome:'Reação ao seu comentário',
      quando:'Alguém reage (👍 etc.) a um comentário seu num card.', quem:'O autor do comentário.', onde:'Maré: toggleReaction().'},
    {id:'feedback', familia:'pessoal', rotulo:'Mensagem ao ADM', area:'pessoas', fonte:'pessoal', nome:'Mensagem pro ADM ("Fale com o ADM")',
      quando:'Alguém envia bug, sugestão ou dúvida pelo botão ✍️ Fale com o ADM.', quem:'Todos os ADMs.', onde:'Maré: envio do feedback (kanban/feedback). Aparece também na aba 🐛 Monitor do Painel.'},
    // ── Radar (OKR) ──
    {id:'okr_editado', familia:'radar', rotulo:'Objetivo editado', area:'radar', fonte:'pessoal', nome:'Objetivo editado',
      quando:'Um Objetivo ou Marco é salvo/editado por outra pessoa — ou pelo Agente Ágil (chat do Radar, ferramentas).', quem:'Responsáveis do Objetivo e participantes dos Marcos (menos quem editou).',
      onde:'Radar: _okrNotifyEditado(). Servidor: functions/okr/agenteHelpers.js (edições do Agente).'},
    {id:'okr_prazo', familia:'calendario', rotulo:'Prazo de Marco', area:'radar', fonte:'pessoal', nome:'Prazo de Marco chegando',
      quando:'Faltam 3 dias e 1 dia para o prazo de um Marco (o scan diário roda às 7h).', quem:'O responsável do Marco (sem ele, os responsáveis do Objetivo).', onde:'Servidor: okrDailyScan (functions/okr/dailyScan.js).'},
    {id:'okr_reuniao', familia:'calendario', rotulo:'Reunião do Radar', area:'radar', fonte:'pessoal', nome:'Reunião do Radar (convite, mudança, véspera)',
      quando:'Convite, mudança ou cancelamento de reunião no calendário do Radar; e véspera e dia da reunião (7h).', quem:'Convidados e responsáveis dos Objetivos da pauta.',
      onde:'Radar: salvar evento do calendário. Servidor: okrDailyScan.'},
    {id:'okr_cobranca', familia:'radar', rotulo:'Entrega da gestão', area:'radar', fonte:'pessoal', nome:'Cobrança de entregas da gestão (Radar)',
      quando:'Entrega do calendário de gestão perto do prazo (2–3 dias úteis antes, a véspera e o dia) ou atrasada (1–2 dias úteis; 3+ escala; toda segunda enquanto atrasar) e o resumo semanal da gestão (segunda). Uma notificação por pessoa por dia, nunca em fim de semana.',
      quem:'Responsáveis da entrega; atraso de 3+ dias também vai pros gestores (lista em Radar ou, sem lista, os ADMs) e pra quem criou a entrega; o resumo da segunda vai só pros gestores.',
      onde:'Servidor: okrDailyScan → functions/okr/cobranca.js (carimbos em kanban/okr/cobrancas_log).'},
    {id:'okr_agente', familia:'radar', rotulo:'Agente Ágil', area:'radar', fonte:'pessoal', nome:'Agente Ágil respondeu (Radar)',
      quando:'O Agente Ágil responde no chat dedicado do Radar.', quem:'Quem fez a pergunta.', onde:'Servidor: okrAgenteChat (functions/okr/agenteChat.js).'},
    {id:'okr_mencao', familia:'radar', rotulo:'Menção na reunião', area:'radar', fonte:'pessoal', nome:'Menção nas Anotações da reunião',
      quando:'Alguém te menciona (@Nome completo) nas 📋 Anotações da reunião do Radar.', quem:'A pessoa mencionada.', onde:'Radar: envio da anotação.'},
    {id:'mural', familia:'radar', rotulo:'Mural', area:'radar', fonte:'feed', nome:'Aviso novo no Mural do Radar',
      quando:'Um aviso é publicado no 📢 Mural do Radar (o 🚨 urgente também abre em popup 1x por pessoa).', quem:'Quem é da torre alvo do aviso (ADM e torre ⭐ Geral veem tudo). Hoje: Digital.',
      onde:'Radar: publicar aviso → evento no feed (kanban/notif_feed). Push: sendPushOnMural (função própria).'},
    {id:'obj_criado', familia:'radar', rotulo:'Novo Objetivo', area:'radar', fonte:'feed', nome:'Objetivo criado', pushPossivel:false,
      quando:'Um novo Objetivo é criado (ou duplicado) no Radar.', quem:'A torre do Objetivo (feed único — sem notificação por pessoa).', onde:'Radar: salvar/duplicar Objetivo → feed.'},
    {id:'marco_concluido', familia:'radar', rotulo:'Marco concluído', area:'radar', fonte:'feed', nome:'Marco concluído', pushPossivel:false,
      quando:'Um Marco passa para Concluído.', quem:'A torre do Objetivo (feed único).', onde:'Radar: salvar Marco → feed.'},
    // ── Travessia (gente) ──
    {id:'travessia_apoio', familia:'pessoal', rotulo:'Apoio ao time', area:'gente', fonte:'pessoal', nome:'Alguém do time marcou que não está bem', pushPossivel:false,
      quando:'Uma pessoa que você lidera marca "mal" ou "muito mal" no humor do dia (o humor vai sempre para o líder direto). Um aviso por pessoa por dia.',
      quem:'O líder direto da pessoa (organograma da Travessia). Ninguém mais.', onde:'Maré (🌅 Meu Dia) e Travessia, ao registrar o humor. É só um sinal pra você ficar de olho e apoiar.'},
    // ── Calendário e reuniões ──
    {id:'reuniao', familia:'calendario', rotulo:'Reunião', area:'agenda', fonte:'pessoal', nome:'Lembrete de reunião',
      quando:'Faltam alguns minutos para uma reunião do Google Agenda ligada ao board (com botão de entrar).', quem:'Você mesmo, no navegador com o board aberto.', onde:'Maré: checkUpcomingMeetings().'},
    {id:'gantt_cal', familia:'calendario', rotulo:'Calendário atualizado', area:'agenda', fonte:'pessoal', nome:'Calendário do Gantt atualizado', pushPossivel:true,
      quando:'Alguém publica uma planilha nova (ou volta uma versão) de um calendário do Gantt que você segue — Marca, Comercial Hering, Marketplace ou Outlet. Diz quem atualizou e o que mudou (＋ novas · ✎ mudaram · − saíram). Você não recebe o aviso da sua própria atualização.',
      quem:'Quem tocou em 🔔 Avisar-me na aba do calendário (Maré → 📊 Gantt ou Radar → Calendário → 📊 Gantt).', onde:'Servidor: ganttAvisoMudanca (functions/gantt/avisos.js). Clicar abre o Gantt naquele calendário, no Maré ou no Radar (onde a pessoa se inscreveu).'},
    {id:'gantt_pedido', familia:'calendario', rotulo:'Pedir atualização', area:'agenda', fonte:'pessoal', nome:'Pedido para atualizar um calendário do Gantt', pushPossivel:true,
      quando:'Alguém tocou em 📣 Pedir atualização num calendário do Gantt que a sua squad cuida (Comercial Hering: squads APP e Site Hering · Marketplace: squad Marketplace · Outlet: squad Outlet Comercial · Marca: o Caio). No máximo um pedido por pessoa, por calendário, por dia.',
      quem:'As pessoas das squads responsáveis pelo calendário (sem repetir quem está em mais de uma, e sem quem pediu).', onde:'Maré e Radar: botão 📣 no 📊 Gantt (mare-gcal). Clicar abre o Maré no 📤 Atualizar planilha daquele calendário.'},
    {id:'gcal_pending', familia:'calendario', rotulo:'Aprovar agenda', area:'agenda', fonte:'pessoal', nome:'Agenda aguardando aprovação',
      quando:'Alguém pede para conectar uma agenda do Google ao squad.', quem:'Todos os ADMs.', onde:'Maré: pedido de conexão de agenda.'},
    {id:'gcal_approved', familia:'calendario', rotulo:'Agenda conectada', area:'agenda', fonte:'pessoal', nome:'Agenda conectada',
      quando:'O ADM aprova o pedido de conexão da agenda.', quem:'Quem pediu a conexão.', onde:'Maré: aprovação de agenda.'},
    {id:'okr_evento', familia:'calendario', rotulo:'Evento do Radar', area:'agenda', fonte:'feed', nome:'Agenda do Radar nova/alterada', pushPossivel:false,
      quando:'Um evento novo entra no calendário do Radar, ou muda data, horário ou local.', quem:'A torre do evento (feed único).', onde:'Radar: salvar evento → feed.'},
    // ── Painel e sistema ──
    {id:'painel_broadcast', familia:'sistema', rotulo:'Comunicado', area:'sistema', fonte:'pessoal', nome:'Aviso do Painel (push manual / comunicado urgente)',
      quando:'O ADM envia um push manual (Painel → Pessoas) ou publica um Comunicado urgente / popup insistente.', quem:'As pessoas escolhidas no push manual, ou o público do comunicado.', onde:'Painel: sendPainelPush() e saveComunicado().'},
    {id:'rascunho', familia:'sistema', rotulo:'Revisar rascunho', area:'sistema', fonte:'pessoal', nome:'Rascunho aguardando revisão', pushPossivel:false,
      quando:'Um rascunho de comunicado/Mural nasce e precisa de revisão do ADM.', quem:'ADMs (só aparece no sino do Painel).', onde:'Painel: seed e criação de rascunhos.'},
  ];
  TIPOS.forEach(t=>{ t.icone = ICONS[t.id] || '🔔'; if(t.pushPossivel===undefined) t.pushPossivel = true; t.pushPadrao = PUSH_PADRAO.has(t.id); });

  // Apresentação apenas: não muda fonte, contagem, TTL, destino nem push (16/11/2026).
  const FAMILIAS = {
    pessoal:{icone:'👤', nome:'Pessoal'}, calendario:{icone:'📅', nome:'Calendário'},
    radar:{icone:'🎯', nome:'Radar'}, sistema:{icone:'🛡️', nome:'Sistema'}
  };
  const tiposPorId = new Map(TIPOS.map(t=>[t.id,t]));
  function aparencia(tipo){
    const t = tiposPorId.get(tipo), familia = t ? t.familia : 'pessoal';
    return Object.assign({familia, rotulo:t ? t.rotulo : 'Notificação'}, FAMILIAS[familia]);
  }

  // Interruptores (kanban/notif_config) — lidos por start(); sem config = padrão.
  const CFG = 'kanban/notif_config';
  let cfg = {};
  function cfgLigado(tipo, canal){
    const c = cfg[tipo];
    if(c && typeof c[canal]==='boolean') return c[canal];
    return canal==='push' ? PUSH_PADRAO.has(tipo) : true;
  }
  // Enquanto a config não chegou do banco o sino NÃO mostra tipo nenhum: antes valia "tudo ligado", e um tipo que o ADM desligou aparecia (e tocava o
  // ding) no boot até a leitura voltar — o selo sumia logo depois, mas o som já tinha saído. Sem permissão de leitura (erro) também conta como pronta.
  let cfgPronto = false;
  function sinoLigado(tipo){ return !tipo || (cfgPronto && cfgLigado(tipo, 'sino')); }

  const st = {uid:null, viewer:false, opts:null, feed:{}, seen:{ts:'', lidos:{}}, seenReady:false, torre:'digital', started:false};

  function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
  // SEGURANÇA (18/10/2026): URL vinda do banco só vira link se for http(s)/mailto — esc() sozinho NÃO barra `javascript:` (XSS por clique).
  function hrefOk(u){ u=String(u==null?'':u).trim(); return /^(https?:\/\/|mailto:)/i.test(u) ? u : '#'; }
  // Rede de segurança de TODAS as páginas que carregam este módulo (Maré, Painel, Radar, Oceano): link com esquema javascript:/vbscript: nunca navega,
  // mesmo que algum ponto esqueça de filtrar (ofuscação com espaço/controle/maiúscula incluída).
  (function(){
    const bloqueia = e => {
      const a = e.target && e.target.closest ? e.target.closest('a[href],area[href]') : null; if(!a) return;
      const h = String(a.getAttribute('href')||'').replace(/[\u0000-\u0020\u007f-\u009f\u00a0\u1680\u2000-\u200f\u2028\u2029\u202f\u205f\u3000\ufeff]/g,'').toLowerCase();
      if(/^(javascript|vbscript):/.test(h)){ e.preventDefault(); e.stopImmediatePropagation(); }
    };
    document.addEventListener('click', bloqueia, true); document.addEventListener('auxclick', bloqueia, true);
  })();
  function emitir(){ try{ if(st.opts && st.opts.onChange) st.opts.onChange(); }catch(e){ console.warn('[MareNotif] onChange:', e); } }
  function emailKey(email){ return String(email||'').trim().toLowerCase().replace(/\./g, ','); }
  function seenLocalKey(){ return 'mare_feed_seen_'+emailKey(st.opts && st.opts.user && st.opts.user.email); }
  function seenLocalSalvar(){ try{ localStorage.setItem(seenLocalKey(), JSON.stringify(st.seen)); }catch(e){} }

  // torres de um evento → ids, ou ['*'] (todas)
  function alvoTorres(x){
    const t = x && x.torres, arr = Array.isArray(t) ? t : (t && typeof t==='object' ? Object.values(t) : []);
    if(!arr.length || arr.includes('*')) return ['*'];
    return arr;
  }
  // Quem vê: ADM, torre ⭐ Geral e visualizador externo veem tudo; os demais, o das suas torres (+ o dirigido a todas).
  // MODO "SÓ HERING" (window.MARE_SO_HERING, definido no 1º <script> de cada página; sem a variável vale `true`, igual aos HTML): o feed só mostra o que é da
  // torre Digital ou de todas ('*') — evento dirigido SÓ a outra torre não aparece pra ninguém, nem pra ADM/Geral/visualizador. Desligado = regra de sempre.
  const SO_HERING = (typeof window !== 'undefined' && typeof window.MARE_SO_HERING !== 'undefined') ? !!window.MARE_SO_HERING : true;
  function paraMim(torres){
    if(SO_HERING) return torres.includes('*') || torres.includes('digital');
    if(st.viewer || st.torre==='geral') return true;
    try{ if(st.opts && st.opts.isAdm && st.opts.isAdm()) return true; }catch(e){}
    return torres.includes('*') || torres.includes(st.torre);
  }
  function lido(f){ return (!!f.ts && f.ts <= (st.seen.ts||'')) || !!(st.seen.lidos||{})[f.id]; }

  function start(opts){
    const user = opts && opts.user; if(!user || !user.uid) return;
    if(st.started && st.uid===user.uid){ st.opts = opts; return; }   // 1x por usuário (trocar de conta recarrega a página)
    st.started = true; st.uid = user.uid; st.opts = opts; st.viewer = !!opts.isViewer;
    const W = window;
    W._onValue(W._ref(W._db, CFG), snap=>{ cfg = snap.val() || {}; cfgPronto = true; emitir(); }, ()=>{ cfgPronto = true; emitir(); });   // interruptores da Central de Notificações (sem permissão/ausente = tudo no padrão)
    W._onValue(W._query(W._ref(W._db, FEED), W._limitToLast(FEED_LIMIT)), snap=>{ st.feed = snap.val() || {}; emitir(); },
      err=>console.warn('[MareNotif] feed indisponível (sem permissão?):', err && err.message));
    if(st.viewer){
      let v = null; try{ v = JSON.parse(localStorage.getItem(seenLocalKey())||'null'); }catch(e){}
      st.seen = (v && v.ts) ? {ts:v.ts, lidos:v.lidos||{}, ocultos:v.ocultos||{}} : {ts:new Date().toISOString(), lidos:{}, ocultos:{}};   // 1ª visita: só o que vier depois conta como novo
      seenLocalSalvar(); st.seenReady = true; emitir();
      return;
    }
    W._onValue(W._ref(W._db, 'kanban/usuarios/'+user.uid+'/torre'), snap=>{ st.torre = snap.val() || 'digital'; emitir(); }, ()=>{});
    W._onValue(W._ref(W._db, SEEN+'/'+user.uid), snap=>{
      const v = snap.val();
      if(!v || !v.ts){ const ts = new Date().toISOString(); W._update(W._ref(W._db, SEEN+'/'+user.uid), {ts}).catch(()=>{}); st.seen = {ts, lidos:(v&&v.lidos)||{}, ocultos:(v&&v.ocultos)||{}}; }
      else st.seen = {ts:v.ts, lidos:v.lidos||{}, ocultos:v.ocultos||{}};
      st.seenReady = true; emitir();
    }, ()=>{ st.seenReady = true; emitir(); });
    prefsStart(); insRender();   // Não Perturbe + modo insistente da pessoa (kanban/usuarios/{uid}/notif_prefs) já carregados antes do 1º aviso
  }

  // Eventos do feed visíveis pra mim (sem os que eu mesmo fiz), do mais novo pro mais antigo.
  function items(){
    const eu = st.uid, out = [];
    Object.entries(st.feed).forEach(([id,f0])=>{
      if(!f0) return; const f = {...f0, id};
      if(f.autorUid===eu || !paraMim(alvoTorres(f)) || !sinoLigado(f.tipo)) return;   // tipo desligado pelo ADM some do sino
      if((st.seen.ocultos||{})[id]) return;                                          // dispensado pela pessoa (✕ / "Limpar lidas")
      // Evento endereçado a UMA pessoa não aparece no sino das outras (o feed é global): destUid, ou destEmail quando não há uid. Filtro de TELA — o nó segue legível por toda a empresa.
      if(f.destUid && f.destUid!==eu) return;
      if(!f.destUid && f.destEmail && String(f.destEmail).toLowerCase() !== String((st.opts && st.opts.user && st.opts.user.email) || '').toLowerCase()) return;
      if(!viva({ts:f.ts, read: st.seenReady && lido(f)})) return;                    // mesmo TTL do sino pessoal: lido some em 3 dias, não lido em 30
      const icon = iconeSeguro(f.icone) || ICONS[f.tipo] || '🔔';
      let titulo = String(f.titulo||''); if(icon && titulo.indexOf(icon+' ')===0) titulo = titulo.slice(icon.length+1);   // o título já começa com o ícone ("✅ ✅ …")
      out.push({k:'feed', id, tipo:f.tipo||'', ts:f.ts||'', icon, title:titulo, sub:f.sub||'', autor:f.autor||'',
        objId:f.objId||'', muralId:f.muralId||'', eventoId:f.eventoId||'', evData:f.evData||'', unread: st.seenReady && !lido(f)});
    });
    return out.sort((a,b)=>String(b.ts).localeCompare(String(a.ts)));
  }
  function unread(){ return items().filter(i=>i.unread).length; }

  function markOne(id){
    st.seen = {ts:st.seen.ts, lidos:{...(st.seen.lidos||{}), [id]:true}, ocultos:st.seen.ocultos||{}};
    let w = Promise.resolve();
    if(st.viewer) seenLocalSalvar();
    else w = window._update(window._ref(window._db, SEEN+'/'+st.uid), {['lidos/'+id]:true}).catch(()=>{});
    emitir();
    return w;   // quem navega logo em seguida espera isto (com teto) pra a escrita não ser cortada pela troca de página
  }
  // "Marcar tudo": marca como lido CADA evento carregado (por id), NÃO avança o watermark pra "agora". Comparar o ts do evento (relógio de quem
  // publicou) com o "agora" de quem clicou escondia pra sempre um evento publicado segundos ANTES do clique mas entregue DEPOIS (latência) ou vindo
  // de um relógio atrasado — marcado como lido sem nunca ter sido visto. A lista de ids fica limitada à janela de 60 eventos lida do banco.
  function markAll(){
    const lidos = {}; Object.keys(st.feed).forEach(id=>{ lidos[id] = true; });
    const ts = st.seen.ts || new Date().toISOString(), ocultos = st.seen.ocultos||{};
    st.seen = {ts, lidos, ocultos};
    if(st.viewer) seenLocalSalvar();
    else window._set(window._ref(window._db, SEEN+'/'+st.uid), {ts, lidos, ocultos}).catch(()=>{});   // _set substitui o nó inteiro: `ocultos` TEM de ir junto
    emitir();
  }
  // ✕ num evento do feed: marca como lido E oculto (some de vez, mesmo antes do TTL). Mesma escrita para viewer (localStorage) e logado (kanban/notif_feed_seen/{uid}).
  function dismiss(id){
    if(!id) return Promise.resolve();
    st.seen = {ts:st.seen.ts, lidos:{...(st.seen.lidos||{}), [id]:true}, ocultos:{...(st.seen.ocultos||{}), [id]:true}};
    let w = Promise.resolve();
    if(st.viewer) seenLocalSalvar();
    else w = window._update(window._ref(window._db, SEEN+'/'+st.uid), {['lidos/'+id]:true, ['ocultos/'+id]:true}).catch(()=>{});
    emitir();
    return w;
  }
  // "Limpar lidas": oculta TODO evento do feed já lido (de uma vez, numa escrita só) e devolve quantos saíram. Sem `seenReady` não dá para saber o que é lido — não faz nada.
  // Poda `ocultos` aos ids ainda presentes na janela do feed (senão o mapa cresce para sempre) — só quando o feed já chegou.
  function clearRead(){
    if(!st.seenReady) return 0;
    const alvo = items().filter(i=>!i.unread).map(i=>i.id);
    if(!alvo.length) return 0;
    const ocultos = {...(st.seen.ocultos||{})}; alvo.forEach(id=>{ ocultos[id] = true; });
    if(Object.keys(st.feed).length){ Object.keys(ocultos).forEach(id=>{ if(!st.feed[id]) delete ocultos[id]; }); }
    st.seen = {ts:st.seen.ts, lidos:st.seen.lidos||{}, ocultos};
    if(st.viewer) seenLocalSalvar();
    else window._update(window._ref(window._db, SEEN+'/'+st.uid), {ocultos}).catch(()=>{});
    emitir();
    return alvo.length;
  }

  // Grava 1 evento no feed (qualquer página pode publicar). `torres` = ['digital',…] ou ['*'].
  function pushFeed(ev){
    const u = st.opts && st.opts.user; if(!u || st.viewer) return Promise.resolve();
    if(ev && ev.tipo && !cfgLigado(ev.tipo,'sino') && !cfgLigado(ev.tipo,'push')) return Promise.resolve();   // desligado nos dois canais: nem grava o evento
    const id = 'f'+Date.now()+Math.random().toString(36).slice(2,6);
    const dado = Object.assign({id, tipo:'', torres:['*'], titulo:'', sub:'', autorUid:u.uid, autor:u.displayName||u.email||'?', ts:new Date().toISOString()}, ev||{});
    Object.keys(dado).forEach(k=>{ if(dado[k]===undefined) delete dado[k]; });   // o RTDB recusa a gravação inteira com um undefined
    dado.titulo = String(dado.titulo||''); dado.sub = String(dado.sub||'');
    return window._set(window._ref(window._db, FEED+'/'+id), dado).catch(err=>console.error('[MareNotif] falha ao gravar o evento:', err));
  }

  // ── Roteador: pra onde cada coisa leva, de QUALQUER página (relativo à raiz, já com -dev quando for o caso) ──
  function urlOkr(param, valor){ return PAGES.okr + (param ? '?'+param+'='+encodeURIComponent(valor) : ''); }
  function urlOkrEvento(id, data){ return PAGES.okr + '?evento=' + encodeURIComponent(id) + (data ? '&data=' + encodeURIComponent(data) : ''); }
  // Item do feed → URL.
  function urlFeed(it){
    if(!it) return null;
    if(it.eventoId) return urlOkrEvento(it.eventoId, it.evData);
    if(it.muralId) return urlOkr('mural', it.muralId);
    if(it.objId) return urlOkr('okr', it.objId);
    return urlOkr();
  }
  // Notificação pessoal (kanban/usuarios/{uid}/notificacoes) → {url, externo} pra quando a página atual não sabe tratar o tipo sozinha.
  function urlPessoal(n){
    if(!n) return null;
    const t = String(n.type||'');
    if(n.okrEventoId) return {url:urlOkrEvento(n.okrEventoId, n.okrEventoData)};   // reunião/evento do calendário do OKR
    if(t==='okr_agente') return {url:urlOkr('okr','chat')};
    if(t==='okr_mencao') return {url:urlOkr('okr','notas')};
    if(t.startsWith('okr_')) return {url:urlOkr('okr', n.okrObjId||'')};
    if(t==='feedback') return {url:PAGES.painel+'?tab=monitor'};
    if(t==='github_incidente' || t==='github_monitor_falhou' || t==='firebase_incidente' || t==='firebase_monitor_falhou') return {url:PAGES.painel+'?tab=status'};   // incidente/monitor do GitHub ou Firebase (só ADMs): abre a aba 🔋 Status do Painel
    if(t==='backup_falhou' || t==='vtex_monitor_falhou') return {url:PAGES.painel};   // aviso pros ADMs: abre o Painel
    if(t==='travessia_apoio') return {url:PAGES.travessia+'?tab=frota'};   // abre a Frota (termômetro do time) na Travessia
    if(t==='cardume_mencao'){ const r=String(n.cardumeRef||''); if(!/^[A-Za-z0-9_-]{1,64}$/.test(r)) return null;   // 🐟 aviso genérico: o Cardume resolve o id no índice PRIVADO da menção (nada do canal fica na notificação, que a empresa toda lê)
      return {url:(n.dev===false ? PAGES.cardume : 'cardume-dev.html')+'?mencao='+r}; }
    if(t==='cardume_reacao') return {url:(n.dev===false ? PAGES.cardume : 'cardume-dev.html')};   // genérico: abre a Concha
    if(t==='escala') return {url:PAGES.escala+'?visao=squad'+(n.squad?'&squad='+encodeURIComponent(n.squad):'')+(/^\d{4}-\d{2}-\d{2}$/.test(n.okrObjId||'')?'&semana='+n.okrObjId:'')};   // abre a Escala na semana cadastrada
    if(t==='meta_lembrete') return {url:PAGES.kanban+'?'+(n.squad?'squad='+encodeURIComponent(n.squad)+'&':'')+'dados='+(n.okrObjId==='digital'?'digital':'squad')};   // abre a aba 📊 Dados (Squad ou Digital) do Maré
    if(t==='reuniao') return /^https?:\/\//i.test(String(n.meetingLink||'')) ? {url:n.meetingLink, externo:true} : null;   // só http(s): um javascript: gravado na notificação viraria XSS no window.open
    if(t==='gantt_cal'){ const c=['marca','comercial','mktplace','outlet'].includes(n.cal)?n.cal:''; return {url:(n.onde==='radar'?PAGES.okr:PAGES.kanban)+'?gantt='+c}; }   // 🔔 calendário do Gantt atualizado: abre o Gantt naquele calendário
    if(t==='gantt_pedido'){ const c=['marca','comercial','mktplace','outlet'].includes(n.cal)?n.cal:''; return {url:PAGES.kanban+'?gantt='+c+'&atualizar=1'}; }   // 📣 pedido de atualização: abre o Maré no 📤 daquele calendário
    if(t==='painel_broadcast') return {url:PAGES.kanban+(n.squad?'?squad='+encodeURIComponent(n.squad):'')};
    if(n.cardId) return {url:PAGES.kanban+'?squad='+encodeURIComponent(n.squad||'')+'&card='+encodeURIComponent(n.cardId)};
    return {url:PAGES.kanban+(n.squad?'?squad='+encodeURIComponent(n.squad):'')};
  }
  // Abre outra página do Maré Digital (OKR ↔ painel ↔ kanban) numa ABA NOVA — a que a pessoa está usando fica como está.
  // Se o navegador bloquear a aba nova (popup), cai pra navegação normal em vez de não fazer nada.
  function abrirPagina(u){
    if(!u) return false;
    let w = null; try{ w = window.open(u, '_blank'); }catch(e){}
    if(w){ try{ w.opener = null; }catch(e){} return true; }
    location.href = u; return false;
  }
  // Abre um item do feed: a página pode tratar por dentro (opts.abrirFeed(it) devolve true) — senão navega pela URL.
  function abrirFeed(id){
    const it = items().find(x=>x.id===id) || (st.feed[id] ? {id, muralId:st.feed[id].muralId, objId:st.feed[id].objId, eventoId:st.feed[id].eventoId, evData:st.feed[id].evData} : null);
    if(!it) return false;
    const w = markOne(id);
    try{ if(st.opts && st.opts.abrirFeed && st.opts.abrirFeed(it)) return true; }catch(e){ console.warn('[MareNotif] abrirFeed:', e); }
    const u = urlFeed(it);
    if(u) abrirPagina(u);   // aba nova: a página atual continua viva, então o "lido" termina de gravar sozinho (e o clique conta como gesto do usuário — sem bloqueio de popup)
    return true;
  }


  // ══ RODAPÉ DO SINO ══ (igual ao do kanban: 🔊 som · permissão deste aparelho · 🔕 Não Perturbe). Preferências compartilhadas com o kanban:
  // som mudo = localStorage 'notif_sound_muted'; Não Perturbe = kanban/usuarios/{uid}/notif_prefs/dnd; token de push = kanban/usuarios/{uid}/fcm_tokens/{push_device_id}.
  const VAPID = 'BJEbQRe9lG-PkwtABA5v8KhQlAWG4sJmxZmKwEbCjCc7vUXbNgjiz1gWnKjPUJDyU64OibIddERAQRUiavdwvMI';
  const dnd = {on:false, until:null, label:''};
  let prefsOn = false, tokenConfirmado = false, fcmHookOn = false;

  // 🪟 Push que chega com a página VISÍVEL mas SEM FOCO (ex.: o Maré/Radar aberto no 2º monitor enquanto o foco está no Meet/Teams, ou a tela sendo
  // compartilhada): o FCM só entrega ao Service Worker (aviso do sistema) quando NENHUMA aba está visível; com uma visível entrega à própria página, que só
  // mostrava um toast de 3 s — fácil de perder numa reunião. Aqui, sem foco, a página mostra também o aviso do sistema, igual ao do Service Worker (mesma `tag`
  // → se os dois dispararem, um substitui o outro, nunca duplica). Com foco (a pessoa está olhando a janela) fica só o toast.
  const SITE = 'https://caiosoares1899.github.io/hering/';
  function avisoSistema(p){
    try{
      if(!window.Notification || Notification.permission!=='granted' || !('serviceWorker' in navigator)) return false;
      if(document.hasFocus()) return false;
      const d = (p && p.data) || {};
      const titulo = d.title || (p && p.notification && p.notification.title) || 'Maré Digital';
      const url = String(d.url||'').indexOf(SITE)===0 ? d.url : SITE+'kanban.html';          // só endereço do próprio site (o clique abre isso)
      navigator.serviceWorker.ready.then(reg=>reg.showNotification(titulo, {
        body: d.body || (p && p.notification && p.notification.body) || '',
        icon: SITE+'marinheiro.png', badge: SITE+'marinheiro.png',
        tag: d.tag || 'mare-digital-notif', data: Object.assign({}, d, {url})
      })).catch(()=>{});
      return true;
    }catch(e){ return false; }
  }
  function toast(m){ try{ if(st.opts && st.opts.toast) st.opts.toast(m); else if(typeof window.showToast==='function') window.showToast(m); }catch(e){} }
  function lsGet(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }
  function lsSet(k,v){ try{ localStorage.setItem(k,v); }catch(e){} }

  function dndExpira(){ if(dnd.on && dnd.until && new Date(dnd.until).getTime() <= Date.now()){ dnd.on = false; dnd.until = null; dnd.label = ''; } }
  function dndAtivo(){ dndExpira(); return !!dnd.on; }
  function prefsPath(){ return 'kanban/usuarios/'+st.uid+'/notif_prefs/dnd'; }
  function dndSalvar(val){
    Object.assign(dnd, val); rodapeRender();
    if(!st.uid || st.viewer) return;
    window._set(window._ref(window._db, prefsPath()), val).catch(()=>toast('⚠ Não consegui salvar o Não Perturbe.'));
  }
  function dndSet(on, minutos, label){
    dndSalvar({on:!!on, until:(on && minutos) ? new Date(Date.now()+minutos*60000).toISOString() : null, label:on ? (label||'') : ''});
    menusFechar();
  }
  function dndAmanha(){
    const d = new Date(); d.setDate(d.getDate()+1); d.setHours(9,0,0,0);
    dndSalvar({on:true, until:d.toISOString(), label:'até amanhã 9h'}); menusFechar();
  }
  function prefsStart(){
    if(prefsOn || !st.uid || st.viewer) return; prefsOn = true;
    window._onValue(window._ref(window._db, 'kanban/usuarios/'+st.uid+'/notif_prefs'), snap=>{
      const v = snap.val() || {}; const d = v.dnd || {on:false, until:null, label:''};
      dnd.on = !!d.on; dnd.until = d.until || null; dnd.label = d.label || ''; if(v.insistente && typeof v.insistente==='object') insAplicaRemoto(v.insistente); rodapeRender();
    }, ()=>{});
  }

  // ═════════════════════════════════════════════════════════════════════════════════════
  // 🫨 MODO INSISTENTE (opt-in, 2026-10-13) — "às vezes eu não ouço o barulho": quem quiser liga e passa a ser CHAMADO com mais força quando chega um aviso.
  // Padrão: DESLIGADO (o sino segue tocando só o "ding"). Ligado, a cada aviso novo (o mesmo momento do ding): 📳 a tela treme (o "zumbido" do MSN), e — se a pessoa
  // NÃO está olhando a janela — 🔁 o som se repete a cada 30 s (até 5 vezes) e 🪧 o título da aba pisca, até ela voltar à janela, mexer em algo (clique/tecla/toque)
  // ou o Não Perturbe ligar. Respeita 🔇 (sem som, o resto continua) e o Não Perturbe (nada acontece). Por padrão só os avisos IMPORTANTES (os mesmos que viram push).
  // Preferência por pessoa: kanban/usuarios/{uid}/notif_prefs/insistente (acompanha a conta em todos os aparelhos) + cópia no aparelho (localStorage 'notif_insistente').
  // O tremor mexe SÓ no conteúdo principal (#app-root / #app), animando left/top — nunca `transform`, que deslocaria os elementos fixos (modais, gaveta, botões
  // flutuantes) pra dentro do conteúdo. Respeita "reduzir movimento" do sistema (prefers-reduced-motion): sem tremor.
  const INS_PADRAO = {on:false, tremer:true, repetir:true, titulo:true, importantes:true};
  const INS_INTERVALO_MS = 30000, INS_MAX_REPETICOES = 5;
  function insLer(){ let v = null; try{ v = JSON.parse(lsGet('notif_insistente')||'null'); }catch(e){} return Object.assign({}, INS_PADRAO, (v && typeof v==='object') ? v : {}); }
  let ins = insLer();
  let insTimer = null, insRepeticoes = 0, insOuvindo = false, tituloTimer = null, tituloOrig = '';
  function reduzMovimento(){ try{ return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }catch(e){ return false; } }
  function insNormaliza(v){
    const o = Object.assign({}, INS_PADRAO); Object.keys(INS_PADRAO).forEach(k=>{ if(v && typeof v[k]==='boolean') o[k] = v[k]; }); return o;
  }
  function insAplicaRemoto(v){ ins = insNormaliza(v); lsSet('notif_insistente', JSON.stringify(ins)); insRender(); }
  function insistenteSet(patch){
    ins = insNormaliza(Object.assign({}, ins, patch)); lsSet('notif_insistente', JSON.stringify(ins)); insRender();
    if(!ins.on) insistenteParar();
    if(!st.uid || st.viewer) return;
    window._set(window._ref(window._db, 'kanban/usuarios/'+st.uid+'/notif_prefs/insistente'), ins).catch(()=>toast('⚠ Salvei neste aparelho, mas não consegui gravar no seu cadastro.'));
  }
  // 📳 o "zumbido": o conteúdo principal chacoalha ~0,7 s.
  function tremer(){
    if(reduzMovimento()) return false;
    const el = ['#app-root','#app'].map(s=>document.querySelector(s)).find(e=>e && getComputedStyle(e).display!=='none');
    if(!el || !el.animate) return false;
    const cs = getComputedStyle(el); const volta = cs.position==='static' ? (el.style.position = 'relative', true) : false;   // left/top só funcionam fora de `static`
    const kf = [[0,0],[-11,3],[10,-4],[-9,-3],[9,4],[-7,2],[6,-3],[-4,2],[3,-1],[-1,1],[0,0]].map(([x,y])=>({left:x+'px', top:y+'px'}));
    const a = el.animate(kf, {duration:700, easing:'cubic-bezier(.36,.07,.19,.97)'});
    const fim = ()=>{ if(volta) el.style.position = ''; };
    a.onfinish = fim; a.oncancel = fim;
    return true;
  }
  function piscarTitulo(txt){
    if(tituloTimer) return;
    tituloOrig = document.title; let on = false;
    tituloTimer = setInterval(()=>{ on = !on; document.title = on ? ('🔔 '+(txt||'Nova notificação')+' · '+tituloOrig) : tituloOrig; }, 1000);
  }
  function pararTitulo(){ if(tituloTimer){ clearInterval(tituloTimer); tituloTimer = null; document.title = tituloOrig; } }
  function insistenteParar(){
    if(insTimer){ clearInterval(insTimer); insTimer = null; }
    insRepeticoes = 0; pararTitulo();
  }
  function insOuvir(){
    if(insOuvindo) return; insOuvindo = true;
    ['pointerdown','keydown','touchstart','focus'].forEach(ev=>window.addEventListener(ev, insistenteParar, {passive:true, capture:true}));
    document.addEventListener('visibilitychange', ()=>{ if(!document.hidden && document.hasFocus()) insistenteParar(); });
  }
  const olhando = ()=>{ try{ return document.hasFocus() && !document.hidden; }catch(e){ return false; } };
  const IMPORTANTE = tipo => !tipo || PUSH_PADRAO.has(tipo);
  // Chamado junto do "ding" (aviso NOVO). opts: {tipos:[...tipos dos avisos novos], dnd:true (a página sabe que o Não Perturbe está ligado), titulo:'texto do aviso'}. Devolve se escalou.
  function insistente(opts){
    opts = opts || {};
    prefsStart();
    if(!ins.on) return false;
    if(opts.dnd===true || dndAtivo()) return false;
    if(ins.importantes && Array.isArray(opts.tipos) && opts.tipos.length && !opts.tipos.some(IMPORTANTE)) return false;
    if(ins.tremer) tremer();
    if(!olhando()){                                  // olhando a janela: o tremor basta — não repete nem pisca
      if(ins.titulo) piscarTitulo(opts.titulo);
      if(ins.repetir && !insTimer){
        insOuvir(); insRepeticoes = 0;
        insTimer = setInterval(()=>{
          if(dndAtivo() || olhando() || ++insRepeticoes > INS_MAX_REPETICOES){ insistenteParar(); return; }
          tocar();
        }, INS_INTERVALO_MS);
      }
      insOuvir();
    }
    return true;
  }
  // "▶ Testar agora" do menu: mostra exatamente o que a pessoa escolheu (ignora o interruptor geral e o Não Perturbe).
  function insistenteTestar(){
    const m = somMudo(); if(m) toast('🔇 O som está desligado — o resto do aviso insistente continua.');
    if(ins.tremer && !tremer()) toast(reduzMovimento() ? 'O seu sistema pede menos movimento — a tela não treme.' : 'Não consegui tremer esta tela.');
    tocar();
    if(ins.titulo){ piscarTitulo('Teste do modo insistente'); setTimeout(pararTitulo, 4000); }
  }
  function insRender(){
    const on = !!ins.on;
    document.querySelectorAll('.mn-ins-lbl').forEach(el=>{ el.textContent = on ? '🫨 Modo insistente ligado' : '🫨 Modo insistente: desligado'; });
    document.querySelectorAll('.mn-ins-btn').forEach(b=>b.classList.toggle('mn-ins-ativo', on));
    const m = document.getElementById('mn-ins-menu'); if(!m) return;
    ['on','tremer','repetir','titulo','importantes'].forEach(k=>{ const c = m.querySelector('[data-ins="'+k+'"]'); if(c) c.checked = !!ins[k]; });
    m.classList.toggle('mn-ins-off', !on);
    const nota = m.querySelector('.mn-ins-nota'); if(nota) nota.style.display = reduzMovimento() ? 'block' : 'none';
  }
  function insMenuEnsure(){
    let m = document.getElementById('mn-ins-menu'); if(m) return m;
    m = document.createElement('div'); m.id = 'mn-ins-menu'; m.className = 'mn-dnd-menu mn-ins-menu';
    m.innerHTML = '<div class="mn-dnd-hint">Por padrão o sino só toca um “ding”. Ligue pra ser <b>chamado com mais força</b> quando chegar um aviso.</div>'
      + '<label class="mn-ins-it mn-ins-on"><input type="checkbox" data-ins="on"> <b>Ligar o modo insistente</b></label>'
      + '<div class="mn-ins-sub">'
      + '<label class="mn-ins-it"><input type="checkbox" data-ins="tremer"> 📳 Tremer a tela (como o “zumbido” do MSN)</label>'
      + '<label class="mn-ins-it"><input type="checkbox" data-ins="repetir"> 🔁 Repetir o som a cada 30 s (até 5×) se eu não estiver na janela</label>'
      + '<label class="mn-ins-it"><input type="checkbox" data-ins="titulo"> 🪧 Piscar o título da aba se eu não estiver na janela</label>'
      + '<label class="mn-ins-it"><input type="checkbox" data-ins="importantes"> ⭐ Só avisos importantes (os mesmos que viram push)</label>'
      + '</div>'
      + '<div class="mn-ins-nota" style="display:none">O seu sistema pede menos movimento: a tela não treme (o resto funciona).</div>'
      + '<button type="button" class="mn-dnd-it mn-dnd-re" data-ins-testar="1">▶ Testar agora</button>';
    m.addEventListener('click', e=>{ e.stopPropagation(); if(e.target.closest && e.target.closest('[data-ins-testar]')) insistenteTestar(); });
    m.addEventListener('change', e=>{ const k = e.target && e.target.getAttribute && e.target.getAttribute('data-ins'); if(k) insistenteSet({[k]: !!e.target.checked}); });
    document.body.appendChild(m); insRender(); return m;
  }
  function insistenteMenu(e){
    if(e) e.stopPropagation();
    const btn = e && e.currentTarget; if(!btn) return;
    const m = insMenuEnsure();
    if(m.style.display==='block'){ m.style.display = 'none'; return; }
    menusFechar(); insRender();
    const r = btn.getBoundingClientRect(); m.style.display = 'block'; const h = m.offsetHeight;
    m.style.left = Math.max(8, Math.min(r.left, window.innerWidth - Math.max(r.width, 300) - 8))+'px'; m.style.width = Math.max(r.width, 300)+'px';
    if(window.innerHeight - r.bottom - 8 >= h){ m.style.top = (r.bottom+6)+'px'; m.style.bottom = 'auto'; }
    else { m.style.top = 'auto'; m.style.bottom = (window.innerHeight - r.top + 6)+'px'; }
  }

  // Som: "ding" de 2 tons sintetizado (Web Audio, sem arquivo). Respeita o mudo pessoal e o Não Perturbe.
  function somMudo(){ return lsGet('notif_sound_muted')==='1'; }
  let audioCtx = null;
  function tocar(){
    try{
      if(somMudo() || dndAtivo()) return;
      const AC = window.AudioContext || window.webkitAudioContext; if(!AC) return;
      if(!audioCtx) audioCtx = new AC();
      if(audioCtx.state==='suspended') audioCtx.resume().catch(()=>{});
      const t0 = audioCtx.currentTime;
      [[880,0],[1108,0.09]].forEach(([freq,d])=>{
        const o = audioCtx.createOscillator(), g = audioCtx.createGain();
        o.type = 'sine'; o.frequency.value = freq;
        g.gain.setValueAtTime(0, t0+d); g.gain.linearRampToValueAtTime(0.15, t0+d+0.01); g.gain.exponentialRampToValueAtTime(0.001, t0+d+0.25);
        o.connect(g); g.connect(audioCtx.destination); o.start(t0+d); o.stop(t0+d+0.26);
      });
    }catch(e){}
  }
  function somToggle(){
    const mudo = !somMudo(); lsSet('notif_sound_muted', mudo ? '1' : '0'); rodapeRender();
    if(!mudo) tocar();   // toquinha de confirmação ao reativar
  }
  // O sino chama isto a cada desenho com os ids das NÃO lidas: toca o som quando aparece um id que ainda não tinha sido visto.
  // O que chega nos primeiros 3 s da página (carga inicial) só entra na lista, sem som.
  const idsVistos = new Set(); let t0Novas = 0;
  function novas(ids, tipos){
    prefsStart();   // o Não Perturbe precisa estar carregado ANTES do 1º ding — não pode depender de o sino ter sido aberto
    if(!cfgPronto) return false;   // sem a config o sino ainda não mostra tipo nenhum: a janela "fria" de 3 s só começa quando a lista de verdade aparece (senão a lista que já existia chegava "nova" e tocava)
    if(!t0Novas) t0Novas = Date.now();
    const quente = Date.now() - t0Novas > 3000; let achou = false;
    const tiposNovos = [];
    (ids||[]).forEach((id,i)=>{ if(!idsVistos.has(id)){ idsVistos.add(id); if(quente){ achou = true; if(tipos && tipos[i]) tiposNovos.push(tipos[i]); } } });
    if(achou){ tocar(); insistente({tipos:tiposNovos}); }
    return achou;
  }

  // Permissão do navegador + token de push (FCM) deste aparelho. Os hooks window._fcm* vêm da própria página (SDK de messaging); sem eles só a permissão é pedida.
  function permEstado(){ return window.Notification ? Notification.permission : 'unsupported'; }
  function deviceId(){
    let id = lsGet('push_device_id');
    if(!id){ id = 'dev_'+Date.now().toString(36)+Math.random().toString(36).slice(2,10); lsSet('push_device_id', id); }
    return id;
  }
  async function tokenRegistrar(){
    if(!window._fcmReady || !st.uid || st.viewer || !('serviceWorker' in navigator)) return null;
    try{
      const reg = await navigator.serviceWorker.register('./firebase-messaging-sw.js'); await navigator.serviceWorker.ready;
      const token = await window._fcmGetToken(VAPID, reg); if(!token) return null;
      await window._set(window._ref(window._db, 'kanban/usuarios/'+st.uid+'/fcm_tokens/'+deviceId()), {token, ua:navigator.userAgent, squad:'', ts:new Date().toISOString()});
      return token;
    }catch(e){ console.warn('[MareNotif] falha ao registrar o push:', e); return null; }
  }
  async function tokenRemover(){
    try{
      if(window._fcmReady) await window._fcmDeleteToken();
      if(st.uid) await window._set(window._ref(window._db, 'kanban/usuarios/'+st.uid+'/fcm_tokens/'+deviceId()), null).catch(()=>{});
    }catch(e){ console.warn('[MareNotif] falha ao remover o push:', e); }
  }
  function permClick(){
    const s = permEstado();
    if(s==='default'){
      Notification.requestPermission().then(async perm=>{
        rodapeRender();
        if(perm==='granted'){
          toast('🔔 Notificações permitidas neste aparelho.');
          if(!(await tokenRegistrar())) toast('⚠ Permissão OK, mas o push ainda não está disponível nesta página — ative também pelo Kanban.');
        } else if(perm==='denied') toast('🔕 Notificações bloqueadas — ative manualmente nas configurações do navegador se mudar de ideia.');
      }).catch(()=>{});
    } else if(s==='granted'){
      if(confirm('Desativar notificações push neste aparelho?\n\n(A permissão do navegador continua concedida — é só o registro deste aparelho pra receber avisos que é removido.)'))
        tokenRemover().then(()=>toast('🔕 Push desativado neste aparelho.'));
    }
  }

  // HTML do rodapé; `esq` = botões da página à esquerda (ex.: "Limpar antigas"). Depois de inserir no DOM, chame rodapeRender().
  function rodapeHtml(esq){
    const v = st.viewer;
    return '<div class="mn-ft">'
      + '<div class="mn-row"><span class="mn-esq">'+(esq||'')+'</span><span class="mn-dir">'
      + '<button type="button" class="mn-som" onclick="MareNotif.somToggle()"></button>'
      + (v ? '' : '<span class="mn-perm" onclick="MareNotif.permClick()"></span>')
      + '</span></div>'
      + (v ? '' : '<div class="mn-dndw"><button type="button" class="mn-dnd-btn" onclick="MareNotif.dndMenu(event)"><span class="mn-dnd-lbl"></span></button>'
        + '<div class="mn-dnd-menu"><div class="mn-dnd-hint">Silenciar avisos que interrompem (o sino continua registrando tudo)</div>'
        + '<button type="button" class="mn-dnd-it" onclick="MareNotif.dndSet(true,60,\'1 hora\')">🔕 Por 1 hora</button>'
        + '<button type="button" class="mn-dnd-it" onclick="MareNotif.dndSet(true,480,\'8 horas\')">🔕 Por 8 horas</button>'
        + '<button type="button" class="mn-dnd-it" onclick="MareNotif.dndAmanha()">🔕 Até amanhã de manhã</button>'
        + '<button type="button" class="mn-dnd-it" onclick="MareNotif.dndSet(true,null,\'\')">🔕 Até eu desativar</button>'
        + '<button type="button" class="mn-dnd-it mn-dnd-re" onclick="MareNotif.dndSet(false)">🔔 Reativar notificações</button></div></div>')
      + '<div class="mn-insw"><button type="button" class="mn-ins-btn" onclick="MareNotif.insistenteMenu(event)"><span class="mn-ins-lbl"></span></button></div>'
      + '</div>';
  }
  function rodapeRender(){
    prefsStart(); insRender();
    const mudo = somMudo(), s = permEstado(), ativo = dndAtivo();
    const labels = {granted:'✅ Permitidas neste aparelho', denied:'🚫 Bloqueadas (ajuste nas config. do navegador)', default:'🔔 Ativar notificações neste aparelho', unsupported:'⚠ Não suportado neste navegador'};
    document.querySelectorAll('.mn-som').forEach(b=>{ b.textContent = mudo ? '🔇' : '🔊'; b.title = mudo ? 'Som desligado — clique para ligar' : 'Som ligado — clique para desligar'; });
    document.querySelectorAll('.mn-perm').forEach(el=>{ el.textContent = labels[s] || labels['default']; el.style.cursor = (s==='default'||s==='granted') ? 'pointer' : 'default'; el.style.opacity = s==='denied' ? '.6' : '1'; });
    document.querySelectorAll('.mn-dnd-btn').forEach(b=>{ b.classList.toggle('mn-dnd-ativo', ativo); });
    document.querySelectorAll('.mn-dnd-lbl').forEach(el=>{ el.textContent = ativo ? ('🔕 Não Perturbe ativo'+(dnd.label ? ' ('+dnd.label+')' : ' (até você desativar)')) : '🔔 Notificações ativas'; });
    // Permissão já concedida em outra sessão/página: garante o token deste aparelho (1x por carga), como o kanban faz.
    if(s==='granted' && !tokenConfirmado && st.uid && !st.viewer && window._fcmReady){ tokenConfirmado = true; tokenRegistrar(); }
    if(!fcmHookOn && window._fcmOnMessage){ fcmHookOn = true; try{ window._fcmOnMessage(p=>{ toast('🔔 '+((p && p.data && p.data.title) || (p && p.notification && p.notification.title) || 'Nova notificação')); avisoSistema(p); }); }catch(e){} }
  }
  // Menu do Não Perturbe: fixo na tela (o painel do sino corta o que passa da própria caixa), abre pra cima quando não cabe embaixo.
  function dndMenu(e){
    if(e) e.stopPropagation();
    const btn = e && e.currentTarget, m = btn && btn.parentElement.querySelector('.mn-dnd-menu'); if(!m) return;
    if(m.style.display==='block'){ m.style.display = 'none'; return; }
    menusFechar();
    const r = btn.getBoundingClientRect(); m.style.display = 'block'; const h = m.offsetHeight;
    m.style.left = r.left+'px'; m.style.width = r.width+'px';
    if(window.innerHeight - r.bottom - 8 >= h) { m.style.top = (r.bottom+6)+'px'; m.style.bottom = 'auto'; }
    else { m.style.top = 'auto'; m.style.bottom = (window.innerHeight - r.top + 6)+'px'; }
  }
  function menusFechar(){
    let fechou = false;
    document.querySelectorAll('.mn-dnd-menu').forEach(m=>{ if(m.style.display==='block'){ m.style.display = 'none'; fechou = true; } });
    return fechou;
  }
  document.addEventListener('click', e=>{ if(!e.target.closest || (!e.target.closest('.mn-dnd-menu') && !e.target.closest('.mn-dnd-btn'))) menusFechar(); });
  document.addEventListener('keydown', e=>{ if(e.key==='Escape' && menusFechar()){ e.preventDefault(); e.stopImmediatePropagation(); } }, true);   // Esc fecha o menu antes de fechar o painel do sino


  // ══ 🔔 SINO UNIFICADO (componente) ══ docs/ideias/sino-unificado.md — fase 1 (24/11/2026): o mesmo Sino em todos os apps, com os layouts por
  // família do Maré (👤 Pessoal · 📅 Calendário · 🎯 Radar · 🛡️ Sistema). A página só entrega o botão e, se quiser, trata cliques por dentro.
  //   MareNotif.sino(botao, {user, isAdm?, toast?, abrir?(item)→true se tratou, filtro?(item)→false esconde, aoAbrir?(), aoMudar?(itens), isViewer?:false, notaRodape?:texto, painel?:true (mostra SO_PAINEL)})
  // Fontes: as PESSOAIS (kanban/usuarios/{uid}/notificacoes, as 80 mais recentes, viva()) + o FEED da torre (items()), sem duplicar (o "lido" da pessoal vence).
  // SEGURANÇA: qualquer conta da Hering grava nas notificações de outra (e no feed) — título, subtítulo, autor e ícone são texto de terceiros:
  // o painel é montado só com createElement/textContent (nunca innerHTML com dado); o destino do clique vem de urlPessoal()/urlFeed() (já validados).
  const sinoSt = {btn:null, pop:null, badge:null, opts:null, pessoais:[], aberto:false, ouvindo:''};
  function sinoTempo(ts){
    const t = new Date(ts).getTime(); if(isNaN(t)) return '';
    const m = Math.round((Date.now()-t)/60000); if(m<1) return 'agora'; if(m<60) return 'há '+m+' min';
    const h = Math.round(m/60); if(h<24) return 'há '+h+' h';
    const d = Math.round(h/24); return d<7 ? 'há '+d+(d>1?' dias':' dia') : new Date(t).toLocaleDateString('pt-BR', {day:'2-digit', month:'2-digit'});
  }
  function sinoItens(){
    const o = sinoSt.opts || {}, vistos = new Set(), out = [];
    items().forEach(i=>{
      const np = sinoSt.pessoais.find(x=>x.id===i.id); vistos.add(i.id);
      out.push({k:'feed', id:i.id, tipo:i.tipo, ts:i.ts, icon:i.icon, title:i.title, sub:i.sub, autor:i.autor, unread:Boolean(i.unread && (!np || !np.read)), raw:i});
    });
    sinoSt.pessoais.forEach(n=>{
      if(vistos.has(n.id) || !sinoLigado(n.type)) return;
      const icon = iconeSeguro(n.icone) || ICONS[n.type] || '🔔';
      let title = String(n.title||n.titulo||'Notificação'); if(title.indexOf(icon+' ')===0) title = title.slice(icon.length+1);   // "🐟 Fulano…" com o ícone 🐟 ao lado repetia
      out.push({k:'pessoal', id:n.id, tipo:n.type||'', ts:n.ts||'', icon, title, sub:String(n.sub||''), autor:'', unread:!n.read, raw:n});
    });
    return out.filter(i=>{ try{ return !o.filtro || o.filtro(i) !== false; }catch(e){ return true; } })
      .sort((a,b)=>String(b.ts).localeCompare(String(a.ts)));
  }
  function sinoEl(tag, cls, txt){ const e = document.createElement(tag); if(cls) e.className = cls; if(txt!=null) e.textContent = txt; return e; }
  function sinoRender(){
    const o = sinoSt.opts; if(!o || !sinoSt.btn) return;
    const itens = sinoItens(), nao = itens.filter(i=>i.unread);
    const b = sinoSt.badge; b.textContent = nao.length>99 ? '99+' : String(nao.length); b.hidden = !nao.length;
    sinoSt.btn.setAttribute('aria-label', nao.length ? 'Notificações, '+nao.length+' não lida'+(nao.length>1?'s':'') : 'Notificações');
    sinoSt.btn.classList.toggle('mn-sino-tem', nao.length>0);
    novas(nao.map(i=>i.k+':'+i.id), nao.map(i=>i.tipo));
    try{ if(o.aoMudar) o.aoMudar(itens); }catch(e){}
    if(!sinoSt.aberto) return;   // a lista só é desenhada com o painel aberto
    sinoPosicionar();   // cabe na tela mesmo se a janela mudou sem o evento de resize ter chegado (giro do celular, zoom)
    const pop = sinoSt.pop, foco = document.activeElement && pop.contains(document.activeElement) ? (document.activeElement.dataset.mnId || '') : '';
    pop.replaceChildren();
    const hd = sinoEl('div', 'mn-sino-hd'); hd.append(sinoEl('h2', '', '🔔 Notificações'));
    if(nao.length){ const t = sinoEl('button', 'mn-sino-tudo', '✓ Marcar tudo como lido'); t.type = 'button'; t.onclick = sinoTudo; hd.append(t); }
    pop.append(hd);
    const lista = sinoEl('div', 'mn-sino-lista'); lista.setAttribute('role', 'list');
    if(!itens.length) lista.append(sinoEl('p', 'mn-sino-vazio', 'Tudo em dia! 🎉'));
    itens.slice(0, 50).forEach(i=>{
      const v = aparencia(i.tipo);
      const it = sinoEl('div', 'mn-sino-it'+(i.unread?' mn-nao-lida':'')); it.dataset.familia = v.familia; it.dataset.mnId = i.k+':'+i.id;
      it.setAttribute('role', 'listitem'); it.tabIndex = 0;
      it.append(sinoEl('span', 'mn-sino-ic', i.icon));
      const corpo = sinoEl('div', 'mn-sino-corpo');
      const meta = sinoEl('div', 'mn-sino-meta'); meta.append(sinoEl('span', 'mn-sino-fam', v.icone+' '+v.nome), sinoEl('span', 'mn-sino-tipo', v.rotulo));
      corpo.append(meta, sinoEl('div', 'mn-sino-tit', i.title));
      if(i.sub) corpo.append(sinoEl('div', 'mn-sino-sub', i.sub));
      corpo.append(sinoEl('div', 'mn-sino-hora', sinoTempo(i.ts)+(i.autor?' · '+i.autor:'')+(i.unread?' · nova':'')));
      it.append(corpo);
      const x = sinoEl('button', 'mn-sino-x', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Remover: '+i.title); x.dataset.mnId = 'x:'+i.k+':'+i.id;
      x.onclick = e=>{ e.stopPropagation(); sinoRemover(i); };
      it.append(x);
      it.onclick = ()=>sinoAbrirItem(i);
      it.onkeydown = e=>{ if(e.target===it && (e.key==='Enter' || e.key===' ')){ e.preventDefault(); sinoAbrirItem(i); } };
      lista.append(it);
    });
    pop.append(lista);
    const ft = document.createElement('div'); ft.innerHTML = rodapeHtml('<button type="button" class="mn-link mn-sino-limpar">Limpar antigas</button>');   // HTML fixo do módulo, sem dado
    if(o.notaRodape) ft.firstChild.append(sinoEl('div', 'mn-sino-nota', o.notaRodape));
    pop.append(ft.firstChild); const lp = pop.querySelector('.mn-sino-limpar'); if(lp) lp.onclick = sinoLimpar;
    rodapeRender();
    if(foco){ const f = pop.querySelector('[data-mn-id="'+CSS.escape(foco)+'"]'); if(f) f.focus(); }
  }
  const sinoNotif = id => window._ref(window._db, 'kanban/usuarios/'+st.uid+'/notificacoes/'+id);
  function sinoLer(i){
    if(i.k==='pessoal'){ if(!i.raw.read){ i.raw.read = true; window._update(sinoNotif(i.id), {read:true}).catch(()=>{}); } return Promise.resolve(); }
    return markOne(i.id);
  }
  function sinoAbrirItem(i){
    const o = sinoSt.opts || {};
    sinoLer(i); sinoFechar(false);
    try{ if(o.abrir && o.abrir(i) === true) return; }catch(e){ console.warn('[MareNotif] abrir:', e); }
    if(i.k==='feed'){ const u = urlFeed(i.raw); if(u) abrirPagina(u); return; }
    const u = urlPessoal(i.raw);
    if(u && u.url) abrirPagina(u.url);
  }
  function sinoRemover(i){
    if(i.k==='feed') dismiss(i.id);
    else{
      sinoSt.pessoais = sinoSt.pessoais.filter(n=>n.id!==i.id);
      (i.raw.noTTLDelete ? window._update(sinoNotif(i.id), {read:true, dismissed:true}) : window._set(sinoNotif(i.id), null)).catch(()=>toast('⚠️ Não consegui remover a notificação.'));
    }
    sinoRender();
    const p = sinoSt.aberto && sinoSt.pop.querySelector('.mn-sino-it'); (p || sinoSt.btn).focus();   // o foco não se perde com o item removido
  }
  function sinoTudo(){
    const up = {}; sinoSt.pessoais.forEach(n=>{ if(!n.read){ n.read = true; up[n.id+'/read'] = true; } });
    if(Object.keys(up).length) window._update(window._ref(window._db, 'kanban/usuarios/'+st.uid+'/notificacoes'), up).catch(()=>{});
    markAll(); sinoRender();
  }
  // "Limpar antigas": as pessoais já lidas saem numa escrita só (noTTLDelete vira read + dismissed — apagar deixaria o createNotif recriar como não lida); as do feed, por clearRead().
  function sinoLimpar(){
    const lidas = sinoSt.pessoais.filter(n=>n.read), up = {};
    lidas.forEach(n=>{ if(n.noTTLDelete){ up[n.id+'/read'] = true; up[n.id+'/dismissed'] = true; } else up[n.id] = null; });
    const nFeed = clearRead(), q = lidas.length + nFeed;
    if(!q){ toast('Nenhuma notificação lida para remover.'); return; }
    sinoSt.pessoais = sinoSt.pessoais.filter(n=>!n.read);
    if(lidas.length) window._update(window._ref(window._db, 'kanban/usuarios/'+st.uid+'/notificacoes'), up).catch(()=>toast('⚠️ Não consegui remover as notificações. Tente de novo.'));
    toast('🧹 '+q+' notificaç'+(q>1?'ões lidas removidas':'ão lida removida')+'.'); sinoRender();
  }
  function sinoPosicionar(){
    // opts.ancora(): outro elemento para alinhar a lista (a Ilha Dinâmica passa a pílula inteira: a lista abre centralizada embaixo dela)
    let anc = null; try{ anc = sinoSt.opts && sinoSt.opts.ancora ? sinoSt.opts.ancora() : null; }catch(e){}
    const r = (anc || sinoSt.btn).getBoundingClientRect(), p = sinoSt.pop, larg = Math.min(anc ? 440 : 380, window.innerWidth-16);
    p.style.width = larg+'px'; p.style.top = (r.bottom+8)+'px';
    const x = anc ? r.left + r.width/2 - larg/2 : r.right-larg;
    p.style.left = Math.max(8, Math.min(x, window.innerWidth-larg-8))+'px';
    p.style.maxHeight = Math.max(240, window.innerHeight-r.bottom-24)+'px';
  }
  function sinoAbrir(){
    sinoSt.aberto = true; sinoSt.pop.hidden = false; sinoSt.btn.setAttribute('aria-expanded', 'true');
    sinoPosicionar(); sinoRender();
    const h = sinoSt.pop.querySelector('h2'); if(h){ h.tabIndex = -1; h.focus(); }
    try{ if(sinoSt.opts.aoAbrir) sinoSt.opts.aoAbrir(); }catch(e){}
  }
  function sinoFechar(devolverFoco){
    if(!sinoSt.aberto) return false;
    sinoSt.aberto = false; sinoSt.pop.hidden = true; sinoSt.btn.setAttribute('aria-expanded', 'false'); menusFechar();
    if(devolverFoco !== false) sinoSt.btn.focus();
    return true;
  }
  function sinoAlternar(e){ e.stopPropagation(); if(!sinoFechar()) sinoAbrir(); }
  function sino(botao, opts){
    const user = opts && opts.user; if(!botao || !user || !user.uid) return null;
    const anterior = sinoSt.btn;
    if(anterior && anterior !== botao){
      sinoFechar(false);
      anterior.removeEventListener('click', sinoAlternar);
    }
    sinoSt.btn = botao; sinoSt.opts = opts;
    if(!sinoSt.badge){
      sinoSt.badge = sinoEl('span', 'mn-sino-n'); sinoSt.badge.hidden = true; sinoSt.badge.setAttribute('aria-hidden', 'true');
      sinoSt.pop = sinoEl('div', 'mn-sino-pop'); sinoSt.pop.hidden = true; sinoSt.pop.setAttribute('role', 'dialog'); sinoSt.pop.setAttribute('aria-label', 'Notificações');
      document.body.append(sinoSt.pop);
      document.addEventListener('click', e=>{ if(sinoSt.aberto && !sinoSt.pop.contains(e.target) && !e.target.closest('.mn-dnd-menu')) sinoFechar(false); });
      document.addEventListener('keydown', e=>{ if(e.key==='Escape' && sinoSt.aberto){ e.preventDefault(); sinoFechar(); } });
      window.addEventListener('resize', ()=>{ if(sinoSt.aberto) sinoPosicionar(); });
    }
    if(anterior !== botao){
      botao.append(sinoSt.badge);
      botao.classList.add('mn-sino-btn'); botao.setAttribute('aria-haspopup', 'dialog'); botao.setAttribute('aria-expanded', 'false');
      botao.addEventListener('click', sinoAlternar);
    }
    const isViewer = !!opts.isViewer;
    if(isViewer) sinoSt.pessoais = [];
    start({user, isViewer, isAdm:opts.isAdm || (()=>false), toast:opts.toast, onChange:sinoRender});
    if(!isViewer && sinoSt.ouvindo !== user.uid){
      sinoSt.ouvindo = user.uid;
      const W = window;
      W._onValue(W._query(W._ref(W._db, 'kanban/usuarios/'+user.uid+'/notificacoes'), W._orderByChild('ts'), W._limitToLast(80)), snap=>{
        sinoSt.pessoais = Object.entries(snap.val()||{}).filter(([,n])=>n && typeof n==='object' && (opts.painel || !SO_PAINEL.has(n.type)) && viva(n))
          .map(([id,n])=>Object.assign({}, n, {id}));
        sinoRender();
      }, err=>console.warn('[MareNotif] sino: notificações indisponíveis', err && err.message));
    }
    sinoRender();
    return {render:sinoRender, fechar:sinoFechar, itens:sinoItens, marcarLida:id=>{ const n = sinoSt.pessoais.find(x=>x.id===id); if(n && !n.read){ n.read = true; window._update(sinoNotif(id), {read:true}).catch(()=>{}); sinoRender(); } }};
  }

  (function css(){
    if(document.getElementById('mn-css')) return;
    const el = document.createElement('style'); el.id = 'mn-css';
    el.textContent = '.mn-ft{flex-shrink:0;display:flex;flex-direction:column;gap:6px;padding:8px 14px;border-top:1px solid var(--glass-b,rgba(255,255,255,.15));}'
      + '.mn-row{display:flex;justify-content:space-between;align-items:center;gap:8px;}.mn-dir{display:flex;align-items:center;gap:10px;}'
      + '.mn-som{background:none;border:none;cursor:pointer;font-size:13px;color:var(--txt3,#8fa);padding:0;line-height:1;}'
      + '.mn-perm{font-size:10px;color:var(--txt3,#8fa);white-space:nowrap;}'
      + '.mn-link{font-size:10px;color:var(--txt3,#8fa);background:none;border:none;cursor:pointer;padding:0;}.mn-link:hover{text-decoration:underline;}'
      + '.mn-dndw{border-top:1px solid var(--glass-b,rgba(255,255,255,.15));padding-top:6px;}'
      + '.mn-dnd-btn{box-sizing:border-box;width:100%;text-align:left;background:none;border:1px solid var(--glass-b,rgba(255,255,255,.15));border-radius:8px;padding:7px 10px;cursor:pointer;color:var(--txt2,#bcd);font-size:11px;white-space:normal;word-break:break-word;}'
      + '.mn-dnd-btn.mn-dnd-ativo{border-color:rgba(255,209,102,.4);color:var(--warn,#ffd166);background:rgba(255,209,102,.08);}'
      + '.mn-dnd-menu{display:none;box-sizing:border-box;position:fixed;background:rgba(var(--deep-rgb,3,13,26),.99);border:1px solid var(--glass-b,rgba(255,255,255,.15));border-radius:10px;box-shadow:0 12px 32px rgba(0,0,0,.5);padding:6px;z-index:9999;max-height:70vh;overflow-y:auto;}'
      + '.mn-insw{padding-top:2px;}.mn-ins-btn{box-sizing:border-box;width:100%;text-align:left;background:none;border:1px solid var(--glass-b,rgba(255,255,255,.15));border-radius:8px;padding:7px 10px;cursor:pointer;color:var(--txt2,#bcd);font-size:11px;white-space:normal;}'
      + '.mn-ins-btn.mn-ins-ativo{border-color:rgba(56,182,255,.5);color:var(--accent,#38b6ff);background:rgba(56,182,255,.08);}'
      + '.mn-ins-menu{padding:8px;}.mn-ins-it{display:flex;gap:8px;align-items:flex-start;font-size:12px;color:var(--txt2,#bcd);padding:6px 4px;cursor:pointer;line-height:1.35;}.mn-ins-it input{margin-top:2px;flex:none;}.mn-ins-on{border-bottom:1px solid var(--glass-b,rgba(255,255,255,.15));margin-bottom:4px;}'
      + '.mn-ins-sub{padding-left:4px;}.mn-ins-off .mn-ins-sub{opacity:.5;}.mn-ins-nota{font-size:10px;color:var(--warn,#ffd166);padding:4px 6px;}'
      + '.mn-dnd-hint{font-size:10px;color:var(--txt3,#8fa);padding:4px 8px 6px;white-space:normal;}'
      + '.mn-dnd-it{box-sizing:border-box;display:block;width:100%;text-align:left;background:none;border:none;color:var(--txt2,#bcd);font-size:12px;padding:8px;border-radius:6px;cursor:pointer;white-space:normal;line-height:1.4;}'
      + '.mn-dnd-it:hover{background:rgba(56,182,255,.1);}.mn-dnd-re{color:var(--accent,#38b6ff);border-top:1px solid var(--glass-b,rgba(255,255,255,.15));margin-top:4px;padding-top:10px;}';
    (document.head || document.documentElement).appendChild(el);
  })();

  // ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
  // 🔲 MENU DE PRODUTOS DO OCEANO (estilo "apps do Google") — um botão de 9 pontinhos no cabeçalho de cada página que abre a grade dos
  // produtos da família, cada um com a sua logo; clicar abre o produto em ABA NOVA. Só aparece o que a pessoa usa:
  //   Maré Digital (kanban) e A Bordo → qualquer pessoa da Hering · Radar (OKR) → todo mundo, inclusive visualizador externo
  //   Painel → ADM, visualizador externo e quem JÁ USA o painel (abriu o painel alguma vez ou é PO/Organizador num squad).
  // "Já usa o painel" fica em kanban/usuarios/{uid}/apps/painel (o próprio dono grava — as regras já deixam; não é segurança, só vitrine:
  // esconder o botão não impede quem sabe a URL). Uso (depois do login):  MareNotif.appsMontar({user, aqui:'okr', isViewer, isAdm, slot:'#id', btnClass:'btn'})
  //   e, onde a página SABE que a pessoa usa um produto:  MareNotif.appsUso('painel', user).
  // Logos: Maré Digital = favicon.png de produção, Radar = favicon-radar.png, Painel = favicon-painel-v2.png, A Bordo = favicon-bordo-v2.png; os demais, SVG provisórios (gradiente + glifo) até ganharem logo de verdade. Nas páginas -dev abre as páginas -dev (e mostra o aviso 🧪).
  const APPS = [
    {id:'oceano', nome:'Oceano', sub:'Lobby e boas-vindas', href:PAGES.oceano, img:'favicon-oceano.png'},   // o lobby da família: NÃO é tile da grade — é o título do popover (link, só pra quem é da Hering)
    {id:'kanban', nome:'Maré Digital', sub:'Kanban dos squads',   href:PAGES.kanban, img:'favicon.png'},   // a logo do Maré Digital já existe (favicon.png de PRODUÇÃO, também nas páginas -dev)
    {id:'painel', nome:'Painel', sub:'Gestão e pessoas',        href:PAGES.painel, img:'favicon-painel-v2.png?v=3'},   // logo do Painel (a ponte de comando) — a mesma da aba do navegador
    {id:'okr',    nome:'Radar',        sub:'Objetivos e OKRs',    href:PAGES.okr, img:'favicon-radar.png'},   // logo do Radar (peixinhos no radar) — a mesma da aba do navegador
    {id:'onboarding', nome:'A Bordo', sub:'Boas-vindas',         href:'onboarding.html', img:'favicon-bordo-v2.png?v=3'},   // logo do A Bordo (o convés) — a mesma da aba do navegador
    // 🗓️ Escala — SAZONAL (pedido do time, 23/11/2026): só na semana da Black Friday (seg–dom). Não é produto com aba no Oceano:
    // o tile é um link comum (sem data-app), então abre em aba nova até de dentro do iframe do Oceano.
    {id:'escala', nome:'Escala', sub:'🔥 Semana da Black Friday', href:PAGES.escala, ext:true, g:['#ff9f43','#ff5e62'],
      glifo:'<rect x="11" y="14" width="26" height="23" rx="4"/><path d="M11 21h26M18 10v7M30 10v7"/><path d="M18 28l4 4 8-8"/>'},
    {id:'cardume', nome:'Concha', sub:'Conversa do time', href:'cardume-dev.html', ext:true, g:['#38b6ff','#176eae'],
      glifo:'<path d="M24 33 9.5 19.5c-.8-3.6 1.2-6.2 4.2-6.1.9-2.6 3.4-3.6 5.6-2.4 1.2-2 3.6-2.6 4.7-2.6s3.5.6 4.7 2.6c2.2-1.2 4.7-.2 5.6 2.4 3-.1 5 2.5 4.2 6.1Z"/><path d="M24 33 13.7 13.4M24 33 19.3 11M24 33V8.4M24 33l4.7-22M24 33l10.3-19.6"/><path d="M17 33h14l-2.5 5h-9Z"/>'},   // 🐚 concha (era o peixe do Cardume)
  ];
  // Semana da Black Friday (segunda a domingo da sexta depois da 4ª quinta de novembro) — mesma conta da escala-dev.html.
  function semanaBF(agora){
    const h = agora || new Date(), a = h.getFullYear(), p = (4 - new Date(a, 10, 1).getDay() + 7) % 7;
    const bf = new Date(a, 10, 1 + p + 21 + 1), seg = new Date(a, 10, bf.getDate() - 4), fim = new Date(a, 10, bf.getDate() + 2, 23, 59, 59);
    return h >= seg && h <= fim;
  }
  const APP_OCEANO = APPS.find(a=>a.id==='oceano');
  const appsSt = {opts:null, uso:{}, aberto:false, tab:'produtos', links:{hering:null, meus:null}};
  // ── LINKS: abas "Hering" (links importantes, cadastrados por ADM no Painel → ⚙ Configurações → 🔗 Links: kanban/config/links_hering) e
  //    "Meus links" (da própria pessoa, em Oceano → ⚙ Meu perfil: kanban/usuarios/{uid}/links). Cache em localStorage (compartilhado entre as páginas
  //    do domínio: quem edita atualiza o cache e as outras páginas já enxergam na hora). Só http(s); imagem só https; texto sempre escapado.
  const LINKS_HERING = 'kanban/config/links_hering', LINKS_TTL = 600000;
  const linksChave = (tipo, uid)=> tipo==='hering' ? 'mare_links_hering' : 'mare_links_user_'+uid;
  const linkUrlOk = u => { u = String(u||'').trim(); return u.length>0 && u.length<=600 && /^https?:\/\/[^\s"'<>]+$/i.test(u); };
  const linkImgOk = u => { u = String(u||'').trim(); return u.length>0 && u.length<=600 && /^https:\/\/[^\s"'<>]+$/i.test(u); };
  function linksLista(obj){
    return Object.entries(obj && typeof obj==='object' ? obj : {}).map(([id,v])=>Object.assign({id}, v||{}))
      .filter(l=>l.titulo && linkUrlOk(l.url) && l.ativo!==false)
      .sort((a,b)=>(Number(a.ordem)||0)-(Number(b.ordem)||0) || String(a.titulo).localeCompare(String(b.titulo),'pt-BR'));
  }
  function linksCacheLer(tipo, uid){ try{ const o = JSON.parse(localStorage.getItem(linksChave(tipo,uid))||'null'); return (o && typeof o==='object' && 'v' in o) ? o : null; }catch(e){ return null; } }
  function linksCacheSet(tipo, uid, v){ try{ localStorage.setItem(linksChave(tipo,uid), JSON.stringify({t:Date.now(), v:v||{}})); }catch(e){} if(tipo==='hering') appsSt.links.hering = v||{}; else appsSt.links.meus = v||{}; if(appsSt.aberto) appsPopRender(); }
  function linksCarregar(tipo){
    const u = appsSt.opts && appsSt.opts.user; if(!u || !u.uid || appsSt.opts.isViewer) return;
    const c = linksCacheLer(tipo, u.uid); if(c) appsSt.links[tipo==='hering'?'hering':'meus'] = c.v;
    if(c && (Date.now() - (c.t||0)) < LINKS_TTL) return;
    const path = tipo==='hering' ? LINKS_HERING : 'kanban/usuarios/'+u.uid+'/links';
    try{ window._get(window._ref(window._db, path)).then(sn=>{ linksCacheSet(tipo, u.uid, (sn && sn.exists() && typeof sn.val()==='object') ? sn.val() : {}); }).catch(()=>{ if(!c){ appsSt.links[tipo==='hering'?'hering':'meus'] = {}; if(appsSt.aberto) appsPopRender(); } }); }catch(e){}
  }
  const linkFavicon = url => { try{ return 'https://www.google.com/s2/favicons?domain='+encodeURIComponent(new URL(url).hostname)+'&sz=64'; }catch(e){ return ''; } };
  function linkLogo(l){
    const ini = esc((String(l.titulo||'?').trim()[0]||'?').toUpperCase()), fav = linkFavicon(l.url);
    const src = linkImgOk(l.img) ? l.img : fav;
    return '<span class="mn-lk-logo" data-ini="'+ini+'">'+(src ? '<img class="mn-lk-img" src="'+esc(src)+'" data-fav="'+esc(fav)+'" data-t="'+(linkImgOk(l.img)?'0':'1')+'" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">' : '<b>'+ini+'</b>')+'</span>';
  }
  function linksHtml(lista, vazio){
    if(!lista.length) return '<div class="mn-lk-vazio">'+vazio+'</div>';
    // "inteligente": quantidade múltipla de 3 vira grade de quadrados (3 por fila, como a aba Produtos); qualquer outra fica em lista
    return '<div class="mn-lk-lista'+(lista.length%3===0 ? ' mn-lk-grade' : '')+'">'+lista.map(l=>'<a class="mn-lk" role="menuitem" href="'+esc(hrefOk(l.url))+'" target="_blank" rel="noopener noreferrer" title="'+esc(l.url)+'">'+linkLogo(l)+'<span class="mn-lk-tx"><span class="mn-lk-t">'+esc(l.titulo)+'</span>'+(l.desc ? '<span class="mn-lk-d">'+esc(l.desc)+'</span>' : '')+'</span></a>').join('')+'</div>';
  }
  function appsLsKey(uid){ return 'mare_apps_'+uid; }
  function appsLsLer(uid){ try{ const o = JSON.parse(localStorage.getItem(appsLsKey(uid))||'null'); return (o && o.v && typeof o.v==='object') ? o : null; }catch(e){ return null; } }
  function appsLsSalvar(uid, v){ try{ localStorage.setItem(appsLsKey(uid), JSON.stringify({t:Date.now(), v})); }catch(e){} }
  function appsVisivel(a, c){
    if(a.id==='cardume') return IS_DEV;
    if(a.id==='painel') return !!(c.viewer || c.adm || c.uso.painel);
    if(a.id==='okr') return true;
    if(a.id==='oceano') return !c.viewer;   // o lobby é só pra conta Google @ciahering
    if(a.id==='escala'){   // sazonal: só na semana da Black Friday. Teste: localStorage mare_apps_bf_teste = '1' liga / '0' desliga (o fakefb desliga)
      let f = null; try{ f = localStorage.getItem('mare_apps_bf_teste'); }catch(e){}
      return !c.viewer && (f==='1' ? true : f==='0' ? false : semanaBF());
    }
    return !c.viewer;   // Maré Digital e A Bordo: só gente da empresa
  }
  function appsCtx(){
    const o = appsSt.opts || {};
    return {viewer:!!o.isViewer, adm:(typeof o.isAdm==='function' ? !!o.isAdm() : !!o.isAdm), uso:appsSt.uso||{}};
  }
  function appsLogo(a){
    if(a.img) return '<img src="'+esc(a.img)+'" width="42" height="42" alt="" loading="lazy" decoding="async" style="border-radius:12px;display:block;object-fit:cover;">';
    const id = 'mn-g-'+a.id;
    return '<svg viewBox="0 0 48 48" width="42" height="42" aria-hidden="true"><defs><linearGradient id="'+id+'" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="'+a.g[0]+'"/><stop offset="1" stop-color="'+a.g[1]+'"/></linearGradient></defs>'
      + '<rect width="48" height="48" rx="12" fill="url(#'+id+')"/><g fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" opacity=".96">'+a.glifo+'</g></svg>';
  }
  function appsPopRender(){
    const pop = document.getElementById('mn-apps-pop'); if(!pop) return;
    const c = appsCtx(), aqui = (appsSt.opts && appsSt.opts.aqui) || '';
    const lista = APPS.filter(a=>a.id!=='oceano' && appsVisivel(a, c));   // a grade é só de PRODUTOS; o Oceano em si é o título (link pro lobby)
    const oc = APP_OCEANO && appsVisivel(APP_OCEANO, c) && aqui!=='oceano';
    const comAbas = !c.viewer, tab = comAbas ? appsSt.tab : 'produtos';
    let corpo;
    if(tab==='hering'){
      corpo = linksHtml(linksLista(appsSt.links.hering), appsSt.links.hering===null ? 'Carregando…' : 'Nenhum link cadastrado ainda.'+(c.adm ? '<br><small>Cadastre em <b>Painel → ⚙ Configurações → 🔗 Links</b>.</small>' : ''));
    } else if(tab==='meus'){
      corpo = linksHtml(linksLista(appsSt.links.meus), appsSt.links.meus===null ? 'Carregando…' : 'Você ainda não tem atalhos. Adicione os sites que você mais usa.')
        + '<a class="mn-lk-gerir" role="menuitem" data-app="oceano" data-secao="links" href="'+esc(APP_OCEANO.href)+'#meus-links" target="_blank" rel="noopener">＋ Adicionar ou editar meus links</a>';
    } else {
      corpo = '<div class="mn-apps-grid">' + lista.map(a=>{
          const eh = a.id===aqui;
          return (eh ? '<div class="mn-app mn-app-aqui" role="menuitem" aria-current="page" tabindex="0">' : '<a class="mn-app'+(a.id==='escala' ? ' mn-app-bf' : '')+'" role="menuitem"'+(a.ext ? '' : ' data-app="'+esc(a.id)+'"')+' href="'+esc(a.href)+'" target="_blank" rel="noopener">')
            + appsLogo(a) + '<span class="mn-app-n">'+esc(a.nome)+'</span><span class="mn-app-s">'+(eh ? 'você está aqui' : esc(a.sub))+'</span>'
            + (eh ? '</div>' : '</a>');
        }).join('') + '</div>';
    }
    pop.innerHTML = (oc ? '<a class="mn-apps-hd mn-oceano" role="menuitem" data-app="oceano" href="'+esc(APP_OCEANO.href)+'" target="_blank" rel="noopener" title="Ir pro início do Oceano"><span>🌊 Oceano</span><span class="mn-oc-go">início ↗</span></a>' : '<div class="mn-apps-hd">🌊 Oceano</div>')
      + (IS_DEV ? '<div class="mn-apps-dev">🧪 páginas de teste (dev)</div>' : '')
      + (comAbas ? '<div class="mn-tabs" role="tablist">'+[['produtos','Produtos'],['hering','Hering'],['meus','Meus links']].map(t=>'<button type="button" role="tab" data-mntab="'+t[0]+'" aria-selected="'+(t[0]===tab)+'">'+t[1]+'</button>').join('')+'</div>' : '')
      + corpo;
  }
  function appsPosicionar(){
    const btn = document.getElementById('mn-apps-btn'), pop = document.getElementById('mn-apps-pop'); if(!btn || !pop) return;
    const r = btn.getBoundingClientRect(), w = Math.min(340, window.innerWidth - 16);
    pop.style.width = w+'px';
    pop.style.left = Math.max(8, Math.min(r.right - w, window.innerWidth - w - 8))+'px';
    pop.style.top = (r.bottom + 8)+'px';
  }
  function appsFechar(volta){
    const pop = document.getElementById('mn-apps-pop'), btn = document.getElementById('mn-apps-btn'); if(!pop || !appsSt.aberto) return false;
    appsSt.aberto = false; pop.style.display = 'none'; if(btn){ btn.setAttribute('aria-expanded','false'); if(volta) btn.focus(); }
    return true;
  }
  function appsToggle(e){
    if(e) e.stopPropagation();
    const pop = document.getElementById('mn-apps-pop'), btn = document.getElementById('mn-apps-btn'); if(!pop || !btn) return;
    if(appsSt.aberto){ appsFechar(true); return; }
    menusFechar(); if(appsSt.tab!=='produtos' && !appsSt.opts.isViewer) linksCarregar(appsSt.tab==='hering'?'hering':'meus'); appsPopRender(); appsSt.aberto = true; pop.style.display = 'block'; appsPosicionar(); btn.setAttribute('aria-expanded','true');
    const p = pop.querySelector('a.mn-app'); if(p) p.focus({preventScroll:true});
  }
  document.addEventListener('click', e=>{ if(appsSt.aberto && e.target.closest && !e.target.closest('#mn-apps-pop') && !e.target.closest('#mn-apps-btn')) appsFechar(false); });
  document.addEventListener('keydown', e=>{ if(e.key==='Escape' && appsFechar(true)){ e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  window.addEventListener('resize', ()=>{ if(appsSt.aberto) appsPosicionar(); });
  // Monta (ou remonta) o botão no `slot` da página e carrega "quem usa o quê" (cache de 1h no aparelho; 1 leitura pequena do próprio registro).
  function appsMontar(opts){
    appsSt.opts = opts || {};
    const u = appsSt.opts.user, slot = typeof appsSt.opts.slot==='string' ? document.querySelector(appsSt.opts.slot) : appsSt.opts.slot;
    if(!slot) return;
    // outra pessoa entrou na mesma página (sair/entrar sem recarregar): os "Meus links" e a aba da anterior não podem aparecer pra ela
    const uidNovo = (u && u.uid) || ''; if(appsSt.uid && appsSt.uid!==uidNovo){ appsSt.links = {hering:null, meus:null}; appsSt.tab = 'produtos'; } appsSt.uid = uidNovo;
    let btn = document.getElementById('mn-apps-btn');
    if(!btn){
      btn = document.createElement('button'); btn.type = 'button'; btn.id = 'mn-apps-btn';
      btn.setAttribute('aria-haspopup','menu'); btn.setAttribute('aria-expanded','false'); btn.title = 'Produtos do Oceano'; btn.setAttribute('aria-label','Produtos do Oceano');
      btn.innerHTML = '<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true" fill="currentColor">'
        + [3,10,17].map(y=>[3,10,17].map(x=>'<circle cx="'+x+'" cy="'+y+'" r="1.9"/>').join('')).join('') + '</svg>';
      btn.addEventListener('click', appsToggle);
    }
    btn.className = 'mn-apps-btn ' + (appsSt.opts.btnClass || '');
    if(btn.parentNode !== slot) slot.appendChild(btn);
    if(!document.getElementById('mn-apps-pop')){
      const pop = document.createElement('div'); pop.id = 'mn-apps-pop'; pop.setAttribute('role','menu'); pop.setAttribute('aria-label','Produtos do Oceano'); pop.style.display = 'none';
      // Dentro do Oceano (a página-lobby hospeda os produtos num iframe de nome 'oceano-frame'): em vez de abrir aba nova, pede pro lobby trocar de produto.
      pop.addEventListener('click', e=>{
        const tb = e.target.closest && e.target.closest('button[data-mntab]');
        if(tb){ e.stopPropagation(); appsSt.tab = tb.dataset.mntab; if(appsSt.tab!=='produtos') linksCarregar(appsSt.tab==='hering'?'hering':'meus'); appsPopRender(); appsPosicionar(); const t2 = pop.querySelector('button[data-mntab="'+appsSt.tab+'"]'); if(t2) t2.focus({preventScroll:true}); return; }
        const a = e.target.closest && e.target.closest('a[data-app]'); if(!a || !(window.parent && window.parent!==window && window.name==='oceano-frame')) return;
        e.preventDefault(); appsFechar(false);
        try{ window.parent.postMessage(a.dataset.secao ? {oceano:'prefs', secao:a.dataset.secao} : {oceano: a.dataset.app==='oceano' ? 'lobby' : 'abrir', app:a.dataset.app}, location.origin); }catch(x){}
      });
      // imagem do link que não carrega: tenta o ícone do site; se também falhar, vira a inicial do título
      pop.addEventListener('error', e=>{
        const im = e.target; if(!im || !im.classList || !im.classList.contains('mn-lk-img')) return;
        if(im.dataset.t==='0' && im.dataset.fav){ im.dataset.t = '1'; im.src = im.dataset.fav; return; }
        const w = im.parentNode; if(w){ w.innerHTML = '<b>'+(w.dataset.ini||'?')+'</b>'; }
      }, true);
      document.body.appendChild(pop);
    }
    // quem usa o quê: cache primeiro (render imediato), depois confere no banco se o cache tem mais de 1h
    appsSt.uso = {};
    if(u && u.uid && !appsSt.opts.isViewer){
      const c = appsLsLer(u.uid); if(c) appsSt.uso = c.v;
      if(!c || (Date.now() - (c.t||0)) > 3600000){
        try{
          window._get(window._ref(window._db, 'kanban/usuarios/'+u.uid+'/apps')).then(sn=>{
            appsSt.uso = Object.assign({}, (sn && sn.exists() && sn.val() && typeof sn.val()==='object') ? sn.val() : {}, appsSt.uso); appsLsSalvar(u.uid, appsSt.uso);   // junta com o que a página acabou de marcar (a gravação pode ainda não ter chegado)
            if(appsSt.aberto) appsPopRender();
          }).catch(()=>{});
        }catch(e){}
      }
    }
    if(appsSt.aberto) appsPopRender();
  }
  // A página sabe que a pessoa USA um produto (ex.: abriu o painel, ou é PO/Organizador): grava 1 vez, no próprio registro, e atualiza o cache.
  function appsUso(app, user){
    const u = user || (appsSt.opts && appsSt.opts.user); if(!u || !u.uid || (appsSt.opts && appsSt.opts.isViewer) || window._isPainelViewer) return;
    const c = appsLsLer(u.uid), v = (c && c.v) || appsSt.uso || {};
    if(v[app]===true){ appsSt.uso = v; return; }
    v[app] = true; appsSt.uso = v; appsLsSalvar(u.uid, v);
    try{ window._update(window._ref(window._db, 'kanban/usuarios/'+u.uid+'/apps'), {[app]:true}).catch(()=>{}); }catch(e){}
    if(appsSt.aberto) appsPopRender();
  }
  (function cssApps(){
    if(document.getElementById('mn-apps-css')) return;
    const el = document.createElement('style'); el.id = 'mn-apps-css';
    el.textContent = '.mn-apps-btn{display:inline-flex;align-items:center;justify-content:center;cursor:pointer;line-height:1;}'
      + '.mn-apps-btn:not(.btn):not(.notif-btn){background:none;border:1px solid var(--glass-b,rgba(255,255,255,.15));border-radius:8px;color:var(--txt2,#bcd);padding:6px 8px;}'
      + '#mn-apps-pop{position:fixed;z-index:10050;box-sizing:border-box;background:rgba(var(--deep-rgb,3,13,26),.99);border:1px solid var(--glass-b,rgba(255,255,255,.15));border-radius:14px;box-shadow:0 16px 44px rgba(0,0,0,.55);padding:12px;max-height:80vh;overflow-y:auto;}'
      + '.mn-apps-hd{font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--txt3,#8fa);padding:0 4px 8px;}'
      + 'a.mn-oceano{display:flex;justify-content:space-between;align-items:center;text-decoration:none;border-radius:8px;margin:0 0 4px;padding:4px;}'
      + 'a.mn-oceano:hover{background:rgba(56,182,255,.1);color:var(--accent,#38b6ff);}.mn-oc-go{font-weight:600;letter-spacing:0;text-transform:none;font-size:11px;}'
      + '.mn-tabs{display:flex;gap:2px;border-bottom:1px solid var(--glass-b,rgba(255,255,255,.15));margin:0 0 10px;}'
      + '.mn-tabs button{flex:1;background:none;border:none;border-bottom:2px solid transparent;color:var(--txt2,#bcd);font-size:12px;font-weight:600;padding:7px 4px;cursor:pointer;margin-bottom:-1px;}'
      + '.mn-tabs button:hover{color:var(--txt,#e8f4ff);}.mn-tabs button[aria-selected="true"]{color:var(--accent,#38b6ff);border-bottom-color:var(--accent,#38b6ff);}'
      + '.mn-lk-lista{display:flex;flex-direction:column;gap:2px;}'
      + 'a.mn-lk{box-sizing:border-box;display:flex;align-items:center;gap:10px;padding:7px 8px;border-radius:10px;text-decoration:none;color:var(--txt,#e8f4ff);border:1px solid transparent;min-width:0;}'
      + 'a.mn-lk:hover,a.mn-lk:focus-visible{background:rgba(56,182,255,.12);border-color:rgba(56,182,255,.35);outline:none;}'
      + '.mn-lk-logo{width:34px;height:34px;border-radius:9px;overflow:hidden;flex:none;display:flex;align-items:center;justify-content:center;background:rgba(56,182,255,.14);border:1px solid var(--glass-b,rgba(255,255,255,.15));}'
      + '.mn-lk-logo img{width:100%;height:100%;object-fit:cover;display:block;}.mn-lk-logo b{font-size:14px;color:var(--accent,#38b6ff);}'
      + '.mn-lk-tx{display:flex;flex-direction:column;min-width:0;}.mn-lk-t{font-size:12.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}'
      + '.mn-lk-d{font-size:10.5px;color:var(--txt3,#8fa);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}'
      + '.mn-lk-grade{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;}'
      + '.mn-lk-grade a.mn-lk{flex-direction:column;text-align:center;gap:6px;padding:12px 4px 10px;border-radius:12px;}'
      + '.mn-lk-grade .mn-lk-logo{width:42px;height:42px;border-radius:12px;}'
      + '.mn-lk-grade .mn-lk-tx{align-items:center;gap:2px;width:100%;}'
      + '.mn-lk-grade .mn-lk-t{font-size:12px;line-height:1.25;white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;word-break:break-word;}'
      + '.mn-lk-grade .mn-lk-d{font-size:10px;line-height:1.3;white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;word-break:break-word;}'
      + '.mn-lk-vazio{font-size:12px;color:var(--txt3,#8fa);text-align:center;padding:18px 8px;line-height:1.5;}'
      + 'a.mn-lk-gerir{display:block;margin-top:8px;padding:8px;text-align:center;font-size:12px;font-weight:600;color:var(--accent,#38b6ff);text-decoration:none;border:1px dashed var(--glass-b,rgba(255,255,255,.2));border-radius:10px;}'
      + 'a.mn-lk-gerir:hover{background:rgba(56,182,255,.1);}'
      + '.mn-apps-dev{font-size:10px;color:var(--warn,#ffd166);padding:0 4px 8px;}'
      + '.mn-apps-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:6px;}'
      + '.mn-app{box-sizing:border-box;display:flex;flex-direction:column;align-items:center;text-align:center;gap:4px;padding:12px 6px 10px;border-radius:12px;text-decoration:none;color:var(--txt,#e8f4ff);border:1px solid transparent;cursor:pointer;}'
      + 'a.mn-app:hover,a.mn-app:focus-visible{background:rgba(56,182,255,.12);border-color:rgba(56,182,255,.35);outline:none;}'
      + '.mn-app-aqui{background:rgba(255,255,255,.05);border-color:var(--glass-b,rgba(255,255,255,.15));cursor:default;}'
      + '.mn-app-n{font-size:12.5px;font-weight:600;color:var(--txt,#e8f4ff);}'
      + '.mn-app-s{font-size:10px;color:var(--txt3,#8fa);}.mn-app-bf{box-shadow:inset 0 0 0 1px rgba(255,159,67,.45);}.mn-app-bf .mn-app-s{color:#ffb070;}';
    (document.head || document.documentElement).appendChild(el);
  })();


  // CSS do Sino unificado: os layouts por família vieram do Maré (kanban-dev.html, .notif-familia-item). Variáveis com reserva — cada página tem as suas.
  (function cssSino(){
    if(document.getElementById('mn-sino-css')) return;
    const el = document.createElement('style'); el.id = 'mn-sino-css';
    el.textContent = '.mn-sino-btn{position:relative;}'
      + '.mn-sino-n{position:absolute;top:-4px;right:-4px;min-width:18px;height:18px;padding:0 5px;border-radius:9px;background:var(--danger,#ef4444);color:#fff;font:700 10px/18px system-ui,sans-serif;text-align:center;pointer-events:none;}'
      + '.mn-sino-pop{position:fixed;z-index:70;display:flex;flex-direction:column;overflow:hidden;border:1px solid var(--glass-b,rgba(255,255,255,.15));border-radius:16px;background:rgb(var(--ink-rgb,3,13,26));color:var(--txt,#e8f4fd);box-shadow:var(--shadow,0 10px 34px rgba(0,0,0,.35));font:13px/1.45 var(--ff,system-ui,sans-serif);}'
      + '.mn-sino-nota{font-size:10px;color:var(--txt3,#8fa);overflow-wrap:anywhere;}'
      + '.mn-sino-pop[hidden]{display:none!important;}'
      + '.mn-sino-hd{display:flex;align-items:center;gap:8px;padding:12px 14px;border-bottom:1px solid var(--glass-b,rgba(255,255,255,.15));}'
      + '.mn-sino-hd h2{flex:1;margin:0;font:700 15px/1.2 var(--ff-d,var(--ff,system-ui,sans-serif));outline:none;}'
      + '.mn-sino-tudo{min-height:32px;padding:4px 10px;font-size:12px;border-radius:8px;cursor:pointer;color:inherit;background:transparent;border:1px solid var(--glass-b,rgba(255,255,255,.15));}'
      + '.mn-sino-lista{flex:1;overflow:auto;}'
      + '.mn-sino-vazio{margin:0;padding:28px 14px;text-align:center;color:var(--txt2,#bcd);}'
      + '.mn-sino-it{--mn-cor:var(--accent,#38b6ff);display:flex;gap:10px;align-items:flex-start;min-height:44px;padding:10px 8px 10px 11px;border-left:3px solid var(--mn-cor);border-bottom:1px solid var(--glass-b,rgba(255,255,255,.08));cursor:pointer;}'
      + '.mn-sino-it[data-familia="calendario"]{--mn-cor:var(--warn,#ffd166);}.mn-sino-it[data-familia="radar"]{--mn-cor:var(--teal,#2ecc9c);}.mn-sino-it[data-familia="sistema"]{--mn-cor:var(--txt2,#9ab);}'
      + '.mn-sino-it:hover{background:rgba(56,182,255,.08);}.mn-sino-it.mn-nao-lida{background:rgba(56,182,255,.07);}'
      + '.mn-sino-it:focus-visible{outline:2px solid var(--accent,#38b6ff);outline-offset:-2px;}'
      + '.mn-sino-ic{font-size:17px;line-height:1.3;flex-shrink:0;}.mn-sino-corpo{flex:1;min-width:0;}'
      + '.mn-sino-meta{display:flex;align-items:center;flex-wrap:wrap;gap:4px 6px;margin-bottom:4px;}'
      + '.mn-sino-fam{font-size:10px;font-weight:700;border:1px solid var(--mn-cor);border-radius:8px;padding:1px 6px;background:var(--glass,rgba(255,255,255,.04));}'
      + '.mn-sino-tipo{font-size:10px;overflow-wrap:anywhere;}'
      + '.mn-sino-tit{font-weight:600;overflow-wrap:anywhere;}.mn-nao-lida .mn-sino-tit{font-weight:800;}'
      + '.mn-sino-sub,.mn-sino-hora{font-size:12px;color:var(--txt2,#bcd);overflow-wrap:anywhere;}.mn-sino-hora{font-size:11px;margin-top:2px;}'
      + '.mn-sino-x{flex-shrink:0;min-width:32px;min-height:32px;padding:0;border:0;border-radius:8px;background:none;color:var(--txt2,#bcd);cursor:pointer;font-size:13px;opacity:.55;}'
      + '.mn-sino-x:hover,.mn-sino-x:focus-visible{opacity:1;color:var(--danger,#ef4444);}'
      + '@media (pointer:coarse){.mn-sino-x{min-width:44px;min-height:44px;opacity:1;}.mn-sino-tudo{min-height:44px;}}'
      + '@media (prefers-reduced-motion:no-preference){.mn-sino-btn.mn-sino-tem .mn-sino-n{animation:mnSinoPop .25s ease-out;}@keyframes mnSinoPop{from{transform:scale(.6)}to{transform:scale(1)}}}';
    (document.head || document.documentElement).appendChild(el);
  })();
  window.MareNotif = {semanaBF, TIPOS, FAMILIAS, aparencia, AREAS, PUSH_PADRAO, CFG, cfgLigado, sinoLigado, cfgTudo: ()=>cfg, cfgPronto: ()=>cfgPronto, start, items, unread, markOne, markAll, dismiss, clearRead, pushFeed, abrirFeed, abrirPagina, urlFeed, urlPessoal, ICONS, SO_PAINEL, PAGES, esc, viva, FEED, SEEN,
    appsMontar, appsUso, APPS, linksCacheSet, linksLista, linkUrlOk, linkImgOk, linkFavicon, rodapeHtml, rodapeRender, avisoSistema, insistente, insistenteMenu, insistenteSet, insistenteParar, insistenteTestar, insRender, insEstado: ()=>Object.assign({}, ins), sino, sinoFechar, dndSet, dndAmanha, dndMenu, dndAtivo, menusFechar, somToggle, somMudo, tocar, novas, permEstado, permClick,
    // para os testes
    _estado: ()=>st};
})();
