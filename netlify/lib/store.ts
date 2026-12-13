import { getStore } from '@netlify/blobs'
import type { Context } from '@netlify/functions'
import type { Spot } from '../../shared/spots.ts'
import { SEEDS } from './seeds.ts'

export interface StoredSpot extends Spot {
  /** Removed spots are hidden, never erased, so they can be restored. */
  removedAt?: string
}
const MAX_REPORTS = 20

export function openStore(context: Context) {
  // Test deploys get their own storage, so trying things there never touches the live map.
  const live = context.deploy?.context === 'production'
  const blobs = getStore({ name: live ? 'spots' : 'spots-test', consistency: 'strong' })

  const addSeeds = () => Promise.all(SEEDS.map((s) => blobs.setJSON(s.id, s, { onlyIfNew: true })))

  async function readAll(): Promise<StoredSpot[]> {
    let { blobs: entries } = await blobs.list()
    if (SEEDS.some((s) => !entries.some((e) => e.key === s.id))) {
      await addSeeds()
      entries = (await blobs.list()).blobs
    }
    const all = await Promise.all(entries.map((e) => blobs.get(e.key, { type: 'json' }) as Promise<StoredSpot | null>))
    return all.filter((s) => s !== null)
  }

  return {
    visible: async (): Promise<Spot[]> => (await readAll()).filter((s) => !s.removedAt),
    create: async (spot: StoredSpot) => {
      await blobs.setJSON(spot.id, spot, { onlyIfNew: true })
    },
    /** Applies a change; if someone else saved first, re-reads and tries again so neither change is lost. */
    async change(id: string, edit: (spot: StoredSpot) => StoredSpot): Promise<StoredSpot | null> {
      for (let attempt = 0; attempt < 5; attempt++) {
        const found = await blobs.getWithMetadata(id, { type: 'json' })
        if (!found) return null
        const next = edit(found.data as StoredSpot)
        next.reports = next.reports.slice(0, MAX_REPORTS)
        const { modified } = await blobs.setJSON(id, next, found.etag ? { onlyIfMatch: found.etag } : {})
        if (modified) return next
      }
      throw new Error(`Spot ${id} kept changing while saving`)
    },
  }
}
