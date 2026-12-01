# Migração de domínio — o que depende do endereço atual

> **Para quê:** a internalização do Oceano foi aprovada (30/10/2026) e o endereço deve mudar de
> `https://caiosoares1899.github.io/hering/…` para algo como `oceano.hering…`. O plano técnico (linguagem,
> banco, hospedagem) ainda será desenhado pelo time de dev + infra. Este arquivo é só o **inventário** de tudo
> que hoje depende do endereço, medido no repositório em 30/10/2026 — para ninguém descobrir um item esquecido
> depois da virada. **Nada aqui foi alterado ainda.**
>
> Refaça a medição antes de começar de verdade (os comandos estão na seção 8).

## 0. Resumo em uma tela

| Camada | Quantos pontos | Quem precisa agir |
|---|---|---|
| Endereço escrito no código (JS, Cloud Functions, Mac, Windows) | ~20 arquivos | dev |
| Origem/URL escrita nas Cloud Functions (CORS e URL do push) | a mesma string repetida em 13 arquivos de `functions/` | dev + **deploy** |
| Login Google (cliente OAuth, *URIs de redirecionamento autorizados*) | 1 cliente web, 1 URI **por página** | infra (Google Cloud Console) |
| Firebase Auth (*domínios autorizados*) | 1 projeto (`hering-onboarding`) | infra (Firebase Console) |
| Dados que ficam **no navegador** de cada pessoa (por origem) | todas as páginas | **cada usuário**, sem como migrar |
| Links absolutos gravados **no banco** e em mensagens já enviadas | desconhecido (precisa varrer) | dev |
| Fora do repositório (WhatsApp, favoritos, convites, apps instalados) | — | comunicação |

## 1. Endereço escrito no código

O prefixo `/hering/` é do **GitHub Pages de projeto**; num domínio próprio o site costuma ficar na raiz
(`https://oceano.hering…/kanban.html`). Isso muda os caminhos, não só o host.

| Arquivo | O que tem | Observação |
|---|---|---|
| `firebase-messaging-sw.js` (`SITE_BASE_URL`) | URL base para abrir o app ao clicar na notificação | Service Worker — ver seção 5 |
| `functions/common/pushUrl.js` (`SITE_BASE_URL`) | URL que **a função** manda no push (`kanban.html`, `okr.html`, `escala.html`, `painel.html`…) | exige deploy de `sendPushOnNotification` e `sendPushOnMural` |
| `mare-notif.js` / `mare-notif-dev.js` (`SITE`) | base dos links do sino | módulo compartilhado: bump do `?v=` em **todas** as páginas |
| `onboarding.html`, `onboarding.slide.html` | links de download do slide e um `<iframe>` para `kanban-dev.html?squad=dev` | páginas independentes |
| `painel.html`, `painel-dev.html` | texto "domínio caiosoares1899.github.io/hering" na aba 🔋 Status; um Comunicado semeado com link do Oceano (`COMUNICADO_RASCUNHOS_SEED`) | o semeado já pode estar gravado no banco |
| `minipainel.html` — consumidores: `windows/oceano-bandeja.ps1` (`$PaginaWeb`), `mac/Shared/Config.swift` (`urlMiniPainel`) | endereço da página e das funções | rodam na máquina do Caio; reinstalar/atualizar |
| `docs/…`, `CLAUDE.md`, `README.md`, `ecossistema.html` | texto e exemplos | atualizar por último |

## 2. Cloud Functions: allowlists de origem (CORS)

Hoje cada função repete a origem `https://caiosoares1899.github.io`. Se a origem do site mudar e a função **não**
for republicada, o navegador bloqueia a chamada (erro de CORS) — o sintoma é "o botão não faz nada".

