// functions/oceano/cardumeLimpezaCore.js
//
// 🐚 Limpeza da Concha — núcleo PURO (sem Firebase). Desenho e contrato: docs/ideias/cardume-v0-banco.md › "Etapa 6 — contrato".
// A função (cardumeLimpeza.js) só lê o banco, chama `planejar()` e aplica (ou só conta) os caminhos que saem daqui.
//
// O que sai:
//   A. Mensagem com `ts` numérico mais velho que a retenção, em todo canal menos `eu-*` (📝 Minhas notas). A 📌 fixada fica.
//      Junto: reações, entradas de #tag (e o `tags_ult` da #tag que ficar vazia), menções e 🔖 Salvos que apontam para ela.
//   B. Canal temático (`t-*`, tipo 'tema') vencido há mais que a retenção: sai INTEIRO — todo nó por canal e todo espelho por pessoa —
//      num lote só (as regras recusam recriar um id com restos; lote parcial deixaria o id preso).
// Nunca sai inteiro: canal oficial (squad), `geral`, `oceano`, `eu-*`. Mensagem sem `ts` numérico nunca sai.
//
// Caminhos são relativos a `kanban/cardume`.

const DIA_MS = 24 * 60 * 60 * 1000;
const RETENCAO_PADRAO = 90;
const RETENCAO_MIN = 30;     // erro de digitação no config não zera a Concha
const RETENCAO_MAX = 3650;
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

// Classificação de TODO filho de kanban/cardume (o teste de cobertura confere contra database.rules.json: nó novo sem classe falha).
const POR_CANAL = ['canais', 'admins', 'membros', 'msgs', 'ultima', 'abertos', 'reacoes', 'tags', 'tags_ult', 'etiquetas', 'assuntos', 'ultima_a', 'fixadas'];
const POR_PESSOA_CANAL = ['meus', 'lidas', 'avisos', 'vendo', 'lidas_a', 'avisos_a', 'fav_msgs', 'aviso_env'];
const ESPECIAIS = ['mencoes', 'secoes'];          // mencoes/{uid}/{id} = {c, m, …}; secoes/{uid} = {s, c:{canal: seção}, r}
const SEM_CANAL = ['seguidas', 'fav_tags', 'notas', 'gif_uso', 'config'];
// Fora do backup (decisão do Caio, 28/11: Minhas notas "nem o ADM"; o resto é efêmero)
const FORA_DO_BACKUP = ['notas', 'vendo', 'aviso_env', 'gif_uso'];

// 📢 Geral e 🌊 #oceano não têm entrada em canais/ (as regras proíbem): a função os inclui de propósito na leitura das mensagens.
const PERMANENTES = ['geral', 'oceano'];
const ehNota = (c) => typeof c === 'string' && c.startsWith('eu-');
const ehPermanente = (c) => PERMANENTES.includes(c);
const obj = (v) => (v && typeof v === 'object' ? v : {});

function retencaoDias(v) {
  const n = typeof v === 'number' ? v : Number(v);
  if (!Number.isFinite(n) || n <= 0) return RETENCAO_PADRAO;
  return Math.min(RETENCAO_MAX, Math.max(RETENCAO_MIN, Math.floor(n)));
}

function temaVencido(id, canal, agora, ret) {
  if (typeof id !== 'string' || !id.startsWith('t-') || !ID_RE.test(id)) return false;
  if (ehNota(id) || ehPermanente(id)) return false;
  const c = obj(canal);
  return c.tipo === 'tema' && typeof c.fim === 'number' && c.fim + ret * DIA_MS < agora;
}

/**
 * @param {object} e
 * @param {number} e.agora
 * @param {*} e.retencao                 valor cru de config/retencao_dias
 * @param {object} e.canais              canais/{c}
 * @param {object} e.velhas              {c: {msgId: msg}} — as mensagens com ts até o corte (a função lê por orderByChild('ts').endAt)
 * @param {object} e.fixadas, e.tags, e.tagsUlt, e.mencoes, e.favMsgs
 * @param {object} e.porPessoa           {meus, lidas, avisos, vendo, lidas_a, avisos_a, aviso_env, secoes} — só precisa se houver temático vencido
 * @returns {{ret:number, corte:number, canaisApagados:string[], loteCanal:Object<string,Object>, caminhosMsgs:Object, msgs:number, porCanal:Object}}
 */
