// 🔒 Varredura de boot antes da fase C (docs/ideias/usuarios-leitura-fechar.md, checklist "Antes da fase C", 30/11/2026).
// Abre Maré, Radar, Painel e Oceano com fakefb como MEMBRO comum e como PO (nenhum dos dois é ADM) e confere no window.__log que nenhuma
// leitura (get/onValue) toca o nó kanban/usuarios inteiro nem o cadastro de OUTRA pessoa — o que a fase C passa a recusar.
// Espera 9 s por página para pegar o que carrega depois do boot (dicas em 7 s, guia do Maré em 1,5 s, retornos de cache).
// Limite: é só o BOOT (fluxos abertos por clique não entram) e o fakefb só registra transação que grava.
// Rodar: python3 -m http.server 8963 --directory . (na raiz) e `node docs/arezzo/testes/test_varredura_usuarios.js`.
// SUFIXO=-dev testa os pares -dev (padrão: prod). BASE_URL troca o servidor.
const fs = require('fs'), path = require('path'), home = require('os').homedir();
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(home, 'hering-tools/playwright/node_modules/playwright'));
const fake = require('./fakefb');
const cr = path.join(home, 'hering-tools/chrome');
const chrome = process.env.CHROME || path.join(cr, fs.readdirSync(cr).find(n => n.startsWith('mac_arm-')), 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing');
const base = process.env.BASE_URL || 'http://127.0.0.1:8963';
const SUF = process.env.SUFIXO || '';
const U = (uid, n) => ({ uid, email: uid + '@ciahering.com.br', displayName: n, photoURL: '', providerData: [{ providerId: 'google.com' }] });
const mkObj = (id, t) => ({ id, titulo: t, areaId: 'geral', torre: 'digital', trimestres: ['2026-Q4'], responsaveis: ['bia'], tagIds: [], history: [], indicadores: [], progressos: [], proximosPassos: [], riscos: [], planosAcao: [], descricao: '' });
const pessoa = (nome, role, extra) => Object.assign({ nome, email: nome.toLowerCase().split(' ')[0] + '@ciahering.com.br', init: nome.slice(0, 2).toUpperCase(), role, inscrito: true, squads: { dados: true }, torre: 'digital' }, extra || {});
const seed = () => ({ kanban: {
  usuarios: {
    ana: Object.assign(pessoa('Ana Membro', 'membro'), { uid: 'ana' }),
    po1: Object.assign(pessoa('Paulo PO', 'po', { squads_roles: { dados: 'po' } }), { uid: 'po1' }),
    bia: Object.assign(pessoa('Bia Souza', 'membro', { notificacoes: { n0: { id: 'n0', type: 'travessia_apoio', title: 'segredo', read: false, ts: '2026-11-30T10:00:00.000Z' } }, fcm_tokens: { t1: { token: 'tok' } } }), { uid: 'bia' }),
    adm1: Object.assign(pessoa('Dona ADM', 'adm'), { uid: 'adm1' }),
  },
  usuarios_publicos: {
    ana: { nome: 'Ana Membro', init: 'AN', role: 'membro', squads: { dados: true }, torre: 'digital' },
    po1: { nome: 'Paulo PO', init: 'PA', role: 'po', squads: { dados: true }, squads_roles: { dados: 'po' }, torre: 'digital' },
    bia: { nome: 'Bia Souza', init: 'BI', role: 'membro', squads: { dados: true }, torre: 'digital' },
    adm1: { nome: 'Dona ADM', init: 'DO', role: 'adm', torre: 'digital' },
  },
  squads_meta: { dados: { label: 'Dados', emoji: '📊', color: '#1de9b6' } },
  squads: { dados: { dados: { cards: { c1: { id: 'c1', title: 'Card de teste', col: 'todo', responsavel: 'bia' } } } } },
  okr: { objetivos: { d1: mkObj('d1', 'Fidelidade') }, marcos: {}, tags: {}, reuniao_notas: {}, snapshots: {} },
  config: { adm_emails: [] },
} });
const PAGINAS = [['kanban', '?squad=dados'], ['okr', ''], ['painel', ''], ['oceano', '']];
const proibida = (pth, uid) => /^kanban\/usuarios(\/|$)/.test(pth) && pth !== 'kanban/usuarios/' + uid && !pth.startsWith('kanban/usuarios/' + uid + '/');

(async () => {
  const b = await chromium.launch({ executablePath: chrome });
  let ok = true; const t = (n, c, d) => { if (!c) ok = false; console.log((c ? '✅ ' : '❌ ') + n + (c ? '' : ' → ' + JSON.stringify(d).slice(0, 600))); };
  for (const user of [U('ana', 'Ana Membro'), U('po1', 'Paulo PO')]) {
    for (const [pg, qs] of PAGINAS) {
      const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } }); await fake.install(ctx, seed());
      const p = await ctx.newPage(); p.on('dialog', d => d.accept().catch(() => {}));
      const url = base + '/' + pg + SUF + '.html' + qs;
      try {
        await p.goto(url); await p.waitForFunction(() => !!window.__authCb, null, { timeout: 15000 });
        await p.evaluate(x => window.__authCb(x), user); await p.waitForTimeout(9000);
        const log = await p.evaluate(() => (window.__log || []).filter(([op]) => op === 'get' || op === 'onValue').map(([op, pth]) => op + ' ' + pth));
        const ruins = [...new Set(log.filter(l => proibida(l.split(' ')[1], user.uid)))];
        const usu = log.filter(l => / kanban\/usuarios/.test(l)).length;
        t(`${user.uid} em ${pg}${SUF}: nenhuma leitura do nó kanban/usuarios nem de outro uid (${log.length} leituras, ${usu} em usuarios*)`, ruins.length === 0, ruins);
      } catch (e) { t(`${user.uid} em ${pg}${SUF}: página abriu`, false, String(e).slice(0, 300)); }
      await ctx.close();
    }
  }
  // Controle (prova de que a varredura enxerga o problema): o ADM no Painel LÊ o nó inteiro — é o ramo que a fase C mantém só para ele.
  { const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } }); await fake.install(ctx, seed());
    const p = await ctx.newPage(); p.on('dialog', d => d.accept().catch(() => {}));
    await p.goto(base + '/painel' + SUF + '.html'); await p.waitForFunction(() => !!window.__authCb, null, { timeout: 15000 });
    await p.evaluate(x => window.__authCb(x), U('adm1', 'Dona ADM')); await p.waitForTimeout(9000);
    const log = await p.evaluate(() => (window.__log || []).filter(([op]) => op === 'get' || op === 'onValue').map(([, pth]) => pth));
    t(`controle: ADM no painel${SUF} lê kanban/usuarios inteiro (a varredura detecta)`, log.some(pth => proibida(pth, 'adm1')), log.filter(x => /usuarios/.test(x)));
    await ctx.close(); }
  await b.close(); console.log(ok ? 'TUDO OK' : 'HÁ FALHAS'); process.exit(ok ? 0 : 1);
})();
