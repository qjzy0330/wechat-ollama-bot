import initSqlJs from 'sql.js'
import { readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync, readdirSync, unlinkSync, rmSync } from 'fs'
import { join } from 'path'

const PROJECT_ROOT = process.cwd()
const DB_PATH = join(PROJECT_ROOT, 'data', 'conversations.db')
const BACKUP_DIR = join(PROJECT_ROOT, 'data', 'backups')
const ENV_FILE = join(PROJECT_ROOT, '.env')
const MEMORY_CARD_FILE = join(PROJECT_ROOT, 'wechat-ollama-bot.memory-card.json')

const DAYS = parseInt(process.env.CLEANUP_DAYS || '7', 10)
const MAX_BACKUPS = parseInt(process.env.MAX_BACKUPS || '14', 10)
const CLEAR_AUTH = process.env.CLEANUP_CLEAR_AUTH !== 'false' // default true

/** Check if a file primarily contains login/session auth data */
function isAuthOnlyFile(filePath: string): boolean {
  if (!existsSync(filePath)) return false
  try {
    const content = readFileSync(filePath, 'utf-8').trim()
    // .env file: check if it starts with JSON (wechaty4u login state)
    if (filePath === ENV_FILE) {
      return content.startsWith('{"\\rpuppet') || content.startsWith('{"puppet')
    }
    return false
  } catch {
    return false
  }
}

async function run() {
  const now = new Date().toISOString().replace(/[:.]/g, '-')
  console.log(`[${now}] Cleanup started`)
  console.log(`[${now}] CLEANUP_DAYS=${DAYS}, CLEAR_AUTH=${CLEAR_AUTH}`)

  // ── Step 1: Backup & clean conversation database ──
  if (existsSync(DB_PATH)) {
    if (!existsSync(BACKUP_DIR)) mkdirSync(BACKUP_DIR, { recursive: true })

    const backupPath = join(BACKUP_DIR, `conversations-${now}.db`)
    copyFileSync(DB_PATH, backupPath)
    console.log(`[${now}] Database backup created: ${backupPath}`)

    const SQL = await initSqlJs()
    const buffer = readFileSync(DB_PATH)
    const db = new SQL.Database(buffer)

    let beforeCount = 0
    try {
      const res = db.exec('SELECT COUNT(*) AS c FROM messages')
      if (res && res[0] && res[0].values && res[0].values[0]) beforeCount = res[0].values[0][0]
    } catch { /* ignore */ }

    const cutoff = Date.now() - DAYS * 24 * 60 * 60 * 1000
    db.run('DELETE FROM messages WHERE created_at < ?', [cutoff])
    db.run('VACUUM')

    const data = db.export()
    writeFileSync(DB_PATH, Buffer.from(data))

    let afterCount = 0
    try {
      const res2 = db.exec('SELECT COUNT(*) AS c FROM messages')
      if (res2 && res2[0] && res2[0].values && res2[0].values[0]) afterCount = res2[0].values[0][0]
    } catch { /* ignore */ }

    console.log(`[${now}] Database cleaned: before=${beforeCount} rows, after=${afterCount} rows`)
    db.close()

    // Prune old backups
    try {
      const files = readdirSync(BACKUP_DIR)
        .filter((f) => f.startsWith('conversations-'))
        .sort()
      const toDelete = files.slice(0, Math.max(0, files.length - MAX_BACKUPS))
      for (const f of toDelete) {
        unlinkSync(join(BACKUP_DIR, f))
        console.log(`[${now}] Pruned old backup: ${f}`)
      }
    } catch (e: any) {
      console.warn(`[${now}] Prune backups failed: ${e?.message || e}`)
    }
  } else {
    console.log(`[${now}] Database not found, skipping database cleanup`)
  }

  // ── Step 2: Clean auth session data in .env ──
  if (CLEAR_AUTH && existsSync(ENV_FILE)) {
    try {
      const content = readFileSync(ENV_FILE, 'utf-8')
      // If .env starts with the wechaty4u puppet auth JSON, clear it
      if (content.startsWith('{"\\rpuppet') || content.startsWith('{"puppet')) {
        // Backup the auth file before clearing
        const authBackup = join(PROJECT_ROOT, 'data', 'backups', `env-auth-${now}.bak`)
        copyFileSync(ENV_FILE, authBackup)
        console.log(`[${now}] Auth data backed up: ${authBackup}`)

        // Write clean .env from .env.example if available
        const envExample = join(PROJECT_ROOT, '.env.example')
        if (existsSync(envExample)) {
          const cleanEnv = readFileSync(envExample, 'utf-8')
          writeFileSync(ENV_FILE, cleanEnv, 'utf-8')
          console.log(`[${now}] .env restored from .env.example (auth cleared)`)
        } else {
          // Fallback: truncate file, write minimal header
          writeFileSync(ENV_FILE, '# Environment variables (auth data was cleared during cleanup)\n', 'utf-8')
          console.log(`[${now}] .env cleared (no .env.example found)`)
        }
      } else {
        console.log(`[${now}] .env does not contain auth JSON, skipping`)
      }
    } catch (e: any) {
      console.warn(`[${now}] Failed to clear .env auth: ${e?.message || e}`)
    }
  } else {
    console.log(`[${now}] Auth clearing disabled or .env not found, skipping`)
  }

  // ── Step 3: Clean memory card (wechaty login state) ──
  if (CLEAR_AUTH && existsSync(MEMORY_CARD_FILE)) {
    try {
      const backupPath = join(BACKUP_DIR, `memory-card-${now}.bak`)
      copyFileSync(MEMORY_CARD_FILE, backupPath)
      console.log(`[${now}] Memory card backed up: ${backupPath}`)

      unlinkSync(MEMORY_CARD_FILE)
      console.log(`[${now}] Memory card deleted`)
    } catch (e: any) {
      console.warn(`[${now}] Failed to clear memory card: ${e?.message || e}`)
    }
  } else {
    console.log(`[${now}] Memory card clearing disabled or not found, skipping`)
  }

  console.log(`[${now}] Cleanup completed`)
}

run().catch((e: any) => {
  console.error('Cleanup script failed:', e?.message || e)
  process.exit(1)
})
