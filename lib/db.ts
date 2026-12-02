import { readFile } from 'node:fs/promises'
import pg from 'pg'

export type Row = Record<string, any>
export type Query = <T extends Row = Row>(sql: string, params?: unknown[]) => Promise<T[]>
type Db = { query: Query; tx: <T>(fn: (q: Query) => Promise<T>) => Promise<T>; exec: (sql: string) => Promise<void> }

// pg returns bigint as text; ids and sums here stay far below 2^53, and PGlite already returns numbers.
pg.types.setTypeParser(20, Number)

async function open(): Promise<Db> {
  const url = process.env.DATABASE_URL
  if (url) {
    const pool = new pg.Pool({ connectionString: url, max: 5 })
    pool.on('error', (e) => console.error('db pool', e.message))
    return {
      query: async (sql, params) => (await pool.query(sql, params)).rows as any,
      exec: async (sql) => void (await pool.query(sql)),
      tx: async (fn) => {
        const client = await pool.connect()
        try {
          await client.query('begin')
          const out = await fn(async (sql, params) => (await client.query(sql, params)).rows as any)
          await client.query('commit')
          client.release()
          return out
        } catch (e) {
          // A failed rollback means the connection is broken, so drop it from the pool.
          await client.query('rollback').then(() => client.release(), (err) => client.release(err))
          throw e
        }
      },
    }
  }
  if (process.env.VERCEL) throw new Error('DATABASE_URL belum diisi')
  const { PGlite } = await import('@electric-sql/pglite')
  // shortcut: PGlite allows one process at a time, so stop `npm run dev` before `npm run db:setup`.
  const lite = await PGlite.create(process.env.PGLITE_DIR ?? '.data')
  return {
    query: async (sql, params) => (await lite.query(sql, params as any[])).rows as any,
    exec: async (sql) => void (await lite.exec(sql)),
    tx: (fn) => lite.transaction((t) => fn(async (sql, params) => (await t.query(sql, params as any[])).rows as any)),
  }
}

// Kept on globalThis so dev hot reload does not open the database twice.
const g = globalThis as { __db?: Promise<Db> }
const db = () =>
  (g.__db ??= open().catch((e) => {
    g.__db = undefined
    throw e
  }))

export const query: Query = async (sql, params) => (await db()).query(sql, params)
export const tx = async <T>(fn: (q: Query) => Promise<T>) => (await db()).tx(fn)
export const migrate = async () => (await db()).exec(await readFile('db/schema.sql', 'utf8'))
