import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { LabeledSample } from '../recognition/types'
import type { SignLanguage } from '../config/language'

export interface SampleRecord extends LabeledSample {
  id?: number
  createdAt: number
  /** Sign language the sample was recorded for. Older records may lack it. */
  language?: SignLanguage
}

/**
 * Which language a stored record belongs to. Records saved before samples were
 * tagged are inferred from their size: 63 numbers = one hand (ASL); 159 = two
 * hands + pose, which before ISL existed could only have been PSL.
 */
export function recordLanguage(r: SampleRecord): SignLanguage {
  if (r.language) return r.language
  return r.features.length === 63 ? 'asl' : 'psl'
}

interface SignBridgeDB extends DBSchema {
  samples: {
    key: number
    value: SampleRecord
    indexes: { 'by-label': string }
  }
}

let db: Promise<IDBPDatabase<SignBridgeDB>> | null = null

function getDb() {
  db ??= openDB<SignBridgeDB>('signbridge', 1, {
    upgrade(database) {
      const store = database.createObjectStore('samples', {
        keyPath: 'id',
        autoIncrement: true,
      })
      store.createIndex('by-label', 'label')
    },
  })
  return db
}

export async function getAllSamples(language: SignLanguage): Promise<SampleRecord[]> {
  const all = await (await getDb()).getAll('samples')
  return all.filter((r) => recordLanguage(r) === language)
}

export async function addSampleRecords(records: Omit<SampleRecord, 'id'>[]): Promise<void> {
  const tx = (await getDb()).transaction('samples', 'readwrite')
  await Promise.all(records.map((r) => tx.store.add(r as SampleRecord)))
  await tx.done
}

export async function deleteSamplesByLabel(label: string, language: SignLanguage): Promise<void> {
  const tx = (await getDb()).transaction('samples', 'readwrite')
  let cursor = await tx.store.index('by-label').openCursor(IDBKeyRange.only(label))
  while (cursor) {
    if (recordLanguage(cursor.value) === language) await cursor.delete()
    cursor = await cursor.continue()
  }
  await tx.done
}

/** Delete every sample recorded for one language (other languages are kept). */
export async function clearAllSamples(language: SignLanguage): Promise<void> {
  const tx = (await getDb()).transaction('samples', 'readwrite')
  let cursor = await tx.store.openCursor()
  while (cursor) {
    if (recordLanguage(cursor.value) === language) await cursor.delete()
    cursor = await cursor.continue()
  }
  await tx.done
}
