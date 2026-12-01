// 🔒 Regressão da trava dos Objetivos do Digital (pedido da #2085, 01/12/2026): duas contas no mesmo Objetivo — a que abre depois
// fica em leitura e vê quem edita; quando a primeira solta, a segunda assume; e a própria trava sai ao fechar. A "outra conta" é
// simulada no banco falso (window.__fakeExterno), já que cada navegador de teste tem o próprio banco. Não muda nada no Digital.
// Rodar: python3 -m http.server 8961 --directory . (na raiz) e `node docs/arezzo/testes/test_okr_trava_objetivo.js` (BASE_URL troca o servidor).
const fs = require('node:fs'), path = require('node:path'), home = require('node:os').homedir();
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(home, 'hering-tools/playwright/node_modules/playwright'));
const fake = require('./fakefb');
const chromeRoot = path.join(home, 'hering-tools/chrome');
const chrome = process.env.CHROME || path.join(chromeRoot, fs.readdirSync(chromeRoot).find(n => n.startsWith('mac_arm-')), 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing');
const base = process.env.BASE_URL || 'http://127.0.0.1:8961';
const REC = '2026-11-08T12:00:00.000Z';
const seed = () => ({ kanban: { okr: { objetivos: { o1: { id: 'o1', titulo: 'Objetivo compartilhado', areaId: 'geral', torre: 'digital', responsaveis: ['ana', 'bia'], tagIds: [], history: [], ordem: 0, indicadores: [], progressoPct: 0, trimestres: ['T426'], criadoEm: REC, atualizadoEm: REC } }, marcos: {}, tags: {} },
  usuarios: { ana: { uid: 'ana', nome: 'Ana', email: 'ana@ciahering.com.br', inscrito: true }, bia: { uid: 'bia', nome: 'Bia', email: 'bia@ciahering.com.br', inscrito: true } },
  config: { adm_emails: [] } } });
(async () => {
  const b = await chromium.launch({ executablePath: chrome }); let falhas = 0;
  const t = (n, c, d) => { if (!c) falhas++; console.log((c ? '✅ ' : '❌ ') + n + (c ? '' : ' → ' + JSON.stringify(d).slice(0, 300))); };
  try {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 860 } }); await fake.install(ctx, seed());
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(base + '/okr-dev.html?torre=digital'); await p.waitForFunction(() => !!window.__authCb);
    await p.evaluate(() => window.__authCb({ uid: 'bia', email: 'bia@ciahering.com.br', displayName: 'Bia', providerData: [{ providerId: 'google.com' }] })); await p.waitForTimeout(1500);
    const trava = () => p.evaluate(() => (window.__store.kanban?.okr?.obj_locks || {}).o1 || null);
    // a Ana (outra conta) já está editando
    await p.evaluate(() => window.__fakeExterno('kanban/okr/obj_locks/o1', { uid: 'ana', who: 'Ana', ts: Date.now() }));
    await p.waitForTimeout(200);
    await p.evaluate(() => openOkrObjetivo('o1')); await p.waitForTimeout(500);
    const r1 = await p.evaluate(() => ({ linha: getComputedStyle(document.getElementById('okr-obj-lock-row')).display, txt: document.getElementById('okr-lock-text')?.textContent || '' }));
    t('a segunda conta abre em leitura e vê quem edita', r1.linha !== 'none' && /Ana está editando este Objetivo/.test(r1.txt), r1);
    t('não toma a trava viva da Ana', (await trava())?.uid === 'ana', await trava());
    // a Ana solta: a Bia assume
    await p.evaluate(() => window.__fakeExterno('kanban/okr/obj_locks/o1', null)); await p.waitForTimeout(600);
    t('quando a Ana solta, a Bia assume a trava', (await trava())?.uid === 'bia', await trava());
    await p.evaluate(() => closeOkrObjetivo ? closeOkrObjetivo() : null).catch(() => {}); await p.waitForTimeout(400);
    t('fechar solta a trava da Bia', (await trava()) === null, await trava());
    t('sem erro de JS', !errs.length, errs);
    await ctx.close();
  } finally { await b.close(); }
  console.log(falhas ? 'HÁ FALHAS' : 'TUDO OK'); process.exit(falhas ? 1 : 0);
})();
