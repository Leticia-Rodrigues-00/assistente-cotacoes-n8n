// Testes offline do workflow "Assistente de Cotações".
// Uso: node testar_cotacoes.js ../workflow/assistente-cotacoes-n8n.json
const fs = require('fs'), vm = require('vm');
const wf = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
let ok = 0, bad = 0;
const check = (n, c, x = '') => { if (c) { ok++; console.log('  PASS  ' + n); } else { bad++; console.log('  FAIL  ' + n + ' ' + x); } };
const node = (nm) => wf.nodes.find(n => n.name === nm);

console.log('\n[1] Estrutura');
const nomes = new Set(wf.nodes.map(n => n.name));
check('nomes únicos', nomes.size === wf.nodes.length);
check('ids únicos', new Set(wf.nodes.map(n => n.id)).size === wf.nodes.length);
let cOk = true; const comEntrada = new Set();
for (const [o, t] of Object.entries(wf.connections)) {
  if (!nomes.has(o)) cOk = false;
  for (const s of Object.values(t)) for (const l of s) for (const c of l) { if (!nomes.has(c.node)) cOk = false; comEntrada.add(c.node); }
}
check('conexões apontam para nós existentes', cOk);
const orfaos = wf.nodes.filter(n => !comEntrada.has(n.name) && !/chatTrigger|lmChat|memory/.test(n.type)).map(n => n.name);
check('nenhum nó órfão', orfaos.length === 0, JSON.stringify(orfaos));
check('1 gatilho (Chat Trigger)', wf.nodes.filter(n => /chatTrigger/.test(n.type)).length === 1);
check('cada agente tem modelo conectado', wf.nodes.filter(n => /\.agent$/.test(n.type)).every(a =>
  Object.entries(wf.connections).some(([o, t]) => t.ai_languageModel && t.ai_languageModel[0].some(c => c.node === a.name))));
check('IFs têm 2 saídas conectadas', ['Pedido de cotação válido?', 'API respondeu?'].every(n => wf.connections[n].main.length === 2 && wf.connections[n].main.every(l => l.length === 1)));
check('sem credenciais/chaves no JSON', !wf.nodes.some(n => n.credentials) && !/(AIza[0-9A-Za-z_-]{20,}|sk-[A-Za-z0-9]{20,})/.test(JSON.stringify(wf)));
const urlNode = node('Consulta API de Câmbio').parameters.url;
check('API sem chave (Frankfurter) com origem/destino dinâmicos', urlNode === '=https://api.frankfurter.dev/v1/latest?from={{ $json.origem }}&to={{ $json.destino }}', urlNode);

console.log('\n[2] Prompts');
const sys1 = node('Interpreta Pedido (Gemini)').parameters.options.systemMessage;
const exemplo = sys1.match(/\{"intencao"[^\n]*\}/);
let exOk = false; try { const j = JSON.parse(exemplo[0]); exOk = j.intencao === 'cotacao' && j.moeda_destino === 'BRL'; } catch (e) {}
check('exemplo de JSON do prompt é válido', exOk);
check('prompt lista as 9 moedas suportadas', ['USD','EUR','GBP','JPY','CAD','AUD','CHF','CNY','BRL'].every(m => sys1.includes(m)));
check('prompt avisa que cripto não é suportada', /Criptomoedas/.test(sys1));
check('prompt proíbe inventar cotação', /NUNCA informa preços/.test(sys1));
check('prompt de redação proíbe inventar números', /Nunca invente/.test(node('Redige Resposta (Gemini)').parameters.options.systemMessage));