| Função (arquivo) | Como restringe |
|---|---|
| `oceanoResumo` (`oceano/resumo.js`) | `Access-Control-Allow-Origin: SITE_ORIGIN` |
| `intakeSubmit` (`intake/submit.js`) | `ALLOWED_ORIGIN` — **formulário público**, link já circula entre as pessoas |
| `backupCompletoApi` (`backup/restaurarApi.js`) | `cors: SITE_ORIGIN` |
| `agenteAgilAnalisePO` (`analisePO.js`), análise de dados (`analiseDados.js`), `resumoMeuDia.js` | `cors: SITE_ORIGIN` |
| Spotify: `syncNow`, `playback`, `radioSearch`, `radioSuggest`, `disconnect` | `cors: SITE_ORIGIN` |
| Spotify OAuth (`_shared.js` → `ALLOWED_RETURN_ORIGIN`) | valida o `returnUrl` (evita redirecionamento aberto) |

Dica para a virada: **durante a transição aceitar as duas origens** (a antiga e a nova) e só remover a antiga depois.
Hoje cada arquivo declara a sua própria `const` com a mesma string (13 ao todo, contando a `SITE_BASE_URL` do push); vira uma lista. Vale centralizar numa só (`functions/common/`) em vez de repetir 13 vezes.

Não dependem do domínio do site (ficam como estão, salvo troca de projeto/região): URLs
`https://us-central1-hering-onboarding.cloudfunctions.net/…` e os `REDIRECT_URI` do Spotify
(`spotifyOauthCallback`, `spotifyRadioOwnerCallback`) — a parte do Spotify aparece pausada na interface, mas as funções seguem publicadas.

## 3. Login Google (o item que mais costuma travar)

- **`mare-login.js` / `mare-login-dev.js`** (iPhone/iPad e `?loginDireto=1`) montam o `redirect_uri` com
  `location.origin + location.pathname` — ou seja, a URL **de cada página** precisa estar cadastrada em
  *Google Cloud Console → Credenciais → cliente web `122502391131-…` → URIs de redirecionamento autorizados*.
  Páginas sem URI própria (Escala, Intake) usam `{hub:true}` e voltam pelo Oceano.
  **Cadastrar, no domínio novo:** `oceano.html`, `kanban.html`, os `-dev` equivalentes e qualquer página nova que use o login direto.
  Os URIs do domínio antigo podem ficar até o fim da transição.
- **Firebase Auth → Configurações → Domínios autorizados:** adicionar o domínio novo (sem isso o `signInWithPopup` falha com
  `auth/unauthorized-domain`). O `authDomain` das páginas (`hering-onboarding.firebaseapp.com`) é do projeto Firebase, não do site.
- O login restringe por `hd=ciahering.com.br` e as regras do banco pelo e-mail terminado em `@ciahering.com.br`. Se o time de
  infra trocar de **projeto Firebase** ou de **provedor de identidade** (SSO corporativo), isso muda de natureza: ver seção 7.

## 4. PWA do Oceano

`oceano.webmanifest` / `oceano-dev.webmanifest` usam `start_url` e `scope` **relativos** (`./oceano.html`), então acompanham
o novo endereço sozinhos — mas um app **instalado** na tela inicial é amarrado à origem antiga: cada pessoa precisa
reinstalar no domínio novo. Planejar um aviso ("o Oceano mudou de endereço, reinstale") e, na origem antiga, uma página que
redirecione para a nova.

## 5. Dados do navegador são por origem — não migram

Ao mudar o domínio, o navegador trata como outro site. Cada pessoa perde, **na primeira abertura**:

- sessão de login (precisa entrar de novo);
- **permissão e token de notificação push** (o token FCM nasce do Service Worker daquela origem): todos precisam reativar o 🔔
  em cada aparelho; enquanto isso, ninguém recebe push no domínio novo;
- cache de cards (IndexedDB), preferências locais (tema, "Meus links" no aparelho, atalhos de teclado, dicas já vistas
  quando guardadas em `localStorage`), Service Worker e cache offline;
- o cache `ext_ok_…` do gate de convidados, tokens do Google Calendar (`gcal_token`).

O que **está no banco** (Não Perturbe, preferências por pessoa em `kanban/usuarios/{uid}/…`, links pessoais, dicas) acompanha a
pessoa. Vale conferir, antes, quais preferências ainda moram só no `localStorage`.

