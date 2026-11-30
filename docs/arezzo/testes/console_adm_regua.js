// 🔒 Conferência "ADM pela mesma régua" — checklist antes da fase C (docs/ideias/usuarios-leitura-fechar.md, 30/11/2026).
// Cole no console (F12) do PAINEL de PROD (painel.html) logado como ADM. SÓ LÊ: não grava nada.
//
// Por quê: o Painel decide ADM pela lista kanban/config/adm_emails (isAdmUser), mas a regra da fase C dá a leitura do nó kanban/usuarios
// só a quem tem role === 'adm' no PRÓPRIO cadastro (ou ao e-mail do Caio). Quem está na lista sem esse papel perde, depois do deploy,
// a gestão de papéis/diretoria e a Central de Notificações do Painel (cai no ramo do diretório público).
// Rode ANTES do `firebase deploy --only database` da fase C. Tudo ✅ → pode fechar. Algum ⚠ → dar role 'adm' no cadastro (Painel → 👥)
// ou tirar a pessoa da lista, e rodar de novo.
(async () => {
  if (!window._db || !window._ref || !window._get) { console.error('❌ Abra no console do Painel já logado.'); return; }
  const CAIO = 'caio.soares@ciahering.com.br';
  let usuarios, lista;
  try {
    const [sU, sL] = await Promise.all([window._get(window._ref(window._db, 'kanban/usuarios')), window._get(window._ref(window._db, 'kanban/config/adm_emails'))]);
    usuarios = sU.val() || {}; lista = sL.val() || [];
  } catch (e) { console.error('❌ Sem leitura de kanban/usuarios — esta conta não é ADM pela régua do banco (ou a fase C já está no ar).', e); return; }
  const emails = (Array.isArray(lista) ? lista : Object.values(lista)).map(e => String(e || '').trim().toLowerCase()).filter(Boolean);
  const porEmail = {};
  for (const [uid, u] of Object.entries(usuarios)) {
    const em = String((u && u.email) || '').trim().toLowerCase();
    if (em) (porEmail[em] = porEmail[em] || []).push({ uid, role: (u && u.role) || '(sem)' });
  }
  const linhas = emails.map(em => {
    const cad = porEmail[em] || [];
    const ok = em === CAIO || (cad.length > 0 && cad.every(c => c.role === 'adm'));
    return { email: em, cadastros: cad.map(c => c.uid + ' · ' + c.role).join(' | ') || '(nenhum cadastro com este e-mail)', status: ok ? '✅' : '⚠ falta role adm' };
  });
  const soPapel = Object.entries(usuarios).filter(([, u]) => u && u.role === 'adm' && !emails.includes(String(u.email || '').toLowerCase()))
    .map(([uid, u]) => ({ uid, email: u.email || '', nome: u.nome || '' }));
  console.log('📋 adm_emails:', emails.length, '· cadastros com role adm:', Object.values(usuarios).filter(u => u && u.role === 'adm').length);
  console.table(linhas);
  if (soPapel.length) { console.log('ℹ️ Têm role adm no cadastro mas NÃO estão em adm_emails (o banco já os trata como ADM; o Painel, não):'); console.table(soPapel); }
  const pendentes = linhas.filter(l => l.status !== '✅');
  console.log(pendentes.length ? `⚠ ${pendentes.length} pessoa(s) da lista sem role adm no cadastro — corrigir antes da fase C.` : '✅ Toda a lista adm_emails tem role adm no cadastro: a régua bate.');
})();
