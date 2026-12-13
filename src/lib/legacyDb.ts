import { openDB, type DBSchema } from 'idb'
import type { Entry } from '../types'

interface LegacyMarkDatabase extends DBSchema {
  entries: {
    key: string
    value: Entry
  }
}

const DATABASE_NAME = 'mark-achievements'
const STORE_NAME = 'entries'
const DATABASE_VERSION = 1

const database = openDB<LegacyMarkDatabase>(DATABASE_NAME, DATABASE_VERSION, {
  upgrade(db) {
    if (!db.objectStoreNames.contains(STORE_NAME)) {
      db.createObjectStore(STORE_NAME, { keyPath: 'id' })
    }
  },
})

export async function getLegacyEntries(): Promise<Entry[]> {
  const entries = await (await database).getAll(STORE_NAME)
  return entries.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
}
