// src/db/database.js
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, '../../data/financas.db');

// Criar pasta /data se não existir
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

// ─── Inicializar sql.js ────────────────────────────────────────────────────

const initSqlJs = require('sql.js');
let db = null;

export async function getDb() {
  if (db) return db;

  const SQL = await initSqlJs();

  // Carregar banco existente ou criar novo
  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(fileBuffer);
  } else {
    db = new SQL.Database();
  }

  inicializarTabelas();
  console.log('[DB] Banco de dados pronto.');
  return db;
}

// Salvar banco em disco (sql.js é in-memory, precisa salvar manualmente)
function salvar() {
  const data = db.export();
  fs.writeFileSync(DB_PATH, Buffer.from(data));
}

function inicializarTabelas() {
  db.run(`
    CREATE TABLE IF NOT EXISTS transacoes (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      tipo          TEXT NOT NULL,
      descricao     TEXT NOT NULL,
      valor         REAL NOT NULL,
      data_alvo     TEXT NOT NULL,
      status        TEXT NOT NULL DEFAULT 'pendente',
      criado_em     TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      atualizado_em TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS lembretes (
      id             INTEGER PRIMARY KEY AUTOINCREMENT,
      transacao_id   INTEGER NOT NULL,
      agendado_para  TEXT NOT NULL,
      enviado        INTEGER NOT NULL DEFAULT 0,
      adiado_vezes   INTEGER NOT NULL DEFAULT 0,
      criado_em      TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE INDEX IF NOT EXISTS idx_transacoes_data   ON transacoes(data_alvo);
    CREATE INDEX IF NOT EXISTS idx_transacoes_status ON transacoes(status);
    CREATE INDEX IF NOT EXISTS idx_lembretes_data    ON lembretes(agendado_para, enviado);
  `);
  salvar();
  console.log('[DB] Tabelas inicializadas.');
}

// ─── Utilitário: executar query e retornar linhas ──────────────────────────

function query(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject());
  }
  stmt.free();
  return rows;
}

function run(sql, params = []) {
  db.run(sql, params);
  salvar();
}

function getLastId() {
  return query('SELECT last_insert_rowid() as id')[0].id;
}

// ─── Transações ────────────────────────────────────────────────────────────

export function inserirTransacao({ tipo, descricao, valor, data_alvo }) {
  run(
    `INSERT INTO transacoes (tipo, descricao, valor, data_alvo) VALUES (?, ?, ?, ?)`,
    [tipo, descricao, valor, data_alvo]
  );
  const id = getLastId();
  inserirLembrete(id, data_alvo);
  return id;
}

export function atualizarStatusTransacao(id, status) {
  run(
    `UPDATE transacoes SET status = ?, atualizado_em = datetime('now', 'localtime') WHERE id = ?`,
    [status, id]
  );
}

export function buscarTransacoesPendentes() {
  return query(`SELECT * FROM transacoes WHERE status = 'pendente' ORDER BY data_alvo ASC`);
}

// ─── Lembretes ─────────────────────────────────────────────────────────────

function inserirLembrete(transacao_id, agendado_para) {
  run(
    `INSERT INTO lembretes (transacao_id, agendado_para) VALUES (?, ?)`,
    [transacao_id, agendado_para]
  );
}

export function buscarLembretesHoje() {
  const hoje = new Date().toISOString().split('T')[0];
  return query(`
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
  `, [hoje]);
}

export function marcarLembreteEnviado(lembrete_id) {
  run(`UPDATE lembretes SET enviado = 1 WHERE id = ?`, [lembrete_id]);
}

export function adiarLembrete(lembrete_id, dias = 1) {
  const rows = query('SELECT * FROM lembretes WHERE id = ?', [lembrete_id]);
  if (!rows.length) return null;
  const lembrete = rows[0];

  marcarLembreteEnviado(lembrete_id);

  const novaData = new Date();
  novaData.setDate(novaData.getDate() + dias);
  const novaDataStr = novaData.toISOString().split('T')[0];

  run(
    `INSERT INTO lembretes (transacao_id, agendado_para, adiado_vezes) VALUES (?, ?, ?)`,
    [lembrete.transacao_id, novaDataStr, lembrete.adiado_vezes + 1]
  );

  return novaDataStr;
}

// ─── Resumo ────────────────────────────────────────────────────────────────

export function resumoMes(ano, mes) {
  const prefixo = `${ano}-${String(mes).padStart(2, '0')}`;

  const pag = query(
    `SELECT COALESCE(SUM(valor), 0) AS total FROM transacoes WHERE tipo = 'pagamento' AND data_alvo LIKE ? AND status != 'cancelado'`,
    [`${prefixo}%`]
  )[0].total;

  const rec = query(
    `SELECT COALESCE(SUM(valor), 0) AS total FROM transacoes WHERE tipo = 'recebimento' AND data_alvo LIKE ? AND status != 'cancelado'`,
    [`${prefixo}%`]
  )[0].total;

  return { pagamentos: pag, recebimentos: rec, saldo: rec - pag };
}