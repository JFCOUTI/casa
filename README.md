# OBZ - Orçamento Base Zero

Aplicativo para acompanhar condomínio, luz, gás e água mês a mês. Lê os PDFs das contas no próprio aparelho, com OCR quando o PDF não tem texto, e funciona sem internet.

**Este repositório não contém nenhuma conta.** Os dados ficam só no aparelho de quem usa, e a página é impedida de enviar qualquer coisa para fora (regra `Content-Security-Policy` no `index.html`).

## Usar
1. Abra o endereço do aplicativo e instale: no Android, menu do Chrome > **Instalar aplicativo**; no iPhone, Safari > Compartilhar > **Adicionar à Tela de Início**.
2. Toque em **Carregar dados** e escolha o backup `.json` (ou uma versão antiga em `.html`).
3. Conta nova: **Importar PDF**, um arquivo, vários ou uma **pasta inteira**. São puladas as contas já lançadas com o mesmo valor e as anteriores a 2026 (`ANO_INICIAL` no `app.js`). No Android também dá para compartilhar o PDF direto para o aplicativo.
4. Aba **Por dia**: consumo rateado pelos dias entre as leituras. Sem data de leitura, vale o mês de exercício; a data pode ser digitada em "Ver conta a conta".
5. Aba **Remédios**: lista, estoque, compras, preços por farmácia e orçamento pela dose diária. Aceita uma lista colada do aplicativo de notas.
6. Aba **Assinaturas**: mensais, anuais e parcelas, com o custo por mês, as próximas cobranças e a previsão de 12 meses.
   - Gráficos: linha da média, acumulado dos últimos 12 meses e balão com os valores ao tocar. Todos os blocos abrem e fecham pela seta.
   - Pessoas por habitação: nas abas **Casa** e **Pais**, para ver custo e consumo por pessoa.
   - Aba **Receitas**: receitas previstas, próximos recebimentos e o que entrou em cada mês, tirado dos extratos ou lançado à mão.
   - Aba **Conciliação**: lê extratos da Caixa (PDF, com OCR quando é imagem) e do Nubank (PDF ou CSV), confere os saldos e cruza cada movimento com as contas, as cobranças e as transferências entre contas próprias.
   - Aba **Contábil**: partidas dobradas com extratos, faturas de cartão (Caixa e Nubank) e contracheques; saldo inicial + entradas − saídas = saldo final por conta, faturas, reembolsos, balancete e projeção de 6 meses.
   - Aba **A cobrar**: lê a fatura do Nubank em PDF, separa as compras do cartão adicional, registra os pagamentos e mostra as parcelas que ainda vêm.
7. Depois de gravar, toque em **Salvar backup**. Limpar os dados do navegador apaga as contas; o backup recupera.

## Arquivos
- `index.html`, `app.js`: telas e gráficos
- `parser.js`: leitura das contas
- `sw.js`: uso sem internet (troque o número em `V` e o `VERSAO` do `app.js` a cada mudança publicada)
- `lib/`: leitor de PDF e OCR, veja `lib/LICENCAS.md`

## Campos

Datas abrem o calendário. Os campos de valor e quantidade aceitam contas, como `120,50 + 33` ou `2 × 30`.

## Preço dos combustíveis
A ação `Preços dos combustíveis` (`.github/workflows/precos.yml`) baixa a pesquisa semanal da ANP às segundas, terças e sábados e publica `precos.json`, com a média de todas as cidades. O aplicativo só lê esse arquivo: nem a cidade escolhida nem qualquer dado sai do aparelho.
