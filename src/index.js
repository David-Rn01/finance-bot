// Ponto de entrada — inicializa e conecta todos os módulos
 
import { getDb } from './db/database.js';
import { conectar, aoReceberMensagem, enviarMensagem } from './whatsapp/conexao.js';
import { interpretarMensagem } from './ai/parser.js';
import { iniciarAgendador, setJidDono } from './scheduler/agendador.js';
import {
  inserirTransacao,
  atualizarStatusTransacao,
  adiarLembrete,
  resumoMes,
} from './db/database.js';
import {
  confirmarRegistro,
  confirmarAdiamento,
  confirmarPagamento,
  resumoMensal,
  naoEntendeu,
} from './whatsapp/mensagens.js';
import { DIAS_ADIAMENTO_PADRAO } from './config.js';
 
// ─── Contexto por conversa ─────────────────────────────────────────────────
// Guarda o último lembrete enviado para cada contato
// Permite que "pago" e "adiar" saibam a qual transação se referem

const contexto = new Map();
// contexto.get(jid) → { lembrete_id, transacao_id, descricao }
 
// Exportado para o agendador salvar contexto ao enviar lembretes
export function salvarContexto(jid, dados) {
  contexto.set(jid, dados);
}
 
// ─── Handler principal de mensagens ───────────────────────────────────────
 
async function handleMensagem(jid, texto) {
  console.log(`[Bot] Mensagem de ${jid}: "${texto}"`);
 
  // Registrar o dono na primeira mensagem recebida
  setJidDono(jid);
 
  let resposta;
 
  try {
    const resultado = await interpretarMensagem(texto);
    console.log('[Bot] Parser retornou:', resultado);
 
    switch (resultado.tipo) {
 
      // ── Registrar pagamento ou recebimento ──────────────────────────────
      case 'pagamento':
      case 'recebimento': {
        const id = inserirTransacao({
          tipo:      resultado.tipo,
          descricao: resultado.descricao,
          valor:     resultado.valor,
          data_alvo: resultado.data_alvo,
        });
        console.log(`[Bot] Transação #${id} inserida.`);
        resposta = confirmarRegistro(resultado);
        break;
      }
 
      // ── Confirmar pagamento efetuado ────────────────────────────────────
      case 'confirmacao_pagamento': {
        const ctx = contexto.get(jid);
        if (!ctx) {
          resposta = '❓ Não sei a qual pagamento você se refere.\nResponda após receber um lembrete.';
          break;
        }
        atualizarStatusTransacao(ctx.transacao_id, 'pago');
        contexto.delete(jid);
        resposta = confirmarPagamento(ctx.descricao);
        break;
      }
 
      // ── Adiar lembrete ──────────────────────────────────────────────────
      case 'adiamento': {
        const ctx = contexto.get(jid);
        if (!ctx) {
          resposta = '❓ Não há nenhum lembrete ativo para adiar.';
          break;
        }
        const dias = resultado.dias ?? DIAS_ADIAMENTO_PADRAO;
        const novaData = adiarLembrete(ctx.lembrete_id, dias);
        contexto.delete(jid);
        resposta = confirmarAdiamento(ctx.descricao, novaData, dias);
        break;
      }
 
      // ── Resumo financeiro ───────────────────────────────────────────────
      case 'resumo': {
        const agora = new Date();
        const dados = resumoMes(agora.getFullYear(), agora.getMonth() + 1);
        resposta = resumoMensal(agora.getMonth() + 1, agora.getFullYear(), dados);
        break;
      }
 
      // ── Não reconhecido ─────────────────────────────────────────────────
      default:
        resposta = naoEntendeu();
    }
 
  } catch (erro) {
    console.error('[Bot] Erro ao processar mensagem:', erro);
    resposta = '⚠️ Ocorreu um erro interno. Tente novamente em instantes.';
  }
 
  await enviarMensagem(jid, resposta);
}
 
// ─── Inicialização ──────────────────────────────────────────────────────────
 
async function main() {
  console.log('╔══════════════════════════════════════════╗');
  console.log('║           Finance Bot — iniciando        ║');
  console.log('╚══════════════════════════════════════════╝\n');
 
  // 1. Banco de dados
  getDb();
  console.log('[Boot] ✓ Banco de dados pronto.\n');
 
  // 2. Agendador de lembretes
  iniciarAgendador();
  console.log('[Boot] ✓ Agendador ativo.\n');
 
  // 3. Conexão WhatsApp
  console.log('[Boot] Conectando ao WhatsApp...');
  await conectar();
 
  // 4. Registrar handler de mensagens
  aoReceberMensagem(handleMensagem);
  console.log('[Boot] ✓ Bot pronto para receber mensagens.\n');
}
 
main().catch(erro => {
  console.error('[Boot] Erro fatal:', erro);
  process.exit(1);
});