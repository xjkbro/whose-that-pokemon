import "server-only";
import { mkdirSync } from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import type { HallOfFameEntry } from "./leaderboard";

// The Hall of Fame lives in one SQLite file. In Docker, DATA_DIR points at a mounted
// volume so it survives redeploys. Run `hof` in the container to look at it or tidy it up.
export const DATA_DIR = process.env.DATA_DIR ?? path.join(process.cwd(), ".data");
export const DB_FILE = path.join(DATA_DIR, "whosethat.db");

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS hall_of_fame (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    name       TEXT    NOT NULL,
    misses     INTEGER NOT NULL,
    time_ms    INTEGER NOT NULL,
    created_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  );
  CREATE INDEX IF NOT EXISTS hall_of_fame_rank ON hall_of_fame (misses, time_ms);
`;

// One connection per server process (kept on globalThis so dev reloads don't open more).
const g = globalThis as unknown as { hofDb?: Database.Database };

function db() {
  if (!g.hofDb) {
    mkdirSync(DATA_DIR, { recursive: true });
    const conn = new Database(DB_FILE);
    conn.pragma("journal_mode = WAL"); // lets `hof` read while the app writes
    conn.pragma("busy_timeout = 5000");
    conn.exec(SCHEMA);
    g.hofDb = conn;
  }
  return g.hofDb;
}

const COLUMNS = "id, name, misses, time_ms AS timeMs, created_at AS createdAt";

export function listEntries(limit = 100): HallOfFameEntry[] {
  return db()
    .prepare(`SELECT ${COLUMNS} FROM hall_of_fame ORDER BY misses, time_ms, id LIMIT ?`)
    .all(limit) as HallOfFameEntry[];
}

/** Saves a finished run and returns it with its place in the Hall of Fame. */
export function addEntry(name: string, misses: number, timeMs: number): { entry: HallOfFameEntry; rank: number } {
  const conn = db();
  return conn.transaction(() => {
    const { lastInsertRowid } = conn
      .prepare("INSERT INTO hall_of_fame (name, misses, time_ms) VALUES (?, ?, ?)")
      .run(name, misses, timeMs);
    const entry = conn.prepare(`SELECT ${COLUMNS} FROM hall_of_fame WHERE id = ?`).get(lastInsertRowid) as HallOfFameEntry;
    const { better } = conn
      .prepare("SELECT COUNT(*) AS better FROM hall_of_fame WHERE misses < ? OR (misses = ? AND time_ms < ?)")
      .get(misses, misses, timeMs) as { better: number };
    return { entry, rank: better + 1 };
  })();
}
