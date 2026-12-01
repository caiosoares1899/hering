#!/usr/bin/env node
// 🧹 Inventário das Cloud Functions: o que está PUBLICADO no projeto × o que o CÓDIGO exporta (functions/index.js).
// Roda na máquina do Caio (precisa do firebase-tools logado), DEPOIS do resync do clone:
//   cd ~/hering && git fetch origin main && git reset --hard origin/main
//   node scripts/functions-inventario.js                    (lê `firebase functions:list --json` do projeto)
//   node scripts/functions-inventario.js lista.json         (ou um arquivo salvo dessa saída)
// Não apaga nem publica nada sozinho: só imprime a conferência e os comandos prontos, para você ler antes de rodar.
//   1) APAGAR  — publicadas que NÃO estão mais no código (ex.: Plantão, Spotify, spotifySync): `firebase deploy` não apaga sozinho.
//   2) ATUALIZAR — publicadas que continuam no código: redeploy em lotes de 10 (todas ficam com o código da main).
//   3) NOVAS   — no código e ainda não publicadas: só listadas (cada uma tem o seu passo de deploy/segredo no Quadro).
'use strict';
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const PROJETO = process.env.FIREBASE_PROJECT || 'hering-onboarding';
// No código, mas fora do "atualizar" de propósito (dependem de passo pendente no docs/QUADRO.md › Pendente de deploy).
const PULAR = { oceanoGenie: 'Polvo: os 4 segredos do Databricks ainda não foram criados (adiado pelo Caio)' };

const raiz = path.join(__dirname, '..');
const codigo = [...fs.readFileSync(path.join(raiz, 'functions', 'index.js'), 'utf8').matchAll(/^exports\.([A-Za-z0-9_]+)\s*=/gm)].map((m) => m[1]);

let bruto;
if (process.argv[2]) bruto = fs.readFileSync(process.argv[2], 'utf8');
else {
  try { bruto = execSync(`firebase functions:list --json --project ${PROJETO}`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 32 * 1024 * 1024 }); }
  catch (e) { console.error('❌ Não consegui rodar `firebase functions:list`. Confira se o firebase-tools está instalado e logado (`firebase login`).'); process.exit(1); }
}
let json;
try { json = JSON.parse(bruto.slice(bruto.indexOf('{'))); } catch (e) { console.error('❌ A saída do functions:list não é JSON.'); process.exit(1); }
const itens = Array.isArray(json) ? json : (json.result || json.functions || []);
const noAr = new Map();   // nome → região
for (const f of itens) {
  const nome = f.id || f.entryPoint || String(f.name || '').split('/').pop();
  if (!nome) continue;
  const regiao = f.region || (String(f.name || '').match(/locations\/([^/]+)/) || [])[1] || 'us-central1';
  noAr.set(nome, regiao);
}
if (!noAr.size) { console.error('⚠ Nenhuma função publicada encontrada na saída — confira o projeto (' + PROJETO + ').'); process.exit(1); }

const apagar = [...noAr.keys()].filter((n) => !codigo.includes(n)).sort();
const atualizar = codigo.filter((n) => noAr.has(n) && !PULAR[n]);
const pulando = codigo.filter((n) => noAr.has(n) && PULAR[n]);
const novas = codigo.filter((n) => !noAr.has(n));

console.log(`\n🧹 Functions do projeto ${PROJETO}: ${noAr.size} publicadas · ${codigo.length} no código\n`);
console.log(`1) APAGAR — publicadas e fora do código (${apagar.length}):`);
console.log(apagar.length ? apagar.map((n) => `   • ${n} (${noAr.get(n)})`).join('\n') : '   (nenhuma)');
console.log(`\n2) ATUALIZAR — publicadas e no código (${atualizar.length}):`);
console.log('   ' + (atualizar.join(', ') || '(nenhuma)'));
if (pulando.length) console.log('   Fora do lote de propósito: ' + pulando.map((n) => `${n} (${PULAR[n]})`).join('; '));
console.log(`\n3) NO CÓDIGO E AINDA NÃO PUBLICADAS (${novas.length}) — não entram aqui; cada uma tem o seu passo no Quadro:`);
console.log(novas.length ? novas.map((n) => `   • ${n}${PULAR[n] ? ' — ' + PULAR[n] : ''}`).join('\n') : '   (nenhuma)');

console.log('\n──────── COMANDOS (leia a lista acima antes de rodar) ────────');
const porRegiao = {};
for (const n of apagar) (porRegiao[noAr.get(n)] = porRegiao[noAr.get(n)] || []).push(n);
for (const [regiao, nomes] of Object.entries(porRegiao)) console.log(`firebase functions:delete ${nomes.join(' ')} --region ${regiao} --project ${PROJETO}`);   // sem --force: o Firebase pede confirmação
for (let i = 0; i < atualizar.length; i += 10) console.log(`firebase deploy --only ${atualizar.slice(i, i + 10).map((n) => 'functions:' + n).join(',')} --project ${PROJETO}`);
console.log('');
