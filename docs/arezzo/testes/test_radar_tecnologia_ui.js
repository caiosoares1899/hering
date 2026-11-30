// 🛰️ /melhoriauiux da aba Tecnologia do Radar (okr-dev.html, 30/11/2026): período no topo → squads por área → ⚙️ Gestão recolhida no fim;
// farol com cor + texto; campos longos inteiros; métricas lado a lado; epics recolhidos com resumo; Salvar fixo; aberto preservado ao salvar.
// Rodar: python3 -m http.server 8970 --directory . (na raiz) e `node docs/arezzo/testes/test_radar_tecnologia_ui.js` (BASE_URL troca o servidor).
const fs=require('fs'),path=require('path'),home=require('os').homedir();
const R=require('path').join(__dirname,'..','..','..');
const {chromium}=require(path.join(home,'hering-tools/playwright/node_modules/playwright'));
const fake=require(R+'/docs/arezzo/testes/fakefb');
const {check}=require(R+'/functions/rules/rulesSim');
const rules=JSON.parse(fs.readFileSync(R+'/database.rules.json','utf8'));
const cr=path.join(home,'hering-tools/chrome'); const CH=path.join(cr,fs.readdirSync(cr).find(n=>n.startsWith('mac_arm-')),'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing');
const BASE=process.env.BASE_URL||'http://127.0.0.1:8970'; const CAP=path.join(R,'docs','capturas','radar-tecnologia-ui');
const auth=uid=>({uid,token:{email:uid+'@ciahering.com.br',firebase:{sign_in_provider:'google.com'}}});
const areas=['Varejo Físico, B2B e Digital','RetailSync','Cross','Dados','Sistemas internos','Governança de TI'];
const sq={b2b:['Portal B2B',0],retailsync:['RetailSync',1],infra:['Infraestrutura e Segurança da Informação',2],cs:['Customer Success',2],dados:['Dados e IA',3],produto:['Produto e Produção',4],logistica:['Sistemas de logística e distribuição nacional',4],gov:['Governança de TI',5]};
const ep=(n,i,f)=>({nome:n,avanco:20+i*15,planoIni:'2027-01-0'+(i+1),planoFim:'2027-02-1'+i,ini:'2027-01-0'+(i+1),fim:'2027-02-2'+i,farol:f});
const per={rotulo:'jan/2027 · 1ª quinzena',inicio:'2027-01-05',fim:'2027-01-16',status:'aberto',criadoPor:'gestor',criadoEm:3,anterior:'p1'};
const seed=()=>({kanban:{
 usuarios:{gestor:{role:'membro'},resp:{role:'membro'},dir:{role:'membro'},adm:{role:'adm'}},
 usuarios_publicos:{resp:{nome:'Priscila Fernandes Batista'},dir:{nome:'Diretora'}},
 tec_dev:{config:{gestores:{gestor:true},acesso:{resp:true,dir:true},editores:{retailsync:{resp:true}},
   squads:Object.fromEntries(Object.entries(sq).map(([id,[n,a]],i)=>[id,{nome:n,area:areas[a],ordem:i}]))},
  periodos:{p1:{...per,anterior:null,rotulo:'dez/2026',inicio:'2026-12-01',fim:'2026-12-15',status:'fechado',fechadoPor:'adm',fechadoEm:2},p2:per},
  relatorios:{p1:{retailsync:{info:{farol:'ok',tipo:'Grow',entrega:{previsib:75,leadTime:8},estabilidade:{incidentes:3,falhaMudanca:6}}}},
   p2:{retailsync:{info:{farol:'watch',tipo:'Grow',po:'Priscila / Fernando Batista',techLead:'Leo Matos',objetivo:'Desligar o Mono até mar/27',iniciativa:'Modernização do varejo',valorEsperado:'20% menos falhas',valorRealizado:'Em medição',decisao:'Definir a data de desligamento do Mono',
     entrega:{previsib:82,leadTime:6},estabilidade:{incidentes:1,falhaMudanca:5},custo:{usado:64,avanco:55},entregas:['Repositório novo no GitHub','Estrutura das lojas Soma mapeada'],proximas:['Testes locais com Mono','POC .NET com SOAP validada'],riscos:['Backup do banco Soma depende de outro time'],atualizadoPor:'resp',atualizadoEm:1},
     epics:{e1:ep('POC .NET com suporte a SOAP',0,'ok'),e2:ep('Migração das lojas Soma',1,'watch'),e3:ep('Testes locais com Mono',2,'ok'),e4:ep('Integração com o ERP de franquias e multimarcas (fase 2)',3,'risk'),e5:ep('Desligamento do Mono',4,'ok')}},
    b2b:{info:{farol:'risk',tipo:'Run'}},dados:{info:{farol:'ok',tipo:'Transform'}}}}}}});
