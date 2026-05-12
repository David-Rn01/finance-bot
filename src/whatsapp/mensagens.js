// Funções que formatam as respostas do bot para o WhatsApp
 
import { MOEDA } from '../config.js';

// ─── Confirmação de registro ───────────────────────────────────────────────

export function confirmarRegistro({tipo, descricao, valor, data_alvo}) {
    const emoji = tipo === 'pagamento' ? '💸' : '💰';
    const dataFormatada = formatarData(data_alvo);

    return (
    `${emoji} *Registrado com sucesso!*\n\n` +
    `📋 *Descrição:* ${descricao}\n` +
    `💵 *Valor:* ${MOEDA} ${formatarValor(valor)}\n` +
    `📅 *Data:* ${dataFormatada}\n` +
    `📌 *Tipo:* ${tipo.charAt(0).toUpperCase() + tipo.slice(1)}`
  );
}

// ─── Lembrete de pagamento ─────────────────────────────────────────────────
export function lembreteVencimento({ descricao, valor, data_alvo, adiado_vezes}) {
    const dataFormatada = formatarData(data_alvo);
    const avisoAdiamento = adiado_vezes > 0
    ? `\n⚠️ _Você já adiou isso ${adiado_vezes}x_`
    : '';

    return (
    `🔔 *Lembrete de pagamento!*\n\n` +
    `📋 *${descricao}*\n` +
    `💵 *Valor:* ${MOEDA} ${formatarValor(valor)}\n` +
    `📅 *Vencimento:* ${dataFormatada}` +
    avisoAdiamento +
    `\n\n_Responda_ *"pago"* _para marcar como concluído._\n` +
    `_Responda_ *"adiar N dias"* _ou_ *"me lembra amanhã"* _para adiar._`
  );
}

// ─── Confirmação de adiamento ──────────────────────────────────────────────
 
export function confirmarAdiamento(descricao, novaData, dias) {
  return (
    `⏰ *Lembrete adiado!*\n\n` +
    `📋 *${descricao}*\n` +
    `📅 *Próximo lembrete:* ${formatarData(novaData)}\n` +
    `_Adiado por ${dias} dia${dias > 1 ? 's' : ''}._`
  );
}
 
// ─── Confirmação de pagamento efetuado ────────────────────────────────────
 
export function confirmarPagamento(descricao) {
  return (
    `✅ *Pagamento registrado!*\n\n` +
    `📋 *${descricao}* marcado como pago.\n` +
    `_Bom trabalho! 💪_`
  );
}
 
// ─── Resumo financeiro do mês ──────────────────────────────────────────────
 
export function resumoMensal(mes, ano, { pagamentos, recebimentos, saldo }) {
  const nomeMes = new Date(ano, mes - 1).toLocaleString('pt-BR', { month: 'long' });
  const emoji = saldo >= 0 ? '🟢' : '🔴';
 
  return (
    `📊 *Resumo de ${nomeMes}/${ano}*\n\n` +
    `💸 *Pagamentos:* ${MOEDA} ${formatarValor(pagamentos)}\n` +
    `💰 *Recebimentos:* ${MOEDA} ${formatarValor(recebimentos)}\n` +
    `─────────────────\n` +
    `${emoji} *Saldo:* ${MOEDA} ${formatarValor(saldo)}`
  );
}
 
// ─── Mensagem de erro / não entendido ─────────────────────────────────────
 
export function naoEntendeu() {
  return (
    `🤔 Não entendi sua mensagem.\n\n` +
    `Você pode me dizer coisas como:\n` +
    `• _"pagar R$50 para João dia 15"_\n` +
    `• _"recebi R$1200 hoje"_\n` +
    `• _"me lembra amanhã"_\n` +
    `• _"pago"_ (após um lembrete)\n` +
    `• _"resumo"_ (ver o mês atual)`
  );
}
 
// ─── Utilitários ──────────────────────────────────────────────────────────
 
function formatarValor(valor) {
  return Number(valor).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}
 
function formatarData(dataISO) {
  // Recebe YYYY-MM-DD, retorna DD/MM/YYYY
  const [ano, mes, dia] = dataISO.split('-');
  return `${dia}/${mes}/${ano}`;
}