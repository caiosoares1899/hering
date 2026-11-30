// Radar dev com Firebase simulado. Cada escrita do editor passa pelas regras reais.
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
const url=(process.env.BASE_URL||'http://127.0.0.1:8941')+'/okr-dev.html?torre=digital';
const base='kanban/tec_dev';
const contas={gestor:'gestor',resp:'resp',diretoria:'diretoria',adm:'adm',admresp:'admresp',comum:'comum',nova:'nova'};
const auth=uid=>({uid,token:{email:uid+'@ciahering.com.br',firebase:{sign_in_provider:'google.com'}}});
const periodo={rotulo:'Período atual',inicio:'2027-02-01',fim:'2027-02-20',status:'aberto',criadoPor:'gestor',criadoEm:3,anterior:'jan'};
const epic={nome:'Integração da loja',avanco:35,planoIni:'2027-01-10',planoFim:'2027-03-10',ini:'2027-01-14',fim:'2027-03-13',farol:'watch'};
const seed=()=>({kanban:{
  usuarios:Object.fromEntries(Object.keys(contas).map(uid=>[uid,{role:uid==='adm'||uid==='admresp'?'adm':'membro',uid,inscrito:true,torre:'digital',init:'XX'}])),
  usuarios_publicos:{nova:{nome:'Pessoa Nova',init:'PN'}},
  tec_dev:{
    config:{gestores:{gestor:true},acesso:{resp:true,diretoria:true,admresp:true},editores:{varejo:{resp:true},dados:{admresp:true}},squads:{varejo:{nome:'Varejo',area:'RetailSync'},dados:{nome:'Dados',area:'Dados'}}},
    periodos:{jan:{...periodo,anterior:null,rotulo:'Anterior',inicio:'2027-01-01',fim:'2027-01-20',status:'fechado',fechadoPor:'adm',fechadoEm:2},fev:periodo},
    relatorios:{jan:{varejo:{info:{farol:'ok',tipo:'Grow',entrega:{previsib:77,leadTime:5},estabilidade:{incidentes:2,falhaMudanca:4}},epics:{e1:epic}}}}
  }
}});
const escritas=[];
const painel=p=>p.locator('#okr-tec-wrap');
const botao=(p,name)=>p.getByRole('button',{name,exact:true});
async function abrir(browser,uid,viewport={width:1280,height:900}){
  const data=seed(),session=auth(uid);
  const ctx=await browser.newContext({viewport});
  await fake.install(ctx,data);
  const bloqueadas=['config','periodos','relatorios/fev','relatorios/jan'].filter(p=>!check(rules,data,'read',base+'/'+p,session)).map(p=>base+'/'+p);
  await ctx.addInitScript(paths=>{window.__denyGet=p=>paths.includes(p);},bloqueadas);
  const p=await ctx.newPage(); p.setDefaultTimeout(8000);
  await p.goto(url,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>!!window.__authCb);
  await p.evaluate(uid=>window.__authCb({uid,email:uid+'@ciahering.com.br',displayName:uid,providerData:[{providerId:'google.com'}]}),uid);
  await p.waitForFunction(()=>window.__log.some(([,path])=>path.endsWith('tec_dev/config')));
  if(uid==='comum') return {ctx,p};
  await p.getByRole('tab',{name:/Tecnologia/}).click();
  await painel(p).getByRole('heading',{name:'Acompanhamento de entregas'}).waitFor();
  return {ctx,p};
}
async function validar(p,uid,esperadas){
  const writes=await p.evaluate(base=>(window.__escritasTodas||[]).filter(w=>w.p===base||w.p.startsWith(base+'/')),base);
  assert.equal(writes.length,esperadas,uid);
  for(const w of writes){
    assert.ok(w.tipo==='set'||w.tipo==='update');
    const mapa=w.tipo==='set'?{[w.p]:w.v}:Object.fromEntries(Object.entries(w.v).map(([k,v])=>[w.p+'/'+k,v]));
    const ok=update(rules,w.antes,auth(uid),mapa);
    escritas.push({papel:uid,operacao:w.tipo,regra:ok?'permitida':'negada',caminhos:Object.keys(mapa).join(', ')});
    assert.ok(ok,JSON.stringify(escritas.at(-1)));
  }
  return writes;
}
// /melhoriauiux 30/11: as ferramentas do gestor ficam em "⚙️ Gestão do acompanhamento" (recolhida), e o aberto/fechado sobrevive ao redesenho
const abrirSecao=(p,nome)=>p.evaluate(n=>{ const ds=[...document.querySelectorAll('#okr-tec-wrap details')]; const t=d=>d.firstElementChild?.textContent.trim();
  const g=ds.find(d=>t(d)==='⚙️ Gestão do acompanhamento'); if(g) g.open=true; const d=ds.find(d=>t(d)===n); if(d) d.open=true; },nome);
