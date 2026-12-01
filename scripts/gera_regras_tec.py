# Gera os blocos kanban/tec (prod) e kanban/tec_dev (páginas -dev) de database.rules.json — um bloco só, com uma chave:
#   TRAVA_EXIGIDA[no] = True → gravar relatório exige segurar a trava viva da ficha (travas/{per}/{sq}) e o marcador uso/{sq}.
# A trava vale primeiro só no tec_dev; no tec ela liga JUNTO com a promoção do okr.html que sabe pegar a trava (senão o Salvar do prod quebra).
# Uso: python3 scripts/gera_regras_tec.py database.rules.json   (o teste functions/rules/__tests__/tecRules.test.js confere os dois modos)
import json, sys
TRAVA_EXIGIDA = {"tec": True, "tec_dev": True}   # tec ligado em 01/12/2026, junto com a promoção do okr.html v2.170
TRAVA_MS = 300000
# 🗓️ Semana da reunião (01/12/2026, docs/ideias/radar-tecnologia-acompanhamento-semanal.md): id = s{AAAA-MM-DD da quinta da reunião};
# a semana vai de quinta 12h (depois da reunião) a quinta 12h — 7 dias exatos em ms. Qualquer pessoa com acesso abre a semana (criação única).
SEMANA_RE = "/^s[0-9]{4}-[0-9]{2}-[0-9]{2}$/"
SEMANA_MS = 604800000   # 5 min sem renovar = trava vencida (o navegador renova a cada 60 s enquanto a pessoa mexe)
H = "(auth.token.email.endsWith('@ciahering.com.br')&&auth.token.firebase.sign_in_provider=='google.com')"
def bloco(no):
    B = "kanban/" + no
    exige = TRAVA_EXIGIDA[no]
    G = f"(auth != null && {H} && (root.child('{B}/config/gestores/' + auth.uid).val() === true || auth.token.email === 'caio.soares@ciahering.com.br'))"
    A = f"(auth != null && {H} && root.child('{B}/config/acesso/' + auth.uid).val() === true)"
    ADM = f"(auth != null && {H} && (root.child('kanban/usuarios/' + auth.uid + '/role').val() === 'adm' || auth.token.email === 'caio.soares@ciahering.com.br'))"
    ID = lambda v, n=40: f"{v}.matches(/^[a-z0-9_-]{{1,{n}}}$/)"
    ISO = "newData.isString() && newData.val().matches(/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/)"
    STR = lambda n, vazio=True: f"newData.isString() && newData.val().length {'>= 0' if vazio else '> 0'} && newData.val().length <= {n}"
    PCT = "newData.isNumber() && newData.val() >= 0 && newData.val() <= 100"
    ABERTO = f"root.child('{B}/periodos/' + $per + '/status').val() === 'aberto'"
    EDITA = f"({G} || (auth != null && {H} && root.child('{B}/config/editores/' + $sq + '/' + auth.uid).val() === true && root.child('{B}/config/acesso/' + auth.uid).val() === true))"   # acesso é a chave-mestra: revogar a leitura revoga a escrita
    W = f"({ABERTO} && root.child('{B}/config/squads/' + $sq).exists() && {EDITA})"
    # 🔒 Trava da ficha (período + squad): só grava quem segura a trava VIVA (o ts é o relógio do servidor).
    T = f"root.child('{B}/travas/' + $per + '/' + $sq)"
    WR = f"{W} && {T}.child('uid').val() === auth.uid && {T}.child('ts').val() > now - {TRAVA_MS}" if exige else W   # W já vem entre parênteses
    USO = " && newData.parent().parent().parent().child('uso').child($sq).val() === true" if exige else ""
    def campo(validate): return {".write": W, ".validate": validate}
    lista = {".write": W, ".validate": "newData.hasChildren()", "$i": {".validate": "$i.matches(/^[0-9]{1,2}$/) && " + STR(200, False)}}
    def num(nome_max): return {".validate": f"newData.isNumber() && newData.val() >= 0 && newData.val() <= {nome_max}"}
    # baseline: igual ao do período anterior quando o epic existe lá; senão, só na criação (imutável depois). Gestor ajusta.
    ANT = f"root.child('{B}/relatorios/' + root.child('{B}/periodos/' + $per + '/anterior').val() + '/' + $sq + '/epics/' + $ep + '/"
    PLANO = "newData.parent().parent().parent().parent().parent().parent().child('planos').child($sq).child($ep).child('"   # planoX → $ep → epics → $sq → $per → relatorios → tec
    # em SEMANA vale para todos, inclusive o gestor (ele replaneja gravando epic + planos juntos: os dois nunca divergem); período antigo segue a regra de hoje
    def plano(c): return {".validate": f"{ISO} && ($per.matches({SEMANA_RE}) ? newData.val() === {PLANO}{c}').val() : ({G} || ({ANT}{c}').exists() ? newData.val() === {ANT}{c}').val() : (!data.exists() || newData.val() === data.val()))))"}
    epic = {
        ".write": f"{WR} && (newData.exists() || {G})",
        ".validate": "$ep.matches(/^e[0-9]{1,2}$/) && newData.hasChildren(['nome','avanco','planoIni','planoFim','ini','fim','farol'])",
        "nome": {".validate": STR(120, False)},
        "avanco": {".validate": PCT},
        "planoIni": plano('planoIni'), "planoFim": plano('planoFim'),
        "ini": {".validate": ISO}, "fim": {".validate": ISO},
        "farol": {".validate": "newData.isString() && newData.val().matches(/^(ok|watch|risk|block)$/)"},
        "$other": {".validate": False},
    }
    def leaf(v): return {".validate": v}
    lista = {".validate": "newData.hasChildren()", "$i": {".validate": "$i.matches(/^[0-9]{1,2}$/) && " + STR(200, False)}}
    info = {
        ".write": WR,
        ".validate": "newData.hasChildren(['farol','tipo'])",
        "farol": leaf("newData.isString() && newData.val().matches(/^(ok|watch|risk|block)$/)"),
        "tipo": leaf("newData.isString() && newData.val().matches(/^(Run|Grow|Transform)$/)"),
        **{k: leaf(STR(n)) for k, n in [('decisao', 200), ('po', 80), ('techLead', 80), ('objetivo', 160), ('iniciativa', 120), ('valorEsperado', 120), ('valorRealizado', 120)]},
        "prazo": leaf(ISO),   # cópia da data-alvo do objetivo da squad (objetivos/{sq}/atual) naquela semana
        "entrega": {".validate": "newData.hasChildren(['previsib','leadTime'])", "previsib": {".validate": PCT}, "leadTime": num(365), "$other": {".validate": False}},
        "estabilidade": {".validate": "newData.hasChildren(['incidentes','falhaMudanca'])", "incidentes": num(999), "falhaMudanca": {".validate": PCT}, "$other": {".validate": False}},
        "custo": {".validate": "newData.hasChildren(['usado','avanco'])", "usado": {".validate": "newData.isNumber() && newData.val() >= 0 && newData.val() <= 500"}, "avanco": {".validate": PCT}, "$other": {".validate": False}},
        "entregas": lista, "proximas": lista, "riscos": lista,
        "atualizadoPor": leaf("newData.isString() && newData.val() === auth.uid"),
        "atualizadoEm": leaf("newData.isNumber() && newData.val() <= now + 60000 && newData.val() >= now - 600000"),
        "$other": {".validate": False},
    }
    relatorio = {".validate": f"{ID('$sq')}{USO}", "info": info, "epics": {"$ep": epic}, "$other": {".validate": False}}
    MESMO = lambda c: f"newData.child('{c}').val() === data.child('{c}').val()"
    periodo = {
        ".write": " || ".join([
            # gestor cria/edita período ABERTO (nunca apaga; não fecha por aqui sem os campos de fechamento)
            f"({G} && newData.exists() && (!data.exists() || data.child('status').val() === 'aberto') && newData.child('status').val() === 'aberto')",
            # fechar: ADM ou gestor, só aberto → fechado, sem mexer no resto
            f"(({ADM} || {G}) && data.child('status').val() === 'aberto' && newData.child('status').val() === 'fechado' && {MESMO('inicio')} && {MESMO('fim')} && {MESMO('rotulo')} && {MESMO('anterior')} && {MESMO('criadoPor')} && {MESMO('criadoEm')} && {MESMO('tipo')} && {MESMO('inicioMs')} && {MESMO('fimMs')} && newData.child('fechadoPor').val() === auth.uid)",
            # 🗓️ abrir a semana: quem tem acesso (o 1º a atualizar), só criação, id da quinta da reunião, 7 dias exatos, perto de agora, sem anterior
            f"(({G} || {A}) && $per.matches({SEMANA_RE}) && !data.exists() && newData.child('tipo').val() === 'semana' && newData.child('status').val() === 'aberto' && !newData.child('anterior').exists() && newData.child('criadoPor').val() === auth.uid && newData.child('fimMs').val() - newData.child('inicioMs').val() === {SEMANA_MS} && newData.child('inicioMs').val() >= now - 691200000 && newData.child('inicioMs').val() <= now + 86400000)",
        ]),
        ".validate": f"{ID('$per')} && newData.hasChildren(['rotulo','inicio','fim','status','criadoPor','criadoEm']) && (newData.child('status').val() === 'aberto' ? !newData.child('fechadoPor').exists() : newData.child('fechadoEm').exists())",
        "rotulo": {".validate": STR(40, False)},
        "inicio": {".validate": ISO}, "fim": {".validate": ISO},
        "anterior": {".validate": f"newData.isString() && newData.val() !== $per && root.child('{B}/periodos/' + newData.val() + '/status').val() === 'fechado'"},
        "status": {".validate": "newData.isString() && newData.val().matches(/^(aberto|fechado)$/)"},
        "criadoPor": {".validate": "newData.isString() && newData.val().length <= 128"},
        "criadoEm": {".validate": "newData.isNumber()"},
        "fechadoPor": {".validate": "newData.isString() && newData.val() === auth.uid"},
        "fechadoEm": {".validate": "newData.isNumber() && newData.val() <= now + 60000"},
        "tipo": {".validate": "newData.val() === 'semana'"},
        "inicioMs": {".validate": "newData.isNumber()"}, "fimMs": {".validate": "newData.isNumber()"},
        "$other": {".validate": False},
    }
    return {
        "config": {
            ".read": f"{G} || {A}",
            "gestores": {"$uid": {".write": G, ".validate": "newData.val() === true"}},
            "acesso": {"$uid": {".write": G, ".validate": "newData.val() === true"}},
            "editores": {"$sq": {"$uid": {".write": G, ".validate": f"newData.val() === true && newData.parent().parent().parent().child('acesso').child($uid).val() === true && newData.parent().parent().parent().child('squads').child($sq).exists()"}}},
            # squad só se apaga sem relatório nenhum (uso/{sq} nasce com o 1º relatório e nunca sai); com histórico, arquiva
            "squads": {"$sq": {".write": f"{G} && (newData.exists() || !root.child('{B}/uso/' + $sq).exists())", ".validate": f"{ID('$sq')} && newData.hasChildren(['nome','area'])",
                               "nome": {".validate": STR(60, False)}, "area": {".validate": STR(120, False)},
                               "ordem": {".validate": "newData.isNumber()"}, "ativo": {".validate": "newData.isBoolean()"},
                               "$other": {".validate": False}}},
            "$other": {".validate": False},
        },
        "periodos": {".read": f"{G} || {A} || {ADM}", "$per": periodo},
        # 🔒 Uma pessoa editando a ficha (período + squad) por vez. Pega quem pode editar, se a trava está livre, é dela ou venceu;
        # solta só a dona (ou qualquer editor, se venceu). ts = relógio do servidor (ServerValue.TIMESTAMP), nunca o do notebook.
        "travas": {".read": f"{G} || {A}", "$per": {"$sq": {
            ".write": f"{W} && (newData.exists() ? (!data.exists() || data.child('uid').val() === auth.uid || data.child('ts').val() < now - {TRAVA_MS}) : (data.child('uid').val() === auth.uid || data.child('ts').val() < now - {TRAVA_MS}))",
            ".validate": f"{ID('$per')} && {ID('$sq')} && newData.hasChildren(['uid','who','sid','ts'])",
            "uid": {".validate": "newData.val() === auth.uid"},
            "who": {".validate": STR(80, False)},
            "sid": {".validate": "newData.isString() && newData.val().matches(/^[a-z0-9]{6,24}$/)"},
            "ts": {".validate": "newData.val() === now"},
            "$other": {".validate": False}}}},
        # 🗓️ Plano original por epic (independe da semana anterior existir): nasce com o epic; o responsável não altera, só o gestor (e só ele apaga).
        "planos": {".read": f"{G} || {A}", "$sq": {"$ep": {
            ".write": f"root.child('{B}/config/squads/' + $sq).exists() && {EDITA} && (newData.exists() ? (!data.exists() || {G}) : {G})",
            ".validate": "$ep.matches(/^e[0-9]{1,2}$/) && newData.hasChildren(['planoIni','planoFim'])",
            "planoIni": {".validate": ISO}, "planoFim": {".validate": ISO}, "$other": {".validate": False}}}},
        # 🎯 Objetivo da squad, com data-alvo, cadastrado uma vez e válido por várias semanas; o anterior vai para o histórico (só criação).
        "objetivos": {".read": f"{G} || {A}", "$sq": {
            "atual": {".write": f"root.child('{B}/config/squads/' + $sq).exists() && {EDITA}",
                ".validate": "newData.hasChildren(['objetivo','prazo','atualizadoPor','atualizadoEm'])",
                "objetivo": {".validate": STR(160, False)}, "iniciativa": {".validate": STR(120)}, "valorEsperado": {".validate": STR(120)},
                "prazo": {".validate": ISO}, "desde": {".validate": STR(40)},
                "atualizadoPor": {".validate": "newData.isString() && newData.val() === auth.uid"},
                "atualizadoEm": {".validate": "newData.isNumber() && newData.val() <= now + 60000 && newData.val() >= now - 600000"},
                "$other": {".validate": False}},
            "historico": {"$h": {".write": f"root.child('{B}/config/squads/' + $sq).exists() && {EDITA} && !data.exists()",
                ".validate": "$h.matches(/^[a-z0-9_-]{1,40}$/) && newData.hasChildren(['objetivo','prazo'])",
                "objetivo": {".validate": STR(160, False)}, "iniciativa": {".validate": STR(120)}, "valorEsperado": {".validate": STR(120)},
                "prazo": {".validate": ISO}, "desde": {".validate": STR(40)}, "ate": {".validate": STR(40)},
                "atualizadoPor": {".validate": "newData.isString()"}, "atualizadoEm": {".validate": "newData.isNumber()"},
                "$other": {".validate": False}}}}},
        # Marcador "esta squad já teve relatório": grava junto com cada Salvar e nunca se apaga — é o que impede excluir squad com histórico.
        "uso": {".read": f"{G} || {A}", "$sq": {
            ".write": f"root.child('{B}/config/squads/' + $sq).exists() && {EDITA} && newData.exists()",
            ".validate": f"{ID('$sq')} && newData.val() === true"}},
        "relatorios": {".read": f"{G} || {A}", "$per": {"$sq": relatorio}},
        # Reunião de Tecnologia (fase 3): sala ao vivo, anotações e agenda PRÓPRIAS — não as do OKR (kanban/okr/…), que toda a Hering lê.
        # Sala: mesmo modelo do OKR (o motor confere o conteúdo na leitura), mas só para quem tem acesso.
        "apresentacao_live": {".read": f"{G} || {A}", ".write": f"{G} || {A}"},
        # Anotação: quem tem acesso cria a SUA; o autor edita e apaga; o gestor só apaga a dos outros.
        "reuniao_notas": {".read": f"{G} || {A}", "$data": {"$id": {
            ".write": f"({G} || {A}) && (data.exists() ? (data.child('autorUid').val() === auth.uid || ({G} && !newData.exists())) : newData.child('autorUid').val() === auth.uid)",
            ".validate": "$data.matches(/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/) && $id.matches(/^[a-z0-9_]{1,40}$/) && newData.hasChildren(['texto','autorUid','ts']) && newData.child('autorUid').val() === auth.uid",
            "texto": {".validate": STR(2000, False)}, "autorUid": {".validate": "newData.isString()"}, "ts": {".validate": "newData.isString()"},
            "$other": {".validate": False}}}},
        # Horário da reunião (contagem regressiva): só gestor configura.
        "reuniao_agenda": {".read": f"{G} || {A}", "$data": {".write": G, ".validate": "$data.matches(/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/) && newData.hasChildren(['inicio','fim'])",
            "inicio": {".validate": "newData.isString() && newData.val().matches(/^[0-9]{2}:[0-9]{2}$/)"}, "fim": {".validate": "newData.isString() && newData.val().matches(/^[0-9]{2}:[0-9]{2}$/)"},
            "ts": {".validate": "newData.isString()"}, "$other": {".validate": False}}},
        "$other": {".validate": False},
    }

src = sys.argv[1]
s = open(src).read()
txt = ""
for no in ("tec", "tec_dev"):
    corpo = json.dumps(bloco(no), indent=2, ensure_ascii=False)
    corpo = "\n".join(("      " + l) if i else l for i, l in enumerate(corpo.split("\n")))
    txt += f'      "{no}": {corpo},\n'
marca = '      "usuarios": {\n'
assert s.count(marca) == 1
if '"tec": {' in s:   # substitui os blocos tec/tec_dev que já estão no arquivo (inseridos antes de "usuarios")
    i = s.index('      "tec": {'); j = s.index(marca)
    s = s[:i] + s[j:]
s = s.replace(marca, txt + marca)
open(src, "w").write(s)
json.loads(s); print("ok", len(txt))
