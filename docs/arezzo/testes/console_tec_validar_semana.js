// 🗓️ Validar a PR 2 do semanal da Tecnologia (okr-dev v2.174) — SÓ LEITURA, não grava nada.
// Cole no console do okr-dev.html logado (de preferência como gestor), com o quadro Tecnologia aberto (?okr=tecnologia).
(async () => {
  const linhas = [];
  const t = (teste, ok, detalhe) => linhas.push({ teste, resultado: ok ? '✅' : '❌', detalhe: detalhe == null ? '' : String(detalhe) });
  if (typeof OkrTec === 'undefined' || !window._db || !window._currentUser) { console.error('❌ Abra no console do okr-dev.html já logado.'); return; }
  const B = /okr-dev\.html/.test(location.pathname) ? 'kanban/tec_dev' : 'kanban/tec';
  const ler = p => window._get(window._ref(window._db, B + '/' + p)).then(s => s.val()).catch(e => ({ __erro: e.code || e.message }));
  const S = ms => OkrTec.semanaDe(ms);

  // 1) Função da semana (quinta 12h → quinta 12h, Brasília)
  const w = S(Date.now());
  t('Semana atual: id sAAAA-MM-DD', /^s\d{4}-\d{2}-\d{2}$/.test(w.id), w.id + ' · ' + w.rotulo);
  t('Semana atual: 7 dias exatos e o agora está dentro', w.fimMs - w.inicioMs === 7 * 864e5 && Date.now() >= w.inicioMs && Date.now() < w.fimMs, new Date(w.inicioMs).toLocaleString('pt-BR') + ' → ' + new Date(w.fimMs).toLocaleString('pt-BR'));
  t('A semana termina numa quinta às 12h de Brasília', new Date(w.fimMs).getUTCDay() === 4 && new Date(w.fimMs).getUTCHours() === 15, new Date(w.fimMs).toISOString());
  t('Virada: quinta 03/12 11:59 ainda é a semana de 03/12', S(Date.parse('2026-12-03T14:59:00Z')).id === 's2026-12-03');
  t('Virada: quinta 03/12 12:00 já é a semana de 10/12', S(Date.parse('2026-12-03T15:00:00Z')).id === 's2026-12-10');
  t('Virada de ano: 31/12 12:00 → semana de 07/01/2027', S(Date.parse('2026-12-31T15:00:00Z')).id === 's2027-01-07');
  t('Semana anterior de 07/01/2027 é 31/12/2026', OkrTec.semanaAnterior('s2027-01-07') === 's2026-12-31');

  // 2) Tela: quadro na semana, sem criar período à mão
  const wrap = document.getElementById('okr-tec-wrap');
  if (!document.body.classList.contains('okr-espaco-tec') || !wrap) t('Quadro Tecnologia aberto', false, 'abra a Tecnologia (seta ao lado do título) e rode de novo para os testes de tela');
  else {
    const sel = wrap.querySelector('select[aria-label="Período"]');
    const urlPer = new URLSearchParams(location.search).get('per');
    t('Seletor de período na semana atual (sem ?per= na URL)', !sel ? false : (urlPer && urlPer !== w.id ? 'pulado' : sel.value === w.id), sel ? sel.value + ' · ' + (sel.selectedOptions[0]?.textContent || '') : 'sem seletor');
    t('Sem botão "＋ Período" (ninguém cria período à mão)', ![...wrap.querySelectorAll('button')].some(b => b.textContent.trim() === '＋ Período'));
    const pv = wrap.querySelector('.okr-tec-pravoce');
    t('⭐ Pra você mostra "aguardando atualização" na semana', !!pv && /aguardando atualização/.test(pv.textContent), pv ? pv.textContent.replace(/\s+/g, ' ').slice(0, 160) : 'sem Pra você');
  }
  const ajuda = document.getElementById('hlp-tec-inicio');
  t('Ajuda › Tecnologia fala da semana da reunião', !!ajuda && /semana da reunião/.test(ajuda.textContent));
  t('Ajuda › Gestão não manda mais criar período', !!document.getElementById('hlp-tec-gestao') && !/Criar período/.test(document.getElementById('hlp-tec-gestao').textContent));

  // 3) Banco (só leitura)
  const [periodos, squads, planos] = await Promise.all([ler('periodos'), ler('config/squads'), ler('planos')]);
  if (periodos?.__erro) t('Ler períodos', false, periodos.__erro);
  else {
    const p = (periodos || {})[w.id];
    t('Semana atual no banco', true, p ? ('existe · ' + p.status + (p.status === 'fechado' ? ' (fechada: fichas em leitura até a próxima quinta 12h)' : '')) : 'ainda não (abre na 1ª ficha — normal)');
    if (p) t('Semana do banco bate com a função (datas e tipo)', p.tipo === 'semana' && p.inicioMs === w.inicioMs && p.fimMs === w.fimMs, JSON.stringify({ tipo: p.tipo, inicio: p.inicio, fim: p.fim }));
  }
  if (planos?.__erro) t('Ler planos', false, planos.__erro);
  else {
    const n = Object.values(planos || {}).reduce((a, x) => a + Object.keys(x || {}).length, 0);
    t('Planos semeados (console_tec_semear_planos.js)', n > 0, n + ' plano(s) em ' + Object.keys(planos || {}).length + ' squad(s)' + (n ? '' : ' — rode o script de preenchimento'));
  }
  // De onde cada squad vai herdar os epics nesta semana (o mesmo critério da ficha: relatório mais recente antes da semana)
  const antes = Object.entries(periodos && !periodos.__erro ? periodos : {}).filter(([id, p]) => id !== w.id && String(p.inicio || '') < w.inicio).sort((a, b) => String(b[1].inicio).localeCompare(String(a[1].inicio))).slice(0, 26);
  for (const sq of Object.keys(squads && !squads.__erro ? squads : {})) {
    if (squads[sq]?.arquivada) continue;
    let base = null, relSq = null;
    for (const [pid] of antes) { const r = await ler('relatorios/' + pid + '/' + sq); if (r && !r.__erro && (r.epics || r.info)) { base = pid; relSq = r; break; } }
    const eps = Object.entries(relSq?.epics || {}).filter(([, e]) => !(Number(e.avanco) >= 100));
    const semPlano = eps.filter(([eid]) => !(planos || {})[sq]?.[eid]).map(([eid]) => eid);
    const obj = await ler('objetivos/' + sq + '/atual');
    t('Herança · ' + (squads[sq].nome || sq), !semPlano.length,
      (base ? eps.length + ' epic(s) de "' + (periodos[base].rotulo || base) + '"' : 'sem relatório anterior') + (semPlano.length ? ' · SEM plano guardado: ' + semPlano.join(', ') : '') + ' · objetivo: ' + (obj && !obj.__erro && obj.objetivo ? '"' + obj.objetivo.slice(0, 40) + '" até ' + (obj.prazo || '?') : 'ainda não gravado (vem do último relatório)'));
  }

  window._resultadosTeste = linhas;
  console.table(linhas);
  const f = linhas.filter(l => l.resultado === '❌').length;
  console.log(f ? '⚠️ ' + f + ' teste(s) com ❌ — veja o detalhe na tabela.' : '✅ Tudo certo. Agora abra a ficha de uma squad: a semana abre sozinha, os epics vêm prontos e o Salvar pede o prazo do objetivo.');
})();
