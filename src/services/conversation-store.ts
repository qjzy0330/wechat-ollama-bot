import initSqlJs, { Database as SqlJsDatabase } from 'sql.js'
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'fs'
import { dirname, join } from 'path'
import { logger } from '../utils/logger.js'

export interface HistoryMessage {
  role: string
  content: string
}

export class ConversationStore {
  private db!: SqlJsDatabase
  private dbPath: string

  constructor(dbPath: string) {
    this.dbPath = dbPath
    const dir = dirname(dbPath)
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true })
    }
  }

  async init(): Promise<void> {
    const SQL = await initSqlJs()

    // Load existing database or create new one
    if (existsSync(this.dbPath)) {
      const buffer = readFileSync(this.dbPath)
      this.db = new SQL.Database(buffer)
    } else {
      this.db = new SQL.Database()
    }

    this.db.run(`
      CREATE TABLE IF NOT EXISTS messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        contact_id TEXT NOT NULL,
        room_id TEXT,
        role TEXT NOT NULL,
        content TEXT NOT NULL,
        created_at INTEGER NOT NULL
      )
    `)
    this.db.run('CREATE INDEX IF NOT EXISTS idx_messages_contact ON messages(contact_id, room_id)')
    this.save()

    logger.info('ConversationStore initialized', { dbPath: this.dbPath })
  }

  addMessage(contactId: string, roomId: string | undefined, role: 'user' | 'assistant', content: string): void {
    this.db.run(
      'INSERT INTO messages (contact_id, room_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)',
      [contactId, roomId ?? null, role, content, Date.now()],
    )
    this.save()
  }

  getHistory(contactId: string, roomId: string | undefined, limit: number): HistoryMessage[] {
    const stmt = this.db.prepare(`
      SELECT role, content FROM messages
      WHERE contact_id = ? AND COALESCE(room_id, '') = COALESCE(?, '')
      ORDER BY created_at DESC LIMIT ?
    `)
    stmt.bind([contactId, roomId ?? '', limit])

    const results: HistoryMessage[] = []
    while (stmt.step()) {
      const row = stmt.getAsObject() as HistoryMessage
      results.push(row)
    }
    stmt.free()

    return results.reverse()
  }

  getMessagesSince(contactId: string, roomId: string | undefined, sinceTimestamp: number, limit: number): Array<{ role: string; content: string; created_at: number }> {
    const stmt = this.db.prepare(`
      SELECT role, content, created_at FROM messages
      WHERE contact_id = ? AND COALESCE(room_id, '') = COALESCE(?, '') AND created_at >= ?
      ORDER BY created_at DESC LIMIT ?
    `)
    stmt.bind([contactId, roomId ?? '', sinceTimestamp, limit])

    const results: Array<{ role: string; content: string; created_at: number }> = []
    while (stmt.step()) {
      const row = stmt.getAsObject()
      results.push({ role: row.role as string, content: row.content as string, created_at: row.created_at as number })
    }
    stmt.free()

    return results.reverse()
  }

  clearHistory(contactId: string, roomId: string | undefined): void {
    this.db.run(
      'DELETE FROM messages WHERE contact_id = ? AND COALESCE(room_id, "") = COALESCE(?, "")',
      [contactId, roomId ?? ''],
    )
    this.save()
    logger.info('History cleared', { contactId, roomId })
  }

  /**
   * Remove messages older than the given number of days.
   * Returns { before, after } row counts.
   */
  purgeOldMessages(days: number): { before: number; after: number } {
    let before = 0
    try {
      const res = this.db.exec('SELECT COUNT(*) AS c FROM messages')
      if (res?.[0]?.values?.[0]?.[0]) before = res[0].values[0][0]
    } catch { /* ignore */ }

    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000
    this.db.run('DELETE FROM messages WHERE created_at < ?', [cutoff])
    this.db.run('VACUUM')
    this.save()

    let after = 0
    try {
      const res = this.db.exec('SELECT COUNT(*) AS c FROM messages')
      if (res?.[0]?.values?.[0]?.[0]) after = res[0].values[0][0]
    } catch { /* ignore */ }

    logger.info('Purged old messages', { days, before, after })
    return { before, after }
  }

  private save(): void {
    const data = this.db.export()
    writeFileSync(this.dbPath, Buffer.from(data))
  }

  close(): void {
    this.save()
    this.db.close()
  }
}