async function abrir(b,uid,vp,tema,muda,qs){ const data=seed(); if(muda) muda(data); const ctx=await b.newContext({viewport:vp}); await fake.install(ctx,data);
 const bloq=['config','periodos','relatorios/p2','relatorios/p1'].filter(p=>!check(rules,data,'read','kanban/tec_dev/'+p,auth(uid))).map(p=>'kanban/tec_dev/'+p);
 await ctx.addInitScript(([paths,t])=>{window.__denyGet=p=>paths.includes(p); try{ if(t) localStorage.setItem('mare_theme',t); }catch(e){} window.__copiado=''; try{ Object.defineProperty(navigator,'clipboard',{value:{writeText:x=>{window.__copiado=x;return Promise.resolve();}},configurable:true}); }catch(e){} },[bloq,tema]);
 const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await p.goto(BASE+'/okr-dev.html?torre=digital'+(qs||'')); await p.waitForFunction(()=>!!window.__authCb);
 await p.evaluate(u=>window.__authCb({uid:u,email:u+'@ciahering.com.br',displayName:u,providerData:[{providerId:'google.com'}]}),uid);
 await p.waitForTimeout(1500); await p.evaluate(t=>{ if(t) document.documentElement.dataset.theme=t; else delete document.documentElement.dataset.theme; },tema);
 if(!qs){ const tab=p.getByRole('tab',{name:/Tecnologia/}); if(await tab.count()){ await tab.click(); await p.waitForTimeout(900); } } else await p.waitForTimeout(1500);
 return {ctx,p,errs}; }
