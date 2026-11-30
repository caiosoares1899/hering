const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const home = require('node:os').homedir();
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(home, 'hering-tools/playwright/node_modules/playwright'));
const chromeDir = path.join(home, 'hering-tools/chrome');
const chrome = process.env.CHROME || path.join(chromeDir, fs.readdirSync(chromeDir).find(name => name.startsWith('mac_arm-')), 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing');
const url = (process.env.BASE_URL || 'http://127.0.0.1:8941') + '/docs/ideias/radar-por-times.html';

(async () => {
  const browser = await chromium.launch({ executablePath: chrome });
  try {
    const dir = process.env.CAPTURAS;
    if (dir) fs.mkdirSync(dir, { recursive: true });
    for (const width of [1280, 390]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      const erros = [];
      page.on('pageerror', erro => erros.push(erro.message));
      await page.goto(url);
      const caixa = page.locator('#painel');
      const seletor = page.getByLabel('Radar do time');
      const botao = name => page.getByRole('button', { name, exact: true });
      const capture = async nome => {
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
        assert.equal(overflow, false, nome + ' ' + width);
        if (dir) await page.screenshot({ path: path.join(dir, nome + '-' + width + '.png'), fullPage: true });
      };

      assert.equal(await page.locator('h1').textContent(), 'Tecnologia');
      assert.equal(await caixa.getByText('Mapa da jornada de compra').count(), 0);
      await capture('quadro');
      await botao('Lista').click();
      await capture('lista');
      const alvo = 'Integração de pedidos';
      await caixa.getByLabel('Etapa de ' + alvo).selectOption('concluido');
      await botao('Quadro').click();
      const concluido = caixa.locator('.column').filter({ has: page.locator('h2').filter({ hasText: /^Concluído/ }) });
      assert.equal(await concluido.getByRole('heading', { name: alvo }).count(), 1);
      const busca = page.getByLabel('Buscar entregas');
      await busca.fill('Integração de pedidos');
      assert.equal(await caixa.getByText('Backup imutável').count(), 0);
      await botao('Lista').click();
      assert.equal(await caixa.getByRole('row').filter({ hasText: alvo }).count(), 1);
      assert.equal(await caixa.getByText('Backup imutável').count(), 0);

      await seletor.selectOption('produto');
      assert.equal(await busca.inputValue(), '');
      assert.equal(await caixa.getByText(alvo).count(), 0);
      assert.equal(await caixa.getByText('Mapa da jornada de compra').count(), 1);
      await botao('Quadro').click();

      await botao('Adicionar time').click();
      const modal = page.getByRole('dialog');
      await modal.getByLabel('Nome do time').fill('Operações');
      await modal.getByLabel('Visão inicial').selectOption('lista');
      await botao('Criar Radar').click();
      const operacoes = await seletor.inputValue();
      assert.equal(await page.locator('h1').textContent(), 'Operações');
      assert.equal(await botao('Lista').getAttribute('aria-pressed'), 'true');
      assert.equal(await caixa.getByText('Nenhuma entrega encontrada.').count(), 1);

      await botao('Configurar').click();
      await modal.getByLabel('Nome do time').fill('Operações e Serviços');
      await modal.getByLabel('Visão inicial').selectOption('quadro');
      await modal.getByLabel('Etapa 1', { exact: true }).fill('Em triagem');
      await botao('Adicionar etapa').click();
      await modal.getByLabel('Etapa 4', { exact: true }).fill('Em validação');
      await botao('Subir etapa 4').click();
      await capture('configuracao');
      await botao('Salvar configuração').click();
      assert.equal(await botao('Quadro').getAttribute('aria-pressed'), 'true');
      assert.deepEqual(await caixa.locator('.column h2').allTextContents(), ['Em triagem0','Em andamento0','Em validação0','Concluído0']);

      await botao('Nova entrega').click();
      await modal.getByLabel('Título').fill('<b>Entrega literal</b>');
      await modal.getByLabel('Etapa', { exact: true }).selectOption({ label: 'Em validação' });
      await botao('Adicionar entrega').click();
      assert.equal(await caixa.getByRole('heading', { name: '<b>Entrega literal</b>' }).count(), 1);
      assert.equal(await caixa.locator('b').count(), 0);

      await page.reload();
      assert.equal(await seletor.inputValue(), operacoes);
      assert.equal(await caixa.getByRole('heading', { name: '<b>Entrega literal</b>' }).count(), 1);
      await seletor.selectOption('tecnologia');
      assert.equal(await botao('Lista').getAttribute('aria-pressed'), 'true');
      assert.equal(await caixa.getByLabel('Etapa de ' + alvo).inputValue(), 'concluido');
      assert.equal(await caixa.getByText('Entrega literal').count(), 0);
      await seletor.selectOption('produto');
      assert.equal(await botao('Quadro').getAttribute('aria-pressed'), 'true');
      assert.deepEqual(erros, []);
      await page.close();
      console.log('✅ ' + width + ' px · espaços e preferências separados, duas visões, configuração, filtros e persistência.');
    }
  } finally {
    await browser.close();
  }
})().catch(erro => {console.error(erro);process.exitCode=1;});
