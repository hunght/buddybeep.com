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
