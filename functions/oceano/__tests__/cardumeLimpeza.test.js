// functions/oceano/__tests__/cardumeLimpeza.test.js
//
// 🐚 Limpeza da Concha (etapa 6) — contrato em docs/ideias/cardume-v0-banco.md › "Etapa 6 — contrato".
// Núcleo puro + cobertura contra database.rules.json + recriar o temático no simulador de regras + a função com banco falso.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const core = require('../cardumeLimpezaCore');
const { rodarLimpeza } = require('../cardumeLimpeza');
const { update } = require('../../rules/rulesSim');
const { filtrarNo, NOS_GLOBAIS } = require('../../backup/completo');

const RULES = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', '..', 'database.rules.json'), 'utf8'));
const DIA = core.DIA_MS;
const AGORA = Date.UTC(2026, 10, 28, 8, 30);
const velho = (d) => AGORA - d * DIA;   // ts de d dias atrás

const base = () => ({
  agora: AGORA, retencao: 90,
  canais: {
    dados: { nome: 'dados' },
    't-bf': { nome: 'BF', tipo: 'tema', dono: 'gil', acesso: 'aberto', criado: velho(300), fim: velho(120) },     // vencido há 120 > 90
    't-novo': { nome: 'Novo', tipo: 'tema', dono: 'gil', acesso: 'aberto', criado: velho(100), fim: velho(30) },   // vencido há 30: fica
    't-sem': { nome: 'Sem fim', tipo: 'tema', dono: 'gil', acesso: 'convite', criado: velho(400) },                 // sem fim: fica
  },
  velhas: {
    dados: { m1: { uid: 'ana', ts: velho(100), texto: 'velha' }, m2: { uid: 'ana', ts: velho(95), texto: 'fixada' },
      m3: { uid: 'ana', ts: velho(10), texto: 'nova' }, m4: { uid: 'ana', texto: 'sem ts' }, m5: { uid: 'ana', ts: 'x' },
      m6: { uid: 'ana', ts: velho(200), apagada: true } },
    geral: { g1: { uid: 'adm', ts: velho(91), texto: 'aviso' } },
    'eu-ana': { n1: { uid: 'ana', ts: velho(500), texto: 'nota' } },
    't-bf': { b1: { uid: 'gil', ts: velho(130), texto: 'bf' } },
  },
  fixadas: { dados: { m2: true }, 't-bf': { b1: true } },
  tags: { dados: { bf: { m1: true }, misto: { m1: true, m3: true } }, 't-bf': { bf: { b1: true } } },
  tagsUlt: { dados: { bf: velho(100), misto: velho(10) } },
  mencoes: { bru: { x1: { c: 'dados', m: 'm1', de: 'ana' }, x2: { c: 'dados', m: 'm3' }, x3: { c: 't-bf', m: 'b1' } } },
  favMsgs: { bru: { dados: { m1: 1, m3: 1 }, 't-bf': { b1: 1 } } },
  porPessoa: {
    meus: { gil: { 't-bf': true, dados: true } }, lidas: { gil: { 't-bf': 1 }, ana: { dados: 1 } }, avisos: { gil: { 't-bf': { nivel: 'todas' } } },
    vendo: {}, lidas_a: { gil: { 't-bf': { _geral: 1 } } }, avisos_a: {}, aviso_env: { gil: { 't-bf': 1 } },
    secoes: { gil: { s: { s1: { n: 'X' } }, c: { 't-bf': 's1', dados: 's1' } } },
  },
});