## 6. Links absolutos que já estão gravados

Não dá para achar só olhando o código — é preciso varrer o **banco** e os arquivos publicados:

- Comunicados/Mural do Oceano (HTML do aviso, com links), `kanban/config/links_hering`, `kanban/usuarios/{uid}/links`;
- notificações já gravadas (`link`/`url`), comentários e descrições de card que colam o link do Maré;
- o formulário público de intake (link distribuído ao pessoal de fora da squad), páginas compartilhadas por WhatsApp/e-mail;
- `ecossistema.html`, `maredigital.html` e os slides (`*.slide.html`) que apontam para URLs absolutas.

Sugestão: um script **somente leitura** que conta, por nó do banco, quantos valores contêm `caiosoares1899.github.io`
(posso escrever quando o plano avançar), e decidir entre reescrever e manter um redirecionamento permanente na origem antiga.

## 7. O que muda se o back-end trocar (Node + banco mais robusto)

O front-end fala **direto** com o Firebase Realtime Database; as regras de `database.rules.json` fazem o papel de back-end
(autorização por e-mail, papel por squad, validações). Trocar o banco implica reescrever essa camada, não só o endereço.
Pontos a inventariar quando o desenho existir (o `docs/MAPA_DO_REPOSITORIO.md` já lista quem lê/escreve cada nó):

- autenticação (hoje Firebase Auth + Google) e como o token chega às funções;
- tempo real (`onValue`/`onChildAdded` nos cards, presença, sino único) — sem equivalente imediato num banco relacional;
- push (FCM), backups (`weeklyBackup`/`backupCompletoSemanal`/`backupGlobalDiario`), Storage;
- as 37 exportações de `functions/index.js` (Node) são o trecho mais portável; os monitores e o Agente Ágil dependem do Admin SDK.

## 8. Como refazer esta medição

```bash
# endereço escrito no código/documentos
grep -rIl "caiosoares1899.github.io" --exclude-dir=node_modules --exclude-dir=.git --exclude-dir=vendor .
# allowlists de origem nas funções
grep -rIn "SITE_ORIGIN\|ALLOWED_ORIGIN\|ALLOWED_RETURN_ORIGIN\|cors:" functions --include=*.js --exclude-dir=node_modules
# redirecionamentos do login direto (usa location.origin + location.pathname)
grep -n "redirect_uri\|hubDe" mare-login.js
# caminhos absolutos com o prefixo do GitHub Pages
grep -rIn "[\"'(]/hering/" --include=*.html --include=*.js --exclude-dir=node_modules --exclude-dir=vendor .
```

## 9. Checklist sugerido para o dia da virada (rascunho, a rever com a infra)

1. Domínio e certificado prontos; site publicado na origem nova **em paralelo** com a antiga.
2. Google Cloud Console: URIs de redirecionamento do cliente web + Firebase Auth: domínio autorizado.
3. Funções: origem nova **além** da antiga (CORS e `SITE_BASE_URL`), deploy, teste do push e do formulário de intake.
4. Páginas: trocar `SITE`/`SITE_BASE_URL`/links (bump de `?v=` do `mare-notif`), promover dev → prod pelo fluxo normal.
5. Comunicar: Mural + WhatsApp ("novo endereço, entre de novo, reative o 🔔, reinstale o app").
6. Origem antiga: redirecionamento para a nova por um período; depois retirar as origens antigas das allowlists.
7. Atualizar `CLAUDE.md`, `README.md`, `ecossistema.html`, mini painel (Windows/Mac) e este documento.

## 10. Reunião com TI em 01/12/2026 — GitLab e projeto oficial

Varredura da `origin/main` do GitHub em `b75b8292`. O endereço informado é `https://oceano.ciahering.com.br`. A TI deve confirmar o ID efetivo de deploy, o estado do GitLab e os recursos implantados no GCP. O inventário de outubro acima fica como referência histórica.

