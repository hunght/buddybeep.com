import Browser from 'webextension-polyfill'
import {
  createEmptyGroupStore,
  deleteGroupRoom,
  GroupChatStore,
  GroupRoom,
  upsertGroupRoom,
} from '~utils/group-chat-engine'

const STORAGE_KEY = 'buddybeep_group_chat_v1'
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

async function compactImage(img: { src: string; alt?: string }): Promise<{ src: string; alt?: string }> {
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
    // Keep original image on failure
  }
  return img
}

async function compactRoomImages(room: GroupRoom): Promise<GroupRoom> {
  const messages = await Promise.all(
    room.messages.map(async (m) => {
      if (!m.images?.length) return m
      const images = await Promise.all(m.images.map((img) => compactImage(img)))
      return { ...m, images }
    }),
  )
  return { ...room, messages }
}

export async function loadGroupChatStore(): Promise<GroupChatStore> {
  try {
    const result = await Browser.storage.local.get(STORAGE_KEY)
    const raw = result[STORAGE_KEY] as Partial<GroupChatStore> | undefined
    if (raw && typeof raw === 'object' && Array.isArray(raw.rooms)) {
      return {
        activeRoomId: typeof raw.activeRoomId === 'string' ? raw.activeRoomId : null,
        rooms: raw.rooms,
      }
    }
  } catch {
    // Fallback to empty store
  }
  return createEmptyGroupStore()
}

async function persistStore(store: GroupChatStore): Promise<void> {
  try {
    await Browser.storage.local.set({ [STORAGE_KEY]: store })
    return
  } catch {
    // Progressively strip images from oldest rooms so text history always saves
    const rooms = store.rooms.map((room) => ({
      ...room,
      messages: room.messages.map((m) => ({ ...m })),
    }))
    for (let i = rooms.length - 1; i >= 0; i--) {
      let stripped = false
      for (const m of rooms[i].messages) {
        if (m.images?.length) {
          delete m.images
          stripped = true
        }
      }
      if (stripped) {
        try {
          await Browser.storage.local.set({ [STORAGE_KEY]: { activeRoomId: store.activeRoomId, rooms } })
          return
        } catch {
          // Keep stripping older rooms
        }
      }
    }
    throw new Error('Failed to persist group chat rooms to local storage.')
  }
}

export async function saveGroupRoom(room: GroupRoom, setActive = true): Promise<GroupChatStore> {
  const prepared = await compactRoomImages(room)
  return enqueueWrite(async () => {
    const current = await loadGroupChatStore()
    const next = upsertGroupRoom(current, prepared)
    const finalStore: GroupChatStore = {
      activeRoomId: setActive ? prepared.id : next.activeRoomId,
      rooms: next.rooms,
    }
    await persistStore(finalStore)
    return finalStore
  })
}

export async function setActiveGroupRoomId(roomId: string | null): Promise<GroupChatStore> {
  return enqueueWrite(async () => {
    const current = await loadGroupChatStore()
    const next: GroupChatStore = { ...current, activeRoomId: roomId }
    await persistStore(next)
    return next
  })
}

export async function removeGroupRoom(roomId: string): Promise<GroupChatStore> {
  return enqueueWrite(async () => {
    const current = await loadGroupChatStore()
    const next = deleteGroupRoom(current, roomId)
    await persistStore(next)
    return next
  })
}

export async function resetGroupChatStore(): Promise<GroupChatStore> {
  return enqueueWrite(async () => {
    const empty = createEmptyGroupStore()
    await persistStore(empty)
    return empty
  })
}
