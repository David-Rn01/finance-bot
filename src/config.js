// src/config.js — Configurações centralizadas do bot
 
// ─── Groq API ──────────────────────────────────────────────────────────────
// Crie sua chave gratuita em: https://console.groq.com
export const GROQ_API_KEY = 'sua_chave_aqui';
export const GROQ_MODEL   = 'llama-3.1-8b-instant'; // rápido e gratuito
 
// ─── Agendador ─────────────────────────────────────────────────────────────
// Formato cron: 'minuto hora * * *'
// '0 8 * * *' = todo dia às 08:00
export const CRON_HORARIO = '0 8 * * *';
export const DIAS_ADIAMENTO_PADRAO = 1;
 
// ─── Localização ───────────────────────────────────────────────────────────
export const MOEDA    = 'R$';
export const TIMEZONE = 'America/Recife';