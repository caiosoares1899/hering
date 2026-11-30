// /monitorarbugs 30/11/2026 — Notificações da Concha (Sino do Maré e do Painel, "uma contagem só" @ Menções ↔ Sino, cfgLigado, Minhas notas/permanentes sem vazamento de avisos/vendo, Ilha × Não Perturbe).
// Rodar direto: node docs/arezzo/testes/test_monitorar_3011.js
const fs = require('node:fs'), path = require('node:path'), http = require('node:http'), home = require('node:os').homedir();
const fake = require('./fakefb.js');
const { update: regras } = require('../../../functions/rules/rulesSim.js');
const RULES = JSON.parse(fs.readFileSync(path.join(__dirname, '../../../database.rules.json'), 'utf8'));
const ROOT = path.resolve(__dirname, '../../..');
const DBURL = 'https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js';
const U = (uid, nome) => ({ uid, email: uid + '@ciahering.com.br', displayName: nome, photoURL: '', providerData: [{ providerId: 'google.com' }] });
const ANA = U('ana', 'Ana Lima');
const BRU = U('bru', 'Bruno Reis');
const agora = Date.now(), iso = min => new Date(agora - min * 60000).toISOString();
const pub = (uid, nome, init) => ({ uid, nome, init, email: uid + '@ciahering.com.br', squads: { dados: true } });

const seed = (extra = {}) => ({
  kanban: Object.assign({
    usuarios: {
      ana: Object.assign({
        role: 'adm',
        squads: { dados: true },
        oceano: { ilha: extra.ilha === true },
        notif_prefs: extra.dnd ? { dnd: { on: true, until: iso(-60), label: '1 hora' } } : undefined,
        notificacoes: {
          n1: { id: 'n1', type: 'cardume_mencao', title: '🐚 Bruno te mencionou na Concha', sub: 'Toque para abrir a conversa', cardumeRef: 'r1', dev: true, read: false, ts: iso(2) },
          n2: { id: 'n2', type: 'cardume_mencao', title: '🐚 Bruno respondeu você na Concha', sub: 'Toque para abrir a conversa', cardumeRef: 'r2', dev: true, read: false, ts: iso(1) },
          nrx: { id: 'nrx', type: 'cardume_reacao', title: '🐚 Bruno reagiu a uma mensagem sua na Concha', sub: 'Toque para abrir a Concha', dev: true, read: false, ts: iso(3) },
        },
      }, extra.ana || {}),
      bru: { role: 'membro', squads: { dados: true } },
    },
    config: { adm_emails: ['ana@ciahering.com.br'] },
    notif_config: extra.notif_config || undefined,
    usuarios_publicos: { ana: pub('ana', 'Ana Lima', 'AL'), bru: pub('bru', 'Bruno Reis', 'BR') },
    squads_meta: { dados: { label: 'Dados' } },
    squads: { dados: { cards: {} } },
    cardume: {
      canais: { dados: { nome: 'Dados' }, geral: { nome: 'Geral' }, 'eu-ana': { nome: 'Minhas notas' } },
      notas: { ana: true },
      membros: { dados: { ana: true, bru: true } },
      meus: { ana: { dados: true }, bru: { dados: true } },
      assuntos: {
        dados: { a1: { n: 'Assunto Dados', por: 'ana', criado: agora - 10000 } },
        geral: { ag1: { n: 'Aviso Geral', por: 'ana', criado: agora - 10000 } },
        'eu-ana': { an1: { n: 'Minha pauta', por: 'ana', criado: agora - 10000 } },
      },
      msgs: {
        dados: {
          '-Nm1': { uid: 'bru', ts: agora - 120000, texto: 'oi @Ana Lima, confere?' },
          '-Nm2': { uid: 'bru', ts: agora - 60000, texto: 'segunda menção @Ana Lima' },
        },
      },
      ultima: { dados: { ts: agora - 60000, uid: 'bru', id: '-Nm2' } },
      mencoes: {
        ana: {
          r1: { c: 'dados', m: '-Nm1', de: 'bru', ts: agora - 120000, n: 'n1' },
          r2: { c: 'dados', m: '-Nm2', de: 'bru', ts: agora - 60000, n: 'n2' },
        },
      },
    },
  }, extra.root || {}),
});

