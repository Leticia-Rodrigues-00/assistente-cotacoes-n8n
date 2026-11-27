# Assistente de Cotações com IA — n8n + Gemini + API de Câmbio

**Projeto Final — Geração Tech 4.0 · IA Generativa**  
**Aluna:** [SEU NOME COMPLETO]  
**Repositório do projeto:** [LINK DO SEU GITHUB]  
**Vídeo de demonstração:** https://drive.google.com/file/d/1KpYLWtxZsVAStKDPHy4lXWBXZuXw6A0c/view?usp=sharing  
**Tema escolhido:** 2 — Chat/Assistente com conexão a API externa

---

## 1. Descrição do Problema

### Contexto
Descobrir a cotação de uma moeda parece simples, mas na prática a pessoa precisa abrir um site ou aplicativo, escolher o par de moedas, digitar o valor e interpretar uma tela cheia de números (compra, venda, máxima, mínima, variação). Quem viaja, compra do exterior, trabalha com freelas em dólar ou acompanha criptomoedas faz isso várias vezes por dia.

### A dor
- Cada consulta exige vários cliques e a pessoa precisa saber o código da moeda (USD, EUR, GBP).
- As pessoas perguntam do jeito que falam: "quanto tá o dólar?", "e o euro?", "100 euros em reais".
- Respostas prontas de sites trazem dados demais e nenhuma explicação.

### A solução
Um assistente de chat em que a pessoa escreve a pergunta em linguagem natural. Uma IA generativa (Gemini) **entende o pedido** e o transforma em dados estruturados; o fluxo no n8n **valida** esses dados, **consulta uma API externa** de câmbio (Frankfurter) e uma segunda chamada à IA **redige uma resposta curta e clara** usando somente os números que a API devolveu.

### Por que usar IA generativa aqui
Regras fixas não entendem "e o euro?" depois de uma pergunta sobre dólar, nem "cem euros em reais" ou "quanto vale uma libra". A IA faz a interpretação da linguagem e a redação do texto. O dinheiro e os números, por segurança, **nunca** vêm da IA: vêm da API, e o código em volta valida tudo.

---

## 2. Arquitetura da Solução

![Arquitetura do fluxo](imagens/arquitetura_fluxo.png)

### 2.1 Fluxo de dados
1. A pessoa escreve no chat do n8n (**Recebe Mensagem (Chat)**).
2. **Interpreta Pedido (Gemini)** recebe o texto e devolve um JSON com a intenção, as moedas e o valor. A **Memória da Conversa** (últimas 10 mensagens) permite pedidos curtos como "e o euro?".
3. **Valida Pedido** (código) lê o JSON, confere se as moedas são suportadas, se o valor é um número positivo e se as moedas são diferentes.
4. **Pedido de cotação válido?** decide: se não for cotação (ou for inválido), vai direto para **Resposta Direta**, com uma explicação.
5. **Consulta API de Câmbio** (HTTP Request) chama `https://api.frankfurter.dev/v1/latest?from=<ORIGEM>&to=<DESTINO>`.
6. **Formata Dados** (código) extrai a cotação e a data de referência da resposta e calcula a conversão. Se a API não responder ou o par não existir, devolve uma mensagem de erro.
7. **API respondeu?** envia o caso de sucesso para **Redige Resposta (Gemini)** e o de erro para **Resposta de Erro da API**.
8. **Redige Resposta (Gemini)** escreve a resposta final, que volta para o chat.

### 2.2 Nós do fluxo

| # | Nó | Tipo | Função |
|---|---|---|---|
| 1 | Recebe Mensagem (Chat) | Chat Trigger | Entrada da conversa |
| 2 | Interpreta Pedido (Gemini) | AI Agent | Transforma o texto em JSON (prompt 3.1) |
| 3 | Gemini (Interpreta) | Google Gemini Chat Model | Modelo do agente 2 |
| 4 | Memória da Conversa | Window Buffer Memory | Guarda 10 mensagens por sessão |
| 5 | Valida Pedido | Code | Validação determinística do JSON da IA |
| 6 | Pedido de cotação válido? | IF | Separa cotação de conversa/erro |
| 7 | Resposta Direta | Set | Responde saudações e pedidos inválidos |
| 8 | Consulta API de Câmbio | HTTP Request | Consulta a API externa (sem chave) |
| 9 | Formata Dados | Code | Extrai os dados e converte o valor |
| 10 | API respondeu? | IF | Separa sucesso de falha da API |
| 11 | Resposta de Erro da API | Set | Mensagem amigável de falha |
| 12 | Redige Resposta (Gemini) | AI Agent | Escreve a resposta final (prompt 3.2) |
| 13 | Gemini (Redige) | Google Gemini Chat Model | Modelo do agente 12 |

### 2.3 API externa
**Frankfurter (api.frankfurter.dev)**, API gratuita e de código aberto que publica taxas de câmbio de referência de bancos centrais (como o Banco Central Europeu). Não exige chave nem cadastro. Endpoint: `GET /v1/latest?from=USD&to=BRL`.
Exemplo de resposta: `{"amount":1.0,"base":"USD","date":"2026-11-25","rates":{"BRL":5.9013}}`. Campos usados: `rates.<MOEDA>` (a cotação) e `date` (data de referência). As taxas são **diárias**, não em tempo real.

### 2.4 Segurança e validação
- A IA **não informa preços**: só identifica o pedido. Os números vêm da API.
- O par de moedas só é montado a partir de uma lista fixa de 9 códigos, o que impede que texto livre da IA ou do usuário altere a URL consultada.
- O valor precisa ser numérico, maior que zero e no máximo 1.000.000.000.
- Falhas da IA, da API ou de rede resultam em mensagens claras, sem travar o chat.
- Nenhuma chave de API fica no arquivo exportado.

---

## 3. Engenharia de Prompts

### 3.1 Prompt 1: Interpretação do pedido (Agente "Interpreta Pedido")
**User prompt (variável):** `{{ $json.chatInput }}` — o texto que a pessoa digitou.
**Variável no system prompt:** a data de hoje `{{ $now.setLocale('pt-BR').toFormat('dd/MM/yyyy') }}`.

**System prompt:**
```
Você é o interpretador de pedidos de um assistente de cotações de moedas. Hoje é {{ $now.setLocale('pt-BR').toFormat('dd/MM/yyyy') }}.

Sua tarefa é ler a mensagem do usuário e decidir se ele quer a cotação ou a conversão de moedas.

Regras:
- Use códigos ISO em maiúsculas. Entenda os apelidos: dólar = USD, euro = EUR, libra = GBP, iene = JPY, dólar canadense = CAD, dólar australiano = AUD, franco suíço = CHF, yuan = CNY, real = BRL.
- Moedas suportadas: USD, EUR, GBP, JPY, CAD, AUD, CHF, CNY, BRL. Criptomoedas e outras moedas NÃO são suportadas.
- Se o usuário pedir só uma moeda (ex.: "quanto tá o dólar?"), moeda_destino = BRL.
- Se pedir uma conversão com quantidade (ex.: "100 euros em reais"), preencha valor com o número. Sem quantidade, valor = 1.
- Use o histórico da conversa para completar pedidos curtos (ex.: depois de "dólar", a mensagem "e o euro?" pede EUR para BRL).
- Se a mensagem não for sobre cotação (saudação, outro assunto) ou citar uma moeda não suportada, use intencao = "conversa" e escreva em "resposta" uma frase curta e cordial dizendo o que você faz e quais moedas suporta.
- Você NUNCA informa preços nem inventa cotações. Só identifica o pedido.

Responda SOMENTE com um JSON válido, sem markdown, neste formato:
{"intencao": "cotacao", "moeda_origem": "USD", "moeda_destino": "BRL", "valor": 1, "resposta": ""}
```

**Técnicas usadas:** persona; saída estruturada (JSON fixo); vocabulário fechado (9 moedas); mapeamento de apelidos ("dólar" → USD); valores padrão (destino BRL, valor 1); uso de memória para pedidos curtos; regra anti-alucinação ("nunca informa preços"); resposta de fallback para mensagens fora do escopo.

### 3.2 Prompt 2: Redação da resposta (Agente "Redige Resposta")
**User prompt (variável):** `{{ JSON.stringify($json.dados) }}` — o JSON com os dados reais da API.

