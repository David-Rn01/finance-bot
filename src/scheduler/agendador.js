// src/scheduler/agendador.js
// Verifica lembretes diariamente e envia notificações via WhatsApp

import cron from 'node-cron';
import { CRON_HORARIO, TIMEZONE } from '../config.js';
import { buscarLembretesHoje, marcarLembreteEnviado } from '../db/database.js';
import { enviarMensagem } from '../whatsapp/conexao.js';
import { lembreteVencimento } from '../whatsapp/mensagens.js';
import { salvarContexto } from '../index.js';

let jidDono = null;

export function setJidDono(jid) {
  jidDono = jid;
}

// ─── Iniciar agendador ─────────────────────────────────────────────────────

export function iniciarAgendador() {
  console.log(`[Agendador] Cron: "${CRON_HORARIO}" (${TIMEZONE})`);

  cron.schedule(CRON_HORARIO, verificarLembretes, {
    timezone: TIMEZONE,
  });

  console.log('[Agendador] ✓ Ativo.');
}

// ─── Verificar e enviar lembretes do dia ──────────────────────────────────

export async function verificarLembretes() {
  if (!jidDono) {
    console.warn('[Agendador] JID do dono ainda não definido. Nenhum lembrete enviado.');
    return;
  }

  const lembretes = buscarLembretesHoje();

  if (lembretes.length === 0) {
    console.log('[Agendador] Nenhum lembrete para hoje.');
    return;
  }

  console.log(`[Agendador] ${lembretes.length} lembrete(s) para enviar.`);

  for (const lembrete of lembretes) {
    try {
      const texto = lembreteVencimento({
        descricao:    lembrete.descricao,
        valor:        lembrete.valor,
        data_alvo:    lembrete.data_alvo,
        adiado_vezes: lembrete.adiado_vezes,
      });

      await enviarMensagem(jidDono, texto);
      marcarLembreteEnviado(lembrete.lembrete_id);

      // Salvar contexto para que "pago" / "adiar" funcionem após o lembrete
      salvarContexto(jidDono, {
        lembrete_id:  lembrete.lembrete_id,
        transacao_id: lembrete.transacao_id,
        descricao:    lembrete.descricao,
      });

      console.log(`[Agendador] ✓ Enviado: ${lembrete.descricao} (R$${lembrete.valor})`);

      // Pausa entre mensagens para não sobrecarregar
      await new Promise(r => setTimeout(r, 1500));

    } catch (erro) {
      console.error(`[Agendador] Erro no lembrete #${lembrete.lembrete_id}:`, erro.message);
    }
  }
}