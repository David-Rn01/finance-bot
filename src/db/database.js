// src/db/database.js
import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, '../../data/financas.db');

// Criar a pasta /data automaticamente se não existir
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

let db;

export function getDb() {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    inicializarTabelas();
  }
  return db;
}

function inicializarTabelas() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS transacoes (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      tipo          TEXT NOT NULL CHECK(tipo IN ('pagamento', 'recebimento')),
      descricao     TEXT NOT NULL,
      valor         REAL NOT NULL,
      data_alvo     TEXT NOT NULL,
      status        TEXT NOT NULL DEFAULT 'pendente'
                    CHECK(status IN ('pendente', 'pago', 'recebido', 'cancelado')),
      criado_em     TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      atualizado_em TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS lembretes (
      id             INTEGER PRIMARY KEY AUTOINCREMENT,
      transacao_id   INTEGER NOT NULL REFERENCES transacoes(id),
      agendado_para  TEXT NOT NULL,
      enviado        INTEGER NOT NULL DEFAULT 0,
      adiado_vezes   INTEGER NOT NULL DEFAULT 0,
      criado_em      TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE INDEX IF NOT EXISTS idx_transacoes_data   ON transacoes(data_alvo);
    CREATE INDEX IF NOT EXISTS idx_transacoes_status ON transacoes(status);
    CREATE INDEX IF NOT EXISTS idx_lembretes_data    ON lembretes(agendado_para, enviado);
  `);
  console.log('[DB] Tabelas inicializadas.');
}

// ─── Transações ────────────────────────────────────────────────────────────

export function inserirTransacao({ tipo, descricao, valor, data_alvo }) {
  const db = getDb();
  const result = db.prepare(`
    INSERT INTO transacoes (tipo, descricao, valor, data_alvo)
    VALUES (@tipo, @descricao, @valor, @data_alvo)
  `).run({ tipo, descricao, valor, data_alvo });

  inserirLembrete(result.lastInsertRowid, data_alvo);
  return result.lastInsertRowid;
}

export function atualizarStatusTransacao(id, status) {
  getDb().prepare(`
    UPDATE transacoes
    SET status = ?, atualizado_em = datetime('now', 'localtime')
    WHERE id = ?
  `).run(status, id);
}

export function buscarTransacoesPendentes() {
  return getDb().prepare(`
    SELECT * FROM transacoes WHERE status = 'pendente' ORDER BY data_alvo ASC
  `).all();
}

// ─── Lembretes ─────────────────────────────────────────────────────────────

function inserirLembrete(transacao_id, agendado_para) {
  getDb().prepare(`
    INSERT INTO lembretes (transacao_id, agendado_para) VALUES (?, ?)
  `).run(transacao_id, agendado_para);
}

export function buscarLembretesHoje() {
  const hoje = new Date().toISOString().split('T')[0];
  return getDb().prepare(`
    SELECT
      l.id        AS lembrete_id,
      l.adiado_vezes,
      t.id        AS transacao_id,
      t.tipo,
      t.descricao,
      t.valor,
      t.data_alvo,
      t.status
    FROM lembretes l
    JOIN transacoes t ON t.id = l.transacao_id
    WHERE l.agendado_para = ?
      AND l.enviado = 0
      AND t.status = 'pendente'
  `).all(hoje);
}

export function marcarLembreteEnviado(lembrete_id) {
  getDb().prepare(`UPDATE lembretes SET enviado = 1 WHERE id = ?`).run(lembrete_id);
}

export function adiarLembrete(lembrete_id, dias = 1) {
  const db = getDb();
  const lembrete = db.prepare('SELECT * FROM lembretes WHERE id = ?').get(lembrete_id);
  if (!lembrete) return null;

  marcarLembreteEnviado(lembrete_id);

  const novaData = new Date();
  novaData.setDate(novaData.getDate() + dias);
  const novaDataStr = novaData.toISOString().split('T')[0];

  db.prepare(`
    INSERT INTO lembretes (transacao_id, agendado_para, adiado_vezes)
    VALUES (?, ?, ?)
  `).run(lembrete.transacao_id, novaDataStr, lembrete.adiado_vezes + 1);

  return novaDataStr;
}

// ─── Resumo ────────────────────────────────────────────────────────────────

export function resumoMes(ano, mes) {
  const db = getDb();
  const prefixo = `${ano}-${String(mes).padStart(2, '0')}`;

  const { total: pagamentos } = db.prepare(`
    SELECT COALESCE(SUM(valor), 0) AS total FROM transacoes
    WHERE tipo = 'pagamento' AND data_alvo LIKE ? AND status != 'cancelado'
  `).get(`${prefixo}%`);

  const { total: recebimentos } = db.prepare(`
    SELECT COALESCE(SUM(valor), 0) AS total FROM transacoes
    WHERE tipo = 'recebimento' AND data_alvo LIKE ? AND status != 'cancelado'
  `).get(`${prefixo}%`);

  return { pagamentos, recebimentos, saldo: recebimentos - pagamentos };
}