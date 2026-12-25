import Browser from 'webextension-polyfill'
import {
  BattleStatsStore,
  BattleVoteOutcome,
  createEmptyBattleStats,
  deleteBattleMatch,
  recordBattleOutcome,
  upsertBattleMatch,
  UpsertBattleMatchInput,
} from '~utils/battle-engine'

const STORAGE_KEY = 'buddybeep_battle_stats_v1'
const ACTIVE_BATTLE_KEY = 'buddybeep_battle_active_v1'
const COMPACT_THRESHOLD_CHARS = 350_000
const COMPACT_MAX_DIM = 1024

let writeQueue: Promise<unknown> = Promise.resolve()

function enqueueWrite<T>(fn: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(fn, fn)
  writeQueue = next.then(
    () => undefined,
    () => undefined,
  )
  return next
}

async function compactImageForStorage(img: { src: string; alt?: string }): Promise<{ src: string; alt?: string }> {
  if (
    typeof document === 'undefined' ||
    typeof Image === 'undefined' ||
    !img.src.startsWith('data:image/') ||
    img.src.startsWith('data:image/svg+xml') ||
    img.src.length <= COMPACT_THRESHOLD_CHARS
  ) {
    return img
  }
  try {
    const compacted = await new Promise<string | null>((resolve) => {
      const el = new Image()
      el.onload = () => {
        try {
          const scale = Math.min(1, COMPACT_MAX_DIM / Math.max(el.naturalWidth || 1, el.naturalHeight || 1))
          const width = Math.max(1, Math.round((el.naturalWidth || 1) * scale))
          const height = Math.max(1, Math.round((el.naturalHeight || 1) * scale))
          const canvas = document.createElement('canvas')
          canvas.width = width
          canvas.height = height
          const ctx = canvas.getContext('2d')
          if (!ctx) return resolve(null)
          ctx.drawImage(el, 0, 0, width, height)
          const webp = canvas.toDataURL('image/webp', 0.85)
          if (webp.startsWith('data:image/webp')) return resolve(webp)
          resolve(canvas.toDataURL('image/jpeg', 0.85))
        } catch {
          resolve(null)
        }
      }
      el.onerror = () => resolve(null)
      el.src = img.src
    })
    if (compacted && compacted.length < img.src.length) {
      return { ...img, src: compacted }
    }
  } catch {
    // Keep original image if compaction fails
  }
  return img
}

async function compactImagesForStorage(
  images?: Array<{ src: string; alt?: string }>,
): Promise<Array<{ src: string; alt?: string }> | undefined> {
  if (!images?.length) return images
  return Promise.all(images.map((img) => compactImageForStorage(img)))
}

async function compactInputImages(input: UpsertBattleMatchInput): Promise<UpsertBattleMatchInput> {
  const [leftImages, rightImages, inputImage] = await Promise.all([
    compactImagesForStorage(input.leftImages),
    compactImagesForStorage(input.rightImages),
    input.inputImage ? compactImageForStorage(input.inputImage) : Promise.resolve(undefined),
  ])
  return {
    ...input,
    ...(input.leftImages !== undefined ? { leftImages } : {}),
    ...(input.rightImages !== undefined ? { rightImages } : {}),
    ...(input.inputImage !== undefined ? { inputImage } : {}),
  }
}

export async function loadBattleStats(): Promise<BattleStatsStore> {
  try {
    const result = await Browser.storage.local.get(STORAGE_KEY)
    const raw = result[STORAGE_KEY] as Partial<BattleStatsStore> | undefined
    if (raw && typeof raw === 'object' && raw.models && Array.isArray(raw.history)) {
      return {
        models: raw.models,
        history: raw.history,
      }
    }
  } catch {
    // Fallback to empty stats when storage is unavailable
  }
  return createEmptyBattleStats()
}

export async function saveBattleStats(store: BattleStatsStore): Promise<void> {
  try {
    await Browser.storage.local.set({ [STORAGE_KEY]: store })
    return
  } catch {
    // Retry by progressively stripping stored images from oldest entries first
    const history = store.history.map((item) => ({ ...item }))
    for (let i = history.length - 1; i >= 0; i--) {
      if (history[i].leftImages || history[i].rightImages || history[i].inputImage) {
        delete history[i].leftImages
        delete history[i].rightImages
        delete history[i].inputImage
        try {
          await Browser.storage.local.set({ [STORAGE_KEY]: { models: store.models, history } })
          return
        } catch {
          // Continue stripping older entries
        }
      }
    }
    throw new Error('Failed to persist battle history to local storage.')
  }
}

export async function loadActiveBattleId(): Promise<string | null> {
  try {
    const result = await Browser.storage.local.get(ACTIVE_BATTLE_KEY)
    const raw = result[ACTIVE_BATTLE_KEY]
    return typeof raw === 'string' && raw.length > 0 ? raw : null
  } catch {
    return null
  }
}

export async function saveActiveBattleId(matchId: string | null): Promise<void> {
  try {
    if (matchId) {
      await Browser.storage.local.set({ [ACTIVE_BATTLE_KEY]: matchId })
    } else {
      await Browser.storage.local.remove(ACTIVE_BATTLE_KEY)
    }
  } catch {
    // Ignore storage write errors for active pointer
  }
}

export async function upsertBattleHistory(input: UpsertBattleMatchInput): Promise<BattleStatsStore> {
  const prepared = await compactInputImages(input)
  return enqueueWrite(async () => {
    const current = await loadBattleStats()
    const next = upsertBattleMatch(current, prepared)
    await saveBattleStats(next)
    return next
  })
}

export async function recordBattleMatch(
  input: UpsertBattleMatchInput & { outcome: BattleVoteOutcome },
): Promise<{ store: BattleStatsStore; eloDelta: { left: number; right: number } }> {
  const prepared = (await compactInputImages(input)) as UpsertBattleMatchInput & {
    outcome: BattleVoteOutcome
  }
  return enqueueWrite(async () => {
    const current = await loadBattleStats()
    const updated = recordBattleOutcome(current, prepared)
    await saveBattleStats(updated.store)
    return updated
  })
}

export async function removeBattleMatch(matchId: string): Promise<BattleStatsStore> {
  return enqueueWrite(async () => {
    const current = await loadBattleStats()
    const next = deleteBattleMatch(current, matchId)
    await saveBattleStats(next)
    const activeId = await loadActiveBattleId()
    if (activeId === matchId) {
      await saveActiveBattleId(null)
    }
    return next
  })
}

export async function resetBattleStats(): Promise<BattleStatsStore> {
  return enqueueWrite(async () => {
    const empty = createEmptyBattleStats()
    await saveBattleStats(empty)
    await saveActiveBattleId(null)
    return empty
  })
}
