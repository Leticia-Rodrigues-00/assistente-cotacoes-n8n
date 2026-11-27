# Roteiro do vídeo (3 a 5 minutos)

Grave a tela do computador (no Windows: **Win + G** abre a barra de captura; ou use o OBS Studio). Fale em voz natural, não precisa decorar.

## Antes de gravar
- [ ] Fluxo importado no n8n com a credencial do Gemini nos dois nós.
- [ ] Faça uma rodada de teste para ver se tudo responde.
- [ ] Feche abas com dados pessoais. **Não mostre a chave do Gemini.**

## Roteiro

| Tempo | Mostrar | Dizer |
|---|---|---|
| 0:00–0:30 | Documentação (seção 1) | "Meu projeto é um assistente de cotações. A pessoa pergunta do jeito que fala e recebe a cotação atual, com dados reais de uma API." |
| 0:30–1:15 | Diagrama (seção 2) | "O chat recebe a mensagem, o Gemini entende o pedido e devolve um JSON, o código valida, a API de câmbio responde, e o Gemini escreve a resposta final." |
| 1:15–2:00 | Canvas do n8n | Passe pelos nós e explique em uma frase cada: chat, interpretação, validação, API, formatação, resposta. |
| 2:00–2:30 | Nó "Interpreta Pedido" aberto | "Aqui está o prompt: define o papel, as moedas suportadas, o formato JSON e proíbe inventar preços." |
| 2:30–3:00 | Chat: `quanto tá o dólar?` | Mostre a resposta e depois a execução com os nós verdes. |
| 3:00–3:30 | Chat: `e o euro?` e `100 euros em reais` | "A memória permite pedidos curtos, e o assistente também converte valores." |
| 3:30–4:00 | Chat: `oi` e `cotação do bitcoin` | "Fora do escopo ou moeda não suportada, ele explica o que faz, sem inventar." |
| 4:00–4:30 | Terminal com os 40 testes passando (opcional) ou a seção 5 da documentação | "Os nós de validação foram testados automaticamente: 40 testes aprovados." |
| 4:30–5:00 | Repositório no GitHub | "Documentação, fluxo exportado e testes estão no repositório." |

## Prints (se preferir imagens ao vídeo)
1. Canvas completo do n8n.
2. Nó "Interpreta Pedido" com o prompt.
3. Chat: `quanto tá o dólar?` com a resposta.
4. Chat: `e o euro?` (memória).
5. Chat: `100 euros em reais` (conversão).
6. Chat: `oi` e `cotação do bitcoin` (proteções).
7. Aba **Executions** com uma execução aberta, mostrando a entrada e a saída da API.
8. Print dos testes: `imagens/print_testes_40_aprovados.png`.
