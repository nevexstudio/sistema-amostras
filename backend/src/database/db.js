const { Database: RawDatabase } = require('node-sqlite3-wasm');
const bcrypt = require('bcryptjs');
const path = require('path');
const fs = require('fs');

const DB_PATH = path.join(__dirname, '../../data/amostras.db');
const dataDir = path.join(__dirname, '../../data');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const lockPath = DB_PATH + '.lock';
if (fs.existsSync(lockPath)) {
  try { fs.rmSync(lockPath, { recursive: true, force: true }); } catch (_) {}
}

class StmtWrapper {
  constructor(stmt) { this._s = stmt; }
  _n(a) { return a.length === 1 && Array.isArray(a[0]) ? a[0] : a; }
  run(...a) { return this._s.run(this._n(a)); }
  get(...a) { return this._s.get(this._n(a)); }
  all(...a) { return this._s.all(this._n(a)); }
}
class DBWrapper {
  constructor(p) { this._db = new RawDatabase(p); }
  pragma(s) { this._db.exec(`PRAGMA ${s}`); return this; }
  exec(sql) { this._db.exec(sql); return this; }
  prepare(sql) { return new StmtWrapper(this._db.prepare(sql)); }
}

const db = new DBWrapper(DB_PATH);
db.pragma('foreign_keys = ON');

// ─── Schema ────────────────────────────────────────────────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS usuarios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    senha TEXT NOT NULL,
    perfil TEXT NOT NULL DEFAULT 'consultor' CHECK(perfil IN ('admin','consultor','executivo')),
    ativo INTEGER DEFAULT 1,
    created_at TEXT DEFAULT (datetime('now','localtime'))
  );

  CREATE TABLE IF NOT EXISTS amostras (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    codigo_interno TEXT UNIQUE NOT NULL,
    produto_nome TEXT NOT NULL,
    descricao TEXT,
    marca TEXT,
    categoria TEXT,
    status TEXT NOT NULL DEFAULT 'disponivel'
      CHECK(status IN ('disponivel','em_uso','com_cliente','perdida','descartada')),
    quantidade INTEGER NOT NULL DEFAULT 1,
    quantidade_total INTEGER NOT NULL DEFAULT 1,
    quantidade_disponivel INTEGER NOT NULL DEFAULT 1,
    quantidade_em_uso INTEGER NOT NULL DEFAULT 0,
    quantidade_com_cliente INTEGER NOT NULL DEFAULT 0,
    quantidade_perdida INTEGER NOT NULL DEFAULT 0,
    foto_url TEXT,
    ficha_tecnica_url TEXT,
    created_at TEXT DEFAULT (datetime('now','localtime')),
    updated_at TEXT DEFAULT (datetime('now','localtime'))
  );

  CREATE TABLE IF NOT EXISTS movimentacoes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    amostra_id INTEGER NOT NULL REFERENCES amostras(id),
    usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
    tipo TEXT NOT NULL CHECK(tipo IN ('retirada','devolucao')),
    quantidade INTEGER NOT NULL DEFAULT 1,
    data_retirada TEXT,
    previsao_devolucao TEXT,
    data_devolucao TEXT,
    condicao TEXT CHECK(condicao IN ('boa','danificada','perdida')),
    destino TEXT CHECK(destino IN ('estoque','cliente','perdida')),
    observacao TEXT,
    created_at TEXT DEFAULT (datetime('now','localtime'))
  );

  CREATE TABLE IF NOT EXISTS apresentacoes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    movimentacao_id INTEGER NOT NULL REFERENCES movimentacoes(id),
    amostra_id INTEGER NOT NULL REFERENCES amostras(id),
    usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
    cliente_nome TEXT NOT NULL,
    empresa TEXT,
    cnpj TEXT,
    data_apresentacao TEXT NOT NULL,
    forma_apresentacao TEXT NOT NULL CHECK(forma_apresentacao IN ('presencial','whatsapp','online')),
    feedback TEXT,
    resultado TEXT NOT NULL CHECK(resultado IN ('interessado','sem_interesse','negociacao','proposta','venda')),
    chance_fechamento INTEGER DEFAULT 0 CHECK(chance_fechamento >= 0 AND chance_fechamento <= 100),
    proximo_passo TEXT,
    desfecho_status TEXT CHECK(desfecho_status IN ('venda','sem_venda')),
    desfecho_motivo TEXT,
    desfecho_data TEXT,
    desfecho_observacao TEXT,
    created_at TEXT DEFAULT (datetime('now','localtime')),
    updated_at TEXT DEFAULT (datetime('now','localtime'))
  );

  CREATE TABLE IF NOT EXISTS historico (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    amostra_id INTEGER NOT NULL REFERENCES amostras(id),
    usuario_id INTEGER REFERENCES usuarios(id),
    tipo TEXT NOT NULL,
    descricao TEXT NOT NULL,
    dados_extras TEXT,
    created_at TEXT DEFAULT (datetime('now','localtime'))
  );
