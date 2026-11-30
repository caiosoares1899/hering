// functions/rules/__tests__/usuariosFaseCRules.test.js
//
// 🔒 Fechar a leitura ampla de kanban/usuarios — fase C (docs/ideias/usuarios-leitura-fechar.md, 30/11/2026).
// Antes: qualquer conta Google @ciahering lia o nó-pai e, em cascata, notificações, fcm_tokens e notif_prefs de todo mundo
// (inclusive o "{nome} marcou que não está bem hoje" da Travessia). Agora (decisão D1 do Caio): só ADM, pela régua das outras
// regras (role === 'adm' no PRÓPRIO cadastro ou o e-mail do Caio), lê o nó inteiro; cada pessoa lê o próprio cadastro; o diretório
// público (usuarios_publicos) continua aberto. Escritas não dependem de .read, e regras de outros nós que consultam
// root.child('kanban/usuarios/…') rodam no servidor — os dois casos ficam aqui como prova de que nada disso quebrou.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { check, validate } = require('../rulesSim');

const RULES = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', '..', 'database.rules.json'), 'utf8'));
const mk = (uid, email, prov) => ({ uid, token: { email, firebase: { sign_in_provider: prov || 'google.com' } } });
const A = {
  ana: mk('ana', 'ana@ciahering.com.br'),
  po: mk('po1', 'po1@ciahering.com.br'),
  org: mk('org1', 'org1@ciahering.com.br'),
  adm: mk('adm1', 'adm1@ciahering.com.br'),
  admLista: mk('lista1', 'lista1@ciahering.com.br'),          // está em adm_emails (Painel) mas o cadastro diz 'membro'
  admSenha: mk('adm1', 'adm1@ciahering.com.br', 'password'),  // mesmo uid/papel de ADM, mas sem o provedor Google
  caio: mk('caio', 'caio.soares@ciahering.com.br'),
  freela: mk('ext1', 'freela@gmail.com'),
  forasteiro: mk('out1', 'qualquer@gmail.com'),
};
const notif = o => Object.assign({ id: 'n1', type: 'mention', title: 'Oi', read: false, ts: '2026-11-30T10:00:00.000Z' }, o || {});
const DB = { kanban: {
  usuarios: {
    ana: { role: 'membro', squads: { dados: true }, notif_prefs: { dnd: true },
      fcm_tokens: { t1: { token: 'tok' } },
      notificacoes: { n0: notif({ id: 'n0', type: 'travessia_apoio', title: '🫶 Ana marcou que não está bem hoje', read: true }) } },
    po1: { role: 'po', squads: { dados: true } },
    org1: { role: 'membro', squads: { dados: true }, squads_roles: { dados: 'organizador' } },
    adm1: { role: 'adm' },
    lista1: { role: 'membro' },
    ext1: { role: 'convidado', squads: { dados: true } },
  },
  usuarios_publicos: { ana: { nome: 'Ana', email: 'ana@ciahering.com.br', squads: { dados: true } } },
  adm_emails: { 'lista1@ciahering,com,br': true },
} };
const le = (p, ator) => check(RULES, DB, 'read', p, ator);

test('nó-pai kanban/usuarios: só ADM (papel no cadastro) e o Caio leem; PO, organizador, membro, freela e de fora, não', () => {
  assert.equal(le('kanban/usuarios', A.adm), true, 'ADM pelo papel');
  assert.equal(le('kanban/usuarios', A.caio), true, 'Caio pelo e-mail (mesmo sem papel no cadastro)');
  for (const k of ['ana', 'po', 'org', 'freela', 'forasteiro']) assert.equal(le('kanban/usuarios', A[k]), false, k);
  assert.equal(le('kanban/usuarios', A.admLista), false, 'quem só está em adm_emails, sem role adm no cadastro, NÃO lê (é o que o script de conferência acusa)');
  assert.equal(le('kanban/usuarios', A.admSenha), false, 'papel de ADM sem login Google não basta');
});

test('cadastro de OUTRA pessoa (e suas notificações, tokens e Não Perturbe): fechado para quem não é ADM', () => {
  for (const sub of ['', '/notificacoes', '/notificacoes/n0', '/fcm_tokens', '/notif_prefs', '/role', '/squads']) {
    const p = 'kanban/usuarios/ana' + sub;
    for (const k of ['po', 'org', 'freela', 'forasteiro']) assert.equal(le(p, A[k]), false, `${k} lendo ${p}`);
    assert.equal(le(p, A.adm), true, `ADM lendo ${p} (D1: a Central de Notificações do Painel)`);
    assert.equal(le(p, A.caio), true, `Caio lendo ${p}`);
  }
});

test('o próprio cadastro continua legível pela dona (inclusive o freela e no 1º login, antes de existir)', () => {
  assert.equal(le('kanban/usuarios/ana', A.ana), true);
  assert.equal(le('kanban/usuarios/ana/notificacoes', A.ana), true);
  assert.equal(le('kanban/usuarios/ext1', A.freela), true);
  assert.equal(le('kanban/usuarios/out1', A.forasteiro), true, 'a regra do $uid nunca pediu domínio: o 1º login lê o próprio nó vazio');
});

test('diretório público segue aberto para qualquer autenticado (é dele que Painel, Radar, Escala, Intake e Concha leem os outros)', () => {
  for (const k of ['ana', 'po', 'freela', 'adm']) assert.equal(le('kanban/usuarios_publicos', A[k]), true, k);
  assert.equal(le('kanban/usuarios_publicos/ana', A.freela), true);
});

test('escrita não depende de .read: membro ainda cria notificação nova na caixa de outra pessoa', () => {
  const p = 'kanban/usuarios/ana/notificacoes/n5';
  const v = notif({ id: 'n5' });
  assert.equal(check(RULES, DB, 'write', p, A.po, v) && validate(RULES, DB, p, A.po, v), true, 'PO cria @menção');
  const n0 = notif({ id: 'n0' });
  assert.equal(check(RULES, DB, 'write', 'kanban/usuarios/ana/notificacoes/n0', A.po, n0) && validate(RULES, DB, 'kanban/usuarios/ana/notificacoes/n0', A.po, n0), false, 'mas não regrava uma já lida (fase A)');
});

test('regras de outros nós que consultam root.child(kanban/usuarios/…) seguem funcionando (avaliadas no servidor)', () => {
  assert.equal(le('kanban/squads/dados/dados', A.freela), true, 'freela membro do squad lê o board (vínculo vem de kanban/usuarios/ext1/squads)');
  assert.equal(le('kanban/squads/dados/dados', A.forasteiro), false, 'de fora, sem vínculo, não');
});