**O que já se sabe (26/11/2026).** `oceano.ciahering.com.br` aponta hoje (CNAME) para `hering-oceano-prod.web.app`, o Firebase Hosting do projeto **`hering-oceano-prod`**. Lá está uma **cópia antiga** do repositório (~23/11, ainda sem a Concha), ligada a esse outro projeto. Dados, login, funções e push estão no **`hering-onboarding`**. A pergunta central para a TI: **(a)** manter o `hering-onboarding` e só servir as páginas no domínio oficial, ou **(b)** migrar tudo (Auth, RTDB, Storage, Functions, FCM, segredos) para o `hering-oceano-prod`?

**Decisão inicial.** Se só o domínio mudar, o projeto atual pode continuar rodando as Functions, desde que aceite a nova origem e o login funcione nela. Se a TI confirmou outro projeto Firebase/GCP, prepare também identidade, dados, regras, triggers, segredos e endpoints. O domínio não identifica o projeto.

### O que atualizar e como comprovar

| Camada | Evidência no GitHub | Trabalho e teste de aceite |
|---|---|---|
| CI/CD | `firebase.json` aponta para `functions/` e declara regras de RTDB e Storage. `functions/package.json` usa Node 22. `functions/index.js` tem 38 exports ativos na main de 01/12, após a retirada dos sete exports de Spotify no PR #2093. Esta referência não contém `.gitlab-ci.yml` na raiz. | Comparar com a branch do GitLab e confirmar runner, pipeline real e ambiente protegido. Separar CI e deploy. Usar CLI com versão fixada, projeto explícito, identidade federada GitLab → GCP e autorização mínima de deploy/runtime. TI confirma faturamento Blaze, APIs e política de invocação. Publicar por lote explícito de exports após testes. |
| Publicação das páginas (Hosting) | Hoje o GitHub Pages publica a raiz do repositório a cada push na `main` (`.github/workflows/pages.yml`). O `firebase.json` **não tem** seção `hosting`. O processo de release depende disso: o par `-dev` sobe no merge, a promoção para o prod é outro merge, e cada página confere o `version.json` para pedir "atualizar agora". | Decidir quem publica (pipeline da TI ou GitHub Pages com domínio próprio) e o gatilho (cada merge na `main`). Se for Firebase Hosting: seção `hosting` com a raiz e o que fica de fora (`functions/`, `docs/`, `scripts/`, testes). **Cabeçalhos sem cache para `version.json` e `firebase-messaging-sw.js`**, senão a auto-atualização e o push quebram. O service worker fica no escopo da raiz. Decidir se as páginas `-dev` são publicadas no domínio oficial ou em outro endereço. Aceite: um merge na `main` aparece no domínio em minutos, e uma página aberta recebe o "atualizar agora". |
| Config web e Auth | Páginas dos apps, `mare-login*.js` e `firebase-messaging-sw.js` têm referências ao projeto anterior. O login direto usa redirects por página. | Levantar as diferenças no GitLab. Atualizar a configuração web em conjunto (projeto, authDomain, databaseURL, bucket, appId e sender), habilitar Google e domínio autorizado e cadastrar origens/redirects OAuth do domínio oficial. Testar popup e login direto/Safari. Se migrar Auth, confirmar preservação de UIDs e vínculos Google com piloto antes de copiar dados particionados por UID. |
| HTTP/callable e CORS | Há endpoints antigos explícitos para Intake, Agente Ágil, Polvo, GIFs, backup e Spotify. `functions/common/pushUrl.js` monta URLs antigas. Há allowlists do GitHub Pages em funções, por exemplo Intake, backup, Spotify e Agente Ágil. | Inventariar URLs finais a partir do deploy, inclusive clientes de desktop e callbacks registrados fora do repo. Ajustar região, configuração de ambiente e allowlists exatas para o domínio oficial, incluindo endpoints configurados via SDK. Validar requisição autorizada, recusa para papel incorreto e retorno OAuth. Revisar no IAM quais rotas precisam chegar por navegador e preservar a validação de identidade no código. |
| RTDB, Storage e eventos | Existem gatilhos de banco para notificações, menções, contagem e espelho de cards, entre outros. Backups usam o bucket padrão via Admin SDK e a ferramenta de restauração recebe banco e bucket por ambiente. | Confirmar IDs/regras e localização da instância e do bucket, escopo da cópia e retenção. Testar regras com papéis sintéticos, disparar evento controlado no RTDB oficial e verificar logs. Validar geração e restauração em ambiente de teste. Evitar carga inicial com gatilhos de notificação/escrita ligados até definir o comportamento. |
| Push e PWA | Há configuração FCM no service worker, links do push no backend e URLs dos clientes no módulo de notificações. | Alinhar sender e VAPID com o projeto oficial e conferir registro novo, entrega e clique no domínio oficial. Sessões, instalação PWA e permissões de push são por origem. Planejar novo login, reinstalação e reativação quando aplicável. |
| Segredos e integrações | Declarações de Secret Manager incluem Agente Ágil/Anthropic, Databricks Genie, KLIPY e Spotify. Há também declarações do plantão legado. O status do Firebase e do GitHub merece revisão de alvo. | TI confirma integrações ativas e quem provisiona cada segredo e credencial no projeto oficial. Separar o que é necessário no piloto de legados e pilotos opcionais. Validar monitores, conta de serviço de runtime e permissões em recursos externos. Nenhum valor de segredo entra no GitLab ou no PR. |
| Agendados e corte | O código exporta backups, vigias, scans, lembretes, monitores e limpeza da Concha, além de endpoints HTTP e eventos de banco. | Inventariar Scheduler no projeto de origem e no oficial. Definir a janela de corte, responsável, ordem de ativação/desativação e rollback. Verificar que há um único destino ativo por fluxo na virada. Em rollback após escrituras, reconciliar o delta de dados antes de reabrir o destino antigo. |