**System prompt:**
```
Você é um assistente de cotações que responde no chat de forma curta, clara e simpática, em português do Brasil.

Você recebe um JSON com dados REAIS, acabados de ser consultados em uma API de câmbio. São taxas de referência diárias, não em tempo real.

Regras:
- Use exclusivamente os números do JSON. Nunca invente, estime ou altere valores.
- Use vírgula como separador decimal e 2 casas decimais (use 4 casas se a cotação for menor que 1).
- Informe quanto vale 1 unidade da moeda de origem na moeda de destino (cotacao) e a data de referência (data_referencia, já formatada).
- Se valor_informado for diferente de 1, mostre também a conversão (valor_convertido).
- No máximo 3 linhas. Pode usar 1 emoji. Não dê conselho de investimento.
```

**Técnicas usadas:** grounding (só usa os dados fornecidos); restrições de formato (vírgula decimal, número de casas, máximo de 4 linhas); tom definido; limite de responsabilidade (sem conselho de investimento).

### 3.3 Exemplos de entrada e saída

> Os exemplos mostram o comportamento esperado. A validação (nós "Valida Pedido" e "Formata Dados") foi testada automaticamente; o texto final depende da resposta real do Gemini e da cotação do dia. [Troque pelos seus prints reais depois de rodar.]

**Exemplo 1: cotação simples**
```
Usuário:      quanto tá o dólar?
Prompt 1 →    {"intencao": "cotacao", "moeda_origem": "USD", "moeda_destino": "BRL", "valor": 1, "resposta": ""}
API →         {"amount":1.0,"base":"USD","date":"2026-11-25","rates":{"BRL":5.9013}}
Resposta:     💵 1 dólar vale R$ 5,90 (taxa de referência de 25/11/2026).
```

**Exemplo 2: conversão com valor**
```
Usuário:      100 euros em reais
Prompt 1 →    {"intencao": "cotacao", "moeda_origem": "EUR", "moeda_destino": "BRL", "valor": 100, "resposta": ""}
Resposta:     100 EUR equivalem a R$ <valor_convertido da API>, com 1 euro a R$ <cotação> (referência de <data>).
```

**Exemplo 3: memória da conversa**
```
Usuário:      quanto tá o dólar?     →  responde a cotação do USD
Usuário:      e o euro?              →  Prompt 1 → {"intencao": "cotacao", "moeda_origem": "EUR", "moeda_destino": "BRL", ...}
```

**Exemplo 4: conversa fora do escopo**
```
Usuário:      oi, tudo bem?
Prompt 1 →    {"intencao": "conversa", ..., "resposta": "Oi! Eu consulto cotações. Pergunte, por exemplo: quanto tá o dólar?"}
Resposta:     (a frase acima, sem consultar a API)
```

**Exemplo 5: moeda não suportada (ex.: bitcoin)**
```
Usuário:      cotação do bitcoin
Resultado:    Resposta explicando que só consulta as moedas suportadas: USD, EUR, GBP, JPY, CAD, AUD, CHF, CNY, BRL.
```

**Exemplo 6: falha da API**
```
Resultado:    "Não consegui a cotação de USD para BRL agora. Tente outro par (ex.: dólar, euro, libra) ou repita em instantes."
```

### 3.4 Código dos nós de validação

**Valida Pedido**
```javascript
const out = $input.item.json.output ?? '';
const MOEDAS = ['USD','EUR','GBP','JPY','CAD','AUD','CHF','CNY','BRL'];
const LIMITE = 1000000000;

let d = null;
try { const m = String(out).match(/\{[\s\S]*\}/); d = JSON.parse(m ? m[0] : out); } catch (e) {}

const AJUDA = 'Eu consulto cotações! Pergunte, por exemplo: "quanto tá o dólar?" ou "100 euros em reais". Moedas: ' + MOEDAS.join(', ') + '.';
const fail = (r) => ({ json: { valido: false, resposta: r || AJUDA } });

if (!d) return fail('Não entendi o pedido. ' + AJUDA);
if (d.intencao !== 'cotacao') return fail(d.resposta);

const origem = String(d.moeda_origem || '').trim().toUpperCase();
const destino = String(d.moeda_destino || 'BRL').trim().toUpperCase();
let valor = d.valor === undefined || d.valor === null || d.valor === '' ? 1 : Number(d.valor);

if (!MOEDAS.includes(origem) || !MOEDAS.includes(destino)) return fail('Não tenho essa moeda. ' + AJUDA);
if (origem === destino) return fail('As duas moedas são iguais. Informe moedas diferentes, por exemplo: "dólar em reais".');
if (!Number.isFinite(valor) || valor <= 0) return fail('Não entendi a quantidade. Informe um valor maior que zero, por exemplo: "100 euros em reais".');
if (valor > LIMITE) return fail('Esse valor é muito alto para eu converter. Informe um valor menor.');

return { json: { valido: true, origem, destino, valor, par: origem + '-' + destino } };
```

