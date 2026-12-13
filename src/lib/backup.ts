import type { Entry } from '../types'

type BackupEntry = Omit<Entry, 'photo' | 'photoPath' | 'photoUrl' | 'removePhoto'> & { photo?: string }
type BackupFile = { version: 1; entries: BackupEntry[] }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function photoToDataUrl(photo: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => typeof reader.result === 'string'
      ? resolve(reader.result)
      : reject(new Error('Could not read an achievement photo.'))
    reader.onerror = () => reject(new Error('Could not read an achievement photo.'))
    reader.readAsDataURL(photo)
  })
}

function dataUrlToBlob(value: string): Blob {
  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/.exec(value)
  if (!match) throw new Error('The backup contains an invalid photo.')
  const bytes = atob(match[2])
  const data = new Uint8Array(bytes.length)
  for (let index = 0; index < bytes.length; index += 1) data[index] = bytes.charCodeAt(index)
  return new Blob([data], { type: match[1] })
}

export async function createBackup(entries: Entry[]): Promise<string> {
  const serialized: BackupEntry[] = await Promise.all(entries.map(async ({ id, date, message, note, createdAt, photo }) => ({
    id,
    date,
    message,
    createdAt,
    ...(note ? { note } : {}),
    ...(photo ? { photo: await photoToDataUrl(photo) } : {}),
  })))
  const backup: BackupFile = { version: 1, entries: serialized }
  return JSON.stringify(backup, null, 2)
}

export function parseBackup(value: unknown): Entry[] {
  if (!isRecord(value) || value.version !== 1 || !Array.isArray(value.entries)) {
    throw new Error('This file is not a valid MARK backup.')
  }

  return value.entries.map((candidate, index) => {
    if (
      !isRecord(candidate)
      || typeof candidate.id !== 'string'
      || typeof candidate.date !== 'string'
      || !/^\d{4}-\d{2}-\d{2}$/.test(candidate.date)
      || typeof candidate.message !== 'string'
      || candidate.message.length === 0
      || candidate.message.length > 140
      || typeof candidate.createdAt !== 'string'
      || (candidate.note !== undefined && typeof candidate.note !== 'string')
      || (candidate.photo !== undefined && typeof candidate.photo !== 'string')
    ) {
      throw new Error(`The backup contains an invalid achievement at item ${index + 1}.`)
    }

    return {
      id: candidate.id,
      date: candidate.date,
      message: candidate.message,
      createdAt: candidate.createdAt,
      ...(typeof candidate.note === 'string' && candidate.note ? { note: candidate.note } : {}),
      ...(typeof candidate.photo === 'string' ? { photo: dataUrlToBlob(candidate.photo) } : {}),
    }
  })
}
