// 🧪 Página de teste aberta da aba Tecnologia (docs/demo/radar-tecnologia-teste.html): 3 squads fictícias, filtro de alerta, editar epic/farol e Salvar, sem rolagem lateral.
// Rodar: python3 -m http.server 8941 --directory . (na raiz) e node docs/arezzo/testes/test_radar_tecnologia_teste.js (BASE_URL troca o servidor; CAPTURAS=pasta grava prints).
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),home=require('os').homedir();
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||path.join(home,'hering-tools/playwright/node_modules/playwright'));
const cr=path.join(home,'hering-tools/chrome');const chrome=path.join(cr,fs.readdirSync(cr).find(n=>n.startsWith('mac_arm-')),'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing');
const out=process.env.CAPTURAS; if(out) fs.mkdirSync(out,{recursive:true});
(async()=>{const b=await chromium.launch({executablePath:chrome});
for(const [w,h] of [[1280,900],[390,844]]){const p=await b.newPage({viewport:{width:w,height:h}});const er=[];p.on('pageerror',e=>er.push(e.message));
await p.goto((process.env.BASE_URL||'http://127.0.0.1:8941')+'/docs/demo/radar-tecnologia-teste.html');
assert.equal(await p.locator('.linha').count(),3);
if(out) await p.screenshot({path:out+'/demo-lista-'+w+'.png',fullPage:true});
await p.click('#pv-alerta'); assert.equal(await p.locator('.linha').count(),2,'alerta = watch+block');
await p.selectOption('#f-farol',''); await p.evaluate(()=>document.getElementById('f-farol').dispatchEvent(new Event('input')));
await p.locator('.linha',{hasText:'Squad Pedidos'}).click();
await p.getByLabel('Avanço do epic Monitor de pedidos (%)').fill('90');
await p.locator('.farois .f-risk').click();
if(out) await p.screenshot({path:out+'/demo-modal-'+w+'.png'});
await p.click('#m-salvar');
assert.equal(await p.locator('.linha[data-f="risk"]').count(),1);
assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),w,'rolagem lateral');
assert.deepEqual(er,[]);console.log('OK',w);await p.close();}
await b.close();})().catch(e=>{console.error(e);process.exitCode=1});