console.log('\n[3] Nó "Valida Pedido"');
const run = (code, ctx) => vm.runInNewContext(`(function(){${code}})()`, { JSON, Number, String, Math, ...ctx });
const valida = (output) => run(node('Valida Pedido').parameters.jsCode, { $input: { item: { json: { output } } } }).json;
const J = JSON.stringify;
let v = valida(J({ intencao: 'cotacao', moeda_origem: 'USD', moeda_destino: 'BRL', valor: 1, resposta: '' }));
check('dólar → USD-BRL válido', v.valido && v.par === 'USD-BRL' && v.valor === 1);
v = valida(J({ intencao: 'cotacao', moeda_origem: 'eur', moeda_destino: 'brl', valor: 100 }));
check('minúsculas normalizadas + valor 100', v.valido && v.par === 'EUR-BRL' && v.valor === 100);
v = valida(J({ intencao: 'cotacao', moeda_origem: 'CAD' }));
check('destino ausente vira BRL; valor ausente vira 1', v.valido && v.par === 'CAD-BRL' && v.valor === 1);
v = valida('Claro!\n```json\n' + J({ intencao: 'cotacao', moeda_origem: 'GBP', moeda_destino: 'BRL', valor: 2.5 }) + '\n```');
check('JSON dentro de markdown é extraído', v.valido && v.par === 'GBP-BRL');
v = valida(J({ intencao: 'conversa', resposta: 'Olá! Eu consulto cotações.' }));
check('conversa devolve a resposta do LLM', !v.valido && v.resposta === 'Olá! Eu consulto cotações.');
v = valida(J({ intencao: 'conversa', resposta: '' }));
check('conversa sem resposta usa mensagem de ajuda', !v.valido && /quanto tá o dólar/.test(v.resposta));
check('texto fora de JSON → ajuda', !valida('oi').valido);
check('saída vazia → ajuda', !valida('').valido);
check('bitcoin (cripto) recusado', !valida(J({ intencao: 'cotacao', moeda_origem: 'BTC', moeda_destino: 'BRL' })).valido);
check('moeda não suportada recusada', !valida(J({ intencao: 'cotacao', moeda_origem: 'XYZ', moeda_destino: 'BRL' })).valido);
check('moedas iguais recusadas', !valida(J({ intencao: 'cotacao', moeda_origem: 'USD', moeda_destino: 'USD' })).valido);
check('valor 0 recusado', !valida(J({ intencao: 'cotacao', moeda_origem: 'USD', moeda_destino: 'BRL', valor: 0 })).valido);
check('valor negativo recusado', !valida(J({ intencao: 'cotacao', moeda_origem: 'USD', moeda_destino: 'BRL', valor: -5 })).valido);
check('valor não numérico recusado', !valida(J({ intencao: 'cotacao', moeda_origem: 'USD', moeda_destino: 'BRL', valor: 'abc' })).valido);
check('valor acima do limite recusado', !valida(J({ intencao: 'cotacao', moeda_origem: 'USD', moeda_destino: 'BRL', valor: 2e9 })).valido);
check('injeção no par (ex.: "USD/../x") recusada pela lista de moedas', !valida(J({ intencao: 'cotacao', moeda_origem: 'USD,EUR', moeda_destino: 'BRL' })).valido);

console.log('\n[4] Nó "Formata Dados" (resposta da API Frankfurter)');
const formata = (apiJson, pedido) => run(node('Formata Dados').parameters.jsCode, {
  $input: { item: { json: apiJson } }, $: () => ({ item: { json: pedido } }) }).json;
const usd = { amount: 1.0, base: 'USD', date: '2026-11-25', rates: { BRL: 5.9013 } };
const ped = (valor) => ({ origem: 'USD', destino: 'BRL', valor, par: 'USD-BRL' });
let f = formata(usd, ped(1));
check('resposta válida → ok com a cotação', f.ok === true && f.dados.cotacao === 5.9013 && f.dados.par === 'USD/BRL');
check('data de referência formatada dd/MM/aaaa', f.dados.data_referencia === '25/11/2026', f.dados.data_referencia);
f = formata(usd, ped(100));
check('conversão 100 × 5,9013 = 590,13', f.dados.valor_convertido === 590.13, f.dados.valor_convertido);
f = formata(usd, ped(0.1));
check('conversão sem erro de ponto flutuante (0,1 × 5,9013)', f.dados.valor_convertido === 0.59013, f.dados.valor_convertido);
f = formata({ message: 'not found' }, ped(1));
check('erro da API (par inexistente) → ok=false com mensagem', f.ok === false && /USD para BRL/.test(f.resposta));
f = formata({}, ped(1));
check('resposta vazia → ok=false', f.ok === false);
f = formata({ error: 'timeout' }, ped(1));
check('erro de rede (campo error) → ok=false', f.ok === false);
f = formata({ ...usd, rates: { BRL: 0 } }, ped(1));
check('cotação zero → ok=false', f.ok === false);
f = formata({ ...usd, rates: { EUR: 0.85 } }, ped(1));
check('moeda de destino ausente na resposta → ok=false', f.ok === false);
f = formata({ ...usd, date: undefined }, ped(1));
check('sem data na resposta → "não informada"', f.ok && f.dados.data_referencia === 'não informada');

console.log(`\nResultado: ${ok} passaram, ${bad} falharam`);
process.exit(bad ? 1 : 0);
