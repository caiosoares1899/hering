// functions/rules/__tests__/tecRules.test.js
//
// 🛰️ Acompanhamento de entregas de Tecnologia no Radar — fase 2 (docs/ideias/radar-follow-up-tecnologia.md, 30/11/2026).
// Decisões do Caio: os RESPONSÁVEIS de cada squad editam a própria squad; os GESTORES (Caio e Rafael — lista config/gestores, com o
// e-mail do Caio como semente) cuidam da configuração, dos períodos e editam todas; LEITURA só para quem está em config/acesso
// (Tecnologia + diretoria) e gestores; QUALQUER ADM fecha o período (e só isso: não lê relatório). Fechado é final.
// O mesmo bloco vale para `tec` (prod) e `tec_dev` (páginas -dev): os testes rodam nos dois. Gerado por scripts/gera_regras_tec.py.
// 🔒 Trava da ficha + exclusão de squad (01/12/2026, docs/ideias/radar-tecnologia-exclusao-e-trava.md): no tec_dev gravar relatório
// EXIGE a trava viva (travas/{per}/{sq}) e o marcador uso/{sq}; no tec ligou em 01/12/2026, junto com a promoção do okr.html v2.170.
// TEC_RULES=<arquivo> roda contra outra versão das regras (sabotagem manual: cada trava tem de derrubar pelo menos um caso).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { check, validate, update } = require('../rulesSim');

const RULES = JSON.parse(fs.readFileSync(process.env.TEC_RULES || path.join(__dirname, '..', '..', '..', 'database.rules.json'), 'utf8'));
const mk = (uid, email, prov) => ({ uid, token: { email, firebase: { sign_in_provider: prov || 'google.com' } } });
const A = {
  caio: mk('caio', 'caio.soares@ciahering.com.br'),       // semente: gestor pelo e-mail, sem estar na lista
  rafa: mk('rafa', 'rafael@ciahering.com.br'),            // gestor pela lista (e ADM)
  pri: mk('pri', 'pri@ciahering.com.br'),                 // responsável do RetailSync
  dani: mk('dani', 'dani@ciahering.com.br'),              // responsável do B2B
  dir: mk('dir', 'diretora@ciahering.com.br'),            // só leitura (diretoria)
  adm: mk('adm', 'aline@ciahering.com.br'),               // ADM do Oceano, fora da lista de gestores
  ze: mk('ze', 'ze@ciahering.com.br'),                    // conta Hering comum
  fora: mk('out', 'qualquer@gmail.com'),
  senha: mk('pri', 'pri@ciahering.com.br', 'password'),   // mesmo uid da Pri sem Google
};
const epic = o => Object.assign({ nome: 'Migração Soma', avanco: 20, planoIni: '2027-01-25', planoFim: '2027-02-26', ini: '2027-02-01', fim: '2027-03-19', farol: 'watch' }, o || {});
const per = o => Object.assign({ rotulo: 'jan/2027', inicio: '2027-01-05', fim: '2027-01-16', status: 'aberto', criadoPor: 'caio', criadoEm: 1 }, o || {});
const base = no => ({ kanban: {
  usuarios: { rafa: { role: 'adm' }, adm: { role: 'adm' }, pri: { role: 'membro' }, dani: { role: 'membro' }, dir: { role: 'membro' }, ze: { role: 'membro' } },
  [no]: {
    config: {
      gestores: { rafa: true },
      acesso: { pri: true, dani: true, dir: true },
      editores: { retailsync: { pri: true }, b2b: { dani: true } },
      squads: { retailsync: { nome: 'RetailSync', area: 'RetailSync' }, b2b: { nome: 'Portal B2B', area: 'Varejo Físico, B2B e Digital' } },
    },
    periodos: {
      p1: per({ rotulo: 'dez/2026', inicio: '2026-12-01', fim: '2026-12-15', status: 'fechado', fechadoPor: 'adm', fechadoEm: 2 }),
      p2: per({ anterior: 'p1' }),
    },
    relatorios: {
      p1: { retailsync: { info: { farol: 'ok', tipo: 'Grow' }, epics: { e1: epic({ planoFim: '2027-02-20' }) } } },
      p2: { retailsync: { info: { farol: 'watch', tipo: 'Grow' }, epics: { e1: epic({ planoFim: '2027-02-20' }), e2: epic({ nome: 'Testes Mono', planoIni: '2027-01-11', planoFim: '2027-02-05', ini: '2027-01-11', fim: '2027-02-05', farol: 'ok' }) } } },
    },
  },
} });

