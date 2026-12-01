// 🗓️ console_tec_semear_planos.js no Radar dev com banco simulado: o plano do relatório MAIS RECENTE vence, só squad existente, idempotente,
// e cada gravação passa nas regras como gestor. Rodar: python3 -m http.server 8970 --directory . e node docs/arezzo/testes/test_tec_semear_planos.js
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
async function abrir(browser,uid,viewport={width:1280,height:900},muda){
  const data=seed(),session=auth(uid); if(muda) muda(data);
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
  await p.locator('#okr-espaco-btn:not([hidden])').waitFor();
  await p.click('#okr-espaco-btn'); await p.getByRole('menuitem',{name:/Tecnologia/}).click();
  await painel(p).waitFor();
  await painel(p).locator('.okr-tec-topo').waitFor({state:'attached'});
  return {ctx,p,errs};
}
const escritasDe=p=>p.evaluate(base=>(window.__escritasTodas||[]).filter(w=>w.p===base||w.p.startsWith(base+'/')),base);
// Toda gravação (inclusive pegar/renovar/soltar a trava) passa no simulador com o `now` do instante em que foi feita
// (a trava usa o relógio do servidor: ts === now). `esperadas` conta só as gravações que não são da trava.
async function validar(p,uid,esperadas){
  const todas=await escritasDe(p), writes=todas.filter(w=>!w.p.startsWith(base+'/travas/'));
  assert.equal(writes.length,esperadas,uid+': '+writes.map(w=>w.tipo+' '+Object.keys(w.v||{}).join(',')).join(' | '));
  for(const w of todas){
    const mapa=w.tipo==='set'||w.tipo==='remove'?{[w.p]:w.v}:Object.fromEntries(Object.entries(w.v).map(([k,v])=>[w.p+'/'+k,v]));
    const real=Date.now; Date.now=()=>w.t; let ok; try{ ok=update(rules,w.antes,auth(uid),mapa); } finally { Date.now=real; }
    escritas.push({papel:uid,operacao:w.tipo,regra:ok?'permitida':'negada',caminhos:Object.keys(mapa).map(k=>k.replace(base+'/','')).join(', ')});
    assert.ok(ok,JSON.stringify(escritas.at(-1)));
  }
  return writes;
}
(async()=>{
  const browser=await chromium.launch({executablePath:chrome});
  try{
    const g=await abrir(browser,'gestor',undefined,d=>{
      d.kanban.tec_dev.periodos.velho={rotulo:'Velho',inicio:'2026-12-01',fim:'2026-12-10',status:'fechado',criadoPor:'gestor',criadoEm:1,fechadoPor:'gestor',fechadoEm:1};
      d.kanban.tec_dev.relatorios.velho={varejo:{info:{farol:'ok',tipo:'Run'},epics:{e1:{...epic,planoFim:'2027-02-01'}}}};
      d.kanban.tec_dev.relatorios.fev={varejo:{info:{farol:'ok',tipo:'Run'},epics:{e2:{...epic,nome:'Outro',planoIni:'2027-02-02',planoFim:'2027-02-28'}}},fantasma:{info:{farol:'ok',tipo:'Run'},epics:{e1:epic}}};
      d.kanban.tec_dev.planos={varejo:{e2:{planoIni:'2027-02-02',planoFim:'2027-02-28'}}};
    });
    const script=fs.readFileSync(path.join(__dirname,'console_tec_semear_planos.js'),'utf8');
    await g.p.evaluate(()=>{ window.__escritasTodas=[]; });
    await g.p.evaluate(script); await g.p.waitForFunction(()=>!!window._resultadoSemearPlanos);
    const planos=await g.p.evaluate(()=>window.__store.kanban.tec_dev.planos);
    assert.deepEqual(planos.varejo.e1,{planoIni:epic.planoIni,planoFim:epic.planoFim},'e1: vence o plano do período mais recente (jan, não o "velho" de dezembro)');
    assert.equal(planos.fantasma,undefined,'squad que não existe na config fica de fora');
    const [w]=await validar(g.p,'gestor',1);
    assert.deepEqual(Object.keys(w.v).sort(),['planos/varejo/e1'],'só grava o que falta/está diferente (e2 já estava certo)');
    await g.p.evaluate(()=>{ window.__escritasTodas=[]; window._resultadoSemearPlanos=null; });
    await g.p.evaluate(script); await g.p.waitForFunction(()=>!!window._resultadoSemearPlanos);
    await validar(g.p,'gestor',0);
    assert.deepEqual(g.errs,[]);
    console.log('✅ Semear planos: mais recente vence, só squad existente, idempotente e aceito pelas regras como gestor.');
  }finally{ await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
