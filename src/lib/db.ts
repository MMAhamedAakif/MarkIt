import type { Entry } from '../types'
import { getLegacyEntries } from './legacyDb'
import { getSupabaseClient } from './supabase'

type EntryRow = {
  id: string
  user_id: string
  date: string
  message: string
  note: string | null
  photo_path: string | null
  created_at: string
}

const ENTRY_COLUMNS = 'id,user_id,date,message,note,photo_path,created_at'
const PHOTO_BUCKET = 'photos'

function throwOnError(error: { message: string } | null): void {
  if (error) throw new Error(error.message)
}

async function getAuthenticatedUserId(): Promise<string> {
  const { data, error } = await getSupabaseClient().auth.getUser()
  throwOnError(error)
  if (!data.user) throw new Error('You must be logged in to access your achievements.')
  return data.user.id
}

function getPhotoPath(userId: string, entryId: string): string {
  return `${userId}/${entryId}.jpg`
}

function throwOnStorageError(error: { message: string } | null): void {
  if (!error) return
  if (error.message.toLowerCase().includes('bucket not found')) {
    throw new Error('The private "photos" bucket is missing. Create it in your Supabase project, then retry this action.')
  }
  throw new Error(error.message)
}

function rowToEntry(row: EntryRow, photoPath?: string, photoUrl?: string): Entry {
  return {
    id: row.id,
    date: row.date,
    message: row.message,
    createdAt: row.created_at,
    ...(row.note ? { note: row.note } : {}),
    ...(photoPath ? { photoPath } : {}),
    ...(photoUrl ? { photoUrl } : {}),
  }
}

async function signPhoto(photoPath: string): Promise<string> {
  const { data, error } = await getSupabaseClient()
    .storage.from(PHOTO_BUCKET)
    .createSignedUrl(photoPath, 60 * 60)
  throwOnStorageError(error)
  if (!data?.signedUrl) throw new Error('Could not create a viewing link for an achievement photo.')
  return data.signedUrl
}

export async function getEntries(): Promise<Entry[]> {
  const userId = await getAuthenticatedUserId()
  const { data, error } = await getSupabaseClient()
    .from('entries')
    .select(ENTRY_COLUMNS)
    .eq('user_id', userId)
    .order('date', { ascending: false })
    .order('created_at', { ascending: false })
  throwOnError(error)

  const rows = (data ?? []) as EntryRow[]
  return Promise.all(rows.map(async (row) => {
    if (!row.photo_path) return rowToEntry(row)
    const photoPath = getPhotoPath(userId, row.id)
    return rowToEntry(row, photoPath, await signPhoto(photoPath))
  }))
}

async function saveEntryForUser(entry: Entry, userId: string): Promise<void> {
  const client = getSupabaseClient()
  const { data: existing, error: existingError } = await client
    .from('entries')
    .select('photo_path')
    .eq('id', entry.id)
    .eq('user_id', userId)
    .maybeSingle()
  throwOnError(existingError)

  const previousPhotoPath = existing?.photo_path ? getPhotoPath(userId, entry.id) : null
  const photoPath = getPhotoPath(userId, entry.id)
  const nextPhotoPath = entry.photo
    ? photoPath
    : entry.removePhoto
      ? null
      : previousPhotoPath

  if (entry.photo) {
    const { error } = await client.storage.from(PHOTO_BUCKET).upload(photoPath, entry.photo, {
      contentType: 'image/jpeg',
      upsert: true,
    })
    throwOnStorageError(error)
  }

  const { error } = await client.from('entries').upsert({
    id: entry.id,
    user_id: userId,
    date: entry.date,
    message: entry.message,
    note: entry.note ?? null,
    photo_path: nextPhotoPath,
    created_at: entry.createdAt,
  })
  throwOnError(error)

  if (previousPhotoPath && previousPhotoPath !== nextPhotoPath) {
    const { error: removeError } = await client.storage.from(PHOTO_BUCKET).remove([previousPhotoPath])
    throwOnStorageError(removeError)
  }
}

export async function saveEntry(entry: Entry): Promise<void> {
  await saveEntryForUser(entry, await getAuthenticatedUserId())
}

export async function deleteEntry(id: string): Promise<void> {
  const userId = await getAuthenticatedUserId()
  const client = getSupabaseClient()
  const { data: existing, error: existingError } = await client
    .from('entries')
    .select('photo_path')
    .eq('id', id)
    .eq('user_id', userId)
    .maybeSingle()
  throwOnError(existingError)

  const { error } = await client.from('entries').delete().eq('id', id).eq('user_id', userId)
  throwOnError(error)

  if (existing?.photo_path) {
    const photoPath = getPhotoPath(userId, id)
    const { error: removeError } = await client.storage.from(PHOTO_BUCKET).remove([photoPath])
    throwOnStorageError(removeError)
  }
}

export async function importEntries(entries: Entry[]): Promise<void> {
  const userId = await getAuthenticatedUserId()
  for (const entry of entries) {
    await saveEntryForUser(entry, userId)
  }
}

export async function importLegacyEntries(): Promise<number> {
  const entries = await getLegacyEntries()
  await importEntries(entries)
  return entries.length
}

export async function exportEntries(): Promise<Entry[]> {
  return getEntries()
}
