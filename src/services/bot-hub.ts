import Browser from 'webextension-polyfill'
import {
  BotHubStore,
  computeNextRoutineRunAt,
  createDefaultBotHubStore,
  ROUTINE_ALARM_PREFIX,
  routineAlarmName,
} from '~utils/bot-hub-engine'

export const BOT_HUB_STORAGE_KEY = 'buddybeep_bot_hub_v1'

let writeQueue: Promise<unknown> = Promise.resolve()

function enqueueWrite<T>(fn: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(fn, fn)
  writeQueue = next.then(
    () => undefined,
    () => undefined,
  )
  return next
}

export async function syncRoutineAlarms(store: BotHubStore): Promise<void> {
  const alarmsApi = typeof chrome !== 'undefined' ? chrome.alarms : undefined
  if (!alarmsApi?.getAll || !alarmsApi?.create || !alarmsApi?.clear) return
  try {
    const existing = await alarmsApi.getAll()
    const desired = new Map<string, number>()
    for (const bot of store.bots) {
      for (const r of bot.routines) {
        if (!r.enabled) continue
        const when = r.nextRunAt ? Date.parse(r.nextRunAt) : computeNextRoutineRunAt(r)
        if (Number.isFinite(when)) {
          desired.set(routineAlarmName(bot.id, r.id), Math.max(Date.now() + 5000, when))
        }
      }
    }
    for (const alarm of existing) {
      if (alarm.name.startsWith(ROUTINE_ALARM_PREFIX) && !desired.has(alarm.name)) {
        await alarmsApi.clear(alarm.name)
      }
    }
    for (const [name, when] of desired.entries()) {
      await alarmsApi.create(name, { when })
    }
  } catch {
    // Ignore alarm scheduling failures in non-extension contexts
  }
}

export async function loadBotHubStore(): Promise<BotHubStore> {
  try {
    const result = await Browser.storage.local.get(BOT_HUB_STORAGE_KEY)
    const raw = result[BOT_HUB_STORAGE_KEY] as Partial<BotHubStore> | undefined
    if (raw && typeof raw === 'object' && Array.isArray(raw.bots) && raw.bots.length > 0) {
      return {
        activeBotId: typeof raw.activeBotId === 'string' ? raw.activeBotId : raw.bots[0].id,
        bots: raw.bots,
        dailyAutoRuns:
          raw.dailyAutoRuns && typeof raw.dailyAutoRuns.date === 'string'
            ? raw.dailyAutoRuns
            : { date: new Date().toISOString().slice(0, 10), count: 0 },
      }
    }
  } catch {
    // Fallback to starter store
  }
  const seeded = createDefaultBotHubStore()
  await saveBotHubStore(seeded).catch(() => {})
  return seeded
}

export async function saveBotHubStore(store: BotHubStore): Promise<void> {
  await Browser.storage.local.set({ [BOT_HUB_STORAGE_KEY]: store })
  void syncRoutineAlarms(store)
}

export async function mutateBotHubStore(updater: (current: BotHubStore) => BotHubStore): Promise<BotHubStore> {
  return enqueueWrite(async () => {
    const current = await loadBotHubStore()
    const next = updater(current)
    await saveBotHubStore(next)
    return next
  })
}
