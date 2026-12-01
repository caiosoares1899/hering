// 🛰️ Apresentação de Tecnologia no motor da okr-apresentacao.slide.html (?deck=tecnologia — fase 3, docs/ideias/radar-follow-up-tecnologia.md).
// (1) Gestor: só slides tec:*, nenhuma leitura do OKR, tendência e "ant." calculados do período anterior; TODA gravação do motor nesse modo
//     (anotação, agenda, início da sala ao vivo, navegação) é repassada ao simulador de regras contra o database.rules.json — passa como
//     gestor e é recusada como ADM fora da lista. (2) Responsável e diretoria veem e anotam, não configuram a agenda. (3) Sem acesso, ADM fora
//     da lista e visualizador externo: mensagem de Tecnologia. (4) Sem o parâmetro, o deck de OKR lê/grava EXATAMENTE os mesmos caminhos da main.
// Rodar: python3 -m http.server 8967 --directory . (na raiz) e `node docs/arezzo/testes/test_apresentacao_tecnologia.js` (BASE_URL troca o servidor).
const fs = require('fs'), path = require('path'), home = require('os').homedir();
const { execSync } = require('child_process');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(home, 'hering-tools/playwright/node_modules/playwright'));
const fake = require('./fakefb');
const { check, validate, update } = require('../../../functions/rules/rulesSim');
const RAIZ = path.join(__dirname, '..', '..', '..');
const RULES = JSON.parse(fs.readFileSync(path.join(RAIZ, 'database.rules.json'), 'utf8'));
const cr = path.join(home, 'hering-tools/chrome');
const chrome = process.env.CHROME || path.join(cr, fs.readdirSync(cr).find(n => n.startsWith('mac_arm-')), 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing');
const base = process.env.BASE_URL || 'http://127.0.0.1:8967';
const CAP = path.join(RAIZ, 'docs', 'capturas', 'radar-tecnologia-deck');
const U = (uid, email) => ({ uid, email, displayName: uid, photoURL: '', providerData: [{ providerId: 'google.com' }] });
const P = { rafa: U('rafa', 'rafa@ciahering.com.br'), pri: U('pri', 'pri@ciahering.com.br'), dir: U('dir', 'dir@ciahering.com.br'), adm: U('adm', 'adm@ciahering.com.br'), ze: U('ze', 'ze@ciahering.com.br'), ext: U('ext', 'ext@gmail.com'), ana: U('ana', 'ana@ciahering.com.br') };
const authDe = u => ({ uid: u.uid, token: { email: u.email, firebase: { sign_in_provider: 'google.com' } } });
const ep = (nome, o) => Object.assign({ nome, avanco: 40, planoIni: '2027-01-04', planoFim: '2027-02-12', ini: '2027-01-04', fim: '2027-02-26', farol: 'watch' }, o || {});
const info = o => Object.assign({ farol: 'ok', tipo: 'Grow', po: 'Priscila', techLead: 'Leo', objetivo: 'Desligar o Mono', entrega: { previsib: 75, leadTime: 8 }, estabilidade: { incidentes: 3, falhaMudanca: 6 }, custo: { usado: 40, avanco: 50 }, entregas: { 0: 'Repositório novo' }, atualizadoPor: 'pri', atualizadoEm: 1 }, o || {});
const seed = () => ({ kanban: {
  usuarios: { rafa: { role: 'adm' }, adm: { role: 'adm' }, pri: { role: 'membro' }, dir: { role: 'membro' }, ze: { role: 'membro' }, ana: { role: 'adm', nome: 'Ana' } },
  usuarios_publicos: { rafa: { nome: 'Rafael' }, pri: { nome: 'Priscila' }, dir: { nome: 'Diretora' }, ana: { nome: 'Ana' } },
  config: { adm_emails: ['ana@ciahering.com.br'] },
  okr: { objetivos: { o1: { id: 'o1', titulo: 'Fidelidade', torre: 'digital', areaId: 'crm', trimestres: ['2026-Q4'], responsaveis: ['ana'], tagIds: [], history: [], indicadores: [], progressos: [], proximosPassos: [], riscos: [], planosAcao: [] } }, marcos: {}, tags: {}, gerencias: {}, reuniao_notas: {}, reuniao_agenda: {} },
  tec_dev: {
    config: { gestores: { rafa: true }, acesso: { pri: true, dir: true }, editores: { retailsync: { pri: true } },
      squads: { retailsync: { nome: 'RetailSync', area: 'RetailSync', ordem: 1 }, b2b: { nome: 'Portal B2B', area: 'Varejo Físico, B2B e Digital', ordem: 1 }, velho: { nome: 'Antigo', area: 'Dados', ativo: false } } },
    periodos: { p1: { rotulo: 'dez/2026', inicio: '2026-12-01', fim: '2026-12-15', status: 'fechado', criadoPor: 'rafa', criadoEm: 1, fechadoPor: 'adm', fechadoEm: 2 },
      p2: { rotulo: 'jan/2027', inicio: '2027-01-05', fim: '2027-01-16', anterior: 'p1', status: 'aberto', criadoPor: 'rafa', criadoEm: 3 } },
    relatorios: { p1: { retailsync: { info: info({ farol: 'ok' }) } },
      p2: { retailsync: { info: info({ farol: 'watch', entrega: { previsib: 82, leadTime: 6 }, estabilidade: { incidentes: 1, falhaMudanca: 5 }, custo: { usado: 64, avanco: 55 }, decisao: 'Data de desligamento do Mono' }), epics: { e1: ep('POC .NET com SOAP', { farol: 'ok', fim: '2027-02-12' }), e2: ep('Migração das lojas Soma') } } } },
  },
} });
const URL_TEC = base + '/okr-apresentacao.slide.html?deck=tecnologia&amb=dev';
let ok = true; const t = (n, c, d) => { if (!c) ok = false; console.log((c ? '✅ ' : '❌ ') + n + (c ? '' : ' → ' + JSON.stringify(d).slice(0, 500))); };

async function abrir(b, url, user, extra) {
  const ctx = await b.newContext({ viewport: (extra && extra.viewport) || { width: 1600, height: 900 } }); const sd = seed(); if (extra && extra.mudaSeed) extra.mudaSeed(sd); await fake.install(ctx, sd);
  if (extra && extra.init) await ctx.addInitScript(extra.init);
  if (extra && extra.mainHtml) await ctx.route('**/okr-apresentacao.slide.html*', r => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: extra.mainHtml }));
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept().catch(() => {}));
  await p.goto(url); await p.waitForFunction(() => !!window.__authCb);
  await p.evaluate(x => window.__authCb(x), user); await p.waitForTimeout(1600);
  return { ctx, p, errs };
}
const replay = (escritas, auth) => escritas.map(e => {
  let passa;
  if (e.tipo === 'update') passa = update(RULES, e.antes, auth, Object.fromEntries(Object.entries(e.v || {}).map(([k, v]) => [e.p + '/' + k, v])));
  else passa = check(RULES, e.antes, 'write', e.p, auth, e.v) && (e.v === null || validate(RULES, e.antes, e.p, auth, e.v));
  return { tipo: e.tipo, p: e.p.replace(/nota_[a-z0-9]+/, 'nota_*').replace(/[0-9]{4}-[0-9]{2}-[0-9]{2}/, 'DATA'), passa };
});

