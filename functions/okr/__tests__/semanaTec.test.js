// functions/okr/__tests__/semanaTec.test.js
// 🗓️ Semana da reunião de Tecnologia (quinta 12h → quinta 12h, Brasília), lida DIRETO do okr-dev.html (bloco <semana-tec>):
// virada da quinta (11:59 × 12:00), virada de ano, qualquer fuso do notebook e a semana anterior pelo id.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', '..', '..', 'okr-dev.html'), 'utf8');
const bloco = html.slice(html.indexOf('// <semana-tec>'), html.indexOf('// </semana-tec>'));
assert.ok(bloco.includes('function tecSemanaDe'), 'bloco <semana-tec> encontrado no okr-dev.html');
const { tecSemanaDe, tecSemanaAnterior } = new Function(bloco + '; return { tecSemanaDe, tecSemanaAnterior };')();
const BR = iso => Date.parse(iso + '-03:00');   // horário de Brasília

test('quinta da reunião: antes do meio-dia é a semana desta reunião; do meio-dia em diante, a da próxima', () => {
  assert.equal(tecSemanaDe(BR('2026-12-03T08:30:00')).id, 's2026-12-03', 'durante a reunião');
  assert.equal(tecSemanaDe(BR('2026-12-03T11:59:59')).id, 's2026-12-03');
  assert.equal(tecSemanaDe(BR('2026-12-03T12:00:00')).id, 's2026-12-10', 'depois da reunião já é a próxima');
  assert.equal(tecSemanaDe(BR('2026-12-04T09:00:00')).id, 's2026-12-10', 'sexta conta para a quinta seguinte');
  assert.equal(tecSemanaDe(BR('2026-12-01T23:59:00')).id, 's2026-12-03', 'terça');
});

test('janela de 7 dias exatos, de quinta 12h a quinta 12h (o que a regra do banco confere)', () => {
  const s = tecSemanaDe(BR('2026-12-01T10:00:00'));
  assert.equal(s.fimMs - s.inicioMs, 7 * 86400000);
  assert.equal(s.inicioMs, BR('2026-11-26T12:00:00')); assert.equal(s.fimMs, BR('2026-12-03T12:00:00'));
  assert.deepEqual([s.inicio, s.fim, s.reuniao, s.rotulo], ['2026-11-26', '2026-12-03', '2026-12-03', 'Semana da reunião de 03/12']);
  for (let t = s.inicioMs; t < s.fimMs; t += 3600000) assert.equal(tecSemanaDe(t).id, s.id, 'toda hora da janela cai na mesma semana');
  assert.equal(tecSemanaDe(s.fimMs).id, 's2026-12-10'); assert.equal(tecSemanaDe(s.inicioMs - 1).id, 's2026-11-26');
});

test('virada de ano: 31/12/2026 é quinta de reunião; 01/01/2027 já é a semana de 07/01/2027', () => {
  assert.equal(tecSemanaDe(BR('2026-12-31T09:00:00')).id, 's2026-12-31');
  assert.equal(tecSemanaDe(BR('2026-12-31T12:00:00')).id, 's2027-01-07');
  assert.equal(tecSemanaDe(BR('2027-01-01T00:00:00')).id, 's2027-01-07');
  assert.equal(tecSemanaDe(BR('2026-12-31T23:59:59')).id, 's2027-01-07', '23:59 de Brasília = 02:59Z de 01/01: o fuso não troca a semana');
  assert.equal(tecSemanaAnterior('s2027-01-07'), 's2026-12-31'); assert.equal(tecSemanaAnterior('s2026-12-03'), 's2026-11-26');
  assert.equal(tecSemanaAnterior('lixo'), '');
});

test('o fuso do notebook não muda a semana (a conta usa o horário de Brasília)', () => {
  const ms = BR('2026-12-03T11:30:00');   // 14:30Z: em Lisboa já passou do meio-dia, em Brasília não
  for (const tz of ['UTC', 'Europe/Lisbon', 'Asia/Tokyo', 'America/Los_Angeles']) {
    const r = require('child_process').execFileSync(process.execPath, ['-e', `const f=new Function(${JSON.stringify(bloco)}+'; return tecSemanaDe;')(); process.stdout.write(f(${ms}).id)`], { env: { ...process.env, TZ: tz } }).toString();
    assert.equal(r, 's2026-12-03', 'TZ=' + tz);
  }
});
