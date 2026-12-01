// 🛰️ Quadro Tecnologia do Radar (okr-dev.html, 30/11/2026): 🗂️ Trocar quadro (Digital × Tecnologia, como o seletor de squad do Maré) —
// só para quem tem acesso; no quadro da Tecnologia some o que é do Digital; lista no padrão da Digital (filtros, Pra você, contadores, áreas);
// modal da squad (cores do Radar, ⋯ menu); link ?okr=tecnologia e lembrança do último quadro; 1280/390 px nos 3 temas sem rolagem lateral.
// Rodar: python3 -m http.server 8970 --directory . (na raiz) e `node docs/arezzo/testes/test_radar_tecnologia_ui.js` (BASE_URL troca o servidor).
const fs=require('fs'),path=require('path'),home=require('os').homedir();
const R=require('path').join(__dirname,'..','..','..');
const {chromium}=require(path.join(home,'hering-tools/playwright/node_modules/playwright'));
const fake=require(R+'/docs/arezzo/testes/fakefb');
const {check}=require(R+'/functions/rules/rulesSim');
const rules=JSON.parse(fs.readFileSync(R+'/database.rules.json','utf8'));
const cr=path.join(home,'hering-tools/chrome'); const CH=path.join(cr,fs.readdirSync(cr).find(n=>n.startsWith('mac_arm-')),'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing');
const BASE=process.env.BASE_URL||'http://127.0.0.1:8970'; const CAP=process.env.CAPTURAS||path.join(R,'docs','capturas','radar-tecnologia-ui');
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
async function abrir(b,uid,vp,tema,muda,qs,semPer){   // sem ?per=: o quadro abre na semana atual; os testes de lista usam o período p2 do seed (semPer=true fica na semana)
 const data=seed(); if(muda) muda(data); const ctx=await b.newContext({viewport:vp}); await fake.install(ctx,data);
 const bloq=['config','periodos','relatorios/p2','relatorios/p1'].filter(p=>!check(rules,data,'read','kanban/tec_dev/'+p,auth(uid))).map(p=>'kanban/tec_dev/'+p);
 await ctx.addInitScript(([paths,t])=>{window.__denyGet=p=>paths.includes(p); try{ if(t) localStorage.setItem('mare_theme',t); }catch(e){} window.__copiado=''; try{ Object.defineProperty(navigator,'clipboard',{value:{writeText:x=>{window.__copiado=x;return Promise.resolve();}},configurable:true}); }catch(e){} },[bloq,tema]);
 const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await p.goto(BASE+'/okr-dev.html?torre=digital'+(qs||'')); await p.waitForFunction(()=>!!window.__authCb);
 await p.evaluate(u=>window.__authCb({uid:u,email:u+'@ciahering.com.br',displayName:u,providerData:[{providerId:'google.com'}]}),uid);
 await p.waitForTimeout(1500); await p.evaluate(t=>{ if(t) document.documentElement.dataset.theme=t; else delete document.documentElement.dataset.theme; },tema);
 if(!qs){ const bt=p.locator('#okr-espaco-btn:not([hidden])'); if(await bt.count()){ await bt.click(); await p.getByRole('menuitem',{name:/Tecnologia/}).click(); await p.waitForTimeout(900); if(!semPer){ const sel=p.locator('#okr-tec-wrap').getByLabel('Período',{exact:true}); if(await sel.count() && await sel.locator('option[value="p2"]').count()){ await sel.selectOption('p2'); await p.waitForTimeout(500); } } } } else await p.waitForTimeout(1500);
 return {ctx,p,errs}; }