(async () => {
  const b = await chromium.launch({ executablePath: chrome });
  // ── (0) /monitorarbugs 01/12: squad arquivada continua no deck dos períodos em que tem relatório (e só neles) ──
  { const { ctx, p } = await abrir(b, URL_TEC, P.rafa, { mudaSeed: sd => { sd.kanban.tec_dev.relatorios.p2.velho = { info: info({ farol: 'risk' }) }; } });
    const keys = await p.evaluate(() => slides.map(s => s.key));
    t('squad arquivada com relatório no período aparece no deck (histórico não some ao arquivar)', keys.includes('tec:squad:velho'), keys);
    await ctx.close(); }
  // ── (1) Gestor ──
  { const { ctx, p, errs } = await abrir(b, URL_TEC, P.rafa);
    const r = await p.evaluate(() => ({ keys: slides.map(s => s.key), titulo: document.title, okr: window.__log.filter(([, x]) => /^kanban\/okr\//.test(x)).map(([o, x]) => o + ' ' + x), logo: document.querySelector('.tb-logo').textContent.trim(), filtros: getComputedStyle(document.getElementById('tb-filter-torre')).display }));
    t('gestor: só os slides de Tecnologia, squad inativa fora, ordem das áreas', JSON.stringify(r.keys) === JSON.stringify(['tec:consolidado', 'tec:roadmap', 'tec:squad:b2b', 'tec:squad:retailsync']), r.keys);
    t('gestor: nenhuma leitura de kanban/okr/* no modo Tecnologia', r.okr.length === 0, r.okr);
    t('gestor: topo diz Tecnologia e os filtros de torre/tag ficam escondidos', /Tecnologia/.test(r.logo) && /Tecnologia/.test(r.titulo) && r.filtros === 'none', r);
    const cons = await p.locator('.slide.active').textContent();
    t('consolidado: tendência calculada do período anterior (ok → atenção = ▼ piorou) e squad sem relatório aparece', /RetailSync.*▼ piorou/.test(cons) && /Portal B2B/.test(cons), cons.slice(0, 300));
    await p.evaluate(() => window._okrGoToKey('tec:squad:retailsync')); await p.waitForTimeout(300);
    const sq = await p.locator('.slide.active').textContent();
    t('squad: "ant." vem do período anterior (75 e 3), alerta de custo calculado (64% > 55%)', /▲ ant\. 75/.test(sq) && /▲ ant\. 3/.test(sq) && /consumo acima do avanço/.test(sq), sq.slice(0, 400));
    fs.mkdirSync(CAP, { recursive: true });
    for (const k of ['tec:consolidado', 'tec:roadmap', 'tec:squad:retailsync']) { await p.evaluate(k2 => window._okrGoToKey(k2), k); await p.waitForTimeout(450); await p.screenshot({ path: path.join(CAP, k.replace(/:/g, '_') + '-1600.png') }); }
    // gravações do motor neste modo
    await p.evaluate(() => { window.__escritasTodas = []; });
    await p.evaluate(async () => { window._okrToggleNotes(); const i = document.getElementById('notes-input'); i.value = 'Decidir a data do Mono'; i.dispatchEvent(new Event('input')); window._okrAddNota(); });
    await p.evaluate(() => { document.getElementById('agenda-inicio').value = '09:00'; document.getElementById('agenda-fim').value = '10:00'; window._okrAgendaSalvar(); });
    const iniciou = await p.evaluate(() => window._liveComecar()); await p.waitForTimeout(500);
    await p.evaluate(() => window._okrNext()); await p.waitForTimeout(900);
    const esc = await p.evaluate(() => JSON.parse(JSON.stringify(window.__escritasTodas)));
    const fora = esc.filter(e => !e.p.startsWith('kanban/tec_dev/'));
    t('gestor: sala ao vivo iniciada', iniciou === true, iniciou);
    t('gestor: o motor só grava em kanban/tec_dev/* (anotação, agenda, sala)', fora.length === 0 && ['reuniao_notas', 'reuniao_agenda', 'apresentacao_live'].every(n => esc.some(e => e.p.includes('/' + n))), { fora: fora.map(e => e.p), todas: esc.map(e => e.tipo + ' ' + e.p) });
    const rg = replay(esc, authDe(P.rafa)), ra = replay(esc, authDe(P.adm));
    console.log('   gravação × papel × regra:'); rg.forEach((x, i) => console.log('   · ' + x.tipo.padEnd(11) + x.p.padEnd(58) + ' gestor ' + (x.passa ? '✅' : '❌') + '  ADM fora da lista ' + (ra[i].passa ? '⚠️ passa' : '🚫 recusada')));
    t('regras: TODA gravação do gestor passa no simulador (database.rules.json)', rg.length > 0 && rg.every(x => x.passa), rg.filter(x => !x.passa));
    t('regras: as mesmas gravações como ADM fora da lista são recusadas', ra.every(x => !x.passa), ra.filter(x => x.passa));
    t('sem erro de JS (gestor)', !errs.length, errs);
    await ctx.close(); }
  // ── (1a) Farol Impedido (block, 30/11): contador próprio, chip, tendência pior que Crítico; papel de ponta a ponta ──
  { const { ctx, p, errs } = await abrir(b, URL_TEC, P.rafa, { mudaSeed: sd => { const r = sd.kanban.tec_dev.relatorios; r.p1.b2b = { info: info({ farol: 'risk' }) }; r.p2.b2b = { info: info({ farol: 'block' }) }; } });
    const r = await p.evaluate(() => { const sl = document.querySelector('.slide.active'); return { cont: [...sl.querySelectorAll('.tc-cont div')].map(d => d.textContent.trim()), txt: sl.textContent, fundo: getComputedStyle(sl).backgroundColor, palco: getComputedStyle(document.getElementById('slides')).backgroundColor }; });
    t('Impedido: contador próprio no consolidado e chip "Impedido"', r.cont.some(x => /^1\s*impedido$/.test(x)) && /Portal B2B.*Impedido/.test(r.txt), r.cont);
    t('Impedido pesa mais que Crítico na tendência (Crítico → Impedido = ▼ piorou)', /Portal B2B.*Impedido.*▼ piorou/.test(r.txt), r.txt.slice(0, 300));
    t('papel de ponta a ponta: a área do slide inteira é papel (sem slide sobre fundo escuro)', r.fundo === 'rgb(244, 247, 250)' && r.palco === 'rgb(244, 247, 250)', r);
    t('consolidado diz "das squads"', /Visão consolidada das squads/.test(r.txt), '');
    t('dado real: sem "Valores ilustrativos" no rodapé', !/Valores ilustrativos/.test(r.txt), '');
    t('sem erro de JS (Impedido)', !errs.length, errs);
    await ctx.close(); }
  // ── (1b) Texto escrito por responsável → DOM: nunca vira HTML (decisão, nome de epic, risco; também no title da barra do roadmap) ──
  { const X = '<img src=x onerror="window.__xss=1">';
    const { ctx, p, errs } = await abrir(b, URL_TEC, P.rafa, { mudaSeed: sd => { const r = sd.kanban.tec_dev.relatorios.p2.retailsync; r.info.decisao = X; r.info.riscos = { 0: X }; r.epics.e2.nome = X; } });
    const vis = {};
    for (const k of ['tec:consolidado', 'tec:roadmap', 'tec:squad:retailsync']) { await p.evaluate(k2 => window._okrGoToKey(k2), k); await p.waitForTimeout(250);
      vis[k] = await p.evaluate(() => ({ imgs: document.querySelectorAll('.slide img').length, texto: document.querySelector('.slide.active').textContent.includes('<img src=x'), titulos: [...document.querySelectorAll('.slide.active .tc-barra')].map(e => e.getAttribute('title')).filter(x => x && x.includes('<img')).length })); }
    const xss = await p.evaluate(() => window.__xss);
    t('injeção: nenhum <img> criado nos slides e window.__xss segue indefinido', Object.values(vis).every(v => v.imgs === 0) && xss === undefined, { vis, xss });
    t('injeção: o texto aparece literal (consolidado, squad) e no title da barra do roadmap', vis['tec:consolidado'].texto && vis['tec:squad:retailsync'].texto && vis['tec:roadmap'].titulos === 1, vis);
    t('sem erro de JS (injeção)', !errs.length, errs);
    await ctx.close(); }
  // ── (1c) Celular (sala ao vivo no telefone) e Bastidor do gestor ──
  { const { ctx, p, errs } = await abrir(b, URL_TEC, P.rafa, { viewport: { width: 390, height: 844 } });
    await p.evaluate(() => window._okrGoToKey('tec:squad:retailsync')); await p.waitForTimeout(450);
    const r = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, n: slides.length }));
    await p.screenshot({ path: path.join(CAP, 'tec_squad_retailsync-390.png') });
    t('celular (390 px): deck abre sem rolagem lateral', r.sw === 390 && r.n === 4, r);
    t('sem erro de JS (celular)', !errs.length, errs);
    await ctx.close(); }
  { const { ctx, p, errs } = await abrir(b, URL_TEC + '&tela=bastidor', P.rafa);
    const r = await p.evaluate(() => ({ okr: window.__log.filter(([, x]) => /^kanban\/okr\//.test(x)).length, live: window.__log.some(([, x]) => x === 'kanban/tec_dev/apresentacao_live'), adm: _isAdmOkr(), titulo: document.title }));
    t('Bastidor no modo Tecnologia: gestor controla, sala de Tecnologia, nada do OKR', r.okr === 0 && r.live && r.adm === true && /Bastidor · Tecnologia/.test(r.titulo), r);
    t('sem erro de JS (Bastidor)', !errs.length, errs);
    await ctx.close(); }
  // ── (2) Responsável e diretoria ──
  for (const u of [P.pri, P.dir]) {
    const { ctx, p, errs } = await abrir(b, URL_TEC, u);
    const r = await p.evaluate(() => ({ n: slides.length, agenda: _okrPodeConfigurarAgenda(), adm: _isAdmOkr() }));
    t(`${u.uid}: vê o deck, não configura agenda, não tem poderes de gestor`, r.n === 4 && r.agenda === false && r.adm === false, r);
    await p.evaluate(() => { window.__escritasTodas = []; window._okrToggleNotes(); const i = document.getElementById('notes-input'); i.value = 'Anotação de ' + window._currentUser.uid; i.dispatchEvent(new Event('input')); window._okrAddNota(); });
    await p.waitForTimeout(300);
    const esc = await p.evaluate(() => JSON.parse(JSON.stringify(window.__escritasTodas)));
    const rr = replay(esc, authDe(u));
    t(`${u.uid}: a anotação gravada passa nas regras`, rr.length === 1 && rr[0].passa && /reuniao_notas/.test(rr[0].p), rr);
    t(`sem erro de JS (${u.uid})`, !errs.length, errs);
    await ctx.close(); }
  // ── (3) Sem acesso, ADM fora da lista e externo ──
  for (const [u, nome] of [[P.ze, 'conta sem acesso'], [P.adm, 'ADM fora da lista'], [P.ext, 'visualizador externo']]) {
    const { ctx, p, errs } = await abrir(b, URL_TEC, u, { init: () => { window.__denyOnValue = pth => /^kanban\/tec_dev\//.test(pth); } });
    const r = await p.evaluate(() => ({ msg: document.getElementById('login-err').textContent, app: document.getElementById('app').hidden, okr: window.__log.filter(([, x]) => /^kanban\/okr\//.test(x)).length }));
    t(`${nome}: mensagem de Tecnologia, app escondido, nada do OKR lido`, /apresentação de Tecnologia é restrita/.test(r.msg) && r.app === true && r.okr === 0, r);
    t(`sem erro de JS (${nome})`, !errs.length, errs);
    await ctx.close(); }
  // ── (4) Deck de OKR idêntico à main (o que lê e grava) ──
  { const mainHtml = execSync('git show origin/main:okr-apresentacao.slide.html', { cwd: RAIZ }).toString();
    const roteiro = async p => {
      await p.evaluate(() => { window._okrToggleNotes(); const i = document.getElementById('notes-input'); i.value = 'nota'; i.dispatchEvent(new Event('input')); window._okrAddNota(); });
      await p.evaluate(() => { document.getElementById('agenda-inicio').value = '09:00'; document.getElementById('agenda-fim').value = '10:00'; window._okrAgendaSalvar(); });
      await p.evaluate(() => window._liveComecar()); await p.waitForTimeout(400); await p.evaluate(() => window._okrNext()); await p.waitForTimeout(700);
      return p.evaluate(() => [...new Set(window.__log.map(([o, x]) => o + ' ' + String(x).replace(/nota_[a-z0-9]+/, 'nota_*').replace(/[0-9]{4}-[0-9]{2}-[0-9]{2}/, 'DATA')))].sort());
    };
    const A = await abrir(b, base + '/okr-apresentacao.slide.html', P.ana, { mainHtml }); const la = await roteiro(A.p); const ka = await A.p.evaluate(() => slides.map(s => s.key)); await A.ctx.close();
    const B = await abrir(b, base + '/okr-apresentacao.slide.html', P.ana); const lb = await roteiro(B.p); const kb = await B.p.evaluate(() => slides.map(s => s.key)); const eb = B.errs; await B.ctx.close();
    const so = (x, y) => x.filter(v => !y.includes(v));
    t('OKR: sem ?deck, lê e grava EXATAMENTE os mesmos caminhos que a main (boot, anotação, agenda, sala, navegação)', JSON.stringify(la) === JSON.stringify(lb) && la.length > 5, { soMain: so(la, lb), soBranch: so(lb, la) });
    t('OKR: mesmos slides que a main', JSON.stringify(ka) === JSON.stringify(kb), { ka, kb });
    t('sem erro de JS (OKR)', !eb.length, eb); }
  await b.close(); console.log(ok ? 'TUDO OK' : 'HÁ FALHAS'); process.exit(ok ? 0 : 1);
})();
