import { openDB, type DBSchema } from 'idb'
import type { Entry } from '../types'

interface MarkDatabase extends DBSchema {
  entries: {
    key: string
    value: Entry
  }
}

const DATABASE_NAME = 'mark-achievements'
const STORE_NAME = 'entries'
const DATABASE_VERSION = 1

const database = openDB<MarkDatabase>(DATABASE_NAME, DATABASE_VERSION, {
  upgrade(db) {
    if (!db.objectStoreNames.contains(STORE_NAME)) {
      db.createObjectStore(STORE_NAME, { keyPath: 'id' })
    }
  },
})

export async function getEntries(): Promise<Entry[]> {
  const entries = await (await database).getAll(STORE_NAME)
  return entries.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
}

export async function saveEntry(entry: Entry): Promise<void> {
  await (await database).put(STORE_NAME, entry)
}

export async function deleteEntry(id: string): Promise<void> {
  await (await database).delete(STORE_NAME, id)
}

export async function importEntries(entries: Entry[]): Promise<void> {
  const db = await database
  const tx = db.transaction(STORE_NAME, 'readwrite')
  await Promise.all([...entries.map((entry) => tx.store.put(entry)), tx.done])
}

export async function exportEntries(): Promise<Entry[]> {
  return getEntries()
}