async function fechado(p){
  await painel(p).locator('.okr-tec-per').filter({hasText:/🔒 Fechado$/}).waitFor();
}
(async()=>{
  const browser=await chromium.launch({executablePath:chrome});
  try{
    const g=await abrir(browser,'gestor');
    const pg=painel(g.p);
    await abrirSecao(g.p,'Configurar squads e pessoas');
    await pg.getByLabel('Identificador da squad',{exact:true}).fill('nova-squad');
    await pg.getByLabel('Nome da squad',{exact:true}).fill('Nova squad');
    await botao(g.p,'Salvar squad').click();
    await abrirSecao(g.p,'Configurar squads e pessoas');
    await pg.getByLabel('Buscar no diretório',{exact:true}).fill('Pessoa');
    await pg.getByLabel('Pessoa',{exact:true}).selectOption('nova');
    await pg.getByLabel('Pode ler o acompanhamento').check();
    await pg.getByLabel('Responsável por Varejo').check();
    await botao(g.p,'Salvar acesso da pessoa').click();
    await abrirSecao(g.p,'Configurar squads e pessoas');
    await pg.getByLabel('Buscar no diretório',{exact:true}).fill('Pessoa');
    await pg.getByLabel('Pessoa',{exact:true}).selectOption('nova');
    await pg.getByLabel('Pode ler o acompanhamento').uncheck();
    await botao(g.p,'Salvar acesso da pessoa').click();
    const novo=pg.locator('details[data-k="gestao:novo"]');
    await abrirSecao(g.p,'Criar período');
    await novo.getByLabel('Rótulo',{exact:true}).fill('Período novo');
    await novo.getByLabel('Início do período',{exact:true}).fill('2027-03-01');
    await novo.getByLabel('Fim do período',{exact:true}).fill('2027-02-28');
    assert.match(await novo.getByLabel('Fim do período',{exact:true}).evaluate(n=>n.validationMessage),/posterior/);
    await novo.getByLabel('Fim do período',{exact:true}).fill('2027-03-20');
    await botao(g.p,'Criar período').click();
    await pg.getByLabel('Período',{exact:true}).getByText('Período novo · Aberto',{exact:true}).waitFor({state:'attached'});
    const editar=pg.locator('details[data-k="gestao:editar"]');
    await abrirSecao(g.p,'Editar período');
    await editar.getByLabel('Rótulo',{exact:true}).fill('Período revisado');
    await botao(g.p,'Salvar período').click();
    await pg.getByText('Período revisado · Aberto',{exact:true}).waitFor({state:'attached'});
    assert.equal(await botao(g.p,'Fechar período').count(),1,'gestor também fecha (a regra deixa)');
    const gWrites=await validar(g.p,'gestor',5);
    assert.equal(gWrites[4].v.criadoEm,gWrites[3].v.criadoEm);
    assert.equal(gWrites[1].v['config/acesso/nova'],true);
    assert.equal(gWrites[1].v['config/editores/varejo/nova'],true);
    assert.equal(gWrites[2].v['config/editores/varejo/nova'],null);
    assert.equal(gWrites[3].v.anterior,'jan');
    await g.ctx.close();

    const r=await abrir(browser,'resp');
    const pr=painel(r.p);
    await pr.locator('summary').filter({hasText:/^Varejo/}).click();
    assert.match(await pr.textContent(),/Período anterior: previsibilidade 77% · 2 incidente/);
    assert.equal(await pr.getByLabel('Início planejado').inputValue(),epic.planoIni);
    assert.equal(await pr.getByLabel('Início planejado').evaluate(n=>n.readOnly),true);
    await pr.getByLabel('Objetivo',{exact:true}).fill('<b>Texto literal</b>');
    await pr.getByLabel('Farol',{exact:true}).selectOption('risk');
    await pr.getByLabel('Entregas do período',{exact:true}).fill('Entrega um\nEntrega dois');
    await botao(r.p,'Salvar acompanhamento').click();
    await pr.getByText(/Tendência: ▼ Piorou/).waitFor({state:'attached'});
    const [w]=await validar(r.p,'resp',1);
    const info=w.v['relatorios/fev/varejo/info'];
    assert.equal(info.objetivo,'<b>Texto literal</b>');
    assert.equal(w.v['relatorios/fev/varejo/epics/e1'].planoFim,epic.planoFim);
    const deck=new URL(await pr.getByRole('link',{name:/Apresentar/}).getAttribute('href'));
    assert.equal(deck.search,'?deck=tecnologia&amb=dev&per=fev');
    const rejeitado=(uid,mapa)=>{
      const ok=update(rules,w.antes,auth(uid),mapa);
      escritas.push({papel:uid,operacao:'tentativa bloqueada',regra:ok?'permitida':'negada',caminhos:Object.keys(mapa).join(', ')});
      assert.equal(ok,false,uid);
    };
    rejeitado('resp',{[base+'/relatorios/fev/dados/info']:info});
    rejeitado('resp',{[base+'/relatorios/fev/varejo/epics/e1']:{...epic,planoFim:'2027-03-01'}});
    for(const uid of ['diretoria','adm']) rejeitado(uid,{[base+'/relatorios/fev/varejo/info']:{...info,atualizadoPor:uid}});
    await pr.locator('summary').filter({hasText:/^Dados/}).click();
    assert.equal(await pr.locator('details[data-k="sq:dados"]').getByRole('button',{name:'Salvar acompanhamento'}).count(),0,'squad que não é dele: sem Salvar');   // a Varejo segue aberta depois de salvar (/melhoriauiux 30/11)
    await r.ctx.close();

    const d=await abrir(browser,'diretoria');
    assert.equal(await botao(d.p,'Salvar acompanhamento').count(),0);
    await validar(d.p,'diretoria',0);
    await d.ctx.close();

    const a=await abrir(browser,'adm');
    assert.equal(await painel(a.p).locator('details').count(),0);
    await botao(a.p,'Fechar período').click();
    await a.p.locator('#_uimp-ok').click();
    await fechado(a.p);
    const [close]=await validar(a.p,'adm',1);
    assert.equal(close.v.status,'fechado');
    assert.equal(close.v.fechadoPor,'adm');
    assert.equal(await a.p.evaluate(base=>window.__log.some(([,p])=>p.startsWith(base+'/relatorios')),base),false);
    await a.ctx.close();

    // ADM que também é responsável (revisão da #2066): usa a aba como responsável — lê, edita a própria squad — e ainda fecha o período
    const ar=await abrir(browser,'admresp');
    const par=painel(ar.p);
    assert.equal(await botao(ar.p,'Fechar período').count(),1);
    await par.locator('summary').filter({hasText:/^Dados/}).click();
    assert.equal(await par.getByLabel('Farol',{exact:true}).inputValue(),'','relatório novo começa sem farol');
    await par.getByLabel('Farol',{exact:true}).selectOption('watch');
    await botao(ar.p,'Salvar acompanhamento').click();
    await par.locator('summary').filter({hasText:/^Dados.*Em atenção/}).waitFor({state:'attached'});
    const [wa]=await validar(ar.p,'admresp',1);
    assert.equal(wa.v['relatorios/fev/dados/info'].farol,'watch');
    await ar.ctx.close();

    const c=await abrir(browser,'comum');
    assert.equal(await c.p.getByRole('tab',{name:/Tecnologia/}).count(),0);
    await validar(c.p,'comum',0);
    await c.ctx.close();

    const cap=process.env.CAPTURAS;
    if(cap) fs.mkdirSync(cap,{recursive:true});
    for(const width of [1280,390]){
      const r=await abrir(browser,'resp',{width,height:900});
      await painel(r.p).locator('summary').filter({hasText:/^Varejo/}).click();
      for(const [tema,valor] of [['abrolhos',''],['lencois','light'],['vice','vice']]){
        await r.p.evaluate(t=>document.documentElement.dataset.theme=t,valor);
        const overflow=await r.p.evaluate(()=>document.documentElement.scrollWidth>innerWidth || document.querySelector('#okr-tec-wrap').scrollWidth>document.querySelector('#okr-tec-wrap').clientWidth+1);
        assert.equal(overflow,false,width+' '+tema);
        if(cap){
          await r.p.evaluate(()=>window.scrollTo(0,0));
          await r.p.screenshot({path:path.join(cap,width+'-'+tema+'.png'),fullPage:true});
        }
      }
      await r.ctx.close();
    }
    console.table(escritas);
    console.log('✅ Editor em 1280/390 px, 3 temas e regras por papel.');
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
