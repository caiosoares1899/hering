// /monitorarbugs 30/11/2026 (leva 2 — Concha geral): #tags em permanentes (Geral/#oceano) para não-ADM + fora de notas,
// 👤 Pessoa sem leituras negadas, marcarTudoLido() limpando segurarLido + fallback ultima/, abrirDetalhes() no celular sem marcar
// lida conversa coberta, e apagar() limpando fixadas/{canal}/{id} mesmo trocando de canal nos 5 s do Desfazer.
// Rodar direto: node docs/arezzo/testes/test_monitorar_concha_3011b.js
const fs = require('node:fs'), path = require('node:path'), http = require('node:http'), home = require('node:os').homedir();
const fake = require('./fakefb.js');
const { update: regras } = require('../../../functions/rules/rulesSim.js');
const RULES = JSON.parse(fs.readFileSync(path.join(__dirname, '../../../database.rules.json'), 'utf8'));
const ROOT = path.resolve(__dirname, '../../..');
const G = (uid, email, nome) => ({ uid, email, displayName: nome, photoURL: '', providerData: [{ providerId: 'google.com' }] });
const ANA = G('ana', 'ana@ciahering.com.br', 'Ana Lima');   // membro comum (não-ADM), com Minhas notas ligado
const CAI = G('cai', 'caio.soares@ciahering.com.br', 'Caio Soares');   // ADM
const pub = (uid, nome, init) => ({ uid, nome, init, email: uid + '@ciahering.com.br', squads: { dados: true } });
const authDe = u => ({ uid: u.uid, token: { email: u.email, firebase: { sign_in_provider: 'google.com' } } });

function conferirEscritas(escritas, quem) {
  const real = Date.now, ruins = [];
  for (const e of escritas) {
    const mapa = e.tipo === 'set' ? { [e.p]: e.v } : Object.fromEntries(Object.entries(e.v).map(([k, v]) => [(e.p ? e.p + '/' : '') + k, v]));
    Date.now = () => e.t;
    let r; try { r = regras(RULES, e.antes, authDe(quem), mapa); } finally { Date.now = real; }
    if (!r) ruins.push({ tipo: e.tipo, caminhos: Object.keys(mapa) });
  }
  return ruins;
}