(async()=>{ const b=await chromium.launch({executablePath:CH}); fs.mkdirSync(CAP,{recursive:true}); let ok=true;
 const t=(n,c,d)=>{ if(!c) ok=false; console.log((c?'✅ ':'❌ ')+n+(c?'':' → '+String(JSON.stringify(d)).slice(0,400))); };
 const semLateral=p=>p.evaluate(()=>{ const m=document.querySelector('.okr-tec-mbody'); return { pagina:document.documentElement.scrollWidth<=innerWidth, modal:!m||m.scrollWidth<=m.clientWidth }; });
 // 1) Gestor: o quadro da Tecnologia esconde o Digital; lista, filtros e volta ao Digital
 { const {ctx,p,errs}=await abrir(b,'gestor',{width:1280,height:900},'');
   const q=await p.evaluate(()=>{ const vis=id=>{ const e=document.getElementById(id); return !!e && getComputedStyle(e).display!=='none'; };
     return { tec:document.body.classList.contains('okr-espaco-tec'), abas:vis('okr-tabs'), toolbar:vis('okr-toolbar'), novo:vis('okr-novo-btn'), apr:getComputedStyle(document.querySelector('.okr-btn-apr')).display, titulo:[...document.querySelectorAll('.okr-head-t')].filter(e=>getComputedStyle(e).display!=='none').map(e=>e.textContent.trim()), url:location.search }; });
   t('quadro Tecnologia: abas, filtros, "+ Novo Objetivo" e Apresentação do Digital somem; título "Tecnologia"; URL com ?okr=tecnologia', q.tec && !q.abas && !q.toolbar && !q.novo && q.apr==='none' && JSON.stringify(q.titulo)==='["Tecnologia"]' && /okr=tecnologia/.test(q.url), q);
   const l=await p.evaluate(()=>({ areas:[...document.querySelectorAll('.okr-tec-areabox>h3')].map(h=>h.firstChild.textContent.trim()), linhas:[...document.querySelectorAll('.okr-tec-row')].map(r=>r.dataset.sq+':'+r.dataset.f), gestaoUltima:document.getElementById('okr-tec-wrap').lastElementChild.matches('details[data-k="gestao"]') }));
   t('squads agrupadas nas 6 áreas, na ordem; Gestão por último', JSON.stringify(l.areas)===JSON.stringify(['Varejo Físico, B2B e Digital','RetailSync','Cross','Dados','Sistemas internos','Governança de TI']) && l.gestaoUltima, l);
   t('linha da squad com o farol (data-f): crítico, em atenção, no prazo e sem relatório', ['b2b:risk','retailsync:watch','dados:ok','cs:none'].every(x=>l.linhas.includes(x)), l.linhas);
   await p.getByRole('button',{name:/em atenção, crítica ou impedida/}).click();
   const al=await p.evaluate(()=>[...document.querySelectorAll('.okr-tec-row')].map(r=>r.dataset.sq).sort().join(','));
   t('⭐ "em atenção, crítica ou impedida" filtra os 3 faróis de alerta', al==='b2b,retailsync', al);
   await p.locator('.okr-tec-filtros select[aria-label="Filtrar por farol"]').selectOption('none');
   t('filtro "sem relatório"', await p.locator('.okr-tec-row').count()===5);
   await p.locator('.okr-tec-filtros select[aria-label="Filtrar por farol"]').selectOption('');
   await p.screenshot({path:path.join(CAP,'gestor-1280.png'),fullPage:true});
   await p.locator('#okr-help-btn').click();
   const ajuda=p.locator('#okr-help-ov');
   const tec=ajuda.getByRole('tab',{name:/Tecnologia/});
   t('Ajuda abre em Tecnologia com os cinco tópicos',await tec.getAttribute('aria-selected')==='true'
      && await ajuda.locator('#hlp-pane-tecnologia details:visible').count()===5);
   await ajuda.locator('#okr-help-q').fill('tecnologia previsibilidade');
   t('Ajuda encontra a ficha pela busca',await ajuda.locator('#hlp-tec-ficha').isVisible() && !await ajuda.locator('#hlp-tec-gestao').isVisible());
   await p.keyboard.press('Escape');
   t('Limpar a busca mantém o assunto Tecnologia',await tec.getAttribute('aria-selected')==='true');
   await ajuda.getByRole('button',{name:'Fechar ajuda'}).click();
   const seta=p.getByRole('button',{name:/Trocar de quadro/});
   t('Seletor mostra só a seta ao lado do título',await seta.textContent()==='▾' && await seta.evaluate(b=>b.previousElementSibling.textContent.trim()==='Tecnologia'));
   await seta.focus(); await seta.press('Enter');
   t('A seta abre o menu pelo teclado',await seta.getAttribute('aria-expanded')==='true');
   await p.getByRole('menuitem',{name:/Digital/}).click(); await p.waitForTimeout(300);
   const v=await p.evaluate(()=>({ tec:document.body.classList.contains('okr-espaco-tec'), abas:getComputedStyle(document.getElementById('okr-tabs')).display, url:location.search, mem:localStorage.getItem('okr_quadro'), wrap:document.getElementById('okr-tec-wrap').hidden }));
   t('volta ao Digital: abas de volta, Tecnologia escondida, URL sem ?okr, lembra "digital"', !v.tec && v.abas!=='none' && !/okr=/.test(v.url) && v.mem==='digital' && v.wrap, v);
   await p.locator('#okr-help-btn').click();
   t('Ajuda abre em Começar no Digital',await ajuda.locator('#hlp-tab-comecar').getAttribute('aria-selected')==='true');
   await ajuda.getByRole('button',{name:'Fechar ajuda'}).click();
   t('sem erro de JS (gestor)', !errs.length, errs); await ctx.close(); }
 // 2) Lembra o último quadro (sem link na URL)
 { const data=seed(); const ctx=await b.newContext({viewport:{width:1280,height:900}}); await fake.install(ctx,data);
   const bloq=['config','periodos','relatorios/p2','relatorios/p1'].filter(x=>!check(rules,data,'read','kanban/tec_dev/'+x,auth('resp'))).map(x=>'kanban/tec_dev/'+x);
   await ctx.addInitScript(paths=>{ window.__denyGet=x=>paths.includes(x); try{ localStorage.setItem('okr_quadro','tecnologia'); }catch(e){} },bloq);
   const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
   await p.goto(BASE+'/okr-dev.html?torre=digital'); await p.waitForFunction(()=>!!window.__authCb);
   await p.evaluate(()=>window.__authCb({uid:'resp',email:'resp@ciahering.com.br',displayName:'resp',providerData:[{providerId:'google.com'}]}));
   await p.waitForTimeout(2000);
   t('abre no último quadro usado (Tecnologia) quando a URL não diz nada', await p.evaluate(()=>document.body.classList.contains('okr-espaco-tec') && document.querySelectorAll('.okr-tec-row').length===8));
   t('sem erro de JS (lembrança)', !errs.length, errs); await ctx.close(); }
 // 3) Responsável: 1280 e 390 nos 3 temas; modal sem rolagem lateral; ⋯ menu dentro da tela
 for(const [w,h] of [[1280,900],[390,800]]) for(const tema of ['','light','vice']){
   const {ctx,p,errs}=await abrir(b,'resp',{width:w,height:h},tema);
   const pv=await p.evaluate(()=>[...document.querySelectorAll('.okr-tec-pill')].map(b=>b.textContent));
   await p.locator('.okr-tec-row[data-sq="retailsync"]').click(); await p.waitForTimeout(300);
   const lat=await semLateral(p);
   const ep=p.locator('.okr-tec-modal [data-ep="e1"]'); await ep.scrollIntoViewIfNeeded();
   await ep.getByRole('button',{name:/Mais ações: epic/}).click(); await p.waitForTimeout(150);
   const mb=await p.locator('.okr-tec-menu').boundingBox();
   t(`responsável ${w} px ${tema||'abrolhos'}: "1 squad sua" em Pra você, sem rolagem lateral (página e ficha), menu dentro da tela`, pv.some(x=>/1 squad sua/.test(x)) && lat.pagina && lat.modal && mb && mb.x>=0 && mb.x+mb.width<=w, {pv,lat,mb});
   await p.keyboard.press('Escape');
   await p.screenshot({path:path.join(CAP,`resp-modal-${w}-${tema||'abrolhos'}.png`)});
   t(`sem erro de JS (responsável ${w} ${tema||'abrolhos'})`, !errs.length, errs); await ctx.close(); }
 // 3b) Celular de toque (iPhone): modal com alvos ≥ 44 px e campos de 16 px (sem zoom do iOS); clicar de novo no ⋯ fecha o menu
 { const ctx=await b.newContext({viewport:{width:390,height:800},isMobile:true,hasTouch:true}); const data=seed(); await fake.install(ctx,data);
   const bloq=['config','periodos','relatorios/p2','relatorios/p1'].filter(x=>!check(rules,data,'read','kanban/tec_dev/'+x,auth('resp'))).map(x=>'kanban/tec_dev/'+x);
   await ctx.addInitScript(paths=>{window.__denyGet=x=>paths.includes(x);},bloq);
   const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
   await p.goto(BASE+'/okr-dev.html?torre=digital&okr=tecnologia&per=p2'); await p.waitForFunction(()=>!!window.__authCb);
   await p.evaluate(()=>window.__authCb({uid:'resp',email:'resp@ciahering.com.br',displayName:'resp',providerData:[{providerId:'google.com'}]})); await p.waitForTimeout(2000);
   await p.locator('#okr-help-btn').tap();
   t('Ajuda de Tecnologia acessível por toque em 390 px',await p.locator('#hlp-tec-inicio').isVisible());
   await p.getByRole('button',{name:'Fechar ajuda'}).tap();
   await p.locator('.okr-tec-row[data-sq="retailsync"]').tap(); await p.waitForTimeout(300);
   const r=await p.evaluate(()=>{ const m=document.querySelector('.okr-tec-modal'); const vis=e=>e.offsetParent && getComputedStyle(e).visibility!=='hidden';
     const ctl=[...m.querySelectorAll('button,select,input')].filter(vis);
     return { peq:ctl.filter(e=>e.getBoundingClientRect().height<44).map(e=>(e.getAttribute('aria-label')||e.textContent||e.className).slice(0,30)+':'+Math.round(e.getBoundingClientRect().height)),
       fonte:[...m.querySelectorAll('input,select')].filter(vis).filter(e=>parseFloat(getComputedStyle(e).fontSize)<16).map(e=>e.getAttribute('aria-label')).slice(0,8) }; });
   t('toque 390 px: no modal, nenhum controle < 44 px e nenhum campo < 16 px (sem zoom no iOS)', !r.peq.length && !r.fonte.length, r);
   const mais=p.locator('.okr-tec-modal [data-ep="e1"]').getByRole('button',{name:/Mais ações: epic/});
   await mais.click(); const aberto1=await p.locator('.okr-tec-menu').count(); await mais.click(); await p.waitForTimeout(100);
   t('clicar de novo no ⋯ fecha o menu', aberto1===1 && await p.locator('.okr-tec-menu').count()===0);
   t('sem erro de JS (toque)', !errs.length, errs); await ctx.close(); }
 // 3c) /monitorarbugs 01/12: filtro de área que some (squads arquivadas) não fica escondido; config relida ao abrir; link do sino não é atropelado pelo último quadro
 { const {ctx,p,errs}=await abrir(b,'gestor',{width:1280,height:900},'');
   await p.locator('.okr-tec-filtros select[aria-label="Filtrar por área"]').selectOption('Sistemas internos');
   await p.evaluate(()=>{ document.querySelector('details[data-k="gestao"]').open=true; });
   for(const sq of ['produto','logistica']){ await p.locator('.okr-tec-sqrow[data-sq="'+sq+'"]').getByRole('button',{name:'Arquivar'}).click(); await p.waitForTimeout(300); await p.evaluate(()=>{ document.querySelector('details[data-k="gestao"]').open=true; }); }
   const r=await p.evaluate(()=>({sel:document.querySelector('.okr-tec-filtros select[aria-label="Filtrar por área"]').value, linhas:document.querySelectorAll('.okr-tec-row').length}));
   t('área escolhida some (squads arquivadas): o filtro volta para "Todas" e a lista não fica vazia', r.sel==='' && r.linhas>0, r);
   t('sem erro de JS (filtro de área)', !errs.length, errs); await ctx.close(); }
 { const {ctx,p,errs}=await abrir(b,'dir',{width:1280,height:900},'');
   await p.locator('.okr-tec-row[data-sq="retailsync"]').click(); await p.waitForTimeout(300);
   const antes=await p.locator('.okr-tec-modal').getByRole('button',{name:'💾 Salvar'}).count();
   await p.locator('.okr-tec-modal .pc-footer').getByRole('button',{name:'Fechar',exact:true}).click();
   await p.evaluate(()=>{ window.__store.kanban.tec_dev.config.editores.retailsync.dir=true; });   // outro gestor incluiu a diretora como responsável
   await p.evaluate(()=>OkrTec.abrir()); await p.waitForTimeout(700);
   await p.locator('.okr-tec-row[data-sq="retailsync"]').click(); await p.waitForTimeout(400);
   t('responsável incluído por outro gestor já edita ao reabrir o quadro (config relida), sem recarregar a página', antes===0 && await p.locator('.okr-tec-modal').getByRole('button',{name:'💾 Salvar'}).count()===1, {antes});
   t('sem erro de JS (config relida)', !errs.length, errs); await ctx.close(); }
 { const data=seed(); data.kanban.okr={calendario:{eventos:{ev1:{id:'ev1',titulo:'Reunião X',tipo:'reuniao',data:'2026-12-03',diaInteiro:true,torre:'',areaIds:[],criadoPor:'gestor',criadoEm:1}}}};
   const ctx=await b.newContext({viewport:{width:1280,height:900}}); await fake.install(ctx,data);
   await ctx.addInitScript(()=>{ try{ localStorage.setItem('okr_quadro','tecnologia'); }catch(e){} });
   const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
   await p.goto(BASE+'/okr-dev.html?torre=digital&evento=ev1&data=2026-12-03'); await p.waitForFunction(()=>!!window.__authCb);
   await p.evaluate(()=>window.__authCb({uid:'gestor',email:'gestor@ciahering.com.br',displayName:'gestor',providerData:[{providerId:'google.com'}]})); await p.waitForTimeout(2500);
   const r=await p.evaluate(()=>({tec:document.body.classList.contains('okr-espaco-tec'), cal:getComputedStyle(document.getElementById('okr-cal-wrap')).display}));
   t('link de evento (sino/push) com o último quadro = Tecnologia: abre o calendário, não a Tecnologia', !r.tec && r.cal!=='none', r);
   t('sem erro de JS (link de evento)', !errs.length, errs); await ctx.close(); }
 // 4) 1º uso: sem período → Gestão já aberta e a orientação aponta para ela
 { const {ctx,p,errs}=await abrir(b,'gestor',{width:1280,height:900},'',d=>{ d.kanban.tec_dev.periodos={}; d.kanban.tec_dev.relatorios={}; },undefined,true);
   const r=await p.evaluate(()=>({ aberta:document.querySelector('details[data-k="gestao"]')?.open, msg:document.getElementById('okr-tec-wrap').textContent }));
   const wk=await p.evaluate(()=>OkrTec.semanaDe(Date.now()).id);
   t('1º uso (sem período): o quadro já está na semana da reunião, sem criar período à mão', await p.locator('#okr-tec-wrap').getByLabel('Período',{exact:true}).inputValue()===wk && !(await p.getByRole('button',{name:'＋ Período',exact:true}).count()) && /ainda sem atualização/.test(r.msg), {wk,msg:r.msg.slice(0,300)});
   t('sem erro de JS (1º uso)', !errs.length, errs); await ctx.close(); }
 // 5) 🔗 Link: ?okr=tecnologia&per=p1 abre o quadro no período; Copiar link; sem acesso → aviso e sem seletor
 { const {ctx,p,errs}=await abrir(b,'resp',{width:1280,height:900},'',null,'&okr=tecnologia&per=p1');
   const r=await p.evaluate(()=>({ tec:document.body.classList.contains('okr-espaco-tec'), per:document.querySelector('#okr-tec-wrap select[aria-label="Período"]')?.value }));
   t('link ?okr=tecnologia&per=p1: abre o quadro Tecnologia já no período p1', r.tec && r.per==='p1', r);
   await p.getByRole('button',{name:'Copiar link deste quadro no período escolhido'}).click(); await p.waitForTimeout(200);
   const c=await p.evaluate(()=>window.__copiado);
   t('🔗 Copiar link copia okr-dev.html?okr=tecnologia&per=<período>', /\/okr-dev\.html\?okr=tecnologia&per=p1$/.test(c), c);
   t('sem erro de JS (link)', !errs.length, errs); await ctx.close(); }
 { const {ctx,p,errs}=await abrir(b,'ze',{width:1280,height:900},'',d=>{ d.kanban.usuarios.ze={role:'membro'}; },'&okr=tecnologia');
   const r=await p.evaluate(()=>({ txt:[...document.querySelectorAll('.toast,#toast,[class*=toast]')].map(e=>e.textContent).join(' | '), btn:!document.getElementById('okr-espaco-btn').hidden, tec:document.body.classList.contains('okr-espaco-tec') }));
   t('sem acesso: link mostra "restrito", sem seletor de quadros e fica no Digital', /restrito/.test(r.txt) && !r.btn && !r.tec, r);
   t('sem erro de JS (sem acesso)', !errs.length, errs); await ctx.close(); }
 await b.close(); console.log(ok?'TUDO OK':'HÁ FALHAS'); process.exit(ok?0:1); })();