let ok = true, total = 0;
const t = (nome, cond, det) => {
  total++;
  if (!cond) ok = false;
  console.log((cond ? '✅ ' : '❌ ') + nome + (cond ? '' : '  ← ' + JSON.stringify(det).slice(0, 400)));
};

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.css': 'text/css; charset=utf-8' };
function startServer() {
  return new Promise(resolve => {
    const srv = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const rel = urlPath === '/' ? 'cardume-dev.html' : urlPath.replace(/^\/+/, '');
      const full = path.resolve(ROOT, rel);
      if (!full.startsWith(ROOT) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
        res.writeHead(404); res.end('Not found'); return;
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(full)] || 'application/octet-stream' });
      fs.createReadStream(full).pipe(res);
    });
    srv.listen(0, '127.0.0.1', () => resolve(srv));
  });
}

(async () => {
  const srv = process.env.BASE_URL ? null : await startServer();
  const base = process.env.BASE_URL || ('http://127.0.0.1:' + srv.address().port);
  const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(home, 'hering-tools/playwright/node_modules/playwright'));
  const cr = path.join(home, 'hering-tools/chrome');
  const chrome = process.env.CHROME || (fs.existsSync(cr) ? path.join(cr, fs.readdirSync(cr).find(n => n.startsWith('mac_arm-')), 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing') : undefined);
  const browser = await chromium.launch(chrome ? { executablePath: chrome } : {});

  const abrir = async (url, seedObj, user = ANA) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
    await fake.install(ctx, seedObj);
    const abertas = [];
    await ctx.exposeFunction('__abriu', u => abertas.push(u));
    await ctx.addInitScript(() => {
      window.__limitarConsultas = true;
      localStorage.setItem('oceano_prefs', JSON.stringify({ peixes: 'off' }));
      window.open = u => { window.__abriu(String(u)); return {}; };
    });
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', e => errs.push(e.message));
    await page.goto(base + url);
    await page.waitForFunction(() => !!window.__authCb);
    await page.evaluate(x => window.__authCb(x), user);
    await page.waitForTimeout(1600);
    return { ctx, page, errs, abertas };
  };

  // 1) @ Menções "✓ Marcar todas como lidas" <-> Sino + sentindo inverso Sino "Marcar tudo"
  {
    const { ctx, page, errs } = await abrir('/cardume-dev.html', seed());
    await page.click('#b-mencoes'); await page.waitForTimeout(200);
    await page.click('button:has-text("Marcar todas como lidas")'); await page.waitForTimeout(500);
    const st = await page.evaluate(() => JSON.parse(JSON.stringify(window.__store.kanban.usuarios.ana.notificacoes)));
    const selo = await page.textContent('#b-sino .mn-sino-n');
    t('1A · "Marcar todas como lidas" em @ Menções também marca cardume_mencao como lida no Sino', st.n1.read === true && st.n2.read === true && selo === '1', { n1: st.n1.read, n2: st.n2.read, selo });
    t('sem erro de JS (1A)', !errs.length, errs);
    await ctx.close();
  }

  // 2) Boot via ?mencao=r1 quando n1 está fora da janela inicial/limitToLast(80) do Sino
  {
    const s2 = seed();
    for (let i = 0; i < 82; i++) {
      const k = 'z' + String(i).padStart(3, '0');
      s2.kanban.usuarios.ana.notificacoes[k] = { id: k, type: 'mention', title: 'Outra ' + i, ts: new Date(agora + (i + 1) * 1000).toISOString(), read: true };
    }
    const { ctx, page, errs } = await abrir('/cardume-dev.html?mencao=r1', s2);
    const st = await page.evaluate(() => JSON.parse(JSON.stringify({ n1: window.__store.kanban.usuarios.ana.notificacoes.n1, r1: window.__store.kanban.cardume.mencoes.ana.r1 })));
    t('1B · abrir Concha direto por ?mencao=r1 marca n1.read=true mesmo se n1 estiver fora do snapshot do Sino', st.n1.read === true && st.r1.lida === true, st);
    t('sem erro de JS (1B)', !errs.length, errs);
    await ctx.close();
  }

  // 3) Sentido inverso: "✓ Marcar tudo como lido" no Sino marca r1/r2 em @ Menções
  {
    const { ctx, page, errs } = await abrir('/cardume-dev.html', seed());
    await page.click('#b-sino'); await page.waitForTimeout(200);
    await page.click('.mn-sino-tudo'); await page.waitForTimeout(500);
    const menc = await page.evaluate(() => JSON.parse(JSON.stringify(window.__store.kanban.cardume.mencoes.ana)));
    const mHidden = await page.evaluate(() => document.getElementById('mencoes-n').hidden);
    t('1C · "Marcar tudo como lido" no Sino também marca as @ Menções correspondentes como lidas', menc.r1.lida === true && menc.r2.lida === true && mHidden === true, { menc, mHidden });
    t('sem erro de JS (1C)', !errs.length, errs);
    await ctx.close();
  }

  // 3b) Menção não lida que só SAIU da janela de 80 do Sino (chegaram avisos novos) continua não lida em @ Menções (revisão da #2050)
  {
    const { ctx, page, errs } = await abrir('/cardume-dev.html', seed());
    await page.evaluate(async () => { const t0 = Date.now(); for (let i = 0; i < 82; i++) { const k = 'z' + String(i).padStart(3, '0'); await window._set(window._ref(window._db, 'kanban/usuarios/ana/notificacoes/' + k), { id: k, type: 'mention', title: 'Outra ' + i, ts: new Date(t0 + (i + 1) * 1000).toISOString(), read: true }); } });
    await page.waitForTimeout(1500);
    const menc = await page.evaluate(() => JSON.parse(JSON.stringify(window.__store.kanban.cardume.mencoes.ana)));
    t('1D · menção não lida que só saiu da janela de 80 do Sino continua NÃO lida em @ Menções', !menc.r1.lida && !menc.r2.lida, { r1: menc.r1.lida, r2: menc.r2.lida });
    t('sem erro de JS (1D)', !errs.length, errs);
    await ctx.close();
  }

  // 4) Central de Notificações (cfgLigado): desligado nos 2 canais não grava em notificacoes
  {
    const { ctx, page, errs } = await abrir('/cardume-dev.html?c=dados', seed({
      notif_config: {
        cardume_reacao: { sino: false, push: false },
        cardume_mencao: { sino: false, push: false },
      },
    }));
    await page.hover('[data-msg="-Nm1"]');
    await page.click('[data-msg="-Nm1"] [aria-label="Reagir"]'); await page.waitForTimeout(150);
    await page.click('[data-msg="-Nm1"] .rx-op'); await page.waitForTimeout(400);
    await page.fill('#entrada', 'oi @Bruno Reis teste cfg');
    await page.click('#b-enviar'); await page.waitForTimeout(500);
    const st = await page.evaluate(() => JSON.parse(JSON.stringify({
      notifsBru: window.__store.kanban.usuarios.bru.notificacoes || {},
      mencBru: window.__store.kanban.cardume.mencoes.bru || {},
      rx: window.__store.kanban.cardume.reacoes.dados['-Nm1'],
    })));
    t('2A · cardume_reacao desligado na Central grava a reação mas NÃO grava notificações para o autor', !!st.rx && st.rx.ana && Object.keys(st.notifsBru).length === 0, st);
    t('2B · cardume_mencao desligado na Central grava mencoes/{uid} mas NÃO grava notificacoes para o destinatário', Object.keys(st.mencBru).length === 1 && Object.keys(st.notifsBru).length === 0, st);
    t('sem erro de JS (2)', !errs.length, errs);
    await ctx.close();
  }

  // 5) Minhas notas (eu-ana) e Gerais (geral) não gravam vendo nem exibem "Avisos deste assunto"
  {
    const { ctx, page, errs } = await abrir('/cardume-dev.html?c=eu-ana', seed());
    await page.waitForTimeout(300);
    const vendoNotas = await page.evaluate(() => (window.__store.kanban.cardume.vendo || {}).ana || {});
    await page.click('#assuntos-barra [data-aid="an1"]'); await page.waitForTimeout(150);
    await page.click('#assuntos-barra [data-aid="_ger"]'); await page.waitForTimeout(200);
    const avisoFieldNotas = await page.evaluate(() => !!document.querySelector('#ov input[name="nivelA"]'));
    await page.keyboard.press('Escape'); await page.waitForTimeout(150);

    await page.click('[data-canal="geral"]'); await page.waitForTimeout(400);
    const vendoGeral = await page.evaluate(() => (window.__store.kanban.cardume.vendo || {}).ana || {});
    await page.click('#assuntos-barra [data-aid="ag1"]'); await page.waitForTimeout(150);
    await page.click('#assuntos-barra [data-aid="_ger"]'); await page.waitForTimeout(200);
    const avisoFieldGeral = await page.evaluate(() => !!document.querySelector('#ov input[name="nivelA"]'));
    await page.keyboard.press('Escape'); await page.waitForTimeout(150);

    await page.click('[data-canal="dados"]'); await page.waitForTimeout(400);
    await page.click('#assuntos-barra [data-aid="a1"]'); await page.waitForTimeout(150);
    await page.click('#assuntos-barra [data-aid="_ger"]'); await page.waitForTimeout(200);
    const avisoFieldDados = await page.evaluate(() => !!document.querySelector('#ov input[name="nivelA"]'));
    t('3A · Minhas notas (eu-ana) não grava vendo e não mostra "Avisos deste assunto"', !vendoNotas['eu-ana'] && avisoFieldNotas === false, { vendoNotas, avisoFieldNotas });
    t('3B · Canal permanente (geral, como ADM) não grava vendo e não mostra "Avisos deste assunto"', !vendoGeral.geral && avisoFieldGeral === false, { vendoGeral, avisoFieldGeral });
    t('3C · Canal da squad (dados) continua exibindo "Avisos deste assunto"', avisoFieldDados === true, { avisoFieldDados });
    t('sem erro de JS (3)', !errs.length, errs);
    await ctx.close();
  }

  // 6) Ilha Dinâmica x Não Perturbe (DND)
  {
    const { ctx, page, errs } = await abrir('/cardume-dev.html?c=dados', seed({ ilha: true, dnd: true }));
    await page.evaluate(async u => {
      const m = await import(u);
      await m.set(m.ref(null, 'kanban/usuarios/ana/notificacoes/n_nova'), { type: 'cardume_mencao', title: '🐚 Nova menção DND', sub: 'nao expandir ilha', ts: new Date().toISOString(), read: false, cardumeRef: 'r1' });
    }, DBURL);
    await page.waitForTimeout(500);
    const il = await page.evaluate(() => ({ cls: document.querySelector('#ilha-slot .mi-pil')?.classList.contains('mi-aviso'), est: window.MareIlha?._estado() }));
    t('4 · Com Não Perturbe ativo, nova notificação NÃO expande banner mi-aviso na Ilha Dinâmica', il.cls === false && il.est && il.est.aviso === false, il);
    t('sem erro de JS (4)', !errs.length, errs);
    await ctx.close();
  }

  // 7) Sino do Painel abre cardume_mencao e cardume_reacao + sem duplicação de style=""
  {
    const { ctx, page, errs, abertas } = await abrir('/painel-dev.html', seed());
    await page.evaluate(() => { document.querySelectorAll('.ov.open').forEach(o => o.classList.remove('open')); window._pollSquadDados = () => {}; window._pollSquadSnapshots = () => {}; });
    const estiloCheck = await page.evaluate(() => {
      const html = document.getElementById('painel-notif-list')?.innerHTML || '';
      const row = document.querySelector('#painel-notif-list > div');
      return {
        padding: row ? getComputedStyle(row).padding : '',
        temClickMencao: !!document.querySelector('#painel-notif-list > div[onclick*="cardume"]'),
        htmlSample: html.slice(0, 400),
      };
    });
    const painelItems = await page.evaluate(() => {
      const list = [...document.querySelectorAll('#painel-notif-list > div')];
      list.forEach(el => el.click());
      return list.length;
    });
    await page.waitForTimeout(400);
    const stPainel = await page.evaluate(() => JSON.parse(JSON.stringify(window.__store.kanban.usuarios.ana.notificacoes)));
    t('5A · Painel Sino preserva layout (padding 9px 11px) e abre cardume_mencao + cardume_reacao marcando lidas', painelItems === 3 && estiloCheck.padding === '9px 11px' && abertas.some(u => /cardume-dev\.html\?mencao=r1$/.test(u)) && abertas.some(u => u === 'cardume-dev.html') && stPainel.n1.read === true && stPainel.nrx.read === true, { estiloCheck, abertas, stPainel });
    t('sem erro de JS (5A)', !errs.length, errs);
    await ctx.close();
  }

  // 8) Sino do Maré (kanban-dev.html) ícone 🐚 e abrir cardume_mencao + cardume_reacao
  {
    const { ctx, page, errs, abertas } = await abrir('/kanban-dev.html?squad=dados', seed());
    const info = await page.evaluate(() => {
      const m = document.querySelector('.notif-item[data-notif-id="n1"] .notif-icon')?.textContent?.trim();
      const r = document.querySelector('.notif-item[data-notif-id="nrx"] .notif-icon')?.textContent?.trim();
      document.querySelector('.notif-item[data-notif-id="n1"]')?.click();
      document.querySelector('.notif-item[data-notif-id="nrx"]')?.click();
      return { m, r };
    });
    await page.waitForTimeout(400);
    t('5B · Maré Sino exibe ícone 🐚 e abre cardume_mencao (?mencao=r1) e cardume_reacao (cardume-dev.html)', info.m === '🐚' && info.r === '🐚' && abertas.some(u => /cardume-dev\.html\?mencao=r1$/.test(u)) && abertas.some(u => u === 'cardume-dev.html'), { info, abertas });
    t('sem erro de JS (5B)', !errs.length, errs);
    await ctx.close();
  }

  await browser.close();
  if (srv) srv.close();
  console.log((ok ? '\n✅ ' : '\n❌ ') + total + ' verificações concluídas');
  process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
