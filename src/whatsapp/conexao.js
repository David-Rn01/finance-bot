// src/whatsapp/conexao.js
// Gerencia a conexão com o WhatsApp via Baileys

import makeWASocket, {
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
} from '@whiskeysockets/baileys';
import { Boom } from '@hapi/boom';
import pino from 'pino';
import qrcode from 'qrcode-terminal';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const AUTH_PATH = path.join(__dirname, '../../auth');

// Logger silencioso (o Baileys é muito verboso por padrão)
const logger = pino({ level: 'silent' });

let sock = null;
let onMensagemCallback = null;

// ─── Registrar handler de mensagem recebida ────────────────────────────────

export function aoReceberMensagem(callback) {
  onMensagemCallback = callback;
}

// ─── Conectar ao WhatsApp ──────────────────────────────────────────────────

export async function conectar() {
  const { state, saveCreds } = await useMultiFileAuthState(AUTH_PATH);
  const { version } = await fetchLatestBaileysVersion();

  sock = makeWASocket({
    version,
    auth: state,
    logger,
    printQRInTerminal: false, // vamos imprimir manualmente abaixo
    browser: ['Finance Bot', 'Chrome', '1.0.0'],
  });

  // ── Salvar credenciais sempre que atualizar ──
  sock.ev.on('creds.update', saveCreds);

  // ── Gerenciar estado da conexão ──
  sock.ev.on('connection.update', ({ connection, lastDisconnect, qr }) => {

    // QR Code: exibir no terminal para escanear com o WhatsApp
    if (qr) {
      console.log('\n[WhatsApp] Escaneie o QR Code abaixo com seu celular:\n');
      qrcode.generate(qr, { small: true });
    }

    if (connection === 'open') {
      console.log('[WhatsApp] ✓ Conectado com sucesso!');
    }

    if (connection === 'close') {
      const motivo = new Boom(lastDisconnect?.error)?.output?.statusCode;
      const deveReconectar = motivo !== DisconnectReason.loggedOut;

      if (deveReconectar) {
        console.log('[WhatsApp] Conexão perdida. Reconectando em 5s...');
        setTimeout(conectar, 5000);
      } else {
        console.log('[WhatsApp] Sessão encerrada (logout). Apague a pasta /auth e reinicie.');
      }
    }
  });

  // ── Receber mensagens ──
  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;

    for (const msg of messages) {
      // Ignorar mensagens próprias e de grupos
      if (msg.key.fromMe) continue;
      if (msg.key.remoteJid.endsWith('@g.us')) continue;

      const remetente = msg.key.remoteJid;
      const texto = extrairTexto(msg);

      if (!texto) continue;

      console.log(`[WhatsApp] Mensagem de ${remetente}: "${texto}"`);

      if (onMensagemCallback) {
        await onMensagemCallback(remetente, texto, msg);
      }
    }
  });

  return sock;
}

// ─── Enviar mensagem ───────────────────────────────────────────────────────

export async function enviarMensagem(jid, texto) {
  if (!sock) throw new Error('WhatsApp não está conectado.');
  await sock.sendMessage(jid, { text: texto });
}

// ─── Utilitário: extrair texto da mensagem ─────────────────────────────────

function extrairTexto(msg) {
  return (
    msg.message?.conversation ||
    msg.message?.extendedTextMessage?.text ||
    msg.message?.ephemeralMessage?.message?.extendedTextMessage?.text ||
    null
  );
}

// ─── Obter socket atual (para uso avançado) ────────────────────────────────

export function getSock() {
  return sock;
}