export type Entry = {
  id: string
  date: string
  message: string
  note?: string
  photo?: Blob
  photoPath?: string
  photoUrl?: string
  removePhoto?: boolean
  createdAt: string
}

export type Theme = 'light' | 'dark'
