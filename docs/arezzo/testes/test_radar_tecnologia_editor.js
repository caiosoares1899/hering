// 🛰️ Editor do acompanhamento de Tecnologia (aba do Radar dev) em "ficha viva" + Gestão numa tela (T8/T9, 30/11/2026).
// Radar dev com Firebase simulado. CADA gravação capturada é repassada ao simulador de regras (database.rules.json), papel a papel —
// o fakefb não aplica regras, então isto é a prova de que a tela só grava o que o banco aceita.
// Rodar: python3 -m http.server 8970 --directory . (na raiz) e `node docs/arezzo/testes/test_radar_tecnologia_editor.js` (BASE_URL troca o servidor).
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const home=require('node:os').homedir();
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||path.join(home,'hering-tools/playwright/node_modules/playwright'));
const chromeRoot=path.join(home,'hering-tools/chrome');
const chrome=process.env.CHROME||path.join(chromeRoot,fs.readdirSync(chromeRoot).find(n=>n.startsWith('mac_arm-')),'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing');
const {check,update}=require('../../../functions/rules/rulesSim');
const rules=require('../../../database.rules.json');
const fake=require('./fakefb');
const url=(process.env.BASE_URL||'http://127.0.0.1:8970')+'/okr-dev.html?torre=digital';
const base='kanban/tec_dev';
const contas=['gestor','resp','diretoria','adm','admresp','comum'];
const auth=uid=>({uid,token:{email:uid+'@ciahering.com.br',firebase:{sign_in_provider:'google.com'}}});
const periodo={rotulo:'Período atual',inicio:'2027-02-01',fim:'2027-02-20',status:'aberto',criadoPor:'gestor',criadoEm:3,anterior:'jan'};
const epic={nome:'Integração da loja',avanco:35,planoIni:'2027-01-10',planoFim:'2027-03-10',ini:'2027-01-14',fim:'2027-03-13',farol:'watch'};
const seed=()=>({kanban:{
  usuarios:Object.fromEntries(contas.map(uid=>[uid,{role:uid==='adm'||uid==='admresp'?'adm':'membro',uid,inscrito:true,torre:'digital',init:'XX'}])),
  usuarios_publicos:{nova:{nome:'Pessoa Nova',init:'PN'},resp:{nome:'Resp Varejo'},diretoria:{nome:'Diretora'}},
  tec_dev:{
    config:{gestores:{gestor:true},acesso:{resp:true,diretoria:true,admresp:true},editores:{varejo:{resp:true},dados:{admresp:true}},squads:{varejo:{nome:'Varejo',area:'RetailSync'},dados:{nome:'Dados',area:'Dados'}}},
    periodos:{jan:{...periodo,anterior:null,rotulo:'Anterior',inicio:'2027-01-01',fim:'2027-01-20',status:'fechado',fechadoPor:'adm',fechadoEm:2},fev:periodo},
    relatorios:{jan:{varejo:{info:{farol:'ok',tipo:'Grow',entrega:{previsib:77,leadTime:5},estabilidade:{incidentes:2,falhaMudanca:4}},epics:{e1:epic}}}}
  }
}});
const escritas=[];
const painel=p=>p.locator('#okr-tec-wrap');
async function abrir(browser,uid,viewport={width:1280,height:900}){
  const data=seed(),session=auth(uid);
  const ctx=await browser.newContext({viewport});
  await fake.install(ctx,data);
  const bloqueadas=['config','periodos','relatorios/fev','relatorios/jan'].filter(p=>!check(rules,data,'read',base+'/'+p,session)).map(p=>base+'/'+p);
  await ctx.addInitScript(paths=>{window.__denyGet=p=>paths.includes(p);},bloqueadas);
  const p=await ctx.newPage(); p.setDefaultTimeout(8000);
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto(url,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>!!window.__authCb);
  await p.evaluate(uid=>window.__authCb({uid,email:uid+'@ciahering.com.br',displayName:uid,providerData:[{providerId:'google.com'}]}),uid);
  await p.waitForFunction(()=>window.__log.some(([,path])=>path.endsWith('tec_dev/config')));
  if(uid==='comum'){ await p.waitForTimeout(800); return {ctx,p,errs}; }
  await p.getByRole('tab',{name:/Tecnologia/}).click();
  await painel(p).getByRole('heading',{name:'Acompanhamento de entregas'}).waitFor();
  return {ctx,p,errs};
}
const escritasDe=p=>p.evaluate(base=>(window.__escritasTodas||[]).filter(w=>w.p===base||w.p.startsWith(base+'/')),base);
async function validar(p,uid,esperadas){
  const writes=await escritasDe(p);
  assert.equal(writes.length,esperadas,uid+': '+writes.map(w=>w.tipo+' '+Object.keys(w.v||{}).join(',')).join(' | '));
  for(const w of writes){
    const mapa=w.tipo==='set'?{[w.p]:w.v}:Object.fromEntries(Object.entries(w.v).map(([k,v])=>[w.p+'/'+k,v]));
    const ok=update(rules,w.antes,auth(uid),mapa);
    escritas.push({papel:uid,operacao:w.tipo,regra:ok?'permitida':'negada',caminhos:Object.keys(mapa).map(k=>k.replace(base+'/','')).join(', ')});
    assert.ok(ok,JSON.stringify(escritas.at(-1)));
  }
  return writes;
}
const sai=async (p,loc)=>{ await loc.press('Tab'); await p.waitForTimeout(250); };   // sair do campo = gravar
(async()=>{
  const browser=await chromium.launch({executablePath:chrome});
  try{
    // ── Gestor: Gestão numa tela só ──
    const g=await abrir(browser,'gestor');
    const pg=painel(g.p);
    await g.p.evaluate(()=>{ document.querySelector('details[data-k="gestao"]').open=true; }); await g.p.waitForTimeout(400);
    await pg.getByLabel('Nova squad',{exact:true}).fill('Nova squad');
    await pg.getByRole('button',{name:'＋ Squad'}).click(); await g.p.waitForTimeout(400);
    await g.p.evaluate(()=>{ document.querySelector('details[data-k="gestao"]').open=true; }); await g.p.waitForTimeout(300);
    const linhaVarejo=pg.locator('.okr-tec-sqrow[data-sq="varejo"]');
    await linhaVarejo.getByRole('button',{name:'＋ Responsável'}).click();
    await linhaVarejo.getByLabel('Responsável: buscar no diretório').fill('Pessoa');
    await linhaVarejo.getByRole('button',{name:'Pessoa Nova'}).click(); await g.p.waitForTimeout(400);
    await g.p.evaluate(()=>{ document.querySelector('details[data-k="gestao"]').open=true; }); await g.p.waitForTimeout(300);
    await pg.getByRole('button',{name:'Tirar o acesso de Pessoa Nova'}).click();
    await g.p.locator('#_uimp-ok').click(); await g.p.waitForTimeout(400);
    await g.p.evaluate(()=>{ document.querySelector('details[data-k="gestao"]').open=true; }); await g.p.waitForTimeout(300);
    await pg.getByRole('button',{name:'＋ Período'}).click();
    await pg.getByLabel('Rótulo do período',{exact:true}).fill('Período novo');
    await pg.getByLabel('Início do período',{exact:true}).fill('2027-03-01');
    await pg.getByLabel('Fim do período',{exact:true}).fill('2027-02-28');
    assert.match(await pg.getByLabel('Fim do período',{exact:true}).evaluate(n=>n.validationMessage),/posterior/);
    await pg.getByLabel('Fim do período',{exact:true}).fill('2027-03-20');
    await pg.getByRole('button',{name:'Criar período'}).click();
    await pg.getByLabel('Período',{exact:true}).getByText('Período novo · Aberto',{exact:true}).waitFor({state:'attached'});
    await g.p.evaluate(()=>{ document.querySelector('details[data-k="gestao"]').open=true; }); await g.p.waitForTimeout(300);
    const rot=pg.getByLabel('Rótulo',{exact:true}); await rot.fill('Período revisado'); await sai(g.p,rot);
    const gw=await validar(g.p,'gestor',5);
    assert.equal(gw[0].v['config/squads/nova-squad']?.nome,'Nova squad','id da squad nasce do nome (slug)');
    assert.equal(gw[1].v['config/acesso/nova'],true); assert.equal(gw[1].v['config/editores/varejo/nova'],true);
    assert.equal(gw[2].v['config/acesso/nova'],null); assert.equal(gw[2].v['config/editores/varejo/nova'],null);
    assert.equal(Object.values(gw[3].v)[0].anterior,'jan');
    assert.equal(Object.values(gw[4].v)[0].rotulo,'Período revisado');
    await g.ctx.close();

    // ── Responsável: ficha viva ──
    const r=await abrir(browser,'resp');
    const pr=painel(r.p);
    await pr.locator('details[data-k="sq:varejo"] summary').click();
    const f=pr.locator('details[data-k="sq:varejo"]');
    assert.match(await f.textContent(),/Período anterior: previsibilidade 77% · 2 incidente/);
    assert.equal(await f.locator('.okr-tec-resto').evaluate(n=>n.inert),true,'sem farol: o resto da ficha fica travado');
    assert.equal(await r.p.evaluate(()=>[...document.querySelectorAll('#okr-tec-wrap button')].filter(b=>/^Salvar/.test(b.textContent)).length),0,'ficha viva: sem botão Salvar');
    await f.getByLabel('Farol',{exact:true}).selectOption('risk'); await r.p.waitForTimeout(300);
    assert.equal(await f.locator('.okr-tec-resto').evaluate(n=>n.inert),false,'com farol: a ficha destrava');
    // redesenho (reabrir a aba) depois da 1ª gravação: o epic herdado continua oferecido, com o plano do anterior e travado para o responsável
    await r.p.evaluate(()=>OkrTec.abrir()); await r.p.waitForTimeout(700);
    const herd=await r.p.evaluate(()=>{ const row=document.querySelector('details[data-k="sq:varejo"] [data-ep="e1"]'); return row && { criar:!!row.querySelector('button.btn-p'), plano:row.querySelector('input[aria-label="Início planejado"]').value, trava:row.querySelector('input[aria-label="Início planejado"]').readOnly }; });
    assert.deepEqual(herd,{criar:true,plano:epic.planoIni,trava:true},'epic herdado segue oferecido depois do redesenho, com o plano do anterior travado');
    // foco e texto digitado sobrevivem ao Tab (a ficha não é redesenhada depois da própria gravação)
    const obj=f.getByLabel('Objetivo',{exact:true}); await obj.fill('<b>Texto literal</b>'); await obj.press('Tab');
    await r.p.keyboard.type('Inic'); await r.p.waitForTimeout(400);
    const foco=await r.p.evaluate(()=>({ campo:document.activeElement?.getAttribute('aria-label'), valor:document.activeElement?.value }));
    assert.deepEqual(foco,{campo:'Iniciativa',valor:'Inic'},'foco e o que já foi digitado no campo seguinte continuam');
    await r.p.keyboard.press('Shift+Tab'); await r.p.waitForTimeout(250);   // sai da Iniciativa: grava
    // métrica pela metade não grava
    const prev=f.getByLabel('Previsibilidade (%)',{exact:true}); await prev.fill('80'); await sai(r.p,prev);
    assert.match(await f.locator('.okr-tec-metrica').first().textContent(),/falta o outro valor/);
    const lead=f.getByLabel('Lead time (dias)',{exact:true}); await lead.fill('6'); await sai(r.p,lead);
    const lst=f.getByLabel('Entregas do período',{exact:true}); await lst.fill('Entrega um\nEntrega dois'); await sai(r.p,lst);
    // epic herdado: só nasce no "Criar epic", com o plano do período anterior
    assert.equal(await f.getByLabel('Início planejado').first().inputValue(),epic.planoIni);
    await f.getByRole('button',{name:'Criar epic'}).first().click(); await r.p.waitForTimeout(400);
    assert.equal(await f.getByLabel('Início planejado').first().evaluate(n=>n.readOnly),true,'depois de criado, o plano trava para o responsável');
    // falha de gravação: o valor fica e aparece "tentar de novo"
    await r.p.evaluate(()=>{ window.__denySet=(p,v)=>!!(v && typeof v==='object' && Object.keys(v).some(k=>/info\/valorEsperado/.test(k))); });
    const ve=f.getByLabel('Valor esperado',{exact:true}); await ve.fill('20% menos falhas'); await sai(r.p,ve);
    assert.equal(await ve.inputValue(),'20% menos falhas'); assert.match(await ve.locator('xpath=..').textContent(),/não salvo.*tentar de novo/);
    await r.p.evaluate(()=>{ window.__denySet=null; });
    await ve.locator('xpath=..').evaluate(l=>l.querySelector('.okr-tec-link').click()); await r.p.waitForTimeout(300);
    assert.match(await ve.locator('xpath=..').textContent(),/✓ salvo/);
    const rw=(await escritasDe(r.p));
    const vals=await validar(r.p,'resp',rw.length);
    const so=k=>vals.find(w=>Object.keys(w.v).some(x=>x.endsWith('/info/'+k)));
    assert.deepEqual(Object.keys(so('objetivo').v).map(k=>k.split('/').pop()).sort(),['atualizadoEm','atualizadoPor','objetivo'],'cada gravação leva só o próprio campo (sem sobrescrever o resto)');
    assert.equal(so('objetivo').v['relatorios/fev/varejo/info/objetivo'],'<b>Texto literal</b>');
    assert.ok(!vals.some(w=>Object.keys(w.v).some(x=>x.endsWith('/info/entrega')) && w.v['relatorios/fev/varejo/info/entrega']?.leadTime===undefined),'métrica só grava o par');
    const ep=vals.find(w=>w.v['relatorios/fev/varejo/epics/e1']); assert.equal(ep.v['relatorios/fev/varejo/epics/e1'].planoFim,epic.planoFim);
    assert.match(await pr.locator('details[data-k="sq:varejo"] summary').textContent(),/Crítico/,'o chip do resumo acompanha o farol');
    const deck=new URL(await pr.getByRole('link',{name:/Apresentar/}).getAttribute('href'));
    assert.equal(deck.search,'?deck=tecnologia&amb=dev&per=fev');
    const antes=vals.at(-1).antes;
    const rejeitado=(uid,mapa)=>{ const ok=update(rules,antes,auth(uid),mapa); escritas.push({papel:uid,operacao:'tentativa bloqueada',regra:ok?'permitida':'negada',caminhos:Object.keys(mapa).map(k=>k.replace(base+'/','')).join(', ')}); assert.equal(ok,false,uid); };
    rejeitado('resp',{[base+'/relatorios/fev/dados/info/objetivo']:'x',[base+'/relatorios/fev/dados/info/atualizadoPor']:'resp',[base+'/relatorios/fev/dados/info/atualizadoEm']:Date.now()});
    rejeitado('resp',{[base+'/relatorios/fev/varejo/epics/e1']:{...epic,planoFim:'2027-03-01'}});
    for(const uid of ['diretoria','adm']) rejeitado(uid,{[base+'/relatorios/fev/varejo/info/objetivo']:'x',[base+'/relatorios/fev/varejo/info/atualizadoPor']:uid,[base+'/relatorios/fev/varejo/info/atualizadoEm']:Date.now()});
    assert.equal(await pr.locator('details[data-k="sq:dados"] input, details[data-k="sq:dados"] select').count(),0,'squad que não é dele: sem campos');
    assert.deepEqual(r.errs,[]);
    await r.ctx.close();

    // ── Diretoria: só lê ──
    const d=await abrir(browser,'diretoria');
    assert.equal(await painel(d.p).locator('.okr-tec-ficha').count(),0);
    await validar(d.p,'diretoria',0);
    await d.ctx.close();

    // ── ADM sem acesso: só fecha ──
    const a=await abrir(browser,'adm');
    assert.equal(await painel(a.p).locator('details').count(),0);
    await a.p.getByRole('button',{name:'Fechar período'}).click();
    await a.p.locator('#_uimp-ok').click();
    await painel(a.p).locator('.okr-tec-per').filter({hasText:/🔒 Fechado$/}).waitFor();
    const [close]=await validar(a.p,'adm',1);
    assert.equal(close.v.status,'fechado'); assert.equal(close.v.fechadoPor,'adm');
    await a.ctx.close();

    // ── ADM que também é responsável: usa a ficha da própria squad ──
    const ar=await abrir(browser,'admresp');
    await painel(ar.p).locator('details[data-k="sq:dados"] summary').click();
    await painel(ar.p).locator('details[data-k="sq:dados"]').getByLabel('Farol',{exact:true}).selectOption('block'); await ar.p.waitForTimeout(400);   // Impedido (T7): as regras no ar aceitam
    const [wa]=await validar(ar.p,'admresp',1);
    assert.equal(wa.v['relatorios/fev/dados/info/farol'],'block');
    assert.match(await painel(ar.p).locator('details[data-k="sq:dados"] summary').textContent(),/Impedido/);
    await ar.ctx.close();

    // ── Conta sem acesso: sem aba ──
    const c=await abrir(browser,'comum');
    assert.equal(await c.p.getByRole('tab',{name:/Tecnologia/}).count(),0);
    await validar(c.p,'comum',0);
    await c.ctx.close();

    console.table(escritas);
    console.log('✅ Ficha viva e Gestão numa tela: toda gravação passa nas regras, por papel.');
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
