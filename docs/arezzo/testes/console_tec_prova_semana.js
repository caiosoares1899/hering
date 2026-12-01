// 🗓️ Prova das regras do semanal no SERVIDOR REAL (PR 1). SÓ no okr-dev.html (kanban/tec_dev), logado como GESTOR da Tecnologia,
// depois do deploy das regras e do console_tec_semear_planos.js. Confere: abrir a semana atual, recusar a 2ª abertura, epic sem plano
// recusado, epic + plano aceito, plano diferente recusado (inclusive para o gestor), e FECHA a semana de teste no fim
// (fechamento manual): até quinta 12h a semana do dev fica fechada — a próxima abre normalmente.
(async () => {
  const B = 'kanban/tec_dev', bancoDev = window._db, contaGestor = window._currentUser;
  if (!/okr-dev\.html/.test(location.pathname) || !bancoDev || !contaGestor || typeof OkrTec === 'undefined' || !OkrTec.semanaDe) { console.error('❌ Rode SÓ no okr-dev.html (dev), logado como gestor da Tecnologia.'); return; }
  const ler = async p => (await window._get(window._ref(bancoDev, p))).val();
  const resultado = [];
  const tenta = async (passo, f, deveGravar) => {
    try { await f(); resultado.push({ passo, resultado: deveGravar ? '✅ gravou' : '❌ gravou (devia recusar)' }); }
    catch (e) { resultado.push({ passo, resultado: deveGravar ? '❌ recusou: ' + (e.code || e.message) : '✅ recusou' }); }
  };
  const sem = OkrTec.semanaDe(Date.now());
  const uso = (await ler(B + '/uso')) || {}, cadSquads = (await ler(B + '/config/squads')) || {};
  const SQ = Object.keys(uso).find(sq => uso[sq] === true && cadSquads[sq]);
  if (!SQ) { console.error('❌ Nenhuma squad com relatório (uso) no dev: salve um relatório antes, para não tornar uma squad nova impossível de excluir.'); return; }
  const doc = { rotulo: sem.rotulo, inicio: sem.inicio, fim: sem.fim, inicioMs: sem.inicioMs, fimMs: sem.fimMs, status: 'aberto', tipo: 'semana', criadoPor: contaGestor.uid, criadoEm: Date.now() };
  const atual = await ler(B + '/periodos/' + sem.id);
  if (!atual) await tenta('abrir a semana ' + sem.id, () => window._set(window._ref(bancoDev, B + '/periodos/' + sem.id), doc), true);
  else resultado.push({ passo: 'abrir a semana ' + sem.id, resultado: 'ℹ️ já existia (' + atual.status + ')' });
  await tenta('abrir a mesma semana de novo', () => window._set(window._ref(bancoDev, B + '/periodos/' + sem.id), { ...doc, criadoEm: Date.now() }), false);
  const aberta = (await ler(B + '/periodos/' + sem.id))?.status === 'aberto';
  if (aberta) {
    await tenta('pegar a trava de ' + SQ, () => window._set(window._ref(bancoDev, B + '/travas/' + sem.id + '/' + SQ), { uid: contaGestor.uid, who: 'prova', sid: 'provaconsole', ts: window._serverTs() }), true);
    const ep = { nome: 'Prova do semanal', avanco: 0, planoIni: sem.inicio, planoFim: sem.fim, ini: sem.inicio, fim: sem.fim, farol: 'ok' };
    const E = 'relatorios/' + sem.id + '/' + SQ + '/epics/e99', PL = 'planos/' + SQ + '/e99';
    await tenta('epic sem plano gravado', () => window._update(window._ref(bancoDev, B), { [E]: ep, ['uso/' + SQ]: true }), false);
    await tenta('epic + plano no mesmo Salvar', () => window._update(window._ref(bancoDev, B), { [E]: ep, [PL]: { planoIni: ep.planoIni, planoFim: ep.planoFim }, ['uso/' + SQ]: true }), true);
    await tenta('epic com plano diferente do gravado (vale até para o gestor)', () => window._update(window._ref(bancoDev, B), { [E]: { ...ep, planoFim: '2099-12-31' }, ['uso/' + SQ]: true }), false);
    await tenta('limpar o epic e o plano de teste', () => window._update(window._ref(bancoDev, B), { [E]: null, [PL]: null }), true);
    await window._remove(window._ref(bancoDev, B + '/travas/' + sem.id + '/' + SQ)).catch(() => {});
    const p = await ler(B + '/periodos/' + sem.id);
    await tenta('fechar a semana de teste (fechamento manual)', () => window._set(window._ref(bancoDev, B + '/periodos/' + sem.id), { ...p, status: 'fechado', fechadoPor: contaGestor.uid, fechadoEm: Date.now() }), true);
  } else resultado.push({ passo: 'semana já fechada', resultado: 'ℹ️ rode de novo depois da quinta 12h, quando a próxima semana puder ser aberta' });
  window._resultadosTeste = resultado; console.table(resultado);
})();
