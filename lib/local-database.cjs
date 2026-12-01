const fs = require("node:fs");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");

class LocalDatabase {
  constructor(filename) {
    fs.mkdirSync(path.dirname(filename), { recursive: true });
    this.db = new DatabaseSync(filename);
    this.db.exec("PRAGMA journal_mode = WAL");
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS app_state (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        payload TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS inbox_imports (
        file_path TEXT PRIMARY KEY,
        file_name TEXT NOT NULL,
        file_hash TEXT NOT NULL,
        file_size INTEGER NOT NULL,
        status TEXT NOT NULL,
        deal_id TEXT,
        suggested_stage INTEGER,
        stage_label TEXT,
        evidence_quote TEXT,
        error TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS inbox_imports_hash ON inbox_imports(file_hash);
    `);
  }

  loadState() {
    const row = this.db.prepare("SELECT payload FROM app_state WHERE id = 1").get();
    return row ? JSON.parse(row.payload) : null;
  }

  saveState(state) {
    this.db.prepare(`
      INSERT INTO app_state (id, payload, updated_at) VALUES (1, ?, ?)
      ON CONFLICT(id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at
    `).run(JSON.stringify(state), new Date().toISOString());
  }

  beginInboxImport(file) {
    const now = new Date().toISOString();
    this.db.prepare(`
      INSERT INTO inbox_imports (
        file_path, file_name, file_hash, file_size, status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, 'processing', ?, ?)
      ON CONFLICT(file_path) DO UPDATE SET
        file_name = excluded.file_name,
        file_hash = excluded.file_hash,
        file_size = excluded.file_size,
        status = 'processing',
        deal_id = NULL,
        suggested_stage = NULL,
        stage_label = NULL,
        evidence_quote = NULL,
        error = NULL,
        updated_at = excluded.updated_at
    `).run(file.file_path, file.file_name, file.file_hash, file.file_size, now, now);
  }

  finishInboxImport(filePath, result) {
    this.db.prepare(`
      UPDATE inbox_imports SET
        status = ?, deal_id = ?, suggested_stage = ?, stage_label = ?,
        evidence_quote = ?, error = ?, updated_at = ?
      WHERE file_path = ?
    `).run(
      result.status,
      result.deal_id || null,
      result.suggested_stage || null,
      result.stage_label || null,
      result.evidence_quote || null,
      result.error || null,
      new Date().toISOString(),
      filePath,
    );
  }

  getInboxImport(filePath) {
    return this.db.prepare("SELECT * FROM inbox_imports WHERE file_path = ?").get(filePath);
  }

  getInboxImportByHash(hash) {
    return this.db.prepare("SELECT * FROM inbox_imports WHERE file_hash = ? ORDER BY updated_at LIMIT 1").get(hash);
  }

  listInboxImports() {
    return this.db.prepare("SELECT * FROM inbox_imports ORDER BY created_at DESC, file_name").all();
  }

  close() {
    this.db.close();
  }
}

module.exports = { LocalDatabase };
