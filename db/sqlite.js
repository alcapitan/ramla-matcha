import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

const SCHEMA_SQL = fs.readFileSync(path.join(import.meta.dirname, "schema.sql"), "utf8");

export function openDatabase(dbPath) {
  if (dbPath !== ":memory:") fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");
  db.exec(SCHEMA_SQL);
  return db;
}

export function tx(db, fn) {
  db.exec("BEGIN");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

export function runMigration(db, key, fn) {
  if (db.prepare("SELECT 1 FROM settings WHERE key = ?").get(key)) return 0;
  return tx(db, () => {
    const res = fn();
    db.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES (?, '1')").run(key);
    return res ?? 0;
  });
}

export function parseNullableInt(val, { min = 0, round = false, err = "invalid_number" } = {}) {
  if (val == null || val === "") return null;
  const n = round ? Math.round(Number(val)) : Math.floor(Number(val));
  if (!Number.isFinite(n) || n < min) throw new Error(err);
  return n;
}
