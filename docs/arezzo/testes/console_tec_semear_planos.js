// 🗓️ Semear planos/{squad}/{epic} a partir dos relatórios (PR 1 do semanal da Tecnologia).
// Cole no console do Radar (okr-dev.html para o dev, okr.html para o prod) LOGADO COMO GESTOR da Tecnologia, logo depois do deploy das regras.
// Para cada squad e epic, o plano vem do relatório MAIS RECENTE que o tem (ordem pelo início do período): um replanejamento do gestor vence.
// Pode rodar de novo quantas vezes quiser: só grava o que está diferente. Rode de novo antes da PR 2 e na promoção para o prod.
(async () => {
  const B = /okr-dev\.html/.test(location.pathname) ? 'kanban/tec_dev' : 'kanban/tec';
  if (!window._db || !window._currentUser) { console.error('❌ Abra no console do Radar já logado como gestor da Tecnologia.'); return; }
  const ler = p => window._get(window._ref(window._db, p)).then(s => s.val() || {});
  const ISO = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
  const [periodos, squads, planos] = await Promise.all([ler(B + '/periodos'), ler(B + '/config/squads'), ler(B + '/planos')]);
  const ordem = Object.entries(periodos).sort((a, b) => String(a[1].inicio || '').localeCompare(String(b[1].inicio || '')));   // do mais antigo ao mais novo: o mais novo vence
  const alvo = {}, origem = {};
  for (const [pid] of ordem) {
    const rel = await ler(B + '/relatorios/' + pid);
    for (const [sq, r] of Object.entries(rel)) {
      if (!squads[sq]) continue;   // a regra só aceita plano de squad que existe
      for (const [eid, e] of Object.entries((r && r.epics) || {})) {
        if (!/^e[0-9]{1,2}$/.test(eid) || !e || !ISO.test(e.planoIni || '') || !ISO.test(e.planoFim || '')) continue;
        (alvo[sq] = alvo[sq] || {})[eid] = { planoIni: e.planoIni, planoFim: e.planoFim };
        (origem[sq] = origem[sq] || {})[eid] = pid;
      }
    }
  }
  const mapa = {}, resultado = [];
  for (const [sq, eps] of Object.entries(alvo)) for (const [eid, pl] of Object.entries(eps)) {
    const atual = (planos[sq] || {})[eid], igual = !!atual && atual.planoIni === pl.planoIni && atual.planoFim === pl.planoFim;
    if (!igual) mapa['planos/' + sq + '/' + eid] = pl;
    resultado.push({ squad: sq, epic: eid, plano: pl.planoIni + ' → ' + pl.planoFim, de: origem[sq][eid], acao: igual ? 'já certo' : (atual ? 'corrigido' : 'criado') });
  }
  if (Object.keys(mapa).length) await window._update(window._ref(window._db, B), mapa);
  console.table(resultado);
  console.log('✅ ' + Object.keys(mapa).length + ' plano(s) gravado(s) em ' + B + '/planos; o resto já estava certo.');
  window._resultadoSemearPlanos = resultado; window._resultadosTeste = resultado;
})();
