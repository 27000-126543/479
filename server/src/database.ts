import initSqlJs, { Database as SqlJsDatabase } from 'sql.js';
import path from 'path';
import fs from 'fs';

let db: SqlJsDatabase;
let dbPath: string;
let saveTimer: NodeJS.Timeout | null = null;

export class Statement {
  private sql: string;
  
  constructor(sql: string) {
    this.sql = sql;
  }

  run(...params: any[]) {
    db.run(this.sql, params);
    saveDb();
    return {
      changes: db.getRowsModified(),
      lastInsertRowid: 0,
    };
  }

  get(...params: any[]): any {
    const stmt = db.prepare(this.sql);
    if (params.length > 0) {
      stmt.bind(params);
    }
    let result: any = null;
    if (stmt.step()) {
      const columns = stmt.getColumnNames();
      const values = stmt.get();
      result = {};
      columns.forEach((col: string, i: number) => {
        result[col] = values[i];
      });
    }
    stmt.free();
    return result;
  }

  all(...params: any[]): any[] {
    const stmt = db.prepare(this.sql);
    if (params.length > 0) {
      stmt.bind(params);
    }
    const results: any[] = [];
    while (stmt.step()) {
      const columns = stmt.getColumnNames();
      const values = stmt.get();
      const row: any = {};
      columns.forEach((col: string, i: number) => {
        row[col] = values[i];
      });
      results.push(row);
    }
    stmt.free();
    return results;
  }
}

export class WrappedDatabase {
  prepare(sql: string): Statement {
    return new Statement(sql);
  }

  exec(sql: string) {
    db.run(sql);
    saveDb();
  }

  pragma(pragma: string) {
    try {
      db.run(`PRAGMA ${pragma}`);
    } catch (e) {}
  }

  transaction(fn: (...args: any[]) => any): (...args: any[]) => any {
    return (...args: any[]) => {
      db.run('BEGIN TRANSACTION');
      try {
        const result = fn(...args);
        db.run('COMMIT');
        saveDb();
        return result;
      } catch (e) {
        db.run('ROLLBACK');
        throw e;
      }
    };
  }
}

let wrappedDb: WrappedDatabase;

function saveDb() {
  if (!db || !dbPath) return;
  try {
    const data = db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(dbPath, buffer);
  } catch (e) {}
}

export async function initDatabase(dbFile?: string): Promise<WrappedDatabase> {
  dbPath = dbFile || path.join(process.cwd(), 'data', 'game.db');
  
  const dataDir = path.dirname(dbPath);
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  const SQL = await initSqlJs();

  if (fs.existsSync(dbPath)) {
    const fileBuffer = fs.readFileSync(dbPath);
    db = new SQL.Database(fileBuffer);
  } else {
    db = new SQL.Database();
  }

  wrappedDb = new WrappedDatabase();

  createTables();

  if (!saveTimer) {
    saveTimer = setInterval(() => saveDb(), 5000);
  }
  
  return wrappedDb;
}

