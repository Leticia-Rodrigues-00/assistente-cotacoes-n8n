# Guia: rodar o projeto no navegador (n8n Cloud), sem instalar nada

Você vai precisar de: um e-mail, uma conta Google e uns 15 minutos.

## 1. Criar a chave do Gemini (grátis)
1. Abra **aistudio.google.com/apikey** e entre com sua conta Google.
2. Clique em **Create API key** e copie a chave (começa com `AIza...`).
3. Guarde a chave num bloco de notas. **Não mostre no vídeo nem coloque no GitHub.**

## 2. Criar a conta no n8n Cloud
1. Abra **n8n.io** e clique em **Get started free** (teste grátis de 14 dias).
2. Crie a conta com seu e-mail e responda as perguntas iniciais (pode pular o que for opcional).
3. Aguarde abrir o seu painel do n8n, que fica num endereço do tipo `seunome.app.n8n.cloud`.

## 3. Importar o fluxo
1. No painel, clique em **Create workflow** (ou **+**).
2. No canto superior direito, clique nos **três pontinhos (⋯)** e depois em **Import from file**.
3. Escolha o arquivo `assistente-cotacoes-n8n.json`.
4. O desenho do fluxo aparece na tela.

## 4. Colocar a chave do Gemini
1. Dê **dois cliques** no nó **Gemini (Interpreta)**.
2. Em *Credential to connect with*, clique em **Create new credential**, cole a chave e clique em **Save**.
3. Feche e dê dois cliques no nó **Gemini (Redige)**. Em *Credential*, escolha a credencial que você acabou de criar.
4. Clique em **Save** no topo do fluxo.

## 5. Testar
1. Embaixo da tela do fluxo, clique em **Open chat**.
2. Escreva as mensagens abaixo, uma de cada vez:
   - `oi`
   - `quanto tá o dólar?`
   - `e o euro?`
   - `100 euros em reais`
   - `cotação da libra`
   - `cotação do bitcoin` (cripto não é suportada)
3. Cada resposta aparece no chat, e os nós ficam verdes no desenho conforme executam.

**Se der erro:** um dos nós fica vermelho. Dê dois cliques nele e leia a mensagem. O erro mais comum é esquecer a credencial do Gemini em um dos dois nós. Se não souber resolver, me mande o print.

## 6. Criar o repositório do projeto (para colocar o link na entrega)
1. Entre em **github.com** com a sua conta e clique em **New repository**.
2. Nome: `assistente-cotacoes-n8n`. Marque **Public** e clique em **Create repository**.
3. Clique em **uploading an existing file**, arraste todos os arquivos desta pasta (menos qualquer arquivo com chave) e clique em **Commit changes**.
4. Copie o endereço da página e cole na documentação, no lugar de `[LINK DO SEU GITHUB]`.

## Atenção
- O teste grátis do n8n Cloud dura 14 dias. Depois disso o espaço é apagado, então **exporte o fluxo** (já está no arquivo `.json`) e grave o vídeo antes de acabar.
