// 🗺️ Oceano — "Por baixo do casco" interativo (28/11/2026, GUIA_UI_UX §6.2): as 5 caixas viram botões com um cartão por vez, "Siga o caminho"
// com passo a passo (← → e Esc), link direto ?caminho=<id>#tecnica para apresentar e o mapa do Oceano no fim das duas abas.
// Rodar: python3 -m http.server 8961 --directory . (na raiz) e `node docs/arezzo/testes/test_oceano_arq.js` (BASE_URL troca o servidor).
// Capturas em docs/capturas/oceano-arq-*.png.
const fs = require('fs'), path = require('path'), home = require('os').homedir();
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(home, 'hering-tools/playwright/node_modules/playwright'));
const fake = require('./fakefb');
const cr = path.join(home, 'hering-tools/chrome'), chrome = process.env.CHROME || path.join(cr, fs.readdirSync(cr).find(n => n.startsWith('mac_arm-')), 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing');
const base = process.env.BASE_URL || 'http://127.0.0.1:8961';
const CAP = path.join(__dirname, '..', '..', 'capturas');
const U = { uid: 'ana', email: 'ana@ciahering.com.br', displayName: 'Ana Lima', photoURL: '', providerData: [{ providerId: 'google.com' }] };
const seed = () => ({ kanban: { usuarios: { ana: { uid: 'ana', nome: 'Ana Lima', email: U.email, inscrito: true, role: 'membro', squads: { dados: true } } } } });
(async () => {
  const b = await chromium.launch({ executablePath: chrome }); let falhas = 0, total = 0;
  const t = (n, c, d) => { total++; if (!c) falhas++; console.log((c ? '✅ ' : '❌ ') + n + (c ? '' : ' → ' + JSON.stringify(d).slice(0, 300))); };
  const errs = [];
  const abre = async (vp, url, tema) => {
    const ctx = await b.newContext({ viewport: vp }); await fake.install(ctx, seed());
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.goto(base + '/oceano-dev.html' + url); await p.waitForFunction(() => !!window.__authCb);
    await p.evaluate(x => window.__authCb(x), U); await p.waitForTimeout(900);
    if (tema) await p.evaluate(th => { document.documentElement.dataset.theme = th; }, tema);
    return p;
  };
  const est = p => p.evaluate(() => ({
    card: !document.getElementById('arq-card').hidden, txt: document.getElementById('arq-card').innerText,
    exp: [...document.querySelectorAll('#arq button.no')].filter(b => b.getAttribute('aria-expanded') === 'true').map(b => b.dataset.arq),
    atual: [...document.querySelectorAll('#arq button.no.atual')].map(b => b.dataset.arq + ':' + b.querySelector('.ord').textContent),
    pressed: [...document.querySelectorAll('#cam-chips [aria-pressed="true"]')].map(b => b.dataset.cam),
  }));

  { const p = await abre({ width: 1280, height: 900 }, '#tecnica', 'dark');
    t('5 caixas viram botões e 4 caminhos aparecem', await p.evaluate(() => document.querySelectorAll('#arq button.no').length === 5 && document.querySelectorAll('#cam-chips [data-cam]').length === 4), '');
    await p.click('[data-arq="banco"]'); let e = await est(p);
    t('clicar numa caixa abre o cartão dela (aria-expanded)', e.card && e.exp.join() === 'banco' && /regras de acesso rodam no servidor/.test(e.txt), e);
    await p.screenshot({ path: path.join(CAP, 'oceano-arq-1280-abrolhos-caixa.png'), fullPage: false, clip: { x: 0, y: 0, width: 1280, height: 900 } });
    await p.click('[data-arq="funcoes"]'); e = await est(p);
    t('um cartão por vez', e.exp.join() === 'funcoes' && /guardião/.test(e.txt), e);
    await p.keyboard.press('Escape'); e = await est(p);
    t('Esc fecha e devolve o foco à caixa', !e.card && await p.evaluate(() => document.activeElement && document.activeElement.dataset.arq === 'funcoes'), e);
    await p.click('[data-cam="mencao"]'); e = await est(p);
    t('caminho começa no passo 1, com o número na caixa', e.card && e.atual.join() === 'paginas:1' && e.pressed.join() === 'mencao' && /passo 1 de 5/.test(e.txt), e);
    await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight'); e = await est(p);
    t('só a caixa do passo mostra o número', await p.evaluate(() => [...document.querySelectorAll('#arq .ord')].filter(o => getComputedStyle(o).display !== 'none').length === 1), '');
    t('→ avança: passo 3 no banco', e.atual.join() === 'banco:3' && /passo 3 de 5/.test(e.txt), e);
    await p.screenshot({ path: path.join(CAP, 'oceano-arq-1280-abrolhos-caminho.png'), clip: { x: 0, y: 0, width: 1280, height: 900 } });
    await p.keyboard.press('ArrowLeft'); e = await est(p);
    t('← volta', e.atual.join() === 'auth:2', e);
    for (let i = 0; i < 6; i++) await p.keyboard.press('ArrowRight');
    e = await est(p); t('não passa do último passo e oferece Recomeçar', e.atual.join() === 'push:5' && /Recomeçar/.test(e.txt), e);
    await p.click('[data-passo="0"]'); e = await est(p); t('Recomeçar volta ao 1', e.atual.join() === 'paginas:1', e);
    await p.click('[data-cam-fecha]'); e = await est(p); t('Fechar sai do caminho', !e.card && !e.pressed.length && !e.atual.length, e);
    const mapa = await p.evaluate(() => [...document.querySelectorAll('#tab-tecnica .mapa-oceano button')].map(b => b.innerText));
    t('mapa no fim da aba, com produtos, documentos e ajuda', mapa.some(x => /Maré/.test(x)) && mapa.some(x => /Ecossistema/.test(x)) && mapa.some(x => /Perguntas/.test(x)), mapa);
    t('membro comum não vê o Painel no mapa', !mapa.some(x => /^Painel/.test(x)), mapa);
    await p.evaluate(() => document.querySelector('#tab-tecnica .mapa-oceano').scrollIntoView({ block: 'center' })); await p.waitForTimeout(200);
    await p.screenshot({ path: path.join(CAP, 'oceano-arq-1280-abrolhos-mapa.png') });
    t('o mapa também está em Conheça o Oceano', await p.evaluate(() => document.querySelectorAll('#tab-conheca .mapa-oceano button').length > 4), '');
    await p.click('#tab-tecnica [data-mapa-aba="conheca"]'); await p.waitForTimeout(300);
    t('link do mapa troca de aba', await p.evaluate(() => document.getElementById('tab-conheca').classList.contains('on')), '');
    await p.context().close(); }

  { const p = await abre({ width: 1280, height: 900 }, '?caminho=backup#tecnica', 'light');
    const e = await est(p);
    t('?caminho=backup#tecnica abre direto no caminho (para apresentar)', e.atual.join() === 'funcoes:1' && /03:30/.test(e.txt), e);
    await p.keyboard.press('ArrowRight');
    await p.screenshot({ path: path.join(CAP, 'oceano-arq-1280-lencois-caminho.png'), clip: { x: 0, y: 0, width: 1280, height: 900 } });
    const cor = await p.evaluate(() => { const o = document.querySelector('#arq .no.atual .ord'); const s = getComputedStyle(o); return [s.color, s.backgroundColor]; });
    t('Lençóis: número da caixa em branco sobre o azul', cor[0] === 'rgb(255, 255, 255)', cor);
    await p.context().close(); }

  { const p = await abre({ width: 390, height: 844 }, '#tecnica', 'dark');
    const larg = await p.evaluate(() => document.documentElement.scrollWidth);
    t('390 px: sem rolagem lateral', larg <= 390, larg);
    await p.click('[data-cam="card"]'); await p.keyboard.press('ArrowRight');
    const alvo = await p.evaluate(() => Math.min(...[...document.querySelectorAll('#cam-chips button, #arq button.no, #arq-card button')].map(b => b.getBoundingClientRect().height)));
    t('390 px: alvos de toque com 44 px ou mais', alvo >= 44, alvo);
    await p.evaluate(() => document.getElementById('arq').scrollIntoView());
    await p.screenshot({ path: path.join(CAP, 'oceano-arq-390-abrolhos-caminho.png') });
    await p.context().close(); }

  { const p = await abre({ width: 1280, height: 900 }, '#tecnica', 'dark');
    await p.focus('[data-cam="agente"]'); await p.keyboard.press('Enter'); const e = await est(p);
    t('só teclado: Enter num caminho abre o passo a passo', e.atual.join() === 'paginas:1', e);
    await p.context().close(); }

  t('sem erro de JS', !errs.length, errs);
  await b.close(); console.log(`\n${total - falhas}/${total} ok`); process.exit(falhas ? 1 : 0);
})();
