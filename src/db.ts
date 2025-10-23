import Database from 'better-sqlite3';
import { createHash } from 'crypto';
import { logger } from './logger';
import { Match, ParsedMatch } from './types';

const DB_FILE = 'data.db';

export class MatchDatabase {
  private db: Database.Database;

  constructor() {
    this.db = new Database(DB_FILE);
    this.initSchema();
  }

  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS matches (
        id TEXT PRIMARY KEY,
        home_team TEXT NOT NULL,
        away_team TEXT NOT NULL,
        week_number INTEGER NOT NULL,
        date TEXT NOT NULL,
        time TEXT,
        stadium TEXT,
        score TEXT,
        status TEXT NOT NULL DEFAULT 'scheduled',
        last_seen_at TEXT NOT NULL,
        source_url TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_matches_date ON matches(date);
    `);

    logger.info('Database schema initialized');
  }

  public generateMatchId(match: ParsedMatch): string {
    const data = `${match.date}|${match.time || 'notime'}|${match.home_team}|${match.away_team}|${match.week_number}`;
    return createHash('sha1').update(data).digest('hex');
  }

  public upsertMatch(match: ParsedMatch, sourceUrl: string): void {
    const id = this.generateMatchId(match);
    const now = new Date().toISOString();

    const stmt = this.db.prepare(`
      INSERT INTO matches (
        id, home_team, away_team, week_number, date, time, stadium, score, status, last_seen_at, source_url
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        time = excluded.time,
        stadium = excluded.stadium,
        score = excluded.score,
        status = excluded.status,
        last_seen_at = excluded.last_seen_at
    `);

    stmt.run(
      id,
      match.home_team,
      match.away_team,
      match.week_number,
      match.date,
      match.time,
      match.stadium,
      match.score,
      match.status,
      now,
      sourceUrl
    );
  }

  public getAllMatches(): Match[] {
    const stmt = this.db.prepare(`
      SELECT * FROM matches
      ORDER BY date ASC, time ASC
      LIMIT 400
    `);

    return stmt.all() as Match[];
  }

  public getMetaValue(key: string): string | null {
    const stmt = this.db.prepare('SELECT value FROM meta WHERE key = ?');
    const row = stmt.get(key) as { value: string } | undefined;
    return row ? row.value : null;
  }

  public setMetaValue(key: string, value: string): void {
    const stmt = this.db.prepare(`
      INSERT INTO meta (key, value)
      VALUES (?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value
    `);
    stmt.run(key, value);
  }

  public close(): void {
    this.db.close();
  }
}