test('A: mensagem velha sai com reações, #tags, menções e Salvos; fixada, nova, sem ts e nota ficam', () => {
  const p = core.planejar(base());
  const k = p.caminhosMsgs;
  assert.ok('msgs/dados/m1' in k && 'reacoes/dados/m1' in k);
  assert.ok('msgs/dados/m6' in k, 'tombstone velho também sai');
  assert.ok('msgs/geral/g1' in k, '📢 Geral segue os 90 dias (decisão do Caio, 28/11)');
  for (const fica of ['msgs/dados/m2', 'msgs/dados/m3', 'msgs/dados/m4', 'msgs/dados/m5']) assert.ok(!(fica in k), 'fica: ' + fica);
  assert.ok(!Object.keys(k).some((c) => c.includes('eu-ana')), '📝 Minhas notas ficam fora da limpeza');
  assert.ok('tags/dados/bf/m1' in k && 'tags_ult/dados/bf' in k, '#tag que ficou vazia sai inteira');
  assert.ok('tags/dados/misto/m1' in k && !('tags_ult/dados/misto' in k), '#tag com outra mensagem mantém o tags_ult');
  assert.ok('mencoes/bru/x1' in k && !('mencoes/bru/x2' in k));
  assert.ok('fav_msgs/bru/dados/m1' in k && !('fav_msgs/bru/dados/m3' in k), '🔖 Salvo não segura a mensagem');
  assert.equal(p.msgs, 3);
  assert.deepEqual(p.porCanal, { dados: 2, geral: 1 });
  assert.ok(Object.keys(k).every((c) => !c.includes('t-bf')), 'o temático apagado não entra no lote A');
});

test('B: temático vencido há mais que a retenção sai inteiro, com todos os espelhos', () => {
  const p = core.planejar(base());
  assert.deepEqual(p.canaisApagados, ['t-bf']);
  const l = p.loteCanal['t-bf'];
  core.POR_CANAL.forEach((no) => assert.ok(`${no}/t-bf` in l, 'por canal: ' + no));
  for (const c of ['meus/gil/t-bf', 'lidas/gil/t-bf', 'avisos/gil/t-bf', 'lidas_a/gil/t-bf', 'aviso_env/gil/t-bf', 'fav_msgs/bru/t-bf',
    'mencoes/bru/x3', 'secoes/gil/c/t-bf']) assert.ok(c in l, 'espelho: ' + c);
  assert.ok(!('meus/gil/dados' in l) && !('secoes/gil/c/dados' in l) && !('lidas/ana/dados' in l), 'nada de outro canal');
  assert.ok(Object.keys(l).every((c) => c.includes('t-bf') || c.startsWith('mencoes/')), 'só caminhos do canal');
});

test('B: nunca apaga inteiro oficial, Geral, #oceano, nota, temático sem fim ou vencido há pouco', () => {
  const e = base();
  e.canais.geral = { nome: 'x', tipo: 'tema', fim: velho(500) };
  e.canais.oceano = { nome: 'x', tipo: 'tema', fim: velho(500) };
  e.canais['eu-ana'] = { nome: 'x', tipo: 'tema', fim: velho(500) };
  e.canais.dados.tipo = 'tema'; e.canais.dados.fim = velho(500);   // oficial forjado como tema: sem t-, não sai
  e.canais['t-str'] = { nome: 'x', tipo: 'tema', fim: String(velho(500)) };
  assert.deepEqual(core.planejar(e).canaisApagados, ['t-bf']);
});

test('C: retenção ausente, inválida ou pequena demais', () => {
  assert.equal(core.retencaoDias(undefined), 90);
  assert.equal(core.retencaoDias('abc'), 90);
  assert.equal(core.retencaoDias(-5), 90);
  assert.equal(core.retencaoDias(0), 90);
  assert.equal(core.retencaoDias(3), 30, 'erro de digitação não zera a Concha');
  assert.equal(core.retencaoDias(60.7), 60);
  assert.equal(core.retencaoDias(99999), 3650);
  const e = base(); e.retencao = 1;   // vira 30: a de 10 dias continua
  assert.ok(!('msgs/dados/m3' in core.planejar(e).caminhosMsgs));
});

