import { randomUUID } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import seedDb from '../db.json'

type DbRecord = Record<string, any> & { id?: string | number }
type DbShape = Record<string, DbRecord[] | unknown>

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype', '$schema'])

let cache: DbShape | null = null
let activePath: string | null = null
let writeQueue: Promise<void> = Promise.resolve()

function cloneSeed(): DbShape {
  return JSON.parse(JSON.stringify(seedDb))
}

function resolveCandidatePaths() {
  const configured = process.env.TURNLY_DB_FILE?.trim()
  const localFile = path.resolve(process.cwd(), 'server/db.json')
  return configured ? [path.resolve(configured), localFile] : [localFile]
}

async function ensureDbLoaded(): Promise<DbShape> {
  if (cache) return cache

  const [primaryPath, fallbackPath] = resolveCandidatePaths()
  activePath = primaryPath

  try {
    const raw = await readFile(primaryPath, 'utf8')
    cache = JSON.parse(raw)
    return cache!
  } catch {
    // Primary path missing (e.g. fresh Render Persistent Disk): try local seed file, then bundled JSON.
  }

  if (fallbackPath) {
    try {
      const raw = await readFile(fallbackPath, 'utf8')
      cache = JSON.parse(raw)
      await persistDb()
      return cache!
    } catch {
      // Fall back to static bundled seed below.
    }
  }

  cache = cloneSeed()
  await persistDb()
  return cache!
}

function persistDb(): Promise<void> {
  if (!cache || !activePath) return Promise.resolve()
  const target = activePath
  const snapshot = JSON.stringify(cache, null, 2)

  writeQueue = writeQueue.then(async () => {
    try {
      await mkdir(path.dirname(target), { recursive: true })
      await writeFile(target, snapshot, 'utf8')
    } catch {
      // Ephemeral or read-only containers keep state in memory without failing requests.
    }
  })

  return writeQueue
}

export function isValidCollectionName(name: string) {
  return Boolean(name) && !FORBIDDEN_KEYS.has(name) && /^[a-zA-Z0-9_-]+$/.test(name)
}

export async function getDbSummary() {
  const db = await ensureDbLoaded()
  const collections = Object.keys(db).filter((k) => Array.isArray(db[k]))
  return { collections, file: activePath }
}

export async function listCollection(
  collection: string,
  query: Record<string, unknown> = {}
): Promise<DbRecord[] | null> {
  const db = await ensureDbLoaded()
  const rows = db[collection]
  if (!Array.isArray(rows)) return null

  const entries = Object.entries(query).filter(([k, v]) =>
    !FORBIDDEN_KEYS.has(k) && v !== undefined && v !== ''
  )
  if (!entries.length) return rows

  return rows.filter((row) =>
    entries.every(([key, val]) => String(row?.[key] ?? '') === String(val))
  )
}

export async function getCollectionItem(collection: string, id: string): Promise<DbRecord | null> {
  const db = await ensureDbLoaded()
  const rows = db[collection]
  if (!Array.isArray(rows)) return null
  return rows.find((item) => String(item?.id ?? '') === String(id)) ?? null
}

export async function createCollectionItem(collection: string, body: DbRecord): Promise<DbRecord | null> {
  const db = await ensureDbLoaded()
  const rows = db[collection]
  if (!Array.isArray(rows)) return null

  const record: DbRecord = {
    ...body,
    id: body?.id != null && body.id !== '' ? body.id : randomUUID().slice(0, 8),
  }
  rows.push(record)
  await persistDb()
  return record
}

export async function patchCollectionItem(
  collection: string,
  id: string,
  patch: DbRecord
): Promise<DbRecord | null> {
  const db = await ensureDbLoaded()
  const rows = db[collection]
  if (!Array.isArray(rows)) return null

  const idx = rows.findIndex((item) => String(item?.id ?? '') === String(id))
  if (idx === -1) return null

  const updated: DbRecord = {
    ...rows[idx],
    ...patch,
    id: rows[idx].id,
  }
  rows[idx] = updated
  await persistDb()
  return updated
}

export async function replaceCollectionItem(
  collection: string,
  id: string,
  body: DbRecord
): Promise<DbRecord | null> {
  const db = await ensureDbLoaded()
  const rows = db[collection]
  if (!Array.isArray(rows)) return null

  const idx = rows.findIndex((item) => String(item?.id ?? '') === String(id))
  if (idx === -1) return null

  const replaced: DbRecord = {
    ...body,
    id: rows[idx].id,
  }
  rows[idx] = replaced
  await persistDb()
  return replaced
}

export async function deleteCollectionItem(collection: string, id: string): Promise<DbRecord | null> {
  const db = await ensureDbLoaded()
  const rows = db[collection]
  if (!Array.isArray(rows)) return null

  const idx = rows.findIndex((item) => String(item?.id ?? '') === String(id))
  if (idx === -1) return null

  const [removed] = rows.splice(idx, 1)
  await persistDb()
  return removed ?? null
}
