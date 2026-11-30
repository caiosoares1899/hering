// ♿ Radar com movimento reduzido (escalado de 09/11/2026): o "pensando…" do Agente Ágil (.okr-agente-typing, okrPulse infinito)
// fica parado quando o sistema pede prefers-reduced-motion: reduce; sem a preferência, continua pulsando.
// Rodar: python3 -m http.server 8964 --directory . (na raiz) e `node docs/arezzo/testes/test_radar_reduced_motion.js`.
// SUFIXO='' testa o okr.html de prod (padrão: -dev). BASE_URL troca o servidor.
const fs = require('fs'), path = require('path'), home = require('os').homedir();
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(home, 'hering-tools/playwright/node_modules/playwright'));
const cr = path.join(home, 'hering-tools/chrome');
const chrome = process.env.CHROME || path.join(cr, fs.readdirSync(cr).find(n => n.startsWith('mac_arm-')), 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing');
const base = process.env.BASE_URL || 'http://127.0.0.1:8964';
const SUF = process.env.SUFIXO === undefined ? '-dev' : process.env.SUFIXO;

(async () => {
  const b = await chromium.launch({ executablePath: chrome });
  let ok = true; const t = (n, c, d) => { if (!c) ok = false; console.log((c ? '✅ ' : '❌ ') + n + (c ? '' : ' → ' + JSON.stringify(d))); };
  for (const [pref, esperado] of [['reduce', 'none'], ['no-preference', 'okrPulse']]) {
    const ctx = await b.newContext({ reducedMotion: pref }); const p = await ctx.newPage();
    // Só o CSS importa: bloqueia o SDK do Firebase para a página não tentar logar.
    await p.route(/gstatic\.com|googleapis\.com|firebaseio\.com/, r => r.abort());
    await p.goto(base + '/okr' + SUF + '.html', { waitUntil: 'domcontentloaded' });
    const anim = await p.evaluate(() => { const d = document.createElement('div'); d.className = 'okr-agente-typing'; d.textContent = '🤖 Agente Ágil está pensando…'; document.body.appendChild(d); return getComputedStyle(d).animationName; });
    t(`okr${SUF} com prefers-reduced-motion: ${pref} → animação "${esperado}"`, anim === esperado, anim);
    await ctx.close();
  }
  await b.close(); console.log(ok ? 'TUDO OK' : 'HÁ FALHAS'); process.exit(ok ? 0 : 1);
})();
