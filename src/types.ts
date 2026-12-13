export type Entry = {
  id: string
  date: string
  message: string
  note?: string
  photo?: Blob
  createdAt: string
}

export type Theme = 'light' | 'dark'