`);

// ─── Safe migrations (idempotent) ─────────────────────────────────────────────
function safeAddColumn(table, col, type, defaultVal) {
  try {
    const cols = db.prepare(`PRAGMA table_info(${table})`).all();
    if (!cols.some(c => c.name === col)) {
      const def = defaultVal !== undefined ? ` DEFAULT ${defaultVal}` : '';
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${type}${def}`);
      console.log(`[migration] ✅ ${table}.${col}`);
    }
  } catch (e) { console.error(`[migration] ⚠ ${table}.${col}:`, e.message); }
}

// amostras — quantity fields
safeAddColumn('amostras', 'foto_url',            'TEXT');
safeAddColumn('amostras', 'ficha_tecnica_url',   'TEXT');
safeAddColumn('amostras', 'quantidade_total',     'INTEGER NOT NULL', 1);
safeAddColumn('amostras', 'quantidade_disponivel','INTEGER NOT NULL', 1);
safeAddColumn('amostras', 'quantidade_em_uso',    'INTEGER NOT NULL', 0);
safeAddColumn('amostras', 'quantidade_com_cliente','INTEGER NOT NULL',0);
safeAddColumn('amostras', 'quantidade_perdida',   'INTEGER NOT NULL', 0);

// apresentacoes — desfecho fields
safeAddColumn('apresentacoes', 'desfecho_status',     'TEXT');
safeAddColumn('apresentacoes', 'desfecho_motivo',     'TEXT');
safeAddColumn('apresentacoes', 'desfecho_data',       'TEXT');
safeAddColumn('apresentacoes', 'desfecho_observacao', 'TEXT');
safeAddColumn('apresentacoes', 'updated_at',          'TEXT');
safeAddColumn('apresentacoes', 'filial',              'TEXT');

// ─── Data migration: sync quantity fields from existing data ──────────────────
(function migrateQuantities() {
  // For any amostra where quantidade_total = 1 (default) but quantidade > 1,
  // set quantidade_total = quantidade and quantidade_disponivel = quantidade
  // (only for rows that haven't had quantity fields touched yet)
  try {
    db.exec(`
      UPDATE amostras
      SET quantidade_total      = quantidade,
          quantidade_disponivel = quantidade
      WHERE quantidade_total = 1
        AND quantidade_disponivel = 1
        AND quantidade > 1;
    `);
    // Also sync rows where total=1 and quantidade=1 (already correct, nothing to do)
    console.log('[migration] ✅ Quantity fields synced');
  } catch (e) { console.error('[migration] quantities:', e.message); }
})();

// ─── Seed ─────────────────────────────────────────────────────────────────────
const admin = db.prepare('SELECT id FROM usuarios WHERE email = ?').get('admin@amostras.com');
if (!admin) {
  const h1 = bcrypt.hashSync('admin123', 10);
  db.prepare('INSERT INTO usuarios (nome, email, senha, perfil) VALUES (?,?,?,?)').run('Administrador','admin@amostras.com',h1,'admin');
  const h2 = bcrypt.hashSync('consultor123', 10);
  db.prepare('INSERT INTO usuarios (nome, email, senha, perfil) VALUES (?,?,?,?)').run('João Consultor','joao@amostras.com',h2,'consultor');
  const ins = db.prepare(`INSERT INTO amostras
    (codigo_interno,produto_nome,descricao,marca,categoria,quantidade,quantidade_total,quantidade_disponivel)
    VALUES (?,?,?,?,?,?,?,?)`);
  [
    ['AMS-001','Produto Alpha X200','Amostra de tecido premium linha verão','MarcaTop','Tecidos',3,3,3],
    ['AMS-002','Solução Beta Pro','Solução de limpeza industrial concentrada','CleanBR','Químicos',5,5,5],
    ['AMS-003','Kit Demo Gamma','Kit demonstração linha profissional','GammaTech','Ferramentas',2,2,2],
    ['AMS-004','Amostra Delta 500ml','Fragrância exclusiva linha premium','Perfumes SA','Cosméticos',8,8,8],
    ['AMS-005','Modelo Epsilon Lite','Dispositivo de demonstração versão lite','TechCo','Eletrônicos',1,1,1],
  ].forEach(a => ins.run(...a));
  console.log('✅ Banco inicializado com dados de exemplo');
}

safeAddColumn('movimentacoes', 'alerta_12h_enviado', 'INTEGER NOT NULL', 0);
safeAddColumn('movimentacoes', 'alerta_12h_enviado_em', 'TEXT');

safeAddColumn('movimentacoes', 'notificacao_retirada_enviada', 'INTEGER NOT NULL', 0);
safeAddColumn('movimentacoes', 'notificacao_retirada_enviada_em', 'TEXT');

// Microsoft OAuth
safeAddColumn('usuarios', 'provider', 'TEXT', "'local'");
safeAddColumn('usuarios', 'microsoft_id', 'TEXT');

// Perfil: foto e banner
safeAddColumn('usuarios', 'foto_perfil_url', 'TEXT');
safeAddColumn('usuarios', 'banner_url',      'TEXT');

// Primeiro acesso / troca obrigatória de senha
safeAddColumn('usuarios', 'precisa_trocar_senha', 'INTEGER', 0);
safeAddColumn('usuarios', 'primeiro_acesso_em',   'TEXT');
safeAddColumn('usuarios', 'senha_alterada_em',    'TEXT');

module.exports = db;