### Pendências de deploy no meio do caminho

Antes de copiar ou recriar as Functions, o projeto atual tem de estar em dia. Senão, migra-se algo pela metade:
- **Polvo** (`oceanoGenie`): os 4 segredos do Databricks e a função ainda não foram publicados (adiado pelo Caio).
- **Limpeza das funções antigas:** `scripts/functions-inventario.js` compara o código com o inventário publicado do projeto selecionado e não está mais no código (Plantão, Spotify, `spotifySync`) e identifica o redeploy das funções restantes. Para fixar a origem, obtenha a lista com `firebase functions:list --project ID_DO_PROJETO --json` e passe o arquivo ao script. A execução dos comandos resultantes depende do responsável pelo deploy.
- **Radar v2.170:** o Quadro registra como pendente a publicação das regras que impõem a trava de edição no RTDB de produção. Confirmar o estado antes do piloto.
- O que mais estiver em *Pendente de deploy* no `docs/QUADRO.md` no dia.

### O que sair decidido da reunião

0. Caminho (a) ou (b) acima, e quem publica as páginas (Hosting) a cada merge.
1. ID e número do projeto oficial, instância/URL e região do RTDB, bucket, ambiente piloto e acesso de leitura aos logs. Confirmar quais já existem.
2. Branch e pipeline autoritativos no GitLab, responsável pelo vínculo federado e pela publicação, política de ingress/invocação e lista de integrações do primeiro lote.
3. Escopo da migração de Auth, dados e anexos, responsáveis pela cópia e validação dos UIDs, janela de corte e procedimento de rollback.
4. Piloto de ponta a ponta: login no domínio oficial, gravar com papel correto e disparar um gatilho de teste, chamar uma função HTTP com autenticação e verificar o projeto nos logs, testar push e restauração em ambiente controlado.

Referências oficiais: [Firebase CLI](https://firebase.google.com/docs/cli), [GitLab e Workload Identity Federation](https://docs.cloud.google.com/iam/docs/workload-identity-federation-with-deployment-pipelines), [migração de Auth](https://firebase.google.com/docs/cli/auth) e [regiões e gatilhos de RTDB](https://firebase.google.com/docs/database/extend-with-functions).