**Formata Dados**
```javascript
const v = $('Valida Pedido').item.json;
const r = $input.item.json ?? {};
const fail = () => ({ json: { ok: false, resposta: `Não consegui a cotação de ${v.origem} para ${v.destino} agora. Tente outro par (ex.: dólar, euro, libra) ou repita em instantes.` } });

const taxa = Number(r.rates?.[v.destino]);
if (!Number.isFinite(taxa) || taxa <= 0) return fail();

const [ano, mes, dia] = String(r.date ?? '').split('-');
return { json: { ok: true, dados: {
  par: v.origem + '/' + v.destino,
  valor_informado: v.valor,
  cotacao: taxa,
  valor_convertido: Number((v.valor * taxa).toFixed(6)),
  data_referencia: dia && mes && ano ? `${dia}/${mes}/${ano}` : 'não informada'
} } };
```

---

## 4. Como executar (sem instalar nada)

Detalhes em `GUIA_N8N_CLOUD.md`. Resumo:
1. Criar uma conta de teste no **n8n Cloud** (n8n.io), que roda no navegador.
2. Importar `workflow/assistente-cotacoes-n8n.json`.
3. Criar a credencial do **Google Gemini** (chave gratuita do Google AI Studio) e selecioná-la nos dois nós "Gemini".
4. Clicar em **Open chat** e perguntar, por exemplo, "quanto tá o dólar?".

---

## 5. Testes

O script `testes/testar_cotacoes.js` carrega o JSON exportado e executa, sem precisar de n8n, Gemini ou internet:
- **Estrutura:** nós e IDs únicos, conexões válidas, nenhum nó órfão, cada agente com modelo, IFs com duas saídas, nenhuma chave no arquivo.
- **Prompts:** o exemplo de JSON do prompt é válido, as 9 moedas estão listadas, o aviso sobre criptomoedas e as regras anti-invenção estão presentes.
- **Valida Pedido:** 16 cenários (cotação, minúsculas, valores padrão, JSON dentro de markdown, conversa, moeda inválida, moedas iguais, valor zero/negativo/texto/muito alto, tentativa de alterar a URL).
- **Formata Dados:** 10 cenários com respostas simuladas da API Frankfurter (sucesso, data, conversão, precisão decimal, par inexistente, resposta vazia, erro de rede, cotação zero, moeda ausente, sem data).

**Resultado: 40 testes, 40 aprovados** (`testes/resultado_testes.txt`).

```bash
node testes/testar_cotacoes.js workflow/assistente-cotacoes-n8n.json
```

**Não coberto pelos testes automáticos:** a resposta real do Gemini e da Frankfurter. Isso é verificado na demonstração em vídeo.

---

## 6. Limitações e melhorias

- As taxas da Frankfurter são **de referência e diárias**, não em tempo real. Não há criptomoedas.
- São 9 moedas; a lista pode ser ampliada em dois lugares (prompt e nó "Valida Pedido").
- Melhorias possíveis: histórico dos últimos dias (a mesma API tem série histórica), alertas quando a cotação passar de um valor, e levar o assistente para o WhatsApp usando o repositório de apoio da professora (WAHA + n8n com Docker): https://github.com/rlsgabriella/docker-waha.

## 7. Entregáveis

| Item do manual | Arquivo |
|---|---|
| Documentação | `DOCUMENTACAO.pdf` / `DOCUMENTACAO.md` |
| Export do workflow n8n | `workflow/assistente-cotacoes-n8n.json` |
| Vídeo ou prints | https://drive.google.com/file/d/1KpYLWtxZsVAStKDPHy4lXWBXZuXw6A0c/view?usp=sharing (roteiro em `ROTEIRO_VIDEO.md`) |
| Testes | `testes/testar_cotacoes.js`, `testes/resultado_testes.txt` |
