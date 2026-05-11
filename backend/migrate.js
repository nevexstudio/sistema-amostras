/**
 * Script de migração standalone — roda antes de server.js.
 * Sem outros prepared statements ativos → sem lock no DROP TABLE.
 */
const { Database: RawDatabase } = require('node-sqlite3-wasm');
const path = require('path');
const fs   = require('fs');

const DB_PATH  = path.join(__dirname, 'data/amostras.db');
const lockPath = DB_PATH + '.lock';

if (!fs.existsSync(DB_PATH)) {
  console.log('[migrate] banco ainda não existe — pulando migrações');
  process.exit(0);
}

if (fs.existsSync(lockPath)) {
  try { fs.rmSync(lockPath, { recursive: true, force: true }); } catch (_) {}
}

const db = new RawDatabase(DB_PATH);

// ── Helpers ────────────────────────────────────────────────────────────────────
function pragma(s)  { db.exec(`PRAGMA ${s}`); }
function get(sql, p) {
  const st = db.prepare(sql);
  const row = st.get(p ?? []);
  st.finalize();
  return row;
}
function exec(sql)  { db.exec(sql); }

// ── Migration: perfil CHECK → inclui 'executivo' ───────────────────────────────
try {
  const row = get("SELECT sql FROM sqlite_master WHERE type='table' AND name='usuarios'");
  if (row && !row.sql.includes("'executivo'")) {
    pragma('foreign_keys = OFF');

    // Limpa tabela temporária de tentativa anterior, se existir
    const v2 = get("SELECT name FROM sqlite_master WHERE type='table' AND name='usuarios_v2'");
    if (v2) exec('DROP TABLE usuarios_v2');

    exec(`
      CREATE TABLE usuarios_v2 (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nome TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        senha TEXT NOT NULL,
        perfil TEXT NOT NULL DEFAULT 'consultor' CHECK(perfil IN ('admin','consultor','executivo')),
        ativo INTEGER DEFAULT 1,
        created_at TEXT DEFAULT (datetime('now','localtime')),
        provider TEXT DEFAULT 'local',
        microsoft_id TEXT,
        foto_perfil_url TEXT,
        banner_url TEXT,
        precisa_trocar_senha INTEGER DEFAULT 0,
        primeiro_acesso_em TEXT,
        senha_alterada_em TEXT
      )
    `);
    exec(`
      INSERT INTO usuarios_v2 (id, nome, email, senha, perfil, ativo, created_at, provider, microsoft_id, foto_perfil_url, banner_url, precisa_trocar_senha, primeiro_acesso_em, senha_alterada_em)
      SELECT id, nome, email, senha, perfil, ativo, created_at,
        COALESCE(provider, 'local'), microsoft_id, foto_perfil_url, banner_url,
        COALESCE(precisa_trocar_senha, 0), primeiro_acesso_em, senha_alterada_em
      FROM usuarios
    `);
    exec('DROP TABLE usuarios');
    exec('ALTER TABLE usuarios_v2 RENAME TO usuarios');
    pragma('foreign_keys = ON');
    console.log('[migrate] ✅ usuarios — CHECK atualizado: admin|consultor|executivo');
  } else {
    console.log('[migrate] ✅ perfil CHECK já inclui executivo — nada a fazer');
  }
} catch (e) {
  console.error('[migrate] ⚠ migratePerfilExecutivo:', e.message);
}

db.close();
