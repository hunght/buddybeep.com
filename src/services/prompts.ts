import Browser from 'webextension-polyfill'
import { BotId } from '~app/bots'

export interface Prompt {
  agentId: string
  botId: BotId
  name: string
  prompt: string
}

export async function loadLocalPrompts(): Promise<Prompt[]> {
  const { prompts: value } = await Browser.storage.local.get('prompts')
  return (Array.isArray(value) ? value : []) as Prompt[]
}

export async function saveLocalPrompt(prompt: Prompt): Promise<Prompt[]> {
  const existing = await loadLocalPrompts()
  const next = [...existing.filter((item) => item.agentId !== prompt.agentId), prompt]
  await Browser.storage.local.set({ prompts: next })
  return next
}

export async function updateLocalPrompt(
  agentId: string,
  updates: { name: string; prompt: string },
): Promise<Prompt[]> {
  const existing = await loadLocalPrompts()
  const next = existing.map((item) => (item.agentId === agentId ? { ...item, ...updates } : item))
  await Browser.storage.local.set({ prompts: next })
  return next
}

export async function removeLocalPrompt(agentId: string): Promise<Prompt[]> {
  const existing = await loadLocalPrompts()
  const next = existing.filter((item) => item.agentId !== agentId)
  await Browser.storage.local.set({ prompts: next })
  return next
}

const FAVORITES_KEY = 'favoritePromptIds'

export async function loadFavoritePromptIds(): Promise<string[]> {
  try {
    const data = await Browser.storage.local.get(FAVORITES_KEY)
    const value = data[FAVORITES_KEY]
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : []
  } catch {
    return []
  }
}

export async function toggleFavoritePromptId(id: string): Promise<string[]> {
  const current = await loadFavoritePromptIds()
  const next = current.includes(id) ? current.filter((item) => item !== id) : [id, ...current]
  await Browser.storage.local.set({ [FAVORITES_KEY]: next })
  return next
}

export async function exportLocalDataJson(): Promise<string> {
  const [syncData, localData] = await Promise.all([
    Browser.storage.sync.get(null).catch(() => ({})),
    Browser.storage.local.get(null).catch(() => ({})),
  ])
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      source: 'buddybeep',
      sync: syncData,
      local: localData,
    },
    null,
    2,
  )
}

export async function wipeAllLocalData(): Promise<void> {
  await Promise.all([
    Browser.storage.local.clear?.().catch(() => {}),
    Browser.storage.sync.clear?.().catch(() => {}),
  ])
  try {
    localStorage.clear()
  } catch {
    // Ignore when localStorage is unavailable
  }
}