function createTables() {
  const sqls = [
    `CREATE TABLE IF NOT EXISTS players (
      id TEXT PRIMARY KEY,
      name TEXT UNIQUE NOT NULL,
      company_name TEXT NOT NULL,
      gold INTEGER DEFAULT 10000,
      reputation REAL DEFAULT 50,
      satisfaction REAL DEFAULT 75,
      total_capacity INTEGER DEFAULT 0,
      guild_id TEXT,
      created_at INTEGER NOT NULL,
      last_login INTEGER NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS vehicles (
      id TEXT PRIMARY KEY,
      player_id TEXT NOT NULL,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      capacity INTEGER NOT NULL,
      max_energy INTEGER NOT NULL,
      current_energy INTEGER NOT NULL,
      speed REAL NOT NULL,
      level INTEGER DEFAULT 1,
      status TEXT DEFAULT 'idle',
      current_route_id TEXT,
      current_stop_index INTEGER DEFAULT 0,
      passengers INTEGER DEFAULT 0,
      on_time_rate REAL DEFAULT 100,
      total_trips INTEGER DEFAULT 0,
      on_time_trips INTEGER DEFAULT 0,
      rarity TEXT DEFAULT 'common'
    )`,
    `CREATE TABLE IF NOT EXISTS routes (
      id TEXT PRIMARY KEY,
      player_id TEXT NOT NULL,
      name TEXT NOT NULL,
      stops TEXT NOT NULL,
      vehicle_ids TEXT DEFAULT '[]',
      base_frequency INTEGER NOT NULL,
      current_frequency INTEGER NOT NULL,
      popularity REAL DEFAULT 50,
      total_passengers INTEGER DEFAULT 0,
      revenue INTEGER DEFAULT 0,
      status TEXT DEFAULT 'active',
      rarity TEXT DEFAULT 'common'
    )`,
    `CREATE TABLE IF NOT EXISTS active_trips (
      id TEXT PRIMARY KEY,
      vehicle_id TEXT NOT NULL,
      route_id TEXT NOT NULL,
      player_id TEXT NOT NULL,
      start_time INTEGER NOT NULL,
      expected_end_time INTEGER NOT NULL,
      current_stop_index INTEGER DEFAULT 0,
      passengers INTEGER DEFAULT 0,
      progress REAL DEFAULT 0,
      status TEXT DEFAULT 'in_progress'
    )`,
    `CREATE TABLE IF NOT EXISTS events (
      id TEXT PRIMARY KEY,
      player_id TEXT NOT NULL,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      severity TEXT NOT NULL,
      status TEXT DEFAULT 'pending',
      created_at INTEGER NOT NULL,
      resolved_at INTEGER,
      reward TEXT DEFAULT '{}',
      penalty TEXT DEFAULT '{}',
      related_vehicle_id TEXT,
      related_route_id TEXT,
      options TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS market_listings (
      id TEXT PRIMARY KEY,
      seller_id TEXT NOT NULL,
      seller_name TEXT NOT NULL,
      item_type TEXT NOT NULL,
      item_id TEXT NOT NULL,
      item_name TEXT NOT NULL,
      item_rarity TEXT NOT NULL,
      price INTEGER NOT NULL,
      suggested_min_price INTEGER NOT NULL,
      suggested_max_price INTEGER NOT NULL,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      status TEXT DEFAULT 'active'
    )`,
    `CREATE TABLE IF NOT EXISTS market_history (
      id TEXT PRIMARY KEY,
      item_type TEXT NOT NULL,
      item_id TEXT NOT NULL DEFAULT '',
      item_name TEXT NOT NULL DEFAULT '',
      item_rarity TEXT NOT NULL,
      price INTEGER NOT NULL,
      seller_id TEXT NOT NULL DEFAULT '',
      seller_name TEXT NOT NULL DEFAULT '',
      buyer_id TEXT NOT NULL DEFAULT '',
      buyer_name TEXT NOT NULL DEFAULT '',
      sold_at INTEGER NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS guild_logs (
      id TEXT PRIMARY KEY,
      guild_id TEXT NOT NULL,
      player_id TEXT NOT NULL,
      player_name TEXT NOT NULL,
      type TEXT NOT NULL,
      content TEXT NOT NULL,
      materials TEXT DEFAULT '{}',
      gold INTEGER DEFAULT 0,
      contribution INTEGER DEFAULT 0,
      created_at INTEGER NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS dispatch_records (
      id TEXT PRIMARY KEY,
      player_id TEXT NOT NULL,
      vehicle_id TEXT NOT NULL,
      vehicle_name TEXT NOT NULL,
      route_id TEXT NOT NULL DEFAULT '',
      route_name TEXT NOT NULL DEFAULT '',
      action TEXT NOT NULL,
      passengers INTEGER DEFAULT 0,
      start_stop TEXT DEFAULT '',
      end_stop TEXT DEFAULT '',
      created_at INTEGER NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS guilds (
      id TEXT PRIMARY KEY,
      name TEXT UNIQUE NOT NULL,
      leader_id TEXT NOT NULL,
      members TEXT NOT NULL,
      level INTEGER DEFAULT 1,
      hub_level INTEGER DEFAULT 0,
      materials TEXT DEFAULT '{}',
      gold INTEGER DEFAULT 0,
      total_contribution INTEGER DEFAULT 0,
      created_at INTEGER NOT NULL,
      buffs TEXT DEFAULT '{"dispatchEfficiency":0,"energyBonus":0,"revenueBonus":0}'
    )`,
    `CREATE TABLE IF NOT EXISTS daily_reports (
      id TEXT PRIMARY KEY,
      player_id TEXT NOT NULL,
      date TEXT NOT NULL,
      total_passengers INTEGER DEFAULT 0,
      total_revenue INTEGER DEFAULT 0,
      on_time_rate REAL DEFAULT 0,
      satisfaction REAL DEFAULT 0,
      events_handled INTEGER DEFAULT 0,
      events_success_rate REAL DEFAULT 0,
      route_stats TEXT DEFAULT '[]'
    )`,
    `CREATE TABLE IF NOT EXISTS leaderboard_cache (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category TEXT NOT NULL,
      data TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    )`,
  ];

  sqls.forEach(sql => {
    try {
      db.run(sql);
    } catch (e) {}
  });

  try {
    db.run('CREATE UNIQUE INDEX IF NOT EXISTS idx_player_date ON daily_reports(player_id, date)');
  } catch (e) {}

  saveDb();
}

export function getDb(): WrappedDatabase {
  if (!wrappedDb) {
    throw new Error('Database not initialized');
  }
  return wrappedDb;
}

export function closeDatabase() {
  saveDb();
  if (saveTimer) {
    clearInterval(saveTimer);
    saveTimer = null;
  }
  if (db) {
    db.close();
  }
}