(async()=>{ const b=await chromium.launch({executablePath:CH}); fs.mkdirSync(CAP,{recursive:true}); let ok=true;
 const t=(n,c,d)=>{ if(!c) ok=false; console.log((c?'✅ ':'❌ ')+n+(c?'':' → '+JSON.stringify(d).slice(0,400))); };
 // 1) Gestor, 1280: ordem, áreas, chips, Gestão recolhida no fim, campos longos inteiros, epics recolhidos, Salvar à vista e aberto preservado
 { const {ctx,p,errs}=await abrir(b,'gestor',{width:1280,height:900},'');
   const r=await p.evaluate(()=>{ const h=document.getElementById('okr-tec-wrap'), filhos=[...h.children];
     const pos=sel=>filhos.findIndex(e=>e.matches(sel));
     return { topo:pos('.okr-tec-topo'), primeiraArea:pos('.okr-tec-area'), gestao:pos('details[data-k="gestao"]'), ultimo:filhos.length-1, gestaoAberta:document.querySelector('details[data-k="gestao"]').open,
       areas:[...h.querySelectorAll('.okr-tec-area')].map(e=>e.textContent), chips:[...h.querySelectorAll('.okr-tec-sq>summary .okr-tec-chip:not(.sua)')].map(c=>c.dataset.f+':'+c.textContent.trim()) }; });
   t('ordem: período no topo → squads por área → ⚙️ Gestão por último (recolhida)', r.topo===1 && r.primeiraArea>r.topo && r.gestao===r.ultimo && !r.gestaoAberta, r);
   t('squads agrupadas nas áreas, na ordem das 6 áreas', JSON.stringify(r.areas)===JSON.stringify(['Varejo Físico, B2B e Digital','RetailSync','Cross','Dados','Sistemas internos','Governança de TI']), r.areas);
   t('farol do resumo: cor (data-f) + texto; sem relatório em cinza', r.chips.includes('risk:Crítico') && r.chips.includes('watch:Em atenção') && r.chips.includes('ok:No prazo') && r.chips.includes('none:Sem relatório'), r.chips);
   await p.locator('#okr-tec-wrap summary').filter({hasText:/^RetailSync/}).click(); await p.waitForTimeout(200);
   const f=await p.evaluate(()=>{ const w=document.querySelector('details[data-k="sq:retailsync"]'), obj=w.querySelector('input[aria-label="Objetivo"]'), dec=w.querySelector('input[aria-label="Decisão pendente"]');
     const bar=w.querySelector('.okr-tec-salvar'), bs=[...bar.querySelectorAll('button')].map(x=>x.getBoundingClientRect());
     return { objInteiro: obj.scrollWidth<=obj.clientWidth+1, decInteiro: dec.scrollWidth<=dec.clientWidth+1, epicsFechados:[...w.querySelectorAll('.okr-tec-epic')].every(d=>!d.open), nEpics:w.querySelectorAll('.okr-tec-epic').length,
       resumoEpic:w.querySelector('.okr-tec-epic>summary').textContent, barSticky:getComputedStyle(bar).position, mesmaLinha: bs.length===2 && Math.abs(bs[0].top-bs[1].top)<2, metricasLado: getComputedStyle(w.querySelector('.okr-tec-metricas')).gridTemplateColumns.split(' ').length }; });
   t('campos longos (Objetivo, Decisão) não cortam o texto', f.objInteiro && f.decInteiro, f);
   t('epics recolhidos com resumo (nome · % · fim · farol)', f.epicsFechados && f.nEpics===5 && /POC \.NET.*20% · fim 20\/02.*No prazo/.test(f.resumoEpic), f);
   t('Salvar fixo no pé, com "Adicionar epic" na mesma linha; métricas lado a lado', f.barSticky==='sticky' && f.mesmaLinha && f.metricasLado===3, f);
   await p.locator('details[data-k="sq:retailsync"] .okr-tec-salvar button[type=submit]').click(); await p.waitForTimeout(900);
   const depois=await p.evaluate(()=>document.querySelector('details[data-k="sq:retailsync"]')?.open);
   t('depois de salvar, a squad continua aberta (antes tudo se fechava)', depois===true, depois);
   t('sem erro de JS (gestor)', !errs.length, errs);
   await p.locator('#okr-tec-wrap').screenshot({path:path.join(CAP,'gestor-1280.png')}); await ctx.close(); }
 // 2) 1º uso: sem período → Gestão já aberta e a orientação aponta para ela
 { const {ctx,p,errs}=await abrir(b,'gestor',{width:1280,height:900},'',d=>{ d.kanban.tec_dev.periodos={}; d.kanban.tec_dev.relatorios={}; });
   const r=await p.evaluate(()=>({ aberta:document.querySelector('details[data-k="gestao"]')?.open, msg:document.getElementById('okr-tec-wrap').textContent }));
   t('1º uso: ⚙️ Gestão aberta e a orientação diz onde criar o período', r.aberta===true && /Crie o primeiro em ⚙️ Gestão/.test(r.msg), r.aberta);
   t('sem erro de JS (1º uso)', !errs.length, errs); await ctx.close(); }
 // 3) Responsável: 1280 e 390 nos 3 temas, sem rolagem lateral; plano travado explicado
 for(const [w,h] of [[1280,900],[390,800]]) for(const tema of ['','light','vice']){
   const {ctx,p,errs}=await abrir(b,'resp',{width:w,height:h},tema);
   await p.locator('#okr-tec-wrap summary').filter({hasText:/^RetailSync/}).click(); await p.waitForTimeout(200);
   const r=await p.evaluate(()=>({ sw:document.documentElement.scrollWidth, sua:!!document.querySelector('.okr-tec-sq .okr-tec-chip.sua'), trava:/só um gestor muda/.test(document.getElementById('okr-tec-wrap').textContent), gestao:!!document.querySelector('details[data-k="gestao"]') }));
   t(`responsável ${w} px ${tema||'abrolhos'}: sem rolagem lateral, "Sua squad", plano travado explicado, sem Gestão`, r.sw===w && r.sua && r.trava && !r.gestao, r);
   t(`sem erro de JS (responsável ${w} ${tema||'abrolhos'})`, !errs.length, errs);
   await p.locator('#okr-tec-wrap').screenshot({path:path.join(CAP,`resp-${w}-${tema||'abrolhos'}.png`)}); await ctx.close(); }
 // 4) Epic recolhido com data fora de ordem: Salvar abre o epic (o navegador não foca campo escondido) e nada é gravado
 { const {ctx,p,errs}=await abrir(b,'resp',{width:1280,height:900},'');
   await p.locator('#okr-tec-wrap summary').filter({hasText:/^RetailSync/}).click(); await p.waitForTimeout(200);
   await p.evaluate(()=>{ const ep=document.querySelector('details[data-k$=":retailsync:e2"]'); const fim=ep.querySelector('input[aria-label="Fim atual"]'); fim.value='2026-12-01'; fim.dispatchEvent(new Event('input')); ep.open=false; window.__escritasTodas=[]; });
   await p.locator('details[data-k="sq:retailsync"] .okr-tec-salvar button[type=submit]').click(); await p.waitForTimeout(500);
   const r=await p.evaluate(()=>({ aberto:document.querySelector('details[data-k$=":retailsync:e2"]').open, gravou:(window.__escritasTodas||[]).filter(w=>/relatorios\//.test(w.p)).length }));
   t('epic recolhido com data inválida: Salvar abre o epic e não grava nada', r.aberto===true && r.gravou===0, r);
   t('sem erro de JS (epic inválido)', !errs.length, errs); await ctx.close(); }
 // 5) Celular de verdade (toque): a barra gruda no pé da tela e o Salvar não fica sob o 🤖 do Agente Ágil
 { const ctx=await b.newContext({viewport:{width:390,height:800},isMobile:true,hasTouch:true}); const data=seed(); await fake.install(ctx,data);
   const bloq=['config','periodos','relatorios/p2','relatorios/p1'].filter(x=>!check(rules,data,'read','kanban/tec_dev/'+x,auth('resp'))).map(x=>'kanban/tec_dev/'+x);
   await ctx.addInitScript(paths=>{window.__denyGet=x=>paths.includes(x);},bloq);
   const p=await ctx.newPage(); await p.goto(BASE+'/okr-dev.html?torre=digital'); await p.waitForFunction(()=>!!window.__authCb);
   await p.evaluate(()=>window.__authCb({uid:'resp',email:'resp@ciahering.com.br',displayName:'resp',providerData:[{providerId:'google.com'}]})); await p.waitForTimeout(1500);
   await p.getByRole('tab',{name:/Tecnologia/}).click(); await p.waitForTimeout(700);
   await p.locator('#okr-tec-wrap summary').filter({hasText:/^RetailSync/}).click(); await p.waitForTimeout(300);
   const r=await p.evaluate(()=>{ const sq=document.querySelector('details[data-k="sq:retailsync"]'); const q=sq.getBoundingClientRect(); window.scrollTo(0,window.scrollY+q.top+q.height/2-innerHeight/2);
     const bar=sq.querySelector('.okr-tec-salvar'), br=bar.getBoundingClientRect(), sv=bar.querySelector('button[type=submit]'), sr=sv.getBoundingClientRect();
     const fab=[...document.querySelectorAll('button,div,a')].filter(e=>{const c=getComputedStyle(e);return c.position==='fixed'&&/agente/i.test(e.id+e.className+e.textContent)&&e.offsetWidth<400}).map(e=>e.getBoundingClientRect());
     const peq=[...sq.querySelectorAll('button,summary,select,input,textarea')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height<44).length;
     return { pe:Math.round(br.bottom), alto:innerHeight, livre:!fab.some(f=>!(f.right<sr.left||f.left>sr.right||f.bottom<sr.top||f.top>sr.bottom)), peq }; });
   t('celular: barra Salvar grudada no pé da tela, longe do 🤖, alvos ≥ 44 px na squad aberta', Math.abs(r.pe-r.alto)<=2 && r.livre && r.peq===0, r);
   await p.screenshot({path:path.join(CAP,'celular-barra-salvar.png')}); await ctx.close(); }
 // 6) Diretoria (só leitura) no celular
 { const {ctx,p,errs}=await abrir(b,'dir',{width:390,height:800},'');
   await p.locator('#okr-tec-wrap summary').filter({hasText:/^RetailSync/}).click(); await p.waitForTimeout(200);
   const r=await p.evaluate(()=>({ sw:document.documentElement.scrollWidth, salvar:document.querySelectorAll('#okr-tec-wrap button[type=submit]').length, chips:document.querySelectorAll('details[data-k="sq:retailsync"] p .okr-tec-chip').length }));
   t('diretoria 390 px: lê (epics com chip de farol), sem Salvar, sem rolagem lateral', r.sw===390 && r.salvar===0 && r.chips===5, r);
   t('sem erro de JS (diretoria)', !errs.length, errs);
   await p.locator('#okr-tec-wrap').screenshot({path:path.join(CAP,'diretoria-390.png')}); await ctx.close(); }
 // 7) 🔗 Link próprio da aba: ?okr=tecnologia&per=p1 abre a aba no período; sem acesso, aviso claro (nunca "Objetivo não encontrado"); botão copia o link
 { const {ctx,p,errs}=await abrir(b,'resp',{width:1280,height:900},'',null,'&okr=tecnologia&per=p1');
   const r=await p.evaluate(()=>({ ativa:document.getElementById('okr-tec-btn').getAttribute('aria-selected'), visivel:!document.getElementById('okr-tec-wrap').hidden, per:document.querySelector('#okr-tec-wrap select[aria-label="Período"]')?.value }));
   t('link ?okr=tecnologia&per=p1: abre a aba Tecnologia já no período p1', r.ativa==='true' && r.visivel && r.per==='p1', r);
   await p.getByRole('button',{name:'Copiar link desta aba no período escolhido'}).click(); await p.waitForTimeout(200);
   const c=await p.evaluate(()=>window.__copiado);
   t('🔗 Copiar link copia okr-dev.html?okr=tecnologia&per=<período>', /\/okr-dev\.html\?okr=tecnologia&per=p1$/.test(c), c);
   t('sem erro de JS (link)', !errs.length, errs); await ctx.close(); }
 { const {ctx,p,errs}=await abrir(b,'ze',{width:1280,height:900},'',d=>{ d.kanban.usuarios.ze={role:'membro'}; },'&okr=tecnologia');
   const r=await p.evaluate(()=>({ txt:[...document.querySelectorAll('.toast,#toast,[class*=toast]')].map(e=>e.textContent).join(' | '), aba:!document.getElementById('okr-tec-btn').hidden }));
   t('link sem acesso: aviso de restrito, sem aba e sem "Objetivo não encontrado"', /restrito/.test(r.txt) && !/não foi encontrado/.test(r.txt) && !r.aba, r);
   t('sem erro de JS (link sem acesso)', !errs.length, errs); await ctx.close(); }
 await b.close(); console.log(ok?'TUDO OK':'HÁ FALHAS'); process.exit(ok?0:1); })();
