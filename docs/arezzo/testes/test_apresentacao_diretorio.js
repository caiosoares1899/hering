// 🔒 Apresentação do Radar sem ler kanban/usuarios inteiro (B8 do fechamento, docs/ideias/usuarios-leitura-fechar.md, 30/11/2026).
// Depois da fase C, só ADM lê o nó-pai: quem não é ADM receberia PERMISSION_DENIED e cairia na tela "sem permissão". A página passa a ler
// o diretório público (nomes/fotos) e o PRÓPRIO papel em kanban/usuarios/{uid}/role (régua de ADM — o diretório é gravável pela dona).
// Rodar: python3 -m http.server 8962 --directory . (na raiz) e `node docs/arezzo/testes/test_apresentacao_diretorio.js` (BASE_URL troca o servidor).
const fs = require('fs'), path = require('path'), home = require('os').homedir();
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(home, 'hering-tools/playwright/node_modules/playwright'));
const fake = require('./fakefb');
const cr = path.join(home, 'hering-tools/chrome');
const chrome = process.env.CHROME || path.join(cr, fs.readdirSync(cr).find(n => n.startsWith('mac_arm-')), 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing');
const base = process.env.BASE_URL || 'http://127.0.0.1:8962';
const U = (uid, n) => ({ uid, email: uid + '@ciahering.com.br', displayName: n, photoURL: '', providerData: [{ providerId: 'google.com' }] });
const obj = { id: 'd1', titulo: 'Fidelidade', areaId: 'crm', torre: 'digital', trimestres: ['2026-Q4'], responsaveis: ['bia'], tagIds: [], history: [], indicadores: [], progressos: [], proximosPassos: [], riscos: [], planosAcao: [] };
const seed = () => ({ kanban: {
  okr: { objetivos: { d1: obj }, marcos: {}, tags: {}, reuniao_notas: {} },
  usuarios: {
    ana: { uid: 'ana', nome: 'Ana', role: 'membro', inscrito: true },
    adm: { uid: 'adm', nome: 'Dona ADM', role: 'adm', inscrito: true },
    bia: { uid: 'bia', nome: 'Bia Souza', role: 'membro', notificacoes: { n0: { title: 'segredo' } } },
  },
  // ana se diz ADM no diretório (gravável por ela): a página não pode acreditar
  usuarios_publicos: { ana: { nome: 'Ana', role: 'adm' }, adm: { nome: 'Dona ADM', role: 'adm' }, bia: { nome: 'Bia Souza', init: 'BS' } },
  config: { adm_emails: [] },
} });

(async () => {
  const b = await chromium.launch({ executablePath: chrome });
  let ok = true; const t = (n, c, d) => { if (!c) ok = false; console.log((c ? '✅ ' : '❌ ') + n + (c ? '' : ' → ' + JSON.stringify(d))); };
  const abrir = async user => {
    const ctx = await b.newContext({ viewport: { width: 1366, height: 768 } }); await fake.install(ctx, seed());
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
    await p.goto(base + '/okr-apresentacao.slide.html'); await p.waitForFunction(() => !!window.__authCb);
    await p.evaluate(x => window.__authCb(x), user); await p.waitForTimeout(1500);
    const r = await p.evaluate(() => ({
      leituras: window.__log.filter(([op]) => op === 'get' || op === 'onValue').map(([, pth]) => pth),
      adm: _isAdmOkr(), bia: pessoaInfo('bia').nome, negado: !!document.querySelector('#login-erro:not([hidden])'),
    }));
    await ctx.close(); return { r, errs };
  };
  for (const [quem, user, admEsperado] of [['membro', U('ana', 'Ana'), false], ['ADM pelo papel', U('adm', 'Dona ADM'), true]]) {
    const { r, errs } = await abrir(user);
    const amplas = r.leituras.filter(pth => /^kanban\/usuarios(\/(?!ana$|ana\/|adm$|adm\/)|$)/.test(pth) && !pth.startsWith('kanban/usuarios/' + user.uid));
    t(`${quem}: nenhuma leitura do nó kanban/usuarios inteiro nem do cadastro de outra pessoa`, amplas.length === 0, { amplas, todas: r.leituras });
    t(`${quem}: lê o diretório público e o próprio papel`, r.leituras.includes('kanban/usuarios_publicos') && r.leituras.includes('kanban/usuarios/' + user.uid + '/role'), r.leituras);
    t(`${quem}: nome de outra pessoa vem do diretório`, r.bia === 'Bia Souza', r.bia);
    t(`${quem}: ADM = ${admEsperado} (papel do próprio cadastro; o diretório dizendo "adm" não conta)`, r.adm === admEsperado, r.adm);
    t(`${quem}: sem erro de JS`, !errs.length, errs);
  }
  await b.close(); console.log(ok ? 'TUDO OK' : 'HÁ FALHAS'); process.exit(ok ? 0 : 1);
})();
