// src/ai/parser.js
import { GROQ_API_KEY, GROQ_MODEL } from '../config.js';

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';

const SYSTEM_PROMPT = `Você é um assistente financeiro pessoal brasileiro.
Sua única função é interpretar mensagens sobre finanças e retornar um JSON estruturado.

Regras:
- Responda APENAS com JSON válido, sem texto antes ou depois
- Datas sem ano assumem o ano atual
- "hoje" = data de hoje, "amanhã" = data de amanhã
- Valores devem ser números (ex: 30.00, não "R$30")
- Se não entender a mensagem financeira, retorne { "tipo": "desconhecido" }

Tipos possíveis:
1. PAGAMENTO: usuário vai pagar algo
2. RECEBIMENTO: usuário recebeu ou vai receber algo
3. CONFIRMACAO_PAGAMENTO: usuário confirmou que pagou (ex: "pago", "já paguei", "efetuado")
4. ADIAMENTO: usuário quer adiar um lembrete (ex: "me lembra amanhã", "adiar 3 dias")
5. RESUMO: usuário quer ver o resumo financeiro (ex: "resumo", "como estão minhas finanças")
6. DESCONHECIDO: mensagem não relacionada a finanças

Formato de resposta para PAGAMENTO ou RECEBIMENTO:
{
  "tipo": "pagamento" | "recebimento",
  "descricao": "nome ou descrição do pagamento",
  "valor": 00.00,
  "data_alvo": "YYYY-MM-DD"
}

Formato para CONFIRMACAO_PAGAMENTO:
{ "tipo": "confirmacao_pagamento" }

Formato para ADIAMENTO:
{ "tipo": "adiamento", "dias": 1 }

Formato para RESUMO:
{ "tipo": "resumo" }

Formato para DESCONHECIDO:
{ "tipo": "desconhecido" }`;

export async function interpretarMensagem(texto) {
  const hoje = new Date().toISOString().split('T')[0];
  const userPrompt = `Hoje é ${hoje}. Interprete esta mensagem: "${texto}"`;

  // Avisar se a chave não foi configurada
  if (!GROQ_API_KEY || GROQ_API_KEY === 'sua_chave_aqui') {
    console.error('[Parser] ❌ GROQ_API_KEY não configurada em src/config.js!');
    return { tipo: 'desconhecido' };
  }

  try {
    console.log(`[Parser] Enviando para Groq (modelo: ${GROQ_MODEL})...`);

    const resposta = await fetch(GROQ_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model: GROQ_MODEL,
        temperature: 0,
        max_tokens: 200,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user',   content: userPrompt },
        ],
      }),
    });

    if (!resposta.ok) {
      const erro = await resposta.text();
      console.error(`[Parser] ❌ Groq retornou status ${resposta.status}:`, erro);
      return { tipo: 'desconhecido' };
    }

    const dados = await resposta.json();
    const conteudo = dados.choices?.[0]?.message?.content?.trim();

    console.log('[Parser] Resposta bruta da Groq:', conteudo);

    if (!conteudo) {
      console.error('[Parser] ❌ Resposta vazia da Groq.');
      return { tipo: 'desconhecido' };
    }

    return parsearJSON(conteudo);

  } catch (erro) {
    console.error('[Parser] ❌ Erro ao chamar Groq:', erro.message);
    return { tipo: 'desconhecido' };
  }
}

function parsearJSON(texto) {
  try {
    const limpo = texto
      .replace(/```json\s*/gi, '')
      .replace(/```\s*/g, '')
      .trim();

    const resultado = JSON.parse(limpo);
    return validar(resultado);

  } catch (erro) {
    console.error('[Parser] ❌ JSON inválido recebido:', texto);
    return { tipo: 'desconhecido' };
  }
}

function validar(obj) {
  const tipo = obj.tipo?.toLowerCase();

  switch (tipo) {
    case 'pagamento':
    case 'recebimento':
      if (!obj.descricao || !obj.valor || !obj.data_alvo) {
        console.warn('[Parser] ⚠️ Campos obrigatórios ausentes:', obj);
        return { tipo: 'desconhecido' };
      }
      return {
        tipo,
        descricao: String(obj.descricao).trim(),
        valor:     Number(obj.valor),
        data_alvo: String(obj.data_alvo),
      };

    case 'adiamento':
      return { tipo: 'adiamento', dias: Number(obj.dias) || 1 };

    case 'confirmacao_pagamento':
      return { tipo: 'confirmacao_pagamento' };

    case 'resumo':
      return { tipo: 'resumo' };

    default:
      return { tipo: 'desconhecido' };
  }
}