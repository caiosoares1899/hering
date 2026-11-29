// functions/oceano/cardumeLimpeza.js
//
// 🐚 Limpeza diária da Concha (etapa 6). Desenho e contrato: docs/ideias/cardume-v0-banco.md › "Etapa 6 — contrato".
// Toda a decisão do que sai está no núcleo puro (cardumeLimpezaCore.js, testado); aqui só lê o banco e aplica.
// Roda às 05:30 (Brasília), depois dos backups (03:30 global, 04:00 squads, domingo 04:30 semanal).
//
// ⚠️ APAGAR = false (decisão do Caio, 28/11): o 1º deploy só CONTA e escreve no log. Liga num PR próprio, depois de conferir as
// contagens no Cloud Logging e de existir um backup semanal com `cardume`.
//
// Leitura: mensagens só até o corte (orderByChild('ts').endAt, índice `ts` já nas regras), canal por canal; os índices pequenos
// (fixadas, tags, menções, Salvos) inteiros; os espelhos por pessoa só se houver temático vencido.
//
// Deploy: firebase deploy --only functions:cardumeLimpeza --project hering-onboarding

const { onSchedule } = require('firebase-functions/v2/scheduler');
const { getDatabase } = require('firebase-admin/database');
const core = require('./cardumeLimpezaCore');

const APAGAR = false;
const B = 'kanban/cardume/';

async function lerEstado(db, agora) {
  const val = async (p) => (await db.ref(B + p).get()).val();
  const [retencao, canais, fixadas, tags, tagsUlt, mencoes, favMsgs] = await Promise.all(
    ['config/retencao_dias', 'canais', 'fixadas', 'tags', 'tags_ult', 'mencoes', 'fav_msgs'].map(val),
  );
  const corte = agora - core.retencaoDias(retencao) * core.DIA_MS;
  const velhas = {};
  for (const c of core.canaisParaLer(canais)) {
    const s = await db.ref(B + 'msgs/' + c).orderByChild('ts').endAt(corte).get();
    if (s.exists()) velhas[c] = s.val();
  }
  const precisaPessoas = Object.keys(canais || {}).some((id) => core.temaVencido(id, canais[id], agora, core.retencaoDias(retencao)));
  const porPessoa = {};
  if (precisaPessoas) {
    const nos = ['meus', 'lidas', 'avisos', 'vendo', 'lidas_a', 'avisos_a', 'aviso_env', 'secoes'];
    (await Promise.all(nos.map(val))).forEach((v, i) => { porPessoa[nos[i]] = v || {}; });
  }
  return { agora, retencao, canais, velhas, fixadas, tags, tagsUlt, mencoes, favMsgs, porPessoa };
}

async function rodarLimpeza(db, agora = Date.now(), apagar = APAGAR) {
  const plano = core.planejar(await lerEstado(db, agora));
  const nCaminhos = Object.keys(plano.caminhosMsgs).length + Object.values(plano.loteCanal).reduce((a, l) => a + Object.keys(l).length, 0);
  const resumo = { apagar, retencao_dias: plano.ret, corte: new Date(plano.corte).toISOString(), mensagens: plano.msgs,
    porCanal: plano.porCanal, temasApagados: plano.canaisApagados, caminhos: nCaminhos };
  console.log('[cardumeLimpeza]', JSON.stringify(resumo));
  if (!apagar) return resumo;
  const root = db.ref(B);
  for (const c of plano.canaisApagados) await root.update(plano.loteCanal[c]);   // um update por canal: o canal sai inteiro ou nada
  for (const l of core.emLotes(plano.caminhosMsgs)) await root.update(l);
  return resumo;
}

exports.cardumeLimpeza = onSchedule(
  { schedule: '30 5 * * *', timeZone: 'America/Sao_Paulo', region: 'us-central1', memory: '512MiB', timeoutSeconds: 300 },
  async () => {
    try { await rodarLimpeza(getDatabase()); } catch (e) { console.error('[cardumeLimpeza] falhou:', e); throw e; }
  },
);
exports.rodarLimpeza = rodarLimpeza;
exports.lerEstado = lerEstado;