const seed = () => {
  const agora = Date.now();
  return {
    agora,
    store: {
      kanban: {
        usuarios: {
          ana: { role: 'membro', squads: { dados: true } },
          bru: { role: 'membro', squads: { dados: true } },
          cai: { role: 'adm', squads: { dados: true } },
        },
        usuarios_publicos: {
          ana: pub('ana', 'Ana Lima', 'AL'),
          bru: pub('bru', 'Bruno Reis', 'BR'),
          cai: Object.assign(pub('cai', 'Caio Soares', 'CS'), { email: 'caio.soares@ciahering.com.br' }),
        },
        squads_meta: { dados: { label: 'Dados' } },
        cardume: {
          canais: {
            dados: { nome: 'Dados' },
            geral: { nome: 'Geral' },
            oceano: { nome: 'oceano' },
            't-feira': { nome: 'Feira Tech', tipo: 'tema', dono: 'bru', acesso: 'aberto', criado: agora - 86400000 },
          },
          abertos: { 't-feira': { nome: 'Feira Tech' } },
          notas: { ana: true },
          membros: {
            dados: { ana: true, bru: true, cai: true },
            't-feira': { ana: true, bru: true },
          },
          meus: {
            ana: { dados: true, 't-feira': true },
            bru: { dados: true, 't-feira': true },
            cai: { dados: true },
          },
          assuntos: {
            dados: { a1: { n: 'Entrega Q4', por: 'bru', criado: agora - 300000 } },
          },
          msgs: {
            dados: {
              '-Nm1': { uid: 'bru', ts: agora - 120000, texto: 'Primeira mensagem do Bruno #sprint' },
              '-Nm2': { uid: 'bru', ts: agora - 60000, texto: 'Nova mensagem do Bruno em geral' },
              '-Nm3': { uid: 'bru', ts: agora - 30000, texto: 'Novidade no assunto a1', a: 'a1' },
              '-Nm4': { uid: 'ana', ts: agora - 90000, texto: 'Mensagem fixada da Ana que será apagada' },
            },
            geral: {
              '-Ng1': { uid: 'cai', ts: agora - 100000, texto: 'Comunicado oficial com #lancamento' },
            },
            oceano: {
              '-No1': { uid: 'cai', ts: agora - 95000, texto: 'Novidade do #ecossistema' },
            },
            'eu-ana': {
              '-Ne1': { uid: 'ana', ts: agora - 80000, texto: 'Nota privada com #rascunho' },
            },
            't-feira': {
              '-Nf1': { uid: 'bru', ts: agora - 50000, texto: 'Mensagem antiga sem ultima_a' },
            },
          },
          fixadas: {
            dados: {
              '-Nm4': { por: 'cai', em: agora - 85000, t: 'topo' },
            },
          },
          ultima: {
            dados: { ts: agora - 30000, uid: 'bru', id: '-Nm3' },
            geral: { ts: agora - 100000, uid: 'cai', id: '-Ng1' },
            't-feira': { ts: agora - 50000, uid: 'bru', id: '-Nf1' },
          },
          ultima_a: {
            dados: {
              _geral: { ts: agora - 60000, uid: 'bru', id: '-Nm2' },
              a1: { ts: agora - 30000, uid: 'bru', id: '-Nm3' },
            },
            // t-feira intencionalmente SEM ultima_a._geral para testar o fallback de ultimas[id]
          },
          lidas: {
            ana: { dados: agora - 200000, 't-feira': agora - 100000 },
          },
          lidas_a: {
            ana: {
              dados: { _geral: agora - 200000, a1: agora - 100000 },
            },
          },
          tags: {
            geral: { lancamento: { '-Ng1': agora - 100000 } },
            oceano: { ecossistema: { '-No1': agora - 95000 } },
            dados: { sprint: { '-Nm1': agora - 120000 } },
          },
          tags_ult: {
            geral: { lancamento: agora - 100000 },
            oceano: { ecossistema: agora - 95000 },
            dados: { sprint: agora - 120000 },
          },
        },
      },
    },
  };
};

let ok = true, total = 0;
const t = (nome, cond, det) => {
  total++;
  if (!cond) ok = false;
  console.log((cond ? '✅ ' : '❌ ') + nome + (cond ? '' : '  ← ' + JSON.stringify(det).slice(0, 450)));
};

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.css': 'text/css; charset=utf-8' };
function startServer() {
  return new Promise(resolve => {
    const srv = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const rel = urlPath === '/' ? 'cardume-dev.html' : urlPath.replace(/^\/+/, '');
      const full = path.resolve(ROOT, rel);
      if (!full.startsWith(ROOT) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) { res.writeHead(404); res.end('Not found'); return; }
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

  const abrir = async (url, storeObj, user = ANA, vp = { width: 1280, height: 860 }) => {
    const ctx = await browser.newContext({ viewport: vp });
    await fake.install(ctx, storeObj);
    await ctx.addInitScript(() => {
      window.__limitarConsultas = true;
      localStorage.setItem('oceano_prefs', JSON.stringify({ peixes: 'off' }));
      // Espelha o database.rules.json nos reads críticos: membros/(geral|oceano|eu-*) e tags*/eu-* são bloqueados
      window.__denyGet = p => /^kanban\/cardume\/(membros\/(geral|oceano|eu-)|tags(_ult)?\/eu-)/.test(p);
    });
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', e => errs.push(e.message));
    await page.goto(base + url);
    await page.waitForFunction(() => !!window.__authCb);
    await page.evaluate(x => window.__authCb(x), user);
    await page.waitForTimeout(700);
    return { ctx, page, errs };
  };

  // 1) #tags em canais permanentes (Geral e #oceano) para não-ADM + Sonar sem ler tags_ult/eu-ana
  {
    const { store } = seed();
    const { ctx, page, errs } = await abrir('/cardume-dev.html?c=geral', store, ANA);
    await page.click('.msg button.tag');
    await page.waitForTimeout(400);
    const vistaTag = await page.evaluate(() => ({
      titulo: document.getElementById('canal-titulo')?.textContent || '',
      voltarTxt: document.querySelector('.voltar-tag')?.textContent || '',
      itens: [...document.querySelectorAll('.mencao-item b')].map(el => el.textContent),
      vazioTxt: document.querySelector('#log .vazio')?.textContent || '',
      tagGets: window.__log.filter(x => x[0] === 'get' && /^kanban\/cardume\/tags\//.test(x[1])).map(x => x[1]),
    }));
    t('1A · Não-ADM clica em #lancamento dentro de 📢 Geral e vê a mensagem + botão Voltar para # Geral',
      vistaTag.titulo === '#lancamento' &&
      vistaTag.voltarTxt.includes('Geral') &&
      vistaTag.itens.some(x => x.includes('Geral')) &&
      !vistaTag.vazioTxt.includes('Nenhuma mensagem'),
      vistaTag);
    t('1B · abrirTag não consulta tags/eu-{uid}', !vistaTag.tagGets.some(p => p.includes('/eu-ana/')), vistaTag.tagGets);

    if (vistaTag.voltarTxt) {
      await page.click('.voltar-tag');
      await page.waitForTimeout(300);
    }
    const canalVolta = await page.evaluate(() => window.__cardume?.estado?.atual);
    t('1C · "← Voltar para # Geral" retorna para o canal geral', canalVolta === 'geral', { canalVolta });

    await page.click('#b-buscar');
    await page.waitForTimeout(400);
    await page.fill('#msn-in', '#lancamento');
    await page.waitForTimeout(300);
    const sonar = await page.evaluate(() => ({
      resTxt: [...document.querySelectorAll('#msn-lista .msn-it')].map(b => b.textContent),
      tagsUltGets: window.__log.filter(x => x[0] === 'get' && x[1].startsWith('kanban/cardume/tags_ult/')).map(x => x[1]),
    }));
    t('1D · Sonar carrega #lancamento de Geral para não-ADM e não tenta ler tags_ult/eu-ana',
      sonar.resTxt.some(x => x.includes('#lancamento')) &&
      !sonar.tagsUltGets.some(p => p.includes('/eu-ana')),
      sonar);
    t('sem erro de JS (1)', !errs.length, errs);
    await ctx.close();
  }

  // 2) 👤 Pessoa no Sonar sem leituras em membros/(geral|oceano|eu-*) tanto para membro quanto para ADM
  {
    const { store } = seed();
    const { ctx, page, errs } = await abrir('/cardume-dev.html?c=dados', store, CAI);
    await page.click('#b-buscar'); await page.waitForTimeout(200);
    await page.fill('#msn-in', 'Bruno'); await page.waitForTimeout(250);
    await page.click('#msn-lista .msn-it:has-text("Bruno")'); await page.waitForTimeout(400);
    const stBru = await page.evaluate(() => ({
      titulo: document.getElementById('canal-titulo')?.textContent || '',
      itens: [...document.querySelectorAll('#log .mencao-item b')].map(b => b.textContent),
      membroGets: window.__log.filter(x => x[0] === 'get' && x[1].startsWith('kanban/cardume/membros/')).map(x => x[1]),
    }));
    t('2A · abrirPessoa("bru") como ADM não lê membros/geral nem membros/oceano e lista Dados',
      stBru.titulo.includes('Bruno') &&
      stBru.itens.some(x => x.includes('Dados')) &&
      !stBru.membroGets.some(p => /membros\/(geral|oceano|eu-)/.test(p)),
      stBru);

    // Própria pessoa não precisa consultar o banco em membros/*
    await page.evaluate(() => { window.__log.length = 0; });
    await page.click('#b-buscar'); await page.waitForTimeout(200);
    await page.fill('#msn-in', 'Caio'); await page.waitForTimeout(250);
    await page.click('#msn-lista .msn-it:has-text("Caio")'); await page.waitForTimeout(300);
    const stEu = await page.evaluate(() => ({
      titulo: document.getElementById('canal-titulo')?.textContent || '',
      itens: [...document.querySelectorAll('#log .mencao-item b')].map(b => b.textContent),
      membroGets: window.__log.filter(x => x[0] === 'get' && x[1].startsWith('kanban/cardume/membros/')).map(x => x[1]),
    }));
    t('2B · abrirPessoa(próprio uid) resolve localmente sem leituras em membros/* e exclui geral/oceano/notas',
      stEu.titulo.includes('Caio') && stEu.itens.length === 1 && stEu.membroGets.length === 0,
      stEu);
    t('sem erro de JS (2)', !errs.length, errs);
    await ctx.close();
  }

  // 3) marcarTudoLido(): limpa segurarLido + cobre fallback ultimas[id] (canal sem ultima_a)
  {
    const { store } = seed();
    const { ctx, page, errs } = await abrir('/cardume-dev.html?c=dados', store, ANA);
    // Marca -Nm1 como não lida
    await page.hover('[data-msg="-Nm1"]');
    await page.click('[data-msg="-Nm1"] [aria-label="Marcar como não lida a partir daqui"]');
    await page.waitForTimeout(350);
    const antes = await page.evaluate(() => ({
      faixa: !!document.querySelector('#log .dia.nao-lida'),
      hasMarcarTudo: !!document.querySelector('#assuntos-barra [data-aid="_lido"]'),
    }));
    if (antes.hasMarcarTudo) {
      await page.click('#assuntos-barra [data-aid="_lido"]');
      await page.waitForTimeout(450);
    }
    const depoisA = await page.evaluate(() => ({
      faixa: !!document.querySelector('#log .dia.nao-lida'),
      seg: window.__cardume?.estado?.segurarLido || null,
      lidasDados: window.__store.kanban.cardume.lidas.ana.dados,
      lidasADados: window.__store.kanban.cardume.lidas_a.ana.dados,
    }));
    t('3A · "✓ Marcar como lido" limpa segurarLido e remove a faixa "Não lida a partir daqui"',
      antes.faixa === true && antes.hasMarcarTudo === true && depoisA.faixa === false && depoisA.seg === null,
      { antes, depoisA });

    // Caso 3B: t-feira tem ultima/t-feira mais recente que lidas/ana/t-feira, sem ultima_a
    const antesB = await page.evaluate(() => ({
      naoLidoCls: document.querySelector('[data-canal="t-feira"]')?.classList.contains('nao-lido'),
    }));
    await page.click('[data-canal="t-feira"]', { button: 'right' });
    await page.waitForTimeout(200);
    await page.click('#ctx button:has-text("Marcar como lido")');
    await page.waitForTimeout(400);
    const depoisB = await page.evaluate(() => ({
      naoLidoCls: document.querySelector('[data-canal="t-feira"]')?.classList.contains('nao-lido'),
      lidasFeira: window.__store.kanban.cardume.lidas.ana['t-feira'],
      lidasAFeira: ((window.__store.kanban.cardume.lidas_a.ana || {})['t-feira'] || {})._geral,
      escritas: JSON.parse(JSON.stringify(window.__escritas || [])),
    }));
    const ruins3 = conferirEscritas(depoisB.escritas, ANA);
    t('3B · "Marcar como lido" pelo menu do canal cobre fallback ultima/ quando ultima_a está ausente',
      antesB.naoLidoCls === true && depoisB.naoLidoCls === false && depoisB.lidasFeira >= store.kanban.cardume.ultima['t-feira'].ts && !ruins3.length,
      { antesB, depoisB, ruins3 });
    t('sem erro de JS (3)', !errs.length, errs);
    await ctx.close();
  }

  // 4) abrirDetalhes(id) no celular (390×844) não marca conversa escondida como lida nem pisca vendo
  {
    const { store, agora: t0 } = seed();
    const { ctx, page, errs } = await abrir('/cardume-dev.html?c=dados', store, ANA, { width: 390, height: 844 });
    await page.click('#b-voltar');
    await page.waitForTimeout(200);
    // Chega mensagem nova do Bruno enquanto Ana está na lista de canais (tela='canais')
    await page.evaluate(tsNovo => {
      window.__escritas = [];
      const refD = window._ref(window._db, 'kanban/cardume/msgs/dados/-Nm5');
      return window._set(refD, { uid: 'bru', ts: tsNovo, texto: 'Mensagem nova enquanto você está na lista' }).then(() =>
        window._set(window._ref(window._db, 'kanban/cardume/ultima_a/dados/_geral'), { ts: tsNovo, uid: 'bru', id: '-Nm5' })
      );
    }, t0 + 5000);
    await page.waitForTimeout(250);
    const lidoAntes = await page.evaluate(() => window.__store.kanban.cardume.lidas.ana.dados);
    await page.click('[data-canal="dados"]', { button: 'right' });
    await page.waitForTimeout(200);
    await page.click('#ctx button:has-text("Detalhes")');
    await page.waitForTimeout(1200);   // > 800 ms (debounce de marcarLido)
    const stMob = await page.evaluate(() => ({
      tela: document.getElementById('app')?.dataset.tela,
      lidoDepois: window.__store.kanban.cardume.lidas.ana.dados,
      lidoADepois: window.__store.kanban.cardume.lidas_a.ana.dados._geral,
      vendo: (window.__store.kanban.cardume.vendo || {}).ana || {},
      escreveuVendo: (window.__escritas || []).some(e => String(e.p).includes('vendo/ana/dados')),
    }));
    t('4 · Celular: abrir ℹ️ Detalhes pelo menu do canal mantém conversa NÃO lida e não dispara vendo enquanto tela está em "lado"',
      stMob.tela === 'lado' && stMob.lidoDepois === lidoAntes && stMob.lidoADepois === lidoAntes && !stMob.vendo.dados && !stMob.escreveuVendo,
      { lidoAntes, stMob });
    t('sem erro de JS (4)', !errs.length, errs);
    await ctx.close();
  }

  // 5) apagar(m) limpa fixadas/{canal}/{id} mesmo se a pessoa trocar de canal nos 5 s do Desfazer
  {
    const { store } = seed();
    const { ctx, page, errs } = await abrir('/cardume-dev.html?c=dados', store, ANA);
    await page.hover('[data-msg="-Nm4"]');
    await page.click('[data-msg="-Nm4"] [aria-label="Apagar"]');
    await page.waitForTimeout(250);
    // Troca imediatamente para geral durante a janela de 5 s do Desfazer
    await page.click('[data-canal="geral"]');
    await page.waitForTimeout(5400);
    const stFix = await page.evaluate(() => ({
      atual: window.__cardume?.estado?.atual,
      msgApagada: window.__store.kanban.cardume.msgs.dados['-Nm4'],
      fixadaDados: (window.__store.kanban.cardume.fixadas.dados || {})['-Nm4'],
      escritas: JSON.parse(JSON.stringify(window.__escritas || [])),
    }));
    const ruins5 = conferirEscritas(stFix.escritas, ANA);
    t('5 · Apagar mensagem fixada e trocar de canal antes dos 5 s também remove fixadas/dados/-Nm4 (validado pelas regras)',
      stFix.atual === 'geral' && stFix.msgApagada && stFix.msgApagada.apagada === true && stFix.fixadaDados === undefined && !ruins5.length,
      { stFix, ruins5 });
    t('sem erro de JS (5)', !errs.length, errs);
    await ctx.close();
  }

  await browser.close();
  if (srv) srv.close();
  console.log((ok ? '\n✅ ' : '\n❌ ') + total + ' verificações concluídas');
  process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
