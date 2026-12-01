// 🛰️ Editor do acompanhamento de Tecnologia (quadro Tecnologia do Radar dev): lista no padrão da Digital + modal da squad com 💾 Salvar
// (30/11/2026, substitui a "ficha viva") e Gestão numa tela (T9). Entra pelo seletor "🗂️ Trocar quadro".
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
const sai=async (p,loc)=>{ await loc.press('Tab'); await p.waitForTimeout(250); };   // sair do campo = gravar
(async()=>{
  const browser=await chromium.launch({executablePath:chrome});
  try{
    const capturas=process.env.CAPTURAS_CADASTRO;
    if(capturas) fs.mkdirSync(capturas,{recursive:true});
    for(const width of [1280,390]){
      for(const vazio of [true,false]){
        const {ctx,p}=await abrir(browser,'gestor',{width,height:900},db=>{
          if(vazio){db.kanban.tec_dev.periodos={};db.kanban.tec_dev.config.squads={};}
        });
        const gestao=painel(p).locator('details[data-k="gestao"]');
        if(!vazio) await gestao.locator('summary').click();
        assert.equal(await gestao.getByRole('heading',{name:'Períodos',exact:true}).isVisible(),true);
        assert.equal(await gestao.getByRole('heading',{name:'Acesso de leitura',exact:true}).isVisible(),true);
        if(vazio){
          assert.equal(await painel(p).getByLabel('Período',{exact:true}).isVisible(),false);
          const acao=gestao.getByRole('button',{name:'＋ Período'});
          await acao.press('Enter');
          assert.equal(await acao.getAttribute('aria-expanded'),'true');
          assert.equal(await gestao.getByLabel('Rótulo do período',{exact:true}).evaluate(el=>el===document.activeElement),true);
          const inicio=await gestao.getByLabel('Início do período',{exact:true}).inputValue();
          const fim=await gestao.getByLabel('Fim do período',{exact:true}).inputValue();
          assert.equal(new Date(inicio).getUTCDay(),1,'o primeiro período começa na segunda-feira');
          assert.equal((Date.parse(fim)-Date.parse(inicio))/86400000,6,'a sugestão inclui sete dias');
          await gestao.getByRole('button',{name:'Cancelar',exact:true}).click();
          assert.equal(await acao.getAttribute('aria-expanded'),'false');
          assert.equal(await acao.evaluate(el=>el===document.activeElement),true);
        }
        for(const [nome,tema] of [['abrolhos',''],['lencois','light'],['vice','vice']]){
          await p.evaluate(t=>document.documentElement.dataset.theme=t,tema);
          const cabe=await gestao.evaluate(el=>el.scrollWidth<=el.clientWidth+1 && document.documentElement.scrollWidth<=innerWidth);
          assert.ok(cabe,width+' '+nome+' '+vazio);
          if(capturas){
            await p.evaluate(()=>window.scrollTo(0,0));
            await p.screenshot({path:path.join(capturas,(vazio?'vazio':'cadastro')+'-'+width+'-'+nome+'.png'),fullPage:true});
          }
        }
        await validar(p,'gestor',0);
        await ctx.close();
      }
    }
    console.log('✅ Gestão vazia e preenchida, 1280/390 px, três temas e foco por teclado.');

    const nav=await abrir(browser,'gestor');
    const pnl=painel(nav.p), seletor=pnl.getByLabel('Período',{exact:true});
    await seletor.selectOption('jan');
    await pnl.locator('.okr-tec-per').filter({hasText:/🔒 Fechado$/}).waitFor();
    assert.equal(new URL(nav.p.url()).searchParams.get('per'),'jan','o endereço acompanha o seletor');
    await pnl.locator('details[data-k="gestao"] summary').click();
    await pnl.getByRole('button',{name:/Período atual/}).click();
    await pnl.locator('.okr-tec-per').filter({hasText:/Em preenchimento$/}).waitFor();
    assert.equal(new URL(nav.p.url()).searchParams.get('per'),'fev','o endereço acompanha a Gestão');
    assert.equal(new URL(nav.p.url()).searchParams.get('torre'),'digital','mantém os parâmetros do Radar');
    await seletor.selectOption('jan');
    await pnl.locator('.okr-tec-per').filter({hasText:/🔒 Fechado$/}).waitFor();
    await nav.p.reload({waitUntil:'domcontentloaded'});
    await nav.p.waitForFunction(()=>!!window.__authCb);
    await nav.p.evaluate(()=>window.__authCb({uid:'gestor',email:'gestor@ciahering.com.br',displayName:'gestor',providerData:[{providerId:'google.com'}]}));
    await seletor.waitFor();
    assert.equal(await seletor.inputValue(),'jan','recarregar mantém o período escolhido');
    await validar(nav.p,'gestor',0);
    await nav.ctx.close();


    // O botão de repetir envia o mesmo ID e seleciona o período quando a tentativa funciona.
    const tent=await abrir(browser,'gestor',undefined,data=>{ data.kanban.tec_dev.periodos={}; });
    const pTent=painel(tent.p);
    await tent.p.evaluate(base=>{ window.__denySet=(p,v)=>p===base&&Object.keys(v).some(k=>k.startsWith('periodos/p-')); },base);
    await pTent.getByRole('button',{name:'＋ Período'}).click();
    await pTent.getByLabel('Rótulo do período',{exact:true}).fill('Período para repetir');
    await pTent.getByRole('button',{name:'Criar período'}).click();
    const repetir=pTent.getByRole('button',{name:'tentar de novo'});
    await repetir.waitFor();
    await tent.p.evaluate(()=>{ delete window.__denySet; });
    await repetir.click();
    const periodoRep=pTent.getByLabel('Período',{exact:true});
    await periodoRep.getByText('Período para repetir · Aberto',{exact:true}).waitFor({state:'attached'});
    const [primeira,segunda]=await validar(tent.p,'gestor',2);
    const chave=Object.keys(primeira.v)[0];
    assert.deepEqual(segunda.v,primeira.v,'a nova tentativa preserva o ID e os dados');
    assert.equal(await periodoRep.inputValue(),chave.split('/')[1]);
    await tent.ctx.close();

    const ficha=await abrir(browser,'resp',undefined,data=>{
      data.kanban.tec_dev.relatorios.fev={varejo:{info:{farol:'ok',tipo:'Grow',entregas:['Entrega original'],atualizadoPor:'resp',atualizadoEm:1}}};
    });
    const abrirFicha=()=>painel(ficha.p).locator('.okr-tec-row[data-sq="varejo"]').click();
    await abrirFicha();
    const mf=ficha.p.locator('.okr-tec-modal');
    const metrica=mf.getByLabel('Previsibilidade (%)',{exact:true});
    await metrica.fill('0');
    await mf.getByRole('button',{name:'Cancelar',exact:true}).click();
    const descartar=ficha.p.locator('#_uimp-ok');
    await descartar.waitFor({state:'visible',timeout:2000});
    await ficha.p.locator('#_uimp-cancel').click();
    assert.equal(await metrica.inputValue(),'0','continuar editando preserva o zero na métrica');
    await metrica.fill('');
    await mf.getByRole('button',{name:'Cancelar',exact:true}).click();
    await ficha.p.locator('#okr-tec-ov').waitFor({state:'hidden',timeout:3000});
    await validar(ficha.p,'resp',0);

    await abrirFicha();
    await mf.getByText('Entrega original',{exact:true}).click();
    await mf.getByLabel('Editar: Entrega original',{exact:true}).fill('Entrega revisada');
    const critico=mf.getByRole('radio',{name:/Crítico/});
    await critico.click();
    assert.equal(await critico.getAttribute('aria-checked'),'true','sair da edição da entrega não engole o clique no farol');
    await mf.getByText('Entrega revisada',{exact:true}).click();
    const edicao=mf.getByLabel('Editar: Entrega revisada',{exact:true});
    await edicao.fill('Texto para cancelar');
    await edicao.press('Escape');
    await mf.getByText('Entrega revisada',{exact:true}).click();
    await edicao.fill('Entrega salva');
    await mf.getByRole('button',{name:'💾 Salvar'}).click();
    await ficha.p.locator('#okr-tec-ov').waitFor({state:'hidden',timeout:3000});
    const [wFicha]=await validar(ficha.p,'resp',1);
    assert.deepEqual(wFicha.v['relatorios/fev/varejo/info/entregas'],['Entrega salva']);
    await ficha.ctx.close();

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
    const rotuloNovo=pg.getByLabel('Rótulo do período',{exact:true});
    const inicioNovo=pg.getByLabel('Início do período',{exact:true});
    const fimNovo=pg.getByLabel('Fim do período',{exact:true});
    assert.equal(await inicioNovo.inputValue(),'2027-02-21','sugere o dia seguinte ao último período existente');
    assert.equal(await fimNovo.inputValue(),'2027-02-27');
    assert.equal(await rotuloNovo.inputValue(),'Semana de 21/02/2027 a 27/02/2027');
    await inicioNovo.fill('2027-12-29');
    assert.equal(await fimNovo.inputValue(),'2028-01-04','a semana atravessa a virada de ano');
    assert.equal(await rotuloNovo.inputValue(),'Semana de 29/12/2027 a 04/01/2028');
    await rotuloNovo.fill('Período novo');

    await pg.getByLabel('Início do período',{exact:true}).fill('2027-03-01');
    await pg.getByLabel('Fim do período',{exact:true}).fill('2027-02-28');
    assert.match(await pg.getByLabel('Fim do período',{exact:true}).evaluate(n=>n.validationMessage),/posterior/);
    await pg.getByLabel('Fim do período',{exact:true}).fill('2027-03-20');
    assert.equal(await rotuloNovo.inputValue(),'Período novo','preserva o rótulo digitado pelo gestor');
    await g.p.evaluate(base=>{
      const atualizar=window._update;
      const espera=new Promise(resolve=>{window.__liberarCriacao=resolve;});
      window._update=async (ref,mapa)=>{
        if(ref.p===base&&Object.keys(mapa).some(k=>k.startsWith('periodos/p-'))) await espera;
        return atualizar(ref,mapa);
      };
    },base);
    // fev está aberto: o botão fecha a semana atual e cria a nova apontando para ela (decisão do Caio, 01/12). Clique duplo sem querer só abre e
    // cancela o diálogo (o 2º clique cai no fundo); com a gravação pendente, um 2º envio não grava de novo.
    const criar=pg.getByRole('button',{name:'Fechar "Período atual" e criar'});
    await criar.click();
    await g.p.locator('#_uimp-ok').click();
    await g.p.waitForFunction(()=>[...document.querySelectorAll('#okr-tec-novo-periodo button[type=submit]')][0]?.disabled===true);
    await g.p.evaluate(()=>document.getElementById('okr-tec-novo-periodo').requestSubmit());
    assert.equal(await g.p.locator('#_uimp-ok').count(),0,'com a gravação pendente, o 2º envio não abre outro diálogo');
    assert.equal(await criar.isDisabled(),true,'criação fica desabilitada enquanto a escrita está pendente');
    await g.p.evaluate(()=>window.__liberarCriacao());
    await pg.getByLabel('Período',{exact:true}).getByText('Período novo · Aberto',{exact:true}).waitFor({state:'attached'});
    const gravacoesPeriodo=(await escritasDe(g.p)).filter(w=>Object.keys(w.v).some(k=>k.startsWith('periodos/p-')));
    assert.equal(gravacoesPeriodo.length,1,'clique duplo em Criar período dispara uma única gravação');
    await g.p.evaluate(()=>{ document.querySelector('details[data-k="gestao"]').open=true; }); await g.p.waitForTimeout(300);
    const rot=pg.getByLabel('Rótulo',{exact:true}); await rot.fill('Período revisado'); await sai(g.p,rot);
    const gw=await validar(g.p,'gestor',6);
    assert.equal(gw[0].v['config/squads/nova-squad']?.nome,'Nova squad','id da squad nasce do nome (slug)');
    assert.equal(gw[1].v['config/acesso/nova'],true); assert.equal(gw[1].v['config/editores/varejo/nova'],true);
    assert.equal(gw[2].v['config/acesso/nova'],null); assert.equal(gw[2].v['config/editores/varejo/nova'],null);
    assert.equal(gw[3].p,base+'/periodos/fev'); assert.equal(gw[3].v.status,'fechado','fecha a semana aberta antes');
    assert.equal(Object.values(gw[4].v)[0].anterior,'fev','a nova semana aponta para a que acabou de fechar (não pula para a fechada mais antiga)');
    assert.equal(Object.values(gw[5].v)[0].rotulo,'Período revisado');
    await g.ctx.close();

    // ── Responsável: abrir → editar → 💾 Salvar (uma gravação só, campo a campo) ──
    const r=await abrir(browser,'resp');
    const pr=painel(r.p), M=r.p.locator('.okr-tec-modal'), salvar=M.getByRole('button',{name:'💾 Salvar'});
    await pr.locator('.okr-tec-row[data-sq="varejo"]').click();
    assert.equal(await salvar.isDisabled(),true,'sem farol: Salvar desligado');
    assert.match(await M.locator('.pc-footer').textContent(),/Escolha o farol para salvar/);
    const e1=M.locator('[data-ep="e1"]');
    assert.match(await e1.textContent(),/do período anterior/,'epic do período anterior vem oferecido');
    assert.equal(await e1.getByLabel('Início planejado').inputValue(),epic.planoIni);
    assert.equal(await e1.getByLabel('Início planejado').evaluate(n=>n.readOnly),true,'plano herdado travado para o responsável');
    await M.getByRole('radio',{name:/Crítico/}).click();
    assert.equal(await salvar.isDisabled(),false);
    await M.getByLabel('Objetivo (vira KR em 2027)').fill('<b>Texto literal</b>');
    await M.getByLabel('Previsibilidade (%)').fill('80');
    await r.p.evaluate(()=>{ window.__escritasTodas=[]; });
    await salvar.click(); await r.p.waitForTimeout(250);
    assert.match(await M.locator('.okr-tec-status').textContent(),/Entrega: preencha os dois valores/,'métrica pela metade não grava');
    assert.equal((await escritasDe(r.p)).length,0);
    await M.getByLabel('Lead time (dias)').fill('6');
    const novoItem=M.getByLabel('Entregas do período: novo item');
    await novoItem.fill('Entrega um'); await novoItem.press('Enter'); await M.getByLabel('Entregas do período: novo item').fill('Entrega dois'); await M.getByLabel('Entregas do período: novo item').press('Enter');
    // ⋯ do epic herdado: Excluir desligado, com o motivo
    await e1.getByRole('button',{name:/Mais ações: epic/}).click();
    assert.equal(await r.p.getByRole('menuitem',{name:/Excluir epic/}).isDisabled(),true,'epic herdado não se exclui');
    await r.p.keyboard.press('Escape');
    assert.equal(await r.p.locator('.okr-tec-menu').count(),0); assert.equal(await r.p.locator('#okr-tec-ov').evaluate(n=>n.classList.contains('open')),true,'Esc fecha só o menu');
    // epic novo: criar, excluir pelo ⋯, Desfazer, preencher
    await M.getByRole('button',{name:'+ Adicionar epic'}).click();
    const e0=M.locator('[data-ep="e0"]');   // e1 é do período anterior: o id novo nunca reaproveita
    await e0.getByRole('button',{name:/Mais ações: epic/}).click();
    await r.p.getByRole('menuitem',{name:/Excluir epic/}).click();
    assert.equal(await M.locator('[data-ep="e0"]').count(),0,'epic criado sem querer: excluído');
    await r.p.getByRole('button',{name:'Desfazer'}).click();
    assert.equal(await M.locator('[data-ep="e0"]').count(),1,'Desfazer devolve o epic');
    await e0.getByLabel('Nome do epic').fill('Epic novo');
    for(const [l,v] of [['Início planejado','2027-02-02'],['Fim planejado','2027-02-28'],['Início atual','2027-02-02'],['Fim atual','2027-03-05']]) await e0.getByLabel(l).fill(v);
    assert.match(await e0.textContent(),/atrasou em relação ao plano/);
    await salvar.click(); await r.p.locator('#okr-tec-ov.open').waitFor({state:'detached'}).catch(()=>{});
    await r.p.waitForFunction(()=>!document.getElementById('okr-tec-ov').classList.contains('open'));
    const [w1]=await validar(r.p,'resp',1);
    const k=Object.keys(w1.v).map(x=>x.replace('relatorios/fev/varejo/','')).sort();
    assert.deepEqual(k,['epics/e0','epics/e1','info/atualizadoEm','info/atualizadoPor','info/entrega','info/entregas','info/farol','info/objetivo','info/tipo','uso/varejo'],'grava só o que mudou (+ o marcador de uso): '+k);
    assert.equal(w1.v['relatorios/fev/varejo/info/objetivo'],'<b>Texto literal</b>');
    assert.deepEqual(w1.v['relatorios/fev/varejo/info/entregas'],['Entrega um','Entrega dois']);
    assert.equal(w1.v['relatorios/fev/varejo/epics/e1'].planoFim,epic.planoFim,'herdado vai com o plano do anterior');
    assert.match(await pr.locator('.okr-tec-row[data-sq="varejo"]').textContent(),/Crítico/,'a linha acompanha o que foi salvo');
    // falha: o banco recusa → a ficha fica aberta com o valor e diz o porquê; de novo, sem recusa, grava
    await pr.locator('.okr-tec-row[data-sq="varejo"]').click();
    await r.p.evaluate(()=>{ window.__denySet=(p,v)=>!!(v && typeof v==='object' && Object.keys(v).some(k=>/info\/valorEsperado/.test(k))); window.__escritasTodas=[]; });
    await M.getByLabel('Valor esperado').fill('20% menos falhas');
    await salvar.click(); await r.p.waitForTimeout(300);
    assert.match(await M.locator('.okr-tec-status').textContent(),/banco recusou/);
    assert.equal(await M.getByLabel('Valor esperado').inputValue(),'20% menos falhas');
    await r.p.evaluate(()=>{ window.__denySet=null; window.__escritasTodas=[]; });
    await salvar.click(); await r.p.waitForFunction(()=>!document.getElementById('okr-tec-ov').classList.contains('open'));
    const [w2]=await validar(r.p,'resp',1);
    assert.deepEqual(Object.keys(w2.v).filter(x=>!x.startsWith('uso/')).map(x=>x.split('/').pop()).sort(),['atualizadoEm','atualizadoPor','valorEsperado'],'segunda gravação: só o campo mudado');
    // epic já salvo: o responsável não exclui (só gestor), e o menu diz por quê
    await pr.locator('.okr-tec-row[data-sq="varejo"]').click();
    await M.locator('[data-ep="e0"]').getByRole('button',{name:/Mais ações: epic/}).click();
    const exc=r.p.getByRole('menuitem',{name:/Excluir epic/});
    assert.equal(await exc.isDisabled(),true); assert.match(await exc.textContent(),/só um gestor exclui/);
    await r.p.keyboard.press('Escape'); await M.getByRole('button',{name:'Cancelar'}).click();
    const deck=new URL(await pr.getByRole('link',{name:/Apresentar/}).getAttribute('href'));
    assert.equal(deck.search,'?deck=tecnologia&amb=dev&per=fev');
    const antes=w2.antes;
    const rejeitado=(uid,mapa)=>{ const ok=update(rules,antes,auth(uid),mapa); escritas.push({papel:uid,operacao:'tentativa bloqueada',regra:ok?'permitida':'negada',caminhos:Object.keys(mapa).map(k=>k.replace(base+'/','')).join(', ')}); assert.equal(ok,false,uid+' não deveria gravar '+Object.keys(mapa)); };
    rejeitado('resp',{[base+'/relatorios/fev/dados/info/objetivo']:'x',[base+'/relatorios/fev/dados/info/atualizadoPor']:'resp',[base+'/relatorios/fev/dados/info/atualizadoEm']:Date.now()});
    rejeitado('resp',{[base+'/relatorios/fev/varejo/epics/e1']:{...epic,planoFim:'2027-03-01'}});
    rejeitado('resp',{[base+'/relatorios/fev/varejo/epics/e0']:null});
    for(const uid of ['diretoria','adm']) rejeitado(uid,{[base+'/relatorios/fev/varejo/info/objetivo']:'x',[base+'/relatorios/fev/varejo/info/atualizadoPor']:uid,[base+'/relatorios/fev/varejo/info/atualizadoEm']:Date.now()});
    // squad que não é dele: a ficha abre só para ler
    await pr.locator('.okr-tec-row[data-sq="dados"]').click();
    assert.equal(await M.getByRole('button',{name:'💾 Salvar'}).count(),0,'squad de outra pessoa: sem Salvar');
    assert.equal(await M.getByLabel('Objetivo (vira KR em 2027)').evaluate(n=>n.readOnly),true);
    assert.equal(await M.getByRole('radio',{name:/Crítico/}).isDisabled(),true);
    await M.locator('.pc-footer').getByRole('button',{name:'Fechar',exact:true}).click();
    assert.deepEqual(r.errs,[]);
    await r.ctx.close();

    // ── Gestor: muda o plano de um epic salvo e exclui outro (as duas gravações que só o gestor pode) ──
    const g2=await abrir(browser,'gestor',undefined,d=>{ d.kanban.tec_dev.relatorios.fev={varejo:{info:{farol:'ok',tipo:'Grow',atualizadoPor:'resp',atualizadoEm:1},epics:{e0:{...epic,nome:'Epic salvo'},e2:{...epic,nome:'Epic a excluir'}}}}; });
    await painel(g2.p).locator('.okr-tec-row[data-sq="varejo"]').click();
    const MG=g2.p.locator('.okr-tec-modal');
    assert.equal(await MG.locator('[data-ep="e0"]').getByLabel('Fim planejado').evaluate(n=>n.readOnly),false,'gestor ajusta o plano');
    await MG.locator('[data-ep="e0"]').getByLabel('Fim planejado').fill('2027-03-20');
    await MG.locator('[data-ep="e2"]').getByRole('button',{name:/Mais ações: epic/}).click();
    await g2.p.getByRole('menuitem',{name:/Excluir epic/}).click();
    await g2.p.evaluate(()=>{ window.__escritasTodas=[]; });
    await MG.getByRole('button',{name:'💾 Salvar'}).click();
    await g2.p.waitForFunction(()=>!document.getElementById('okr-tec-ov').classList.contains('open'));
    const [wg]=await validar(g2.p,'gestor',1);
    assert.equal(wg.v['relatorios/fev/varejo/epics/e2'],null,'gestor exclui epic salvo (null)');
    assert.equal(wg.v['relatorios/fev/varejo/epics/e0'].planoFim,'2027-03-20','gestor muda o plano');
    assert.ok(!('relatorios/fev/varejo/epics/e1' in wg.v) || wg.v['relatorios/fev/varejo/epics/e1'].planoFim===epic.planoFim);
    assert.deepEqual(g2.errs,[]);
    await g2.ctx.close();

    // ── 🔒 Trava da ficha: uma pessoa editando por vez ──
    const T=base+'/travas/fev/varejo';
    const tv=await abrir(browser,'resp');
    const ptv=painel(tv.p), MT=tv.p.locator('.okr-tec-modal');
    // 1) outra pessoa já está editando: abre em leitura, dizendo quem
    await tv.p.evaluate(t=>window.__fakeExterno(t,{uid:'gestor',who:'Gestora Ana',sid:'outraaba1',ts:Date.now()}),T);
    await ptv.locator('.okr-tec-row[data-sq="varejo"]').click();
    assert.match(await MT.locator('.pc-footer').textContent(),/Gestora Ana está editando esta squad agora/);
    assert.equal(await MT.getByRole('button',{name:'💾 Salvar'}).count(),0,'em leitura: sem Salvar');
    assert.equal(await tv.p.evaluate(t=>window.__store&&JSON.stringify(t.split('/').reduce((a,k)=>a&&a[k],window.__store)),T),JSON.stringify({uid:'gestor',who:'Gestora Ana',sid:'outraaba1',ts:await tv.p.evaluate(t=>t.split('/').reduce((a,k)=>a&&a[k],window.__store).ts,T)}),'não toma a trava da Ana');
    // 2) a Ana liberou: ✏️ Editar pega a trava e abre editável
    await tv.p.evaluate(t=>window.__fakeExterno(t,null),T);
    await MT.getByRole('button',{name:'✏️ Editar'}).click();
    await MT.getByRole('button',{name:'💾 Salvar'}).waitFor();
    const minha=await tv.p.evaluate(t=>t.split('/').reduce((a,k)=>a&&a[k],window.__store),T);
    assert.equal(minha.uid,'resp','pegou a trava');
    // 3) perdeu a trava no meio da edição (venceu e a Ana assumiu): o rascunho fica e o Salvar espera
    await MT.getByRole('radio',{name:/Em atenção/}).click();
    await MT.getByLabel('Objetivo (vira KR em 2027)').fill('Rascunho que não se perde');
    await tv.p.evaluate(t=>window.__fakeExterno(t,{uid:'gestor',who:'Gestora Ana',sid:'outraaba1',ts:Date.now()}),T);
    await tv.p.waitForTimeout(100);
    assert.match(await MT.locator('.pc-footer').textContent(),/Gestora Ana passou a editar esta squad\. Seu rascunho continua aqui/);
    assert.equal(await MT.getByRole('button',{name:'💾 Salvar'}).isDisabled(),true,'sem a trava, o Salvar espera');
    assert.equal(await MT.getByLabel('Objetivo (vira KR em 2027)').inputValue(),'Rascunho que não se perde','rascunho na tela');
    await MT.getByRole('button',{name:'Tentar de novo'}).click(); await tv.p.waitForTimeout(150);
    assert.equal(await MT.getByRole('button',{name:'💾 Salvar'}).isDisabled(),true,'a Ana ainda está lá: continua esperando');
    await tv.p.evaluate(t=>window.__fakeExterno(t,null),T);
    await MT.getByRole('button',{name:'Tentar de novo'}).click(); await tv.p.waitForTimeout(150);
    assert.equal(await MT.getByRole('button',{name:'💾 Salvar'}).isDisabled(),false,'a edição voltou: salva');
    await tv.p.evaluate(()=>{ window.__escritasTodas=[]; });
    await MT.getByRole('button',{name:'💾 Salvar'}).click();
    await tv.p.waitForFunction(()=>!document.getElementById('okr-tec-ov').classList.contains('open'));
    await tv.p.waitForTimeout(200);
    const [wt]=await validar(tv.p,'resp',1);
    assert.equal(wt.v['relatorios/fev/varejo/info/objetivo'],'Rascunho que não se perde');
    assert.equal(await tv.p.evaluate(t=>t.split('/').reduce((a,k)=>a&&a[k],window.__store)??null,T),null,'fechar solta a trava');
    // 4) outra aba da MESMA conta segurando: esta abre em leitura ("você, em outra aba")
    await tv.p.evaluate(t=>window.__fakeExterno(t,{uid:'resp',who:'Resp',sid:'outraaba9',ts:Date.now()}),T);
    await ptv.locator('.okr-tec-row[data-sq="varejo"]').click();
    assert.match(await MT.locator('.pc-footer').textContent(),/você, em outra aba está editando/);
    await MT.locator('.pc-footer').getByRole('button',{name:'Fechar',exact:true}).click();
    // 5) a trava vencida (5 min sem renovar) não segura ninguém
    await tv.p.evaluate(t=>window.__fakeExterno(t,{uid:'gestor',who:'Gestora Ana',sid:'outraaba1',ts:Date.now()-301000}),T);
    await ptv.locator('.okr-tec-row[data-sq="varejo"]').click();
    await MT.getByRole('button',{name:'💾 Salvar'}).waitFor();
    await MT.getByRole('button',{name:'Cancelar'}).click();
    // 6) a trava não grava e ninguém a segura (sem rede, ou regras antigas antes do deploy): diz isso — nunca inventa um nome
    await tv.p.waitForTimeout(150);
    await tv.p.evaluate(t=>{ window.__fakeExterno(t,null); window.__denySet=p=>p===t; },T);
    await ptv.locator('.okr-tec-row[data-sq="varejo"]').click();
    const msg=await MT.locator('.pc-footer').textContent();
    assert.match(msg,/Não foi possível abrir para edição agora/); assert.doesNotMatch(msg,/está editando/,'sem editor fantasma');
    await tv.p.evaluate(()=>{ window.__denySet=null; });
    await MT.getByRole('button',{name:'✏️ Editar'}).click();
    await MT.getByRole('button',{name:'💾 Salvar'}).waitFor();
    await MT.getByRole('button',{name:'Cancelar'}).click();
    assert.deepEqual(tv.errs,[]);
    await tv.ctx.close();

    // ── 🗑️ Gestor exclui squad sem relatório; com relatório, oferece Arquivar ──
    const gx=await abrir(browser,'gestor');
    await gx.p.evaluate(()=>{ document.querySelector('details[data-k="gestao"]').open=true; }); await gx.p.waitForTimeout(300);
    await gx.p.evaluate(()=>{ window.__escritasTodas=[]; });
    await painel(gx.p).locator('.okr-tec-sqrow[data-sq="varejo"]').getByRole('button',{name:'Excluir a squad Varejo'}).click();
    await gx.p.locator('#_uimp-ok').waitFor();
    assert.match(await gx.p.evaluate(()=>document.body.innerText),/já tem relatório[\s\S]*não pode ser excluída/,'com relatório: explica e oferece Arquivar');
    await gx.p.locator('#_uimp-cancel').click();
    await gx.p.evaluate(()=>{ document.querySelector('details[data-k="gestao"]').open=true; }); await gx.p.waitForTimeout(200);
    await painel(gx.p).locator('.okr-tec-sqrow[data-sq="dados"]').getByRole('button',{name:'Excluir a squad Dados'}).click();
    await gx.p.locator('#_uimp-ok').click(); await gx.p.waitForTimeout(400);
    const [wx]=await validar(gx.p,'gestor',1);
    assert.deepEqual(Object.keys(wx.v).sort(),['config/editores/dados/admresp','config/squads/dados'],'squad e responsáveis no mesmo update');
    assert.equal(await painel(gx.p).locator('.okr-tec-sqrow[data-sq="dados"]').count(),0,'saiu da tabela');
    assert.deepEqual(gx.errs,[]);
    await gx.ctx.close();

    // ── Epic concluído (100%) no período anterior não passa adiante ──
    const c100=await abrir(browser,'resp',undefined,d=>{ d.kanban.tec_dev.relatorios.jan.varejo.epics.e1.avanco=100; });
    await painel(c100.p).locator('.okr-tec-row[data-sq="varejo"]').click(); await c100.p.waitForTimeout(400);
    assert.equal(await c100.p.locator('.okr-tec-modal [data-ep="e1"]').count(),0,'epic 100% do período anterior não é herdado');
    await c100.ctx.close();

    // ── Diretoria: só lê ──
    const d=await abrir(browser,'diretoria');
    await painel(d.p).locator('.okr-tec-row[data-sq="varejo"]').click();
    assert.equal(await d.p.locator('.okr-tec-modal').getByRole('button',{name:'💾 Salvar'}).count(),0);
    assert.match(await d.p.locator('.okr-tec-modal .pc-footer').textContent(),/Você lê esta squad/);
    await validar(d.p,'diretoria',0);
    await d.ctx.close();

    // ── ADM sem acesso: só fecha (sem lista) ──
    const a=await abrir(browser,'adm');
    assert.equal(await painel(a.p).locator('.okr-tec-row').count(),0);
    await a.p.evaluate(base=>{ window.__setDelay=p=>p===base+'/periodos/fev'?1200:0; },base);
    await a.p.getByRole('button',{name:'Fechar período'}).click();
    await a.p.locator('#_uimp-ok').click();
    await a.p.waitForFunction(base=>window.__log.some(([op,path])=>op==='set'&&path===base+'/periodos/fev'),base);
    const aPeriodo=painel(a.p).getByLabel('Período',{exact:true});
    await aPeriodo.selectOption('jan');
    assert.equal(await aPeriodo.inputValue(),'fev','a troca durante o fechamento deve manter a seleção anterior');
    await painel(a.p).locator('.okr-tec-per').filter({hasText:/🔒 Fechado$/}).waitFor();
    assert.equal(await aPeriodo.inputValue(),'fev','mostra o período que acabou de fechar');
    await aPeriodo.selectOption('jan');
    await a.p.waitForFunction(()=>new URLSearchParams(location.search).get('per')==='jan');
    const [close]=await validar(a.p,'adm',1);
    assert.equal(close.v.status,'fechado'); assert.equal(close.v.fechadoPor,'adm');
    await a.ctx.close();

    // ── ADM que também é responsável: Impedido na própria squad ──
    const ar=await abrir(browser,'admresp');
    await painel(ar.p).locator('.okr-tec-row[data-sq="dados"]').click();
    const MA=ar.p.locator('.okr-tec-modal');
    await MA.getByRole('radio',{name:/Impedido/}).click(); await MA.getByRole('button',{name:'💾 Salvar'}).click();
    await ar.p.waitForFunction(()=>!document.getElementById('okr-tec-ov').classList.contains('open'));
    const [wa]=await validar(ar.p,'admresp',1);
    assert.equal(wa.v['relatorios/fev/dados/info/farol'],'block'); assert.equal(wa.v['relatorios/fev/dados/info/tipo'],'Run');
    assert.match(await painel(ar.p).locator('.okr-tec-row[data-sq="dados"]').textContent(),/Impedido/);
    await ar.ctx.close();

    // ── Conta sem acesso: sem o seletor de quadros ──
    const c=await abrir(browser,'comum');
    assert.equal(await c.p.locator('#okr-espaco-btn').isHidden(),true);
    await validar(c.p,'comum',0);
    await c.ctx.close();

    console.table(escritas);
    console.log('✅ Lista + modal (Salvar) e Gestão numa tela: toda gravação passa nas regras, por papel.');
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