test('canais lidos: os de canais/, Geral e #oceano, nunca eu-*', () => {
  assert.deepEqual(core.canaisParaLer({ dados: {}, 'eu-ana': {}, 't-x': {}, 'bad id': {} }), ['dados', 'geral', 'oceano', 't-x']);
});

test('lotes de até 400 caminhos', () => {
  const m = {}; for (let i = 0; i < 950; i++) m['msgs/dados/m' + i] = null;
  const ls = core.emLotes(m);
  assert.deepEqual(ls.map((l) => Object.keys(l).length), [400, 400, 150]);
});

test('F: todo filho de kanban/cardume nas regras está classificado no núcleo', () => {
  const nas = Object.keys(RULES.rules.kanban.cardume).filter((k) => !k.startsWith('.')).sort();
  const classes = [...core.POR_CANAL, ...core.POR_PESSOA_CANAL, ...core.ESPECIAIS, ...core.SEM_CANAL];
  assert.equal(new Set(classes).size, classes.length, 'um nó em duas classes');
  assert.deepEqual([...classes].sort(), nas, 'nó novo em kanban/cardume: classifique em cardumeLimpezaCore.js (e veja se a limpeza o leva)');
});

test('B no simulador: depois do lote, recriar o mesmo t- volta a funcionar (id com 3+ letras depois do t-, como pedem as regras)', () => {
  const mk = (uid, email) => ({ uid, token: { email, firebase: { sign_in_provider: 'google.com' } } });
  const gil = mk('gil', 'gil@ciahering.com.br');
  const tema = { nome: 'Black Friday', tipo: 'tema', dono: 'gil', acesso: 'aberto', criado: Date.now() };
  const criar = (db) => update(RULES, db, gil, { 'kanban/cardume/canais/t-bf26': tema, 'kanban/cardume/membros/t-bf26/gil': true,
    'kanban/cardume/meus/gil/t-bf26': true, 'kanban/cardume/abertos/t-bf26': { nome: 'Black Friday' } });
  const restos = { kanban: { usuarios: { gil: { role: 'membro' } }, cardume: {
    msgs: { 't-bf26': { b1: { uid: 'gil', ts: 1, texto: 'x' } } }, membros: { 't-bf26': { ana: true } }, admins: { 't-bf26': { ana: true } },
    fixadas: { 't-bf26': { b1: true } }, ultima: { 't-bf26': { ts: 1, uid: 'gil', id: 'b1' } }, meus: { ana: { 't-bf26': true } } } } };
  assert.equal(criar(JSON.parse(JSON.stringify(restos))), false, 'com restos, as regras recusam recriar');
  const plano = core.planejar({ agora: AGORA, retencao: 90, canais: { 't-bf26': { nome: 'Black Friday', tipo: 'tema', fim: velho(200) } },
    porPessoa: { meus: restos.kanban.cardume.meus } });
  const limpo = JSON.parse(JSON.stringify(restos));
  const tira = (o, p) => { const ks = p.split('/'); let c = o; for (const k of ks.slice(0, -1)) { if (!c[k]) return; c = c[k]; } delete c[ks[ks.length - 1]]; };
  Object.keys(plano.loteCanal['t-bf26']).forEach((p) => tira(limpo.kanban.cardume, p));
  assert.equal(criar(limpo), true, 'sem restos, recria');
});

