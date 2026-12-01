// Firebase SDK falso (em memória) servido no lugar do gstatic — roda o BOOT REAL da página.
// opts.oceano=true liga o redirecionamento "deslogado → Oceano" de Maré/Painel (test_login_oceano.js); nos demais testes ele fica desligado
// (a sessão da aba começa com mare_login_local=1), senão toda página que sobe deslogada antes do __authCb iria parar no Oceano.
exports.install = async function(context, seed, opts){
  if(!(opts&&opts.oceano)) await context.addInitScript(()=>{ try{ sessionStorage.setItem('mare_login_local','1'); }catch(e){} });
  // 🔥 Semana Black Friday (kanban, 16/11/2026): o tema BF vira padrão pelo relógio REAL. Pra suíte não mudar de tema
  // sozinha nessa semana, todo teste começa "fora do padrão"; opts.bf=true deixa a página decidir (test_tema_bf.js).
  if(!(opts&&opts.bf)) await context.addInitScript(()=>{ try{ const y=new Date().getFullYear(); [y,y+1].forEach(a=>localStorage.setItem('mare_bf_sair_'+a,'1')); localStorage.setItem('mare_apps_bf_teste','0'); }catch(e){} });
  // 👤 Convite para completar o cartão (mare-perfil, 26/11/2026): abre sozinho ~3,5 s depois de entrar para quem não tem cartão — cobriria a tela
  // no meio dos testes antigos. Desligado por padrão (o mesmo "Não mostrar mais" do aparelho); opts.perfil=true deixa aparecer (test_perfil_cartao.js).
  if(!(opts&&opts.perfil)) await context.addInitScript(()=>{ try{ localStorage.setItem('mare_perfil_lembrete','off'); }catch(e){} });
  const app=`export const initializeApp=()=>({});`;
  const dbm=`
const store = (window.__store = window.__store || {});
const clone=v=>v===undefined?null:JSON.parse(JSON.stringify(v));
const norm=p=>String(p||'').replace(/^\\/+|\\/+$/g,'');
const getv=p=>{p=norm(p); return p? p.split('/').reduce((a,k)=>(a==null?undefined:a[k]),store) : store;};
const setv=(p,v)=>{p=norm(p); const ks=p.split('/'); let o=store; ks.slice(0,-1).forEach(k=>{ if(o[k]==null||typeof o[k]!=='object') o[k]={}; o=o[k]; }); const last=ks[ks.length-1]; if(v===null||v===undefined) delete o[last]; else o[last]=clone(v); };
const lis=(window.__lis = window.__lis || []);
const snap=(p)=>({ val:()=>clone(getv(p)), key:norm(p).split('/').pop(), exists:()=>getv(p)!=null });
const __filtraEq=(r,all)=>{ if(!(window.__filtrarEqualTo && r && 'eq' in r && r.ob)) return null; const o={}; Object.keys(all||{}).forEach(k=>{ const v=all[k]; const c=(v&&typeof v==='object'&&v[r.ob]!==undefined)?v[r.ob]:null; if(c===r.eq) o[k]=v; }); return o; };
const snapQ=(r)=>{ const fe=__filtraEq(r,getv(r&&r.p)); if(fe) return { val:()=>clone(Object.keys(fe).length?fe:null), key:norm(r.p).split('/').pop(), exists:()=>Object.keys(fe).length>0 }; if(!(window.__limitarConsultas && r && r.l)) return snap(r.p); const all=getv(r.p)||{}; const ks=Object.keys(all).sort((a,b)=>{ const va=r.ob==='.value'?all[a]:r.ob?(all[a]||{})[r.ob]:a, vb=r.ob==='.value'?all[b]:r.ob?(all[b]||{})[r.ob]:b; return va<vb?-1:va>vb?1:(a<b?-1:a>b?1:0); }).slice(-r.l); const o={}; ks.forEach(k=>{ o[k]=all[k]; }); return { val:()=>clone(ks.length?o:null), key:norm(r.p).split('/').pop(), exists:()=>ks.length>0 }; };
const fire=(p)=>{ p=norm(p); lis.forEach(l=>{ if(l.p===p||l.p.startsWith(p+'/')||p.startsWith(l.p+'/')||p===''||l.p==='') { if(window.__fireSync) l.cb(l.q?snapQ(l.q):snap(l.p)); else Promise.resolve().then(()=>l.cb(l.q?snapQ(l.q):snap(l.p))); } }); };
window.__log = window.__log || [];
export const getDatabase=()=>({});
export const serverTimestamp=()=>({'.sv':'timestamp'});   // sentinela, como no SDK: vira UM número por set/update
const __resolveTs=(v,t)=>{ if(v&&typeof v==='object'){ if(v['.sv']==='timestamp') return t; const o=Array.isArray(v)?[]:{}; Object.keys(v).forEach(k=>o[k]=__resolveTs(v[k],t)); return o; } return v; };
const __grava=(tipo,p,v)=>{ const t=Date.now(), e={tipo,p,v:clone(__resolveTs(v,t)),antes:clone(store),t}; (window.__escritas=window.__escritas||[]).push(e); (window.__escritasTodas=window.__escritasTodas||[]).push(e); return __resolveTs(v,t); };   // __escritasTodas = set/update + transaction/remove (30/11/2026; __escritas segue só set/update, como os testes antigos esperam)
export const ref=(db,p)=>({p:norm(p)});
export const onValue=(r,cb,err)=>{ window.__log.push(['onValue',r.p]); if(window.__denyOnValue && window.__denyOnValue(r.p)){ Promise.resolve().then(()=>{ if(err) err(Object.assign(new Error('PERMISSION_DENIED'),{code:'PERMISSION_DENIED'})); }); return ()=>{}; }   // __denyOnValue(path)→true: o ouvinte recebe erro de permissão (30/11/2026, deck de Tecnologia)
   const _l={p:r.p,cb,q:r}; lis.push(_l); const d=window.__onValueDelay&&window.__onValueDelay(r.p); if(d) setTimeout(()=>{ if(lis.includes(_l)) cb(snapQ(r)); },d); else Promise.resolve().then(()=>{ if(lis.includes(_l)) cb(snapQ(r)); }); return ()=>{ const i=lis.indexOf(_l); if(i>=0) lis.splice(i,1); }; };   // desinscrever remove de verdade (16/11/2026: era ()=>{} — o ouvinte do card anterior seguia vivo e fazia o "laço no _checkCardLock" ao abrir um 2º card)   // __onValueDelay(path)→ms: 1ª entrega atrasada (rede lenta)
export const get=async(r)=>{ window.__log.push(['get',r.p]); if(window.__getDelay){ const d=window.__getDelay(r.p); if(d) await new Promise(x=>setTimeout(x,d)); } if(window.__denyGet && window.__denyGet(r.p)) throw new Error('PERMISSION_DENIED'); { const fe=__filtraEq(r,getv(r.p)); if(fe) return { val:()=>clone(Object.keys(fe).length?fe:null), key:norm(r.p).split('/').pop(), exists:()=>Object.keys(fe).length>0 }; } if(r.s!==undefined||r.e!==undefined){ const all=getv(r.p)||{}; const o={}; Object.keys(all).sort().forEach(k=>{ if((r.s===undefined||k>=r.s)&&(r.e===undefined||k<=r.e)) o[k]=all[k]; }); return { val:()=>clone(Object.keys(o).length?o:null), key:norm(r.p).split('/').pop(), exists:()=>Object.keys(o).length>0 }; } return snap(r.p); };
export const set=async(r,v)=>{ window.__log.push(['set',r.p]); v=__grava('set',r.p,v); if(window.__setDelay){ const d=window.__setDelay(r.p); if(d) await new Promise(x=>setTimeout(x,d)); } if(window.__denySet && window.__denySet(r.p,v)) { const e=new Error('PERMISSION_DENIED'); e.code='PERMISSION_DENIED'; throw e; } setv(r.p,v); fire(r.p); };
export const update=async(r,v)=>{ window.__log.push(['update',r.p]); v=__grava('update',r.p,v); if(window.__denySet && window.__denySet(r.p,v)) { const e=new Error('PERMISSION_DENIED'); e.code='PERMISSION_DENIED'; throw e; } if(window.__setDelay){ const d=window.__setDelay(r.p); if(d) await new Promise(x=>setTimeout(x,d)); } Object.entries(v).forEach(([k,x])=>setv((r.p?r.p+'/':'')+k,x)); fire(r.p); };
export const push=(r)=>{ const k='-N'+Math.random().toString(36).slice(2,10)+Date.now().toString(36); return {p:norm(r.p+'/'+k), key:k}; };
export const remove=async(r)=>{ window.__log.push(['remove',r.p]); (window.__escritasTodas=window.__escritasTodas||[]).push({tipo:'remove',p:r.p,v:null,antes:clone(store),t:Date.now()}); if(window.__denySet && window.__denySet(r.p,null)) { const e=new Error('PERMISSION_DENIED'); e.code='PERMISSION_DENIED'; throw e; } setv(r.p,null); fire(r.p); };
export const onDisconnect=(r)=>({ remove:async()=>{ (window.__onDisc=window.__onDisc||{})[r.p]='remove'; }, set:async(v)=>{ (window.__onDisc=window.__onDisc||{})[r.p]=['set',clone(v)]; }, cancel:async()=>{ if(window.__onDisc) delete window.__onDisc[r.p]; } });
window.__fakeExterno=(p,v)=>{ setv(p, v==null?null:clone(v)); fire(p); };   // outra sessão mexeu no banco (não conta como escrita desta página)
window.__simDisconnect=()=>{ const o=window.__onDisc||{}; window.__onDisc={}; Object.keys(o).forEach(p=>{ setv(p, o[p]==='remove'?null:o[p][1]); fire(p); }); };
export const runTransaction=async(r,fn)=>{ const cur=clone(getv(r.p)); const n=fn(cur); if(n===undefined) return {committed:false,snapshot:snap(r.p)}; window.__log.push(['transaction',r.p]); (window.__escritasTodas=window.__escritasTodas||[]).push({tipo:'transaction',p:r.p,v:clone(n),antes:clone(store),t:Date.now()}); setv(r.p,n); fire(r.p); return {committed:true,snapshot:snap(r.p)}; };
export const query=(r,...c)=>{ const o={p:r.p}; c.forEach(x=>{ if(x&&x.__s!==undefined) o.s=x.__s; if(x&&x.__e!==undefined) o.e=x.__e; if(x&&x.__l!==undefined) o.l=x.__l; if(x&&x.__ob!==undefined) o.ob=x.__ob; if(x&&x.__eq!==undefined) o.eq=x.__eq; }); return o; }; export const startAt=v=>({__s:v}); export const endAt=v=>({__e:v}); export const orderByChild=(c)=>({__ob:c}); export const orderByValue=()=>({__ob:'.value'}); export const orderByKey=()=>{ (window.__qlog=window.__qlog||[]).push('orderByKey'); return 0; }; export const limitToLast=(n)=>{ (window.__qlog=window.__qlog||[]).push('limitToLast:'+n); return {__l:n}; }; export const equalTo=v=>({__eq:v===undefined?null:v}); export const onChildAdded=()=>()=>{}; export const onChildChanged=()=>()=>{}; export const onChildRemoved=()=>()=>{}; export const increment=n=>n;
`;
  const auth=`
const __fakeAuth={currentUser:null};
export const getAuth=()=>__fakeAuth;
export class GoogleAuthProvider{ setCustomParameters(p){ this.__params=p; } addScope(){} static credential(t){ return {idToken:t}; } static credentialFromResult(r){ return r&&r.__token?{accessToken:r.__token}:null; } }
export class OAuthProvider{ constructor(id){this.id=id;} setCustomParameters(){} }
export const signInWithPopup=async()=>{ window.__popup=(window.__popup||0)+1; };
export const reauthenticateWithPopup=async(u,p)=>{ (window.__reauth=window.__reauth||[]).push({uid:u&&u.uid,params:p&&p.__params}); if(window.__reauthErro) throw Object.assign(new Error(window.__reauthErro),{code:window.__reauthErro}); return {user:u,__token:window.__reauthToken||'TOK_AGENDA'}; };   // window.__reauthErro = código do erro que o popup devolve (ex.: auth/user-mismatch)
export const signInWithCredential=async(a,c)=>{ window.__cred=c; };
export const signInWithRedirect=async()=>{}; export const getRedirectResult=async()=>null; export const reload=async()=>{}; export const updateProfile=async()=>{};
export const signOut=async()=>{ window.__signedOut=(window.__signedOut||0)+1; if(window.__authCb) window.__authCb(null); };
export const onAuthStateChanged=(a,cb)=>{ window.__authCb=u=>{ const x=u&&!u.getIdToken?Object.assign(u,{getIdToken:async()=>'fake-id-token-'+u.uid}):u; __fakeAuth.currentUser=x||null; window.__authCbN=(window.__authCbN||0)+1; return cb(x); }; Promise.resolve().then(()=>window.__authCb(window.__initialUser||null)); };   // window.__initialUser (initScript) = a pessoa JÁ chega logada (sessão do Firebase guardada no navegador)   // o usuário real tem getIdToken() (as chamadas às Cloud Functions mandam Bearer)
`;
  const fbHandler=route=>{
    const u=route.request().url(); const msg="export const isSupported=async()=>true; export const getMessaging=()=>({}); export const getToken=async()=>'tok-fake'; export const deleteToken=async()=>true; export const onMessage=()=>()=>{};"; const sto="export const getStorage=()=>({}); export const ref=()=>({}); export const uploadBytes=async()=>({}); export const getDownloadURL=async()=>''; export const deleteObject=async()=>{};"; const body=u.includes('firebase-storage')?sto:u.includes('firebase-messaging')?msg:u.includes('firebase-app')?app:u.includes('firebase-database')?dbm:u.includes('firebase-auth')?auth:'';
    route.fulfill({status:200,contentType:'text/javascript',body});
  };
  await context.route('https://www.gstatic.com/firebasejs/**',fbHandler);
  await context.route('**/vendor/firebase-*/**',fbHandler);   // o kanban carrega o SDK vendorizado (./vendor/firebase-10.14.1/), não o gstatic
  await context.route('https://fonts.googleapis.com/**',r=>r.fulfill({status:200,contentType:'text/css',body:''}));
  if(seed) await context.addInitScript(s=>{ window.__store=JSON.parse(s); },JSON.stringify(seed));
};

// Escala: os chips de filtro vivem numa mini tela aberta por #b-filtros. Este gancho deixa o teste clicar nos chips (#f-sqs/#f-subs/#f-limpar/#f-fechar)
// sem se preocupar em abrir a mini tela, e fecha a mini tela sozinho antes de qualquer outro clique na página.
module.exports.hookFiltros=p=>{
  const orig=p.click.bind(p);
  p.click=async(sel,o)=>{
    const dentro=/^#f-(sqs|subs|limpar|fechar)/.test(sel), aberta=!!(await p.$('#f-sqs'));
    if(dentro&&!aberta){ await orig('#b-filtros'); await p.waitForSelector('#f-sqs'); }
    else if(!dentro&&aberta&&sel!=='#b-filtros'){ await p.keyboard.press('Escape'); await p.waitForTimeout(50); }
    return orig(sel,o);
  };
  p.abreFiltros=async()=>{ if(!(await p.$('#f-sqs'))){ await orig('#b-filtros'); await p.waitForSelector('#f-sqs'); } };
};
