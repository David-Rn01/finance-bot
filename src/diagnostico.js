// diagnostico.js
// Rode com: node diagnostico.js
// Testa a conexão com a Groq e mostra o que está acontecendo

import { GROQ_API_KEY, GROQ_MODEL } from './config.js';

console.log('╔══════════════════════════════════════════╗');
console.log('║        Diagnóstico — Finance Bot         ║');
console.log('╚══════════════════════════════════════════╝\n');

// ── 1. Verificar chave ──────────────────────────────────────────────────────
console.log('1. Verificando config.js...');

if (!GROQ_API_KEY || GROQ_API_KEY === 'sua_chave_aqui') {
  console.log('   ❌ GROQ_API_KEY está vazia ou com o valor padrão!');
  console.log('   → Abra src/config.js e substitua "sua_chave_aqui" pela sua chave real.');
  console.log('   → Crie sua chave em: https://console.groq.com\n');
  process.exit(1);
}

console.log(`   ✅ Chave encontrada: ${GROQ_API_KEY.slice(0, 8)}...`);
console.log(`   ✅ Modelo: ${GROQ_MODEL}\n`);

// ── 2. Testar chamada à API ─────────────────────────────────────────────────
console.log('2. Testando conexão com a Groq API...');

try {
  const resposta = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${GROQ_API_KEY}`,
    },
    body: JSON.stringify({
      model: GROQ_MODEL,
      temperature: 0,
      max_tokens: 100,
      messages: [
        {
          role: 'system',
          content: 'Responda APENAS com JSON válido, sem texto extra.'
        },
        {
          role: 'user',
          content: 'Hoje é 2026-05-11. Interprete: "recebi R$500 hoje". Retorne: {"tipo":"recebimento","descricao":"Recebimento","valor":500,"data_alvo":"2026-05-11"}'
        }
      ],
    }),
  });

  console.log(`   Status HTTP: ${resposta.status} ${resposta.statusText}`);

  if (!resposta.ok) {
    const erro = await resposta.text();
    console.log('   ❌ Erro da API:', erro);

    if (resposta.status === 401) {
      console.log('\n   → Chave inválida ou expirada. Gere uma nova em https://console.groq.com');
    } else if (resposta.status === 404) {
      console.log(`\n   → Modelo "${GROQ_MODEL}" não encontrado.`);
      console.log('   → Tente trocar para: llama-3.1-8b-instant ou llama3-8b-8192');
    } else if (resposta.status === 429) {
      console.log('\n   → Limite de requisições atingido. Aguarde alguns segundos.');
    }
    process.exit(1);
  }

  const dados = await resposta.json();
  const conteudo = dados.choices?.[0]?.message?.content?.trim();

  console.log('   ✅ Conexão OK!');
  console.log('   Resposta bruta:', conteudo);

  // ── 3. Verificar se o JSON é válido ───────────────────────────────────────
  console.log('\n3. Verificando parsing do JSON...');
  try {
    const json = JSON.parse(conteudo.replace(/```json\s*/gi,'').replace(/```\s*/g,'').trim());
    console.log('   ✅ JSON válido:', json);
  } catch {
    console.log('   ⚠️  O modelo retornou texto fora do formato JSON.');
    console.log('   Isso pode causar o problema. Conteúdo recebido:', conteudo);
  }

} catch (erro) {
  console.log('   ❌ Erro de rede:', erro.message);
  console.log('   → Verifique sua conexão com a internet.');
  process.exit(1);
}

console.log('\n══════════════════════════════════════════');
console.log('✅ Tudo certo! O bot deve funcionar normalmente.');
console.log('   Reinicie com: node src/index.js\n');