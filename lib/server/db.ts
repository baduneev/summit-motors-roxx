import { readFile, mkdir } from 'node:fs/promises'
import path from 'node:path'
import { Pool } from 'pg'
import { seed, type Vehicle } from '@/lib/catalog'

type Query = <T extends object>(sql: string, values?: unknown[]) => Promise<T[]>
const shared = globalThis as typeof globalThis & { dealerQuery?: Promise<Query> }

async function connect(): Promise<Query> {
  const migration = await readFile(path.join(process.cwd(), 'migrations', '001_dealership.sql'), 'utf8')
  let query: Query
  if (process.env.DATABASE_URL) {
    const pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      connectionTimeoutMillis: 10000, max: 5,
    })
    pool.on('error', () => console.error('Disconnected from idle dealership database connection'))
    if (process.env.AUTO_MIGRATE !== 'false') {
      const client = await pool.connect()
      try {
        await client.query('BEGIN')
        await client.query('SELECT pg_advisory_xact_lock(83154328)')
        await client.query(migration)
        await client.query('COMMIT')
      } catch (e) {
        await client.query('ROLLBACK')
        throw e
      } finally { client.release() }
    }
    query = async (sql, values) => (await pool.query(sql, values)).rows
  } else {
    // Development and local preview only. A single process owns this directory.
    const { PGlite } = await import('@electric-sql/pglite')
    const dir = process.env.PGLITE_DATA_DIR || '.data/showroom'
    if (dir !== 'memory://') await mkdir(dir, { recursive: true })
    const local = new PGlite(dir)
    await local.exec(migration)
    query = async <T extends object>(sql: string, values?: unknown[]) => (await local.query<T>(sql, values)).rows
  }
  if (process.env.SEED_INVENTORY !== 'false') {
    await query(`INSERT INTO vehicles (slug, detail)
      SELECT item->>'slug', item FROM jsonb_array_elements($1::jsonb) AS item
      ON CONFLICT (slug) DO NOTHING`, [JSON.stringify(seed)])
  }
  return query
}

export async function db<T extends object>(sql: string, values: unknown[] = []): Promise<T[]> {
  shared.dealerQuery ??= connect().catch(e => { delete shared.dealerQuery; throw e })
  return (await shared.dealerQuery)<T>(sql, values)
}

export async function getVehicles(): Promise<Vehicle[]> {
  const rows = await db<{ detail: Vehicle }>("SELECT detail FROM vehicles WHERE detail->>'published'='true' ORDER BY position")
  return rows.map(r => r.detail)
}

export async function getVehicle(slug: string): Promise<Vehicle | null> {
  const [row] = await db<{ detail: Vehicle }>("SELECT detail FROM vehicles WHERE slug=$1 AND detail->>'published'='true'", [slug])
  return row?.detail ?? null
}