test('E: backup semanal guarda a Concha sem as Minhas notas e sem os efêmeros', () => {
  const no = NOS_GLOBAIS.find((n) => n.no === 'cardume');
  assert.ok(no && no.diario === false, 'só no semanal');
  const v = {
    msgs: { dados: { m1: {} }, 'eu-ana': { n1: {} } }, fixadas: { 'eu-ana': { n1: true }, dados: {} },
    lidas: { ana: { 'eu-ana': 1, dados: 2 } }, fav_msgs: { ana: { 'eu-ana': { n1: 1 }, dados: { m1: 1 } } },
    mencoes: { ana: { x: { c: 'eu-ana', m: 'n1' }, y: { c: 'dados', m: 'm1' } } }, secoes: { ana: { s: {}, c: { 'eu-ana': 's1', dados: 's1' } } },
    notas: { ana: true }, vendo: { ana: { dados: 1 } }, aviso_env: { ana: {} }, gif_uso: { ana: {} }, config: { retencao_dias: 90 }, seguidas: { ana: { bf: 1 } },
  };
  const f = filtrarNo('cardume', v);
  assert.ok(!JSON.stringify(f).includes('eu-ana'), 'nenhum canal eu-* no backup');
  assert.deepEqual(f.msgs, { dados: { m1: {} } });
  assert.deepEqual(f.lidas, { ana: { dados: 2 } });
  assert.deepEqual(f.mencoes, { ana: { y: { c: 'dados', m: 'm1' } } });
  assert.deepEqual(f.secoes.ana.c, { dados: 's1' });
  for (const k of core.FORA_DO_BACKUP) assert.ok(!(k in f), 'fora: ' + k);
  assert.deepEqual(f.config, { retencao_dias: 90 });
  assert.deepEqual(f.seguidas, { ana: { bf: 1 } });
});

test('E: restaurar a Concha inteira é recusado (apagaria as Minhas notas, que o backup não tem)', () => {
  const { planoDeRestauracao } = require('../../backup/restaurar');
  assert.throws(() => planoDeRestauracao({ no: 'cardume', arquivo: { dados: { msgs: {} } } }), /Minhas notas/);
  assert.equal(planoDeRestauracao({ no: 'okr', arquivo: { dados: { a: 1 } } }).length, 1, 'os outros nós seguem iguais');
});

// ── a função, com banco falso ──
function bancoFalso(dados) {
  const escritas = [];
  const pega = (p) => p.split('/').filter(Boolean).reduce((o, k) => (o == null ? o : o[k]), dados);
  const snap = (v) => ({ val: () => (v === undefined ? null : v), exists: () => v != null });
  const ref = (p) => ({
    get: async () => snap(pega(p)),
    orderByChild: (campo) => ({ endAt: (fim) => ({ get: async () => {
      const o = pega(p) || {}; const r = {};
      Object.entries(o).forEach(([k, m]) => { if (m && typeof m[campo] === 'number' && m[campo] <= fim) r[k] = m; });
      return snap(Object.keys(r).length ? r : null);
    } }) }),
    update: async (mapa) => { escritas.push({ p, mapa }); },
  });
  return { ref, escritas };
}

test('D: a função só conta quando APAGAR=false e aplica (canal inteiro num update) quando liga', async () => {
  const e = base();
  const dados = { kanban: { cardume: { config: { retencao_dias: 90 }, canais: e.canais, msgs: e.velhas, fixadas: e.fixadas, tags: e.tags,
    tags_ult: e.tagsUlt, mencoes: e.mencoes, fav_msgs: e.favMsgs, ...e.porPessoa } } };
  const log = console.log; console.log = () => {};
  try {
    const db = bancoFalso(dados);
    const r = await rodarLimpeza(db, AGORA);
    assert.equal(r.apagar, false);
    assert.equal(db.escritas.length, 0, 'modo simulado não escreve nada');
    assert.equal(r.mensagens, 3);
    assert.deepEqual(r.temasApagados, ['t-bf']);
    const db2 = bancoFalso(dados);
    await rodarLimpeza(db2, AGORA, true);
    assert.ok(db2.escritas.every((w) => w.p === 'kanban/cardume/'));
    assert.ok('canais/t-bf' in db2.escritas[0].mapa && 'msgs/t-bf' in db2.escritas[0].mapa, '1º update = o temático inteiro');
    assert.ok(db2.escritas.slice(1).some((w) => 'msgs/dados/m1' in w.mapa));
    assert.ok(!db2.escritas.some((w) => Object.keys(w.mapa).some((k) => k.includes('eu-ana'))));
  } finally { console.log = log; }
});