const EXIGE = { tec: true, tec_dev: true };   // tec ligado em 01/12/2026 com a promoção do okr.html v2.170
for (const no of ['tec', 'tec_dev']) {
  const B = `kanban/${no}`;
  let DB;
  const reset = () => { DB = base(no); };
  const le = (p, a) => check(RULES, DB, 'read', `${B}/${p}`, a);
  // No modo com trava, quem grava relatório nos casos gerais "segura a trava" daquela ficha e a squad já tem o marcador de uso
  // (é o que o Radar faz ao abrir a ficha e ao salvar). Os casos da trava em si ficam no teste próprio, abaixo.
  const segura = (a, ...ps) => { if (!EXIGE[no]) return; for (const p of ps) { const m = /^relatorios\/([^/]+)\/([^/]+)/.exec(p); if (!m) continue;
    const t = DB.kanban[no]; ((t.travas = t.travas || {})[m[1]] = t.travas[m[1]] || {})[m[2]] = { uid: a.uid, who: 'x', sid: 'aba0001', ts: Date.now() }; (t.uso = t.uso || {})[m[2]] = true; } };
  const grava = (p, a, v) => { segura(a, p); return check(RULES, DB, 'write', `${B}/${p}`, a, v) && validate(RULES, DB, `${B}/${p}`, a, v); };
  const up = (a, mapa) => { segura(a, ...Object.keys(mapa)); return update(RULES, DB, a, Object.fromEntries(Object.entries(mapa).map(([k, v]) => [`${B}/${k}`, v]))); };

  test(`[${no}] leitura: gestores, responsáveis e diretoria leem; ADM só os períodos; conta comum e de fora, nada`, () => {
    reset();
    for (const a of ['caio', 'rafa', 'pri', 'dani', 'dir']) for (const p of ['config', 'periodos', 'relatorios', 'relatorios/p2/retailsync']) assert.equal(le(p, A[a]), true, `${a} lê ${p}`);
    assert.equal(le('periodos', A.adm), true, 'ADM lê os períodos (precisa para fechar)');
    for (const p of ['config', 'relatorios', 'relatorios/p2/retailsync']) assert.equal(le(p, A.adm), false, `ADM fora da lista NÃO lê ${p}`);
    for (const a of ['ze', 'fora', 'senha']) for (const p of ['config', 'periodos', 'relatorios']) assert.equal(le(p, A[a]), false, `${a} não lê ${p}`);
    assert.equal(le('', A.caio), false, 'ninguém lê o nó inteiro de uma vez (leitura por filho)');
  });

  test(`[${no}] edição: responsável só na própria squad; gestor em todas; ADM e comum, não`, () => {
    reset();
    assert.equal(up(A.pri, { 'relatorios/p2/retailsync/info/farol': 'risk', 'relatorios/p2/retailsync/info/atualizadoPor': 'pri', 'relatorios/p2/retailsync/info/atualizadoEm': Date.now() }), true, 'Pri no RetailSync');
    assert.equal(grava('relatorios/p2/b2b/info/farol', A.pri, 'risk'), false, 'Pri NÃO edita o B2B');
    assert.equal(grava('relatorios/p2/b2b/info', A.dani, { farol: 'risk', tipo: 'Grow', atualizadoPor: 'dani', atualizadoEm: Date.now() }), true, 'Dani cria/edita o B2B');
    assert.equal(grava('relatorios/p2/b2b/info', A.dani, { tipo: 'Grow' }), false, 'info sem farol');
    assert.equal(grava('relatorios/p2/b2b/info', A.rafa, { farol: 'ok', tipo: 'Run' }), true, 'gestor (lista) edita qualquer squad');
    assert.equal(grava('relatorios/p2/b2b/info', A.caio, { farol: 'ok', tipo: 'Run' }), true, 'gestor (semente pelo e-mail)');
    assert.equal(grava('relatorios/p2/b2b/info/farol', A.adm, 'ok'), false, 'ADM fora da lista NÃO edita relatório');
    assert.equal(grava('relatorios/p2/b2b/info/farol', A.dir, 'ok'), false, 'diretoria só lê');
    assert.equal(grava('relatorios/p2/b2b/info/farol', A.ze, 'ok'), false);
    assert.equal(grava('relatorios/p2/retailsync/info/farol', A.senha, 'ok'), false, 'uid da Pri sem login Google');
    assert.equal(grava('relatorios/p2/fantasma/info/farol', A.rafa, 'ok'), false, 'squad que não existe na config');
    assert.equal(grava('relatorios/p2/retailsync/info/atualizadoPor', A.pri, 'outra'), false, 'atualizadoPor é sempre quem grava');
    delete DB.kanban[no].config.acesso.pri;
    assert.equal(grava('relatorios/p2/retailsync/info/farol', A.pri, 'ok'), false, 'tirar o acesso de leitura tira também a edição (acesso é a chave-mestra)');
  });

  test(`[${no}] o relatório inteiro não se troca de uma vez (só campo a campo) e não aceita campo estranho`, () => {
    reset();
    assert.equal(check(RULES, DB, 'write', `${B}/relatorios/p2/retailsync`, A.pri, { farol: 'ok' }), false, 'set no relatório inteiro (apagaria os epics)');
    assert.equal(check(RULES, DB, 'write', `${B}/relatorios/p2/retailsync`, A.pri, null), false, 'apagar o relatório');
    assert.equal(up(A.pri, { 'relatorios/p2/retailsync/xss': '<b>' }), false, 'campo fora do modelo (no relatório)');
    assert.equal(up(A.pri, { 'relatorios/p2/retailsync/info/xss': '<b>' }), false, 'campo fora do modelo (em info)');
    assert.equal(grava('relatorios/p2/retailsync/info/farol', A.pri, 'verde'), false, 'farol fora da lista');
    assert.equal(grava('relatorios/p2/retailsync/info/farol', A.pri, 'block'), true, 'farol Impedido (block, 30/11/2026)');
    assert.equal(grava('relatorios/p2/retailsync/epics/e2/farol', A.pri, 'block'), true, 'epic Impedido');
    assert.equal(grava('relatorios/p2/retailsync/info/decisao', A.pri, 'x'.repeat(201)), false, 'texto longo demais');
    assert.equal(grava('relatorios/p2/retailsync/info/custo', A.pri, { usado: 64, avanco: 55 }), true, 'métrica estruturada');
    assert.equal(grava('relatorios/p2/retailsync/info/custo', A.pri, { usado: 64, avanco: 55, anterior: 70 }), false, '"anterior" não se digita (é calculado do período anterior)');
    assert.equal(grava('relatorios/p2/retailsync/info/entrega', A.pri, { previsib: 120, leadTime: 6 }), false, '% acima de 100');
    assert.equal(grava('relatorios/p2/retailsync/info/riscos', A.pri, { 0: 'Backup depende de outro time' }), true);
    assert.equal(grava('relatorios/p2/retailsync/info/riscos', A.pri, { 100: 'demais' }), false, 'lista com mais de 100 itens');
  });

  test(`[${no}] epics: responsável cria e atualiza, mas não apaga; plano original travado`, () => {
    reset();
    const E = 'relatorios/p2/retailsync/epics';
    assert.equal(grava(`${E}/e3`, A.pri, epic({ nome: 'POC .NET', planoIni: '2027-01-04', planoFim: '2027-01-29', ini: '2027-01-04', fim: '2027-01-29' })), true, 'cria epic novo (sem anterior): define o plano');
    assert.equal(grava(`${E}/e2/fim`, A.pri, '2027-02-12'), true, 'atualiza a previsão atual');
    assert.equal(grava(`${E}/e2/avanco`, A.pri, 90), true);
    segura(A.pri, E); assert.equal(check(RULES, DB, 'write', `${B}/${E}/e2`, A.pri, null), false, 'responsável NÃO apaga epic (apagar e recriar reescreveria o plano)');
    segura(A.rafa, E); assert.equal(check(RULES, DB, 'write', `${B}/${E}/e2`, A.rafa, null), true, 'gestor apaga');
    assert.equal(grava(`${E}/e2/planoFim`, A.pri, '2027-03-31'), false, 'plano do epic sem anterior é imutável depois de criado');
    assert.equal(up(A.pri, { [`${E}/e2/planoFim`]: null }), false, 'nem apagando só o planoFim');
    assert.equal(grava(`${E}/e2`, A.pri, epic({ nome: 'Testes Mono', planoIni: '2027-01-11', planoFim: '2027-03-31', ini: '2027-01-11', fim: '2027-02-05', farol: 'ok' })), false, 'nem regravando o epic inteiro com outro plano');
    assert.equal(grava(`${E}/e1/planoFim`, A.pri, '2027-02-26'), false, 'epic que existe no período anterior: o plano tem de ser o de lá (20/02)');
    assert.equal(grava(`${E}/e1/planoFim`, A.pri, '2027-02-20'), true, 'igual ao anterior passa');
    assert.equal(grava(`${E}/e1/planoFim`, A.rafa, '2027-03-05'), true, 'gestor replaneja');
    assert.equal(grava(`${E}/x1`, A.pri, epic()), false, 'id de epic fora do formato');
    assert.equal(grava(`${E}/e4`, A.pri, Object.assign(epic(), { dono: 'x' })), false, 'campo estranho no epic');
  });

  test(`[${no}] períodos: gestor cria e edita aberto; qualquer ADM (ou gestor) fecha; fechado é final`, () => {
    reset();
    assert.equal(grava('periodos/p3', A.rafa, per({ rotulo: 'fev/2027', inicio: '2027-02-01', fim: '2027-02-14', anterior: 'p2' })), false, 'anterior tem de estar fechado');
    assert.equal(grava('periodos/p3', A.rafa, per({ rotulo: 'fev/2027', inicio: '2027-02-01', fim: '2027-02-14', anterior: 'p1' })), true, 'gestor cria aberto');
    assert.equal(grava('periodos/p3', A.pri, per()), false, 'responsável não cria período');
    assert.equal(grava('periodos/p3', A.adm, per()), false, 'ADM não cria período');
    assert.equal(grava('periodos/p3', A.rafa, per({ inicio: '27/01/2027' })), false, 'data fora do formato ISO');
    assert.equal(grava('periodos/p3', A.rafa, per({ status: 'fechado', fechadoPor: 'rafa', fechadoEm: 1 })), false, 'não se cria já fechado');
    assert.equal(grava('periodos/p2/inicio', A.rafa, '2027-01-06'), true, 'gestor ajusta datas do aberto');
    assert.equal(check(RULES, DB, 'write', `${B}/periodos/p2`, A.caio, null), false, 'período aberto também não se apaga (deixaria relatório órfão)');
    const fecha = (a, extra) => grava('periodos/p2', a, Object.assign(per({ anterior: 'p1', status: 'fechado', fechadoPor: a.uid, fechadoEm: Date.now() }), extra || {}));
    assert.equal(fecha(A.pri), false, 'responsável não fecha');
    assert.equal(fecha(A.ze), false);
    assert.equal(fecha(A.adm, { fim: '2027-01-31' }), false, 'fechar sem mexer nas datas');
    assert.equal(grava('periodos/p2', A.adm, per({ anterior: 'p1', status: 'fechado', fechadoPor: 'outro', fechadoEm: Date.now() })), false, 'fechadoPor é quem fecha');
    assert.equal(fecha(A.adm), true, 'qualquer ADM fecha');
    DB.kanban[no].periodos.p2 = per({ anterior: 'p1', status: 'fechado', fechadoPor: 'adm', fechadoEm: 3 });
    assert.equal(grava('relatorios/p2/retailsync/info/farol', A.pri, 'ok'), false, 'fechado: responsável não edita');
    assert.equal(grava('relatorios/p2/retailsync/info/farol', A.caio, 'ok'), false, 'fechado: nem gestor');
    segura(A.rafa, 'relatorios/p2/retailsync'); assert.equal(check(RULES, DB, 'write', `${B}/relatorios/p2/retailsync/epics/e2`, A.rafa, null), false, 'fechado: gestor não apaga epic');
    assert.equal(grava('periodos/p2', A.caio, per({ anterior: 'p1' })), false, 'fechado não reabre');
    assert.equal(grava('periodos/p2/status', A.adm, 'aberto'), false, 'nem pelo campo');
    assert.equal(check(RULES, DB, 'write', `${B}/periodos/p2`, A.caio, null), false, 'fechado não se apaga (e recriar como aberto)');
  });

  test(`[${no}] reunião de Tecnologia: sala, anotações e agenda próprias, só para quem tem acesso (sem ramo de ADM)`, () => {
    reset();
    const nota = (autor, t) => ({ texto: t || 'Decidir a data do Mono', autorUid: autor, ts: '2027-01-10T10:00:00.000Z' });
    for (const a of ['caio', 'rafa', 'pri', 'dir']) { assert.equal(le('apresentacao_live', A[a]), true, `${a} lê a sala`); assert.equal(le('reuniao_notas', A[a]), true); assert.equal(le('reuniao_agenda', A[a]), true); }
    for (const a of ['adm', 'ze', 'fora']) for (const p of ['apresentacao_live', 'reuniao_notas', 'reuniao_agenda']) assert.equal(le(p, A[a]), false, `${a} não lê ${p}`);
    assert.equal(grava('apresentacao_live', A.dir, { ativa: true, apresentador: 'dir' }), true, 'quem tem acesso apresenta');
    assert.equal(grava('apresentacao_live', A.adm, { ativa: true, apresentador: 'adm' }), false, 'ADM fora da lista não entra na sala');
    assert.equal(grava('apresentacao_live/laser', A.ze, { on: true }), false);
    const N = 'reuniao_notas/2027-01-10/nota_1';
    assert.equal(grava(N, A.pri, nota('pri')), true, 'cria a própria anotação');
    assert.equal(grava(N, A.pri, nota('dir')), false, 'não assina em nome de outra pessoa');
    assert.equal(grava(N, A.adm, nota('adm')), false, 'ADM fora da lista não anota');
    assert.equal(grava(N, A.pri, Object.assign(nota('pri'), { extra: 1 })), false, 'campo estranho');
    DB.kanban[no].reuniao_notas = { '2027-01-10': { nota_1: nota('pri') } };
    assert.equal(grava(N, A.pri, nota('pri', 'corrigida')), true, 'autor edita');
    assert.equal(grava(N, A.dir, nota('dir', 'tomada')), false, 'outra pessoa não reescreve');
    assert.equal(check(RULES, DB, 'write', `${B}/${N}`, A.dir, null), false, 'outra pessoa não apaga');
    assert.equal(grava(N, A.rafa, nota('pri', 'mexida')), false, 'gestor não reescreve a anotação dos outros');
    assert.equal(grava(N, A.rafa, nota('rafa', 'tomada')), false, 'nem tomando a autoria para si');
    assert.equal(check(RULES, DB, 'write', `${B}/${N}`, A.rafa, null), true, 'gestor apaga');
    assert.equal(check(RULES, DB, 'write', `${B}/${N}`, A.pri, null), true, 'autor apaga');
    assert.equal(grava('reuniao_agenda/2027-01-10', A.rafa, { inicio: '09:00', fim: '10:00', ts: 'x' }), true, 'gestor configura o horário');
    assert.equal(grava('reuniao_agenda/2027-01-10', A.pri, { inicio: '09:00', fim: '10:00' }), false, 'responsável não configura');
    assert.equal(grava('reuniao_agenda/2027-01-10', A.adm, { inicio: '09:00', fim: '10:00' }), false, 'ADM não configura');
    assert.equal(grava('reuniao_agenda/2027-01-10', A.rafa, { inicio: '9h', fim: '10:00' }), false, 'hora fora do formato');
  });

  test(`[${no}] configuração: só gestor; responsável precisa ter acesso de leitura`, () => {
    reset();
    assert.equal(grava('config/acesso/novo', A.rafa, true), true);
    assert.equal(grava('config/acesso/novo', A.adm, true), false, 'ADM não se põe na lista de leitura');
    assert.equal(grava('config/acesso/pri', A.pri, true), false);
    assert.equal(grava('config/gestores/adm', A.adm, true), false, 'ADM não se faz gestor');
    assert.equal(grava('config/gestores/novo', A.caio, true), true, 'gestor adiciona gestor');
    assert.equal(grava('config/editores/b2b/ze', A.rafa, true), false, 'responsável sem acesso de leitura não entra');
    assert.equal(up(A.rafa, { 'config/acesso/ze': true, 'config/editores/b2b/ze': true }), true, 'com acesso no mesmo update, entra');
    assert.equal(grava('config/editores/fantasma/pri', A.rafa, true), false, 'squad que não existe');
    assert.equal(grava('config/squads/dados', A.rafa, { nome: 'Dados e IA', area: 'Dados' }), true);
    assert.equal(grava('config/squads/dados', A.rafa, { nome: 'Dados e IA', area: 'Dados', cor: 'x' }), false, 'campo estranho');
    assert.equal(grava('config/squads/Dados X', A.rafa, { nome: 'x', area: 'y' }), false, 'id fora do formato');
    assert.equal(grava('config/qualquer', A.rafa, { a: 1 }), false, 'nó fora do modelo');
  });
  test(`[${no}] 🔒 trava da ficha: pega livre, a própria ou vencida; não toma a viva de outra pessoa; só a dona solta`, (t) => {
    // ts === now (relógio do servidor): um relógio só para o caso inteiro, senão check e validate leem milissegundos diferentes
    const t0 = Date.now(), real = Date.now; Date.now = () => t0; t.after(() => { Date.now = real; });
    reset();
    const T = 'travas/p2/retailsync', trava = (a, extra) => Object.assign({ uid: a.uid, who: 'Pessoa', sid: 'aba0001', ts: Date.now() }, extra || {});
    assert.equal(grava(T, A.pri, trava(A.pri)), true, 'responsável pega a trava livre da própria squad');
    assert.equal(grava('travas/p2/b2b', A.pri, trava(A.pri)), false, 'não pega trava de squad que não edita');
    assert.equal(grava(T, A.dir, trava(A.dir)), false, 'diretoria (só leitura) não pega trava');
    assert.equal(grava(T, A.pri, trava(A.dani)), false, 'uid da trava é sempre quem grava');
    assert.equal(grava(T, A.pri, trava(A.pri, { ts: Date.now() - 120000 })), false, 'ts é o relógio do servidor (nada de relógio do notebook)');
    assert.equal(grava(T, A.pri, trava(A.pri, { extra: 1 })), false, 'campo estranho');
    DB.kanban[no].travas = { p2: { retailsync: trava(A.pri) } };
    assert.equal(grava(T, A.rafa, trava(A.rafa)), false, 'gestor também NÃO toma a trava viva de outra pessoa');
    assert.equal(grava(T, A.pri, trava(A.pri, { sid: 'outraaba' })), true, 'a dona renova (mesma conta, inclusive de outra aba: o servidor só vê o uid)');
    assert.equal(check(RULES, DB, 'write', `${B}/${T}`, A.rafa, null), false, 'só a dona solta a trava viva');
    assert.equal(check(RULES, DB, 'write', `${B}/${T}`, A.pri, null), true, 'a dona solta');
    DB.kanban[no].travas.p2.retailsync.ts = Date.now() - 301000;
    assert.equal(grava(T, A.rafa, trava(A.rafa)), true, 'trava vencida (5 min sem renovar): outra pessoa assume');
    assert.equal(check(RULES, DB, 'write', `${B}/${T}`, A.rafa, null), true, 'trava vencida: qualquer editor limpa');
    DB.kanban[no].periodos.p2 = per({ anterior: 'p1', status: 'fechado', fechadoPor: 'adm', fechadoEm: 3 });
    assert.equal(grava(T, A.pri, trava(A.pri)), false, 'período fechado: ninguém pega trava');
  });

  test(`[${no}] 🔒 salvar com e sem trava (${EXIGE[no] ? 'exigida: tec_dev' : 'ainda não exigida: tec até a promoção'})`, () => {
    reset();
    const P = 'relatorios/p2/retailsync/info', mapa = { [`${P}/farol`]: 'risk', [`${P}/atualizadoPor`]: 'pri', [`${P}/atualizadoEm`]: Date.now(), 'uso/retailsync': true };
    const salva = (a, m) => update(RULES, DB, a, Object.fromEntries(Object.entries(m).map(([k, v]) => [`${B}/${k}`, v])));
    assert.equal(salva(A.pri, mapa), !EXIGE[no], 'sem trava');
    DB.kanban[no].travas = { p2: { retailsync: { uid: 'dani', who: 'Dani', sid: 'aba0002', ts: Date.now() } } };
    assert.equal(salva(A.pri, mapa), !EXIGE[no], 'com a trava de outra pessoa');
    DB.kanban[no].travas.p2.retailsync = { uid: 'pri', who: 'Pri', sid: 'aba0001', ts: Date.now() - 301000 };
    assert.equal(salva(A.pri, mapa), !EXIGE[no], 'com a própria trava vencida (o Radar renova antes de salvar)');
    DB.kanban[no].travas.p2.retailsync.ts = Date.now();
    const semUso = Object.assign({}, mapa); delete semUso['uso/retailsync'];
    assert.equal(salva(A.pri, semUso), !EXIGE[no], 'sem o marcador de uso no mesmo Salvar');
    assert.equal(salva(A.pri, mapa), true, 'trava viva + uso: grava');
    assert.equal(salva(A.dir, { 'uso/retailsync': true }), false, 'quem só lê não grava o marcador');
    assert.equal(salva(A.pri, { 'uso/retailsync': null }), false, 'o marcador de uso nunca se apaga');
  });

  test(`[${no}] 🗑️ excluir squad: só gestor, só sem relatório (uso), atômico com os responsáveis; corrida com o 1º Salvar`, () => {
    reset();
    const exclui = a => update(RULES, DB, a, { [`${B}/config/squads/b2b`]: null, [`${B}/config/editores/b2b/dani`]: null });
    assert.equal(exclui(A.pri), false, 'responsável não exclui squad');
    assert.equal(exclui(A.adm), false, 'ADM fora da lista não exclui');
    assert.equal(update(RULES, DB, A.rafa, { [`${B}/config/squads/b2b`]: null, [`${B}/config/editores/b2b`]: null }), false, 'responsáveis saem um a um (não há escrita no nó da squad inteira)');
    DB.kanban[no].uso = { retailsync: true };
    assert.equal(update(RULES, DB, A.rafa, { [`${B}/config/squads/retailsync`]: null, [`${B}/config/editores/retailsync/pri`]: null }), false, 'squad com relatório (uso) não se exclui: arquiva');
    assert.equal(grava('config/squads/retailsync', A.rafa, { nome: 'RetailSync', area: 'RetailSync', ativo: false }), true, 'arquivar continua valendo');
    assert.equal(exclui(A.rafa), true, 'gestor exclui squad sem relatório, com os responsáveis no mesmo update');
    // corrida 1: o Salvar chega primeiro → a exclusão depois é recusada
    reset(); DB.kanban[no].travas = { p2: { b2b: { uid: 'dani', who: 'Dani', sid: 'aba0002', ts: Date.now() } } };
    const salvaDani = () => update(RULES, DB, A.dani, { [`${B}/relatorios/p2/b2b/info`]: { farol: 'ok', tipo: 'Run', atualizadoPor: 'dani', atualizadoEm: Date.now() }, [`${B}/uso/b2b`]: true });
    assert.equal(salvaDani(), true);
    DB.kanban[no].relatorios.p2.b2b = { info: { farol: 'ok', tipo: 'Run' } }; DB.kanban[no].uso = Object.assign(DB.kanban[no].uso || {}, { b2b: true });
    assert.equal(exclui(A.rafa), false, 'depois do 1º Salvar aceito, a exclusão é recusada (relatório nunca fica órfão)');
    // corrida 2: a exclusão chega primeiro → o Salvar atrasado é recusado
    reset(); DB.kanban[no].travas = { p2: { b2b: { uid: 'dani', who: 'Dani', sid: 'aba0002', ts: Date.now() } } };
    assert.equal(exclui(A.rafa), true);
    delete DB.kanban[no].config.squads.b2b; delete DB.kanban[no].config.editores.b2b;
    assert.equal(salvaDani(), false, 'squad excluída: o Salvar atrasado é recusado');
  });
  test(`[${no}] 🗓️ semana da reunião: quem tem acesso abre (criação única, 7 dias, perto de agora, sem anterior); gestor/ADM fecham à mão`, (t) => {
    const t0 = Date.now(), real = Date.now; Date.now = () => t0; t.after(() => { Date.now = real; });
    reset();
    const ini = t0 - 2 * 86400000, sem = o => Object.assign({ rotulo: 'Semana da reunião de 03/12', inicio: '2026-11-26', fim: '2026-12-03', inicioMs: ini, fimMs: ini + 604800000, status: 'aberto', tipo: 'semana', criadoPor: 'pri', criadoEm: t0 }, o || {});
    const cria = (a, id, v) => grava('periodos/' + id, a, v);
    assert.equal(cria(A.pri, 's2026-12-03', sem()), true, 'responsável abre a semana');
    assert.equal(cria(A.dir, 's2026-12-03', sem({ criadoPor: 'dir' })), true, 'diretoria (acesso) também abre — o 1º a chegar');
    assert.equal(cria(A.ze, 's2026-12-03', sem({ criadoPor: 'ze' })), false, 'sem acesso, não');
    assert.equal(cria(A.adm, 's2026-12-03', sem({ criadoPor: 'adm' })), false, 'ADM fora da lista, não');
    assert.equal(cria(A.pri, 'p3', sem()), false, 'id fora do formato de semana: só o gestor cria');
    assert.equal(cria(A.pri, 's2026-12-03', sem({ criadoPor: 'dani' })), false, 'criadoPor é quem cria');
    assert.equal(cria(A.pri, 's2026-12-03', sem({ fimMs: ini + 6 * 86400000 })), false, 'semana tem 7 dias exatos');
    assert.equal(cria(A.pri, 's2026-12-03', sem({ inicioMs: t0 - 20 * 86400000, fimMs: t0 - 13 * 86400000 })), false, 'semana muito no passado');
    assert.equal(cria(A.pri, 's2026-12-03', sem({ inicioMs: t0 + 3 * 86400000, fimMs: t0 + 10 * 86400000 })), false, 'semana no futuro');
    assert.equal(cria(A.pri, 's2026-12-03', sem({ anterior: 'p1' })), false, 'semana não tem anterior (a anterior é derivada pelo id)');
    assert.equal(cria(A.pri, 's2026-12-03', sem({ status: 'fechado', fechadoPor: 'pri', fechadoEm: t0 })), false, 'nasce aberta');
    DB.kanban[no].periodos['s2026-12-03'] = sem();
    assert.equal(cria(A.dani, 's2026-12-03', sem({ criadoPor: 'dani' })), false, 'duas pessoas criando a mesma semana: a 2ª recebe "já existe"');
    assert.equal(grava('periodos/s2026-12-03', A.pri, sem({ status: 'fechado', fechadoPor: 'pri', fechadoEm: t0 })), false, 'responsável não fecha');
    assert.equal(grava('periodos/s2026-12-03', A.rafa, sem({ status: 'fechado', fechadoPor: 'rafa', fechadoEm: t0 })), true, 'gestor fecha à mão (decisão: fechamento manual)');
    assert.equal(grava('periodos/s2026-12-03', A.adm, sem({ status: 'fechado', fechadoPor: 'adm', fechadoEm: t0, inicioMs: ini + 1 })), false, 'fechar sem mexer nas datas da semana');
  });

  test(`[${no}] 🗓️ plano por epic: nasce com o epic, o responsável não replaneja numa semana nova, o gestor sim`, (t) => {
    const t0 = Date.now(), real = Date.now; Date.now = () => t0; t.after(() => { Date.now = real; });
    reset();
    const ini = t0 - 2 * 86400000, T = DB.kanban[no];
    T.periodos['s2026-12-03'] = { rotulo: 'Semana', inicio: '2026-11-26', fim: '2026-12-03', inicioMs: ini, fimMs: ini + 604800000, status: 'aberto', tipo: 'semana', criadoPor: 'pri', criadoEm: t0 };
    T.travas = { 's2026-12-03': { retailsync: { uid: 'pri', who: 'Pri', sid: 'aba0001', ts: t0 } } };
    const E = 'relatorios/s2026-12-03/retailsync/epics/e5', P = 'planos/retailsync/e5';
    const ep5 = epic({ nome: 'Novo', planoIni: '2026-12-01', planoFim: '2027-01-15', ini: '2026-12-01', fim: '2027-01-20' });
    const salva = (a, m) => update(RULES, DB, a, Object.fromEntries(Object.entries(m).map(([k, v]) => [`${B}/${k}`, v])));
    const base = { 'uso/retailsync': true };
    assert.equal(salva(A.pri, { ...base, [E]: ep5 }), false, 'epic em semana sem o plano gravado em planos: negado');
    assert.equal(salva(A.pri, { ...base, [E]: ep5, [P]: { planoIni: '2026-12-01', planoFim: '2027-01-15' } }), true, 'epic novo + plano no mesmo Salvar');
    assert.equal(salva(A.pri, { ...base, [E]: ep5, [P]: { planoIni: '2026-12-01', planoFim: '2027-02-15' } }), false, 'plano do epic diferente do planos: negado');
    T.planos = { retailsync: { e5: { planoIni: '2026-12-01', planoFim: '2027-01-15' } } };
    T.periodos['s2026-12-10'] = { ...T.periodos['s2026-12-03'], rotulo: 'Semana 2' };
    T.travas['s2026-12-10'] = { retailsync: { uid: 'pri', who: 'Pri', sid: 'aba0001', ts: t0 } };
    const E2 = 'relatorios/s2026-12-10/retailsync/epics/e5';
    assert.equal(salva(A.pri, { ...base, [E2]: { ...ep5, planoFim: '2027-03-01' } }), false, 'semana nova: responsável NÃO replaneja (plano tem de bater com planos)');
    assert.equal(salva(A.pri, { ...base, [E2]: { ...ep5, planoFim: '2027-03-01' }, [P]: { planoIni: '2026-12-01', planoFim: '2027-03-01' } }), false, 'nem regravando o planos junto');
    assert.equal(salva(A.pri, { ...base, [E2]: { ...ep5, fim: '2027-02-01', avanco: 60 } }), true, 'semana nova: avanço e previsão atual livres, plano igual');
    T.travas['s2026-12-10'].retailsync = { uid: 'rafa', who: 'Rafa', sid: 'aba0002', ts: t0 };
    assert.equal(salva(A.rafa, { ...base, [E2]: { ...ep5, planoFim: '2027-03-01' } }), false, 'gestor também não deixa epic e planos divergirem: replaneja gravando os dois');
    assert.equal(salva(A.rafa, { ...base, [E2]: { ...ep5, planoFim: '2027-03-01' }, [P]: { planoIni: '2026-12-01', planoFim: '2027-03-01' } }), true, 'gestor replaneja (epic e planos)');
    assert.equal(check(RULES, DB, 'write', `${B}/${P}`, A.pri, null), false, 'responsável não apaga o plano');
    assert.equal(check(RULES, DB, 'write', `${B}/planos/b2b/e1`, A.pri, { planoIni: '2026-12-01', planoFim: '2027-01-15' }), false, 'não cria plano de squad que não edita');
  });

  test(`[${no}] 🎯 objetivo da squad com data-alvo (vale por várias semanas) e cópia na semana`, (t) => {
    const t0 = Date.now(), real = Date.now; Date.now = () => t0; t.after(() => { Date.now = real; });
    reset();
    const obj = o => Object.assign({ objetivo: 'Desligar o Mono', iniciativa: 'Modernização', valorEsperado: '20% menos falhas', prazo: '2027-03-31', desde: 's2026-12-03', atualizadoPor: 'pri', atualizadoEm: t0 }, o || {});
    assert.equal(grava('objetivos/retailsync/atual', A.pri, obj()), true, 'responsável cadastra o objetivo');
    assert.equal(grava('objetivos/retailsync/atual', A.dani, obj({ atualizadoPor: 'dani' })), false, 'de outra squad, não');
    assert.equal(grava('objetivos/retailsync/atual', A.dir, obj({ atualizadoPor: 'dir' })), false, 'diretoria só lê');
    assert.equal(grava('objetivos/retailsync/atual', A.pri, obj({ prazo: '31/03/2027' })), false, 'prazo em ISO');
    assert.equal(grava('objetivos/retailsync/atual', A.pri, obj({ dono: 'x' })), false, 'campo estranho');
    assert.equal(grava('objetivos/retailsync/historico/s2026-12-03', A.pri, obj({ ate: 's2027-01-07' })), true, 'objetivo anterior vai para o histórico');
    DB.kanban[no].objetivos = { retailsync: { historico: { 's2026-12-03': obj() } } };
    assert.equal(grava('objetivos/retailsync/historico/s2026-12-03', A.pri, obj({ objetivo: 'reescrito' })), false, 'histórico não se reescreve');
    assert.equal(grava('relatorios/p2/retailsync/info/prazo', A.pri, '2027-03-31'), true, 'a cópia da data-alvo entra no relatório da semana');
    assert.equal(grava('relatorios/p2/retailsync/info/prazo', A.pri, 'logo'), false);
    assert.equal(le('objetivos', A.dir), true, 'quem tem acesso lê os objetivos'); assert.equal(le('objetivos', A.ze), false);
  });
}

test('tec e tec_dev têm as mesmas regras (só o caminho muda) — a trava vale nos dois desde a promoção de 01/12/2026', () => {
  const k = RULES.rules.kanban;
  assert.equal(JSON.stringify(k.tec).replace(/kanban\/tec\//g, 'X/'), JSON.stringify(k.tec_dev).replace(/kanban\/tec_dev\//g, 'X/'));
  for (const no of ['tec', 'tec_dev']) assert.ok(JSON.stringify(k[no]).includes("child('uso').child($sq)"), no + ' exige trava + uso');
});
