# Radar por diretorias e times

## Proposta

Um seletor no Radar abre os espaços que a pessoa pode acessar. Tecnologia é o primeiro espaço a validar. Uma diretoria pode ter várias squads na sua configuração. Um time que precise trabalhar de forma independente também pode ter seu próprio espaço. Cada espaço tem configuração, acesso e dados próprios. A pessoa escolhe **Quadro** ou **Lista** dentro de cada espaço e vê os mesmos itens, com os mesmos filtros e detalhes.

O quadro organiza os itens por etapa. A lista apresenta os itens em linhas com etapa, responsável e prazo. **Etapa** representa o andamento do trabalho. **Farol** representa a saúde do item. Por exemplo, um epic pode estar em execução e em atenção ao mesmo tempo.

## Configuração proposta

| Configuração | Quem decide | Comportamento |
|---|---|---|
| Criar, arquivar ou reativar um espaço | Administrador autorizado à gestão de espaços | Define nome, modelo inicial e primeiro gestor. Arquivar preserva histórico e tira o espaço da seleção padrão. |
| Acesso ao espaço | Gestor do espaço | Convida leitores e editores pelo diretório público. Trocar de espaço não transfere permissões. |
| Squads, etapas e ordem | Gestor do espaço | Configura as squads e as colunas. Etapas usam IDs estáveis. Renomear uma etapa mantém seus itens. Retirar uma etapa exige antes indicar o destino dos itens ativos. |
| Campos e apresentação | Gestor escolhe um modelo aprovado | Tecnologia usa epics, plano original, farol, métricas e períodos. O modelo de OKR usa objetivos e marcos. Campos em comum aparecem no quadro e na lista. |
| Visão inicial e filtros | Gestor sugere a inicial. A pessoa guarda sua preferência. | A configuração do time define a primeira abertura. A preferência pessoal vale por espaço. |

## Isolamento e implantação

1. **Modelo e regras.** Definir um ID estável para cada espaço. A descoberta parte de um índice por pessoa e traz só o necessário para o seletor. Os dados e as regras usam o ID do espaço em todas as leituras e gravações, inclusive para editor, histórico e apresentação. A escolha no seletor é navegação. A autorização é conferida no Firebase, inclusive em links diretos e na apresentação.
2. **Primeiro piloto.** Fazer o Radar dev listar os espaços disponíveis e ligar Quadro e Lista à mesma leitura. Testar troca de espaço durante uma leitura lenta, acesso removido, leitura direta por ID e gravação cruzada. Para Tecnologia, iniciar com um adaptador para os relatórios existentes, com edição pelo fluxo atual. Assim o piloto pode validar navegação e visualização com uma só fonte por item.
3. **Períodos e apresentação.** Manter o período fechado como retrato consultável e preservar IDs e plano original de epics. A apresentação usa o espaço e o período selecionados. Sala ao vivo, notas e agenda seguem o mesmo limite de acesso. Confirmar se os demais times precisam de fechamento de período antes de habilitar.
4. **Configuração e migração.** Depois de validar permissões e o modelo de Tecnologia, ativar a criação de novos espaços em dev. Antes de mudar a origem dos dados, inventariar IDs e dependências, comparar totais e permissões e combinar o retorno ao caminho anterior. A incorporação do Radar atual acontece por etapa, com validação explícita.
5. **Operação.** Revisar backup, restauração e revogação de acesso. Um backup antigo exige conferência da lista de acesso antes de voltar ao ar. Cobrir o cenário em que um gestor sai e outra pessoa assume a configuração sem herdar acesso a espaços alheios.

A proposta sujeita à decisão do Caio é usar dois modelos iniciais, **Entregas** e **OKR**, e limitar a primeira entrega a etapas, squads e acessos configuráveis. Campos livres, consolidação entre diretorias e criação liberada para outros papéis ficam para depois da validação do piloto.

## Protótipo

O [protótipo isolado](radar-por-times.html) abre com Tecnologia e Produto fictícios. Permite adicionar um time, alternar quadro/lista, pesquisar, cadastrar e mover itens e configurar nome, visão inicial e etapas. O estado fica no navegador. A configuração de acesso, os modelos específicos e a apresentação fazem parte do plano de integração.

Para testar, sirva a raiz em localhost e rode `BASE_URL=http://127.0.0.1:8941 node docs/arezzo/testes/test_radar_por_times.js`. Use `CAPTURAS=docs/capturas/radar-por-times` para atualizar as imagens de revisão.

| Captura | Desktop | Celular |
|---|---|---|
| Quadro | [1280 px](../capturas/radar-por-times/quadro-1280.png) | [390 px](../capturas/radar-por-times/quadro-390.png) |
| Lista | [1280 px](../capturas/radar-por-times/lista-1280.png) | [390 px](../capturas/radar-por-times/lista-390.png) |
| Configuração | [1280 px](../capturas/radar-por-times/configuracao-1280.png) | [390 px](../capturas/radar-por-times/configuracao-390.png) |
