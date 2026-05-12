# 💸 Finance Bot — Bot financeiro pessoal via WhatsApp

Bot pessoal que interpreta mensagens em linguagem natural para controlar
pagamentos e recebimentos, com lembretes automáticos e possibilidade de adiamento.

---

## 🗂️ Estrutura do projeto

```
finance-bot/
├── src/
│   ├── index.js              ← ponto de entrada
│   ├── config.js             ← configurações (modelo, horários, moeda)
│   ├── db/
│   │   └── database.js       ← banco de dados SQLite
│   ├── whatsapp/
│   │   ├── conexao.js        ← conexão com WhatsApp via Baileys
│   │   └── mensagens.js      ← formatação das respostas
│   ├── ai/
│   │   └── parser.js         ← interpretação das mensagens via Ollama
│   └── scheduler/
│       └── agendador.js      ← lembretes automáticos (cron)
├── auth/                     ← sessão do WhatsApp (gerada automaticamente)
├── data/
│   └── financas.db           ← banco de dados (gerado automaticamente)
└── logs/
```

---

## ⚙️ Instalação

### 🐧 Linux

```bash
# Pré-requisitos
sudo apt install nodejs npm build-essential git -y

# Clonar e instalar
git clone https://github.com/seu-user/finance-bot
cd finance-bot
npm install
```

### 🪟 Windows

```powershell
# Instalar Node.js: https://nodejs.org (versão LTS)
# Depois, no PowerShell como administrador:
npm install --global windows-build-tools

# Clonar e instalar
git clone https://github.com/seu-user/finance-bot
cd finance-bot
npm install
```

### 📱 Termux (Android)

```bash
# Pré-requisitos
pkg update && pkg upgrade -y
pkg install nodejs git -y

# Clonar e instalar
git clone https://github.com/seu-user/finance-bot
cd finance-bot
npm install

# Manter o processo vivo (rodar antes de iniciar o bot)
termux-wake-lock
```

---

## 🚀 Uso

### Iniciar o bot

```bash
npm start
```

Na primeira execução, um QR Code será exibido no terminal.
Escaneie com o WhatsApp em: *Configurações → Aparelhos conectados → Conectar aparelho*.

### Manter rodando 24h (recomendado)

```bash
# Instalar pm2 globalmente
npm install -g pm2

# Iniciar com pm2
pm2 start src/index.js --name finance-bot

# Iniciar automaticamente ao ligar o sistema
pm2 startup
pm2 save
```

---

## 💬 Como usar o bot

Envie mensagens para o seu próprio número no WhatsApp:

| Mensagem | Ação |
|---|---|
| `pagar R$30 para Carlos dia 10` | Registra pagamento |
| `pagar IPVA R$60 até dia 15` | Registra pagamento |
| `recebi R$900 hoje` | Registra recebimento |
| `pago` | Marca último lembrete como pago |
| `me lembra amanhã` | Adia lembrete 1 dia |
| `adiar 3 dias` | Adia lembrete 3 dias |
| `resumo` | Mostra resumo do mês atual |

---

## 🔧 Configuração

Edite `src/config.js` para personalizar:

```js
export const OLLAMA_MODEL  = 'llama3.2:3b'; // modelo de IA
export const CRON_HORARIO  = '0 8 * * *';   // horário do lembrete diário (08:00)
export const TIMEZONE      = 'America/Recife';
```

### Modelos Ollama recomendados

| Modelo | RAM mínima | Qualidade |
|---|---|---|
| `qwen2.5:3b` | 2 GB | ⭐⭐⭐ Melhor custo-benefício |
| `llama3.2:3b` | 2 GB | ⭐⭐⭐ Boa compreensão em PT |
| `phi3:mini` | 2 GB | ⭐⭐ Muito leve |
| `gemma2:2b` | 2 GB | ⭐⭐⭐ Boa alternativa |

---

## 📦 Dependências principais

- **[@whiskeysockets/baileys](https://github.com/WhiskeySockets/Baileys)** — conexão WhatsApp sem Chromium
- **[better-sqlite3](https://github.com/WiseLibs/better-sqlite3)** — banco de dados local
- **[node-cron](https://github.com/node-cron/node-cron)** — agendamento de lembretes
- **[Ollama](https://ollama.com)** — IA local para interpretar mensagens