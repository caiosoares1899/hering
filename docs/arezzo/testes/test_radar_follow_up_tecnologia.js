// 🛰️ Protótipo do acompanhamento de Tecnologia no Radar — deck "carta náutica" (docs/ideias/radar-follow-up-tecnologia.md, 30/11/2026).
// Rodar: python3 -m http.server 8941 --directory . (na raiz) e `node docs/arezzo/testes/test_radar_follow_up_tecnologia.js`.
// BASE_URL troca o servidor; CAPTURAS=docs/capturas/radar-follow-up-tecnologia regera as imagens (1920×1080, 1280×720 e 390 px).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const home = require('node:os').homedir();
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(home, 'hering-tools/playwright/node_modules/playwright'));
const chromeRoot = path.join(home, 'hering-tools/chrome');
const chrome = process.env.CHROME || path.join(chromeRoot, fs.readdirSync(chromeRoot).find(n => n.startsWith('mac_arm-')), 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing');
const url = (process.env.BASE_URL || 'http://127.0.0.1:8941') + '/docs/ideias/radar-follow-up-tecnologia.html?hoje=2027-02-05';
const capturas = process.env.CAPTURAS;

(async () => {
  const browser = await chromium.launch({ executablePath: chrome });
  try {
    if (capturas) fs.mkdirSync(capturas, { recursive: true });
    for (const [w, h] of [[1920, 1080], [1280, 720], [390, 844]]) {
      const page = await browser.newPage({ viewport: { width: w, height: h } });
      const erros = []; page.on('pageerror', e => erros.push(e.message));
      await page.goto(url);
      const semRolagemLateral = async onde => assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), w, 'rolagem lateral em ' + onde);
      const foto = async nome => { if (!capturas) return; await page.waitForTimeout(400); const alvo = w > 700 ? page.locator('#palco') : page; await alvo.screenshot({ path: path.join(capturas, nome + '-' + w + '.png'), ...(w > 700 ? {} : { fullPage: true }) }); };

      // CSS do deck isolado: nada em :root/body muda por causa do deck (no motor ele divide a página com o deck de OKR)
      const raiz = await page.evaluate(() => [getComputedStyle(document.documentElement).getPropertyValue('--tc-papel'), getComputedStyle(document.documentElement).backgroundColor]);
      assert.equal(raiz[0].trim(), '', 'token do deck vazou para :root');

      // Capturas com os dados de exemplo intactos (antes das edições do teste)
      if (capturas) {
        await page.getByRole('button', { name: 'Apresentar', exact: true }).click();
        await foto('consolidado'); await page.keyboard.press('ArrowRight'); await foto('roadmap');
        await page.selectOption('#seletor', { label: 'RetailSync' }); await foto('squad');
        await page.getByRole('button', { name: 'Voltar à edição' }).click();
      }
      // Edição muda o estado; a apresentação lê o mesmo estado
      const retail = page.locator('#rows details').filter({ hasText: 'RetailSync' });
      await retail.locator('summary').click();
      const epic2 = retail.getByRole('group', { name: 'Epic 2' });
      await epic2.getByLabel('Epic', { exact: true }).fill('Migração atualizada');
      await epic2.getByLabel('Fim atual').fill('2027-03-19');
      await retail.getByLabel('Farol', { exact: true }).selectOption('risk');
      await retail.getByLabel('Decisão pendente').fill('<b>Validar janela</b>');
      await retail.getByLabel('Orçamento usado (%)').fill('50');
      await semRolagemLateral('edição');
      if (w === 1280 && capturas) await page.screenshot({ path: path.join(capturas, 'edicao-1280.png'), fullPage: true });

      await page.getByRole('button', { name: 'Apresentar', exact: true }).click();
      assert.equal(await page.locator('#conta').textContent(), '1 / 8', 'consolidado + roadmap + 6 squads (uma por área)');
      assert.equal(await page.getAttribute('#palco', 'data-key'), 'tec:consolidado');
      const linha = page.locator('#palco tr').filter({ hasText: 'RetailSync' });
      assert.match(await linha.textContent(), /Crítico.*<b>Validar janela<\/b>/, 'farol e decisão editados chegam ao consolidado (como texto)');
      assert.equal(await linha.locator('b').count(), 0, 'texto da pessoa nunca vira HTML');
      assert.equal(await page.locator('#palco .tc-cont [data-f="risk"] b').textContent(), '2', 'contador de críticos acompanha a edição');
      await semRolagemLateral('consolidado');

      await page.keyboard.press('ArrowRight');
      assert.equal(await page.getAttribute('#palco', 'data-key'), 'tec:roadmap');
      const barra = page.locator('#palco .tc-barra').filter({ hasText: 'Migração atualizada' });
      assert.equal(await barra.count(), 1);
      assert.match(await barra.getAttribute('title'), /atual 01\/02–19\/03 · plano 25\/01–26\/02/);
      assert.equal(await page.locator('#palco .tc-hoje').count() > 0, true, 'linha de hoje (05/02) aparece no 1T27');
      assert.equal(await page.locator('#palco .tc-escala .tc-tick-rot').filter({ hasText: /^01$/ }).count(), 0, 'dia 1º não repete o rótulo do mês');
      await semRolagemLateral('roadmap');

      await page.selectOption('#seletor', { label: 'RetailSync' });
      assert.equal(await page.getAttribute('#palco', 'data-key'), 'tec:squad:retailsync');
      assert.equal(await page.locator('#palco .tc-selo').textContent(), 'Crítico');
      assert.match(await page.locator('#palco tr').filter({ hasText: 'Migração atualizada' }).textContent(), /20%.*26\/02.*19\/03/);
      assert.equal(await page.locator('#palco .tc-metrica.alerta').count(), 0, 'custo 50% < avanço 55%: sem alerta');
      await semRolagemLateral('squad');
      await page.selectOption('#seletor', { label: 'Portal B2B' });
      assert.match(await page.locator('#palco .tc-metrica.alerta').textContent(), /80%.*consumo acima do avanço/, 'custo 80% > avanço 45%: alerta');
      await page.selectOption('#seletor', { label: 'Governança de TI' });
      assert.equal(await page.locator('#prox').isDisabled(), true, 'último slide');

      // Hoje fora do trimestre: sem linha, com aviso na legenda
      await page.goto(url.replace('2027-02-05', '2026-11-30'));
      await page.click('#modo'); await page.keyboard.press('ArrowRight');
      assert.equal(await page.locator('#palco .tc-hoje').count(), 0);
      assert.match(await page.locator('#palco .tc-legenda').textContent(), /fora do trimestre/);
      assert.deepEqual(erros, []);
      await page.close();
      console.log('OK · ' + w + '×' + h + ' · edição → consolidado, roadmap e squad; texto seguro; alerta de custo; hoje dentro/fora; sem rolagem lateral; CSS isolado');
    }
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