function planejar(e) {
  const agora = e.agora;
  const ret = retencaoDias(e.retencao);
  const corte = agora - ret * DIA_MS;
  const canais = obj(e.canais), fixadas = obj(e.fixadas), tags = obj(e.tags), tagsUlt = obj(e.tagsUlt);
  const mencoes = obj(e.mencoes), favMsgs = obj(e.favMsgs), pp = obj(e.porPessoa);

  // B. temáticos vencidos: um lote atômico por canal
  const canaisApagados = Object.keys(canais).filter((id) => temaVencido(id, canais[id], agora, ret)).sort();
  const apagado = new Set(canaisApagados);
  const loteCanal = {};
  for (const c of canaisApagados) {
    const l = {};
    POR_CANAL.forEach((no) => { l[`${no}/${c}`] = null; });
    for (const no of POR_PESSOA_CANAL) {
      const mapa = no === 'fav_msgs' ? favMsgs : obj(pp[no]);
      Object.keys(mapa).forEach((uid) => { if (obj(mapa[uid])[c] !== undefined) l[`${no}/${uid}/${c}`] = null; });
    }
    Object.keys(mencoes).forEach((uid) => {
      Object.entries(obj(mencoes[uid])).forEach(([id, m]) => { if (obj(m).c === c) l[`mencoes/${uid}/${id}`] = null; });
    });
    const secoes = obj(pp.secoes);
    Object.keys(secoes).forEach((uid) => { if (obj(obj(secoes[uid]).c)[c] !== undefined) l[`secoes/${uid}/c/${c}`] = null; });
    loteCanal[c] = l;
  }

  // A. mensagens velhas dos canais que ficam
  const caminhosMsgs = {}, porCanal = {};
  const saem = {};   // c → Set(msgId)
  Object.entries(obj(e.velhas)).forEach(([c, msgs]) => {
    if (!ID_RE.test(c) || ehNota(c) || apagado.has(c)) return;
    Object.entries(obj(msgs)).forEach(([m, msg]) => {
      if (!ID_RE.test(m)) return;
      const ts = obj(msg).ts;
      if (typeof ts !== 'number' || !Number.isFinite(ts) || ts >= corte) return;
      if (obj(fixadas[c])[m] !== undefined) return;   // 📌 o que se fixa é para guardar
      (saem[c] = saem[c] || new Set()).add(m);
    });
  });
  Object.entries(saem).forEach(([c, set]) => {
    porCanal[c] = set.size;
    set.forEach((m) => { caminhosMsgs[`msgs/${c}/${m}`] = null; caminhosMsgs[`reacoes/${c}/${m}`] = null; });
    Object.entries(obj(tags[c])).forEach(([tag, entradas]) => {
      const ids = Object.keys(obj(entradas));
      const tirar = ids.filter((m) => set.has(m));
      tirar.forEach((m) => { caminhosMsgs[`tags/${c}/${tag}/${m}`] = null; });
      if (tirar.length && tirar.length === ids.length && obj(tagsUlt[c])[tag] !== undefined) caminhosMsgs[`tags_ult/${c}/${tag}`] = null;
    });
  });
  const sai = (c, m) => !!(saem[c] && saem[c].has(m));
  Object.keys(mencoes).forEach((uid) => {
    Object.entries(obj(mencoes[uid])).forEach(([id, x]) => { const v = obj(x); if (sai(v.c, v.m)) caminhosMsgs[`mencoes/${uid}/${id}`] = null; });
  });
  Object.keys(favMsgs).forEach((uid) => {
    Object.entries(obj(favMsgs[uid])).forEach(([c, ms]) => {
      Object.keys(obj(ms)).forEach((m) => { if (sai(c, m)) caminhosMsgs[`fav_msgs/${uid}/${c}/${m}`] = null; });
    });
  });

  const msgs = Object.values(porCanal).reduce((a, b) => a + b, 0);
  return { ret, corte, canaisApagados, loteCanal, caminhosMsgs, msgs, porCanal };
}

// Canais cujas mensagens velhas a função lê: os de canais/ (menos eu-*) + os permanentes.
function canaisParaLer(canais) {
  return [...new Set([...Object.keys(obj(canais)), ...PERMANENTES])].filter((c) => ID_RE.test(c) && !ehNota(c)).sort();
}

// Divide um mapa de caminhos em lotes de até `n` (update() grande demais estoura o limite do RTDB).
function emLotes(mapa, n = 400) {
  const ks = Object.keys(mapa), out = [];
  for (let i = 0; i < ks.length; i += n) { const l = {}; ks.slice(i, i + n).forEach((k) => { l[k] = mapa[k]; }); out.push(l); }
  return out;
}

// Backup: o valor de kanban/cardume sem as 📝 Minhas notas (todo canal eu-*, nas duas formas) e sem os nós efêmeros.
function filtrarParaBackup(v) {
  if (!v || typeof v !== 'object') return v;
  const semNotas = (m) => { const o = {}; Object.keys(obj(m)).forEach((c) => { if (!ehNota(c)) o[c] = m[c]; }); return o; };
  const out = {};
  Object.keys(v).forEach((no) => {
    if (FORA_DO_BACKUP.includes(no)) return;
    const val = v[no];
    if (POR_CANAL.includes(no)) out[no] = semNotas(val);
    else if (POR_PESSOA_CANAL.includes(no)) { const o = {}; Object.keys(obj(val)).forEach((uid) => { o[uid] = semNotas(val[uid]); }); out[no] = o; }
    else if (no === 'mencoes') {
      const o = {};
      Object.keys(obj(val)).forEach((uid) => { const u = {}; Object.entries(obj(val[uid])).forEach(([id, x]) => { if (!ehNota(obj(x).c)) u[id] = x; }); o[uid] = u; });
      out[no] = o;
    } else if (no === 'secoes') {
      const o = {};
      Object.keys(obj(val)).forEach((uid) => { const s = Object.assign({}, obj(val[uid])); if (s.c) s.c = semNotas(s.c); o[uid] = s; });
      out[no] = o;
    } else out[no] = val;
  });
  return out;
}

module.exports = {
  planejar, canaisParaLer, emLotes, filtrarParaBackup, retencaoDias, temaVencido,
  POR_CANAL, POR_PESSOA_CANAL, ESPECIAIS, SEM_CANAL, FORA_DO_BACKUP, PERMANENTES, DIA_MS, RETENCAO_PADRAO, RETENCAO_MIN,
};
