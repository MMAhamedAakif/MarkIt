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

function throwOnStorageError(error: { message: string } | null): void {
  if (!error) return
  if (error.message.toLowerCase().includes('bucket not found')) {
    throw new Error('The private "photos" bucket is missing. Create it in your Supabase project, then retry this action.')
  }
  throw new Error(error.message)
}

function rowToEntry(row: EntryRow, photoUrl?: string): Entry {
  return {
    id: row.id,
    date: row.date,
    message: row.message,
    createdAt: row.created_at,
    ...(row.note ? { note: row.note } : {}),
    ...(row.photo_path ? { photoPath: row.photo_path } : {}),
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

export async function getEntries(userId: string): Promise<Entry[]> {
  const { data, error } = await getSupabaseClient()
    .from('entries')
    .select(ENTRY_COLUMNS)
    .eq('user_id', userId)
    .order('date', { ascending: false })
    .order('created_at', { ascending: false })
  throwOnError(error)

  const rows = (data ?? []) as EntryRow[]
  return Promise.all(rows.map(async (row) => rowToEntry(
    row,
    row.photo_path ? await signPhoto(row.photo_path) : undefined,
  )))
}

export async function saveEntry(entry: Entry, userId: string): Promise<void> {
  const client = getSupabaseClient()
  const { data: existing, error: existingError } = await client
    .from('entries')
    .select('photo_path')
    .eq('id', entry.id)
    .eq('user_id', userId)
    .maybeSingle()
  throwOnError(existingError)

  const previousPhotoPath = existing?.photo_path ?? null
  const nextPhotoPath = entry.photo
    ? `${userId}/${entry.id}.jpg`
    : entry.removePhoto
      ? null
      : entry.photoPath ?? previousPhotoPath

  if (entry.photo) {
    const photoPath = `${userId}/${entry.id}.jpg`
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

export async function deleteEntry(id: string, userId: string): Promise<void> {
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
    const { error: removeError } = await client.storage.from(PHOTO_BUCKET).remove([existing.photo_path])
    throwOnStorageError(removeError)
  }
}

export async function importEntries(entries: Entry[], userId: string): Promise<void> {
  for (const entry of entries) {
    await saveEntry(entry, userId)
  }
}

export async function importLegacyEntries(userId: string): Promise<number> {
  const entries = await getLegacyEntries()
  await importEntries(entries, userId)
  return entries.length
}

export async function exportEntries(userId: string): Promise<Entry[]> {
  return getEntries(userId)
}
