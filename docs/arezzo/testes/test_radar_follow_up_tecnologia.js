// BASE_URL aponta para um servidor estático do repositório. CAPTURAS é opcional.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const home = require('node:os').homedir();
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(home, 'hering-tools/playwright/node_modules/playwright'));
const chromeRoot = path.join(home, 'hering-tools/chrome');
const chrome = process.env.CHROME || path.join(chromeRoot, fs.readdirSync(chromeRoot).find(name => name.startsWith('mac_arm-')), 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing');
const url = (process.env.BASE_URL || 'http://127.0.0.1:8941') + '/docs/ideias/radar-follow-up-tecnologia.html';

(async () => {
  const browser = await chromium.launch({ executablePath: chrome });
  try {
    const captures = process.env.CAPTURAS;
    if (captures) fs.mkdirSync(captures, { recursive: true });
    for (const width of [1280, 390]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(url);
      const capture = async name => {
        if (captures) await page.screenshot({ path: path.join(captures, name + '-' + width + '.png'), fullPage: true });
      };
      const noOverflow = async () => assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
      const retail = page.locator('details').filter({ hasText: 'RetailSync' });
      await retail.locator('summary').click();
      await capture('edicao');
      const epic = retail.getByRole('group', { name: 'Epic 2' });
      await epic.getByLabel('Epic', { exact: true }).fill('Migração atualizada');
      await epic.getByLabel('Fim atual').fill('2027-03-19');
      await retail.getByLabel('Farol', { exact: true }).selectOption('risk');
      await retail.getByLabel('Decisão pendente').fill('Validar janela de migração');
      await noOverflow();

      await page.getByRole('button', { name: 'Apresentar', exact: true }).click();
      assert.equal(await page.locator('#count').textContent(), '1 / 5');
      assert.equal(await page.locator('#prev').isDisabled(), true);
      const summary = page.getByRole('row').filter({ hasText: 'RetailSync' });
      assert.match(await summary.textContent(), /Crítico.*Validar janela de migração/);
      await noOverflow();
      const decision = summary.getByRole('cell', { name: /Validar janela de migração/ });
      const box = await decision.boundingBox();
      assert.ok(box && box.x + box.width <= width, 'Decisão deve caber na tabela');
      await capture('consolidado');

      await page.keyboard.press('ArrowRight');
      const lane = page.locator('.lane').filter({ hasText: 'Migração atualizada' });
      assert.match(await lane.textContent(), /19\/03.*12\/02/);
      assert.equal(await lane.locator('.bar').count(), 2);
      await noOverflow();
      await capture('roadmap');

      await page.getByLabel('Ir para slide').selectOption({ label: 'RetailSync' });
      assert.equal(await page.locator('#slide h1').textContent(), 'RetailSync');
      assert.match(await page.getByRole('row').filter({ hasText: 'Migração atualizada' }).textContent(), /20%.*19\/03/);
      assert.match(await page.locator('#slide').textContent(), /Validar janela de migração/);
      await noOverflow();
      await capture('squad');
      await page.keyboard.press('ArrowRight');
      assert.equal(await page.locator('#next').isDisabled(), true);
      await page.getByRole('button', { name: 'Voltar à edição' }).click();
      assert.equal(await epic.getByLabel('Epic', { exact: true }).inputValue(), 'Migração atualizada');
      await retail.getByLabel('Decisão pendente').fill('<b>Validar janela</b>');
      await page.getByRole('button', { name: 'Apresentar', exact: true }).click();
      assert.match(await summary.textContent(), /<b>Validar janela<\/b>/);
      assert.equal(await summary.locator('b').count(), 0);
      assert.deepEqual(errors, []);
      await page.close();
      console.log('OK · ' + width + ' px · edição, geração das três visões, datas, texto seguro e navegação');
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
