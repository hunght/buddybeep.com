import type { ToolCallRecord } from './group-tools'

export type BotAvatarColor =
  | 'white'
  | 'emerald'
  | 'amber'
  | 'orange'
  | 'rose'
  | 'sky'
  | 'teal'
  | 'violet'
  | 'slate'
  | 'pink'

export type BotAvatarShape = 'circle' | 'cloud' | 'pill' | 'triangle' | 'squircle'
export type RoutineScheduleKind = 'interval_hours' | 'daily' | 'weekdays'

export interface BotRoutine {
  id: string
  title: string
  prompt: string
  enabled: boolean
  mode: 'auto' | 'remind'
  scheduleKind: RoutineScheduleKind
  intervalHours?: number
  hour?: number
  minute?: number
  lastRunAt?: string
  nextRunAt?: string
  missedRun?: boolean
  lastStatus?: 'ok' | 'error' | 'skipped_permission' | 'missed'
}

export interface BotLibraryItem {
  id: string
  title: string
  content: string
  createdAt: string
  sourceBotName?: string
}

export interface BotThreadMessage {
  id: string
  timestamp: string
  sender: 'user' | 'bot' | 'report'
  text: string
  images?: Array<{ src: string; alt?: string }>
  error?: string
  elapsedMs?: number | null
  sourceBotId?: string
  sourceBotName?: string
  sourceBotColor?: BotAvatarColor
  sourceBotShape?: BotAvatarShape
  routineTitle?: string
  toolCalls?: ToolCallRecord[]
}

export interface CustomBot {
  id: string
  name: string
  handle: string
  modelBotId: string
  color: BotAvatarColor
  shape: BotAvatarShape
  about: string
  pinned: boolean
  isPrimary: boolean
  createdAt: string
  updatedAt: string
  messages: BotThreadMessage[]
  routines: BotRoutine[]
  library: BotLibraryItem[]
}

export interface BotHubStore {
  activeBotId: string | null
  bots: CustomBot[]
  dailyAutoRuns: { date: string; count: number }
}

export const MAX_DAILY_AUTO_RUNS = 10
export const MAX_BOT_MESSAGES = 200
export const MAX_BOT_LIBRARY_ITEMS = 60
export const ROUTINE_ALARM_PREFIX = 'buddybeep-routine:'
const MISSED_THRESHOLD_MS = 20 * 60 * 1000

export const BOT_AVATAR_SHAPES: BotAvatarShape[] = ['circle', 'cloud', 'pill', 'triangle', 'squircle']

export const BOT_AVATAR_COLORS: Record<BotAvatarColor, { label: string; fill: string; eye: string; text: string }> = {
  white: { label: 'Pearl', fill: '#f3f4f6', eye: '#18181b', text: '#f4f4f5' },
  emerald: { label: 'Emerald', fill: '#22c55e', eye: '#0b1b12', text: '#4ade80' },
  amber: { label: 'Amber', fill: '#f59e0b', eye: '#1f1505', text: '#fbbf24' },
  orange: { label: 'Orange', fill: '#f97316', eye: '#221004', text: '#fb923c' },
  rose: { label: 'Coral', fill: '#fb7185', eye: '#230b10', text: '#fb7185' },
  sky: { label: 'Sky', fill: '#38bdf8', eye: '#081b26', text: '#38bdf8' },
  teal: { label: 'Mint', fill: '#2dd4bf', eye: '#071f1c', text: '#2dd4bf' },
  violet: { label: 'Violet', fill: '#a78bfa', eye: '#18102b', text: '#c4b5fd' },
  slate: { label: 'Slate', fill: '#71717a', eye: '#111113', text: '#a1a1aa' },
  pink: { label: 'Magenta', fill: '#ec4899', eye: '#260817', text: '#f472b6' },
}

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

// Roster previews are plain text, so drop the Markdown markers bots reply with.
export function toPlainPreview(text: string): string {
  return text
    .slice(0, 400)
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^\s*(?:#{1,6}|>|[-*+])\s+/gm, '')
    .replace(/\*\*|`+/g, '')
    .replace(/(^|\s)\*(\S[^*\n]*)\*/g, '$1$2')
    .replace(/\s+/g, ' ')
    .trim()
}

export function toBotHandle(name: string): string {
  return name.replace(/[^a-zA-Z0-9]+/g, '').trim() || 'Bot'
}

export function routineAlarmName(botId: string, routineId: string): string {
  return `${ROUTINE_ALARM_PREFIX}${botId}::${routineId}`
}

export function parseRoutineAlarmName(alarmName: string): { botId: string; routineId: string } | null {
  if (!alarmName.startsWith(ROUTINE_ALARM_PREFIX)) return null
  const rest = alarmName.slice(ROUTINE_ALARM_PREFIX.length)
  const idx = rest.indexOf('::')
  if (idx <= 0 || idx >= rest.length - 2) return null
  return {
    botId: rest.slice(0, idx),
    routineId: rest.slice(idx + 2),
  }
}

function formatHourMinute(hour = 8, minute = 0): string {
  const period = hour >= 12 ? 'PM' : 'AM'
  const h12 = hour % 12 === 0 ? 12 : hour % 12
  const m = String(minute).padStart(2, '0')
  return minute === 0 ? `${h12} ${period}` : `${h12}:${m} ${period}`
}

export function formatRoutineSchedule(routine: BotRoutine): string {
  if (!routine.enabled) return 'Paused'
  if (routine.scheduleKind === 'weekdays') {
    const hrs = routine.intervalHours ?? 3
    return `Every ${hrs} hour${hrs === 1 ? '' : 's'} on weekdays`
  }
  if (routine.scheduleKind === 'daily') {
    return `Daily at ${formatHourMinute(routine.hour ?? 8, routine.minute ?? 0)}`
  }
  const hrs = routine.intervalHours ?? 3
  return `Every ${hrs} hour${hrs === 1 ? '' : 's'}`
}

export function computeNextRoutineRunAt(routine: BotRoutine, fromMs = Date.now()): number {
  if (routine.scheduleKind === 'daily') {
    const next = new Date(fromMs)
    next.setHours(routine.hour ?? 8, routine.minute ?? 0, 0, 0)
    if (next.getTime() <= fromMs + 1000) {
      next.setDate(next.getDate() + 1)
    }
    return next.getTime()
  }
  const hours = Math.max(1, Math.min(24, routine.intervalHours ?? 3))
  let nextMs = fromMs + hours * 60 * 60 * 1000
  if (routine.scheduleKind === 'weekdays') {
    const candidate = new Date(nextMs)
    while (candidate.getDay() === 0 || candidate.getDay() === 6) {
      candidate.setDate(candidate.getDate() + 1)
      candidate.setHours(9, 0, 0, 0)
    }
    nextMs = candidate.getTime()
  }
  return nextMs
}

export function canConsumeAutoRun(store: BotHubStore, dateKey = getLocalDateKey()): boolean {
  if (store.dailyAutoRuns.date !== dateKey) return true
  return store.dailyAutoRuns.count < MAX_DAILY_AUTO_RUNS
}

export function consumeAutoRun(store: BotHubStore, dateKey = getLocalDateKey()): BotHubStore {
  const count = store.dailyAutoRuns.date === dateKey ? store.dailyAutoRuns.count + 1 : 1
  return {
    ...store,
    dailyAutoRuns: { date: dateKey, count },
  }
}

export function markMissedRoutines(store: BotHubStore, nowMs = Date.now()): { store: BotHubStore; changed: boolean } {
  let changed = false
  const bots = store.bots.map((bot) => {
    let botChanged = false
    const routines = bot.routines.map((r) => {
      if (!r.enabled || !r.nextRunAt) return r
      const dueMs = Date.parse(r.nextRunAt)
      if (!Number.isFinite(dueMs) || nowMs - dueMs <= MISSED_THRESHOLD_MS) return r
      botChanged = true
      changed = true
      return {
        ...r,
        missedRun: true,
        lastStatus: 'missed' as const,
        nextRunAt: new Date(computeNextRoutineRunAt(r, nowMs)).toISOString(),
      }
    })
    return botChanged ? { ...bot, routines } : bot
  })
  return { store: changed ? { ...store, bots } : store, changed }
}

export function createDefaultBotHubStore(now = new Date().toISOString()): BotHubStore {
  const bots: CustomBot[] = [
    {
      id: 'bot-chief',
      name: 'Buddy Chief',
      handle: 'BuddyChief',
      modelBotId: 'gemini',
      color: 'white',
      shape: 'circle',
      about:
        'Your primary bot. Takes any task and routes it to the right specialist bot. When you want a different primary bot, lists your bots with a one-line reason each and confirms with set_primary_bot.',
      pinned: true,
      isPrimary: true,
      createdAt: now,
      updatedAt: now,
      messages: [
        {
          id: 'welcome-chief',
          timestamp: now,
          sender: 'report',
          sourceBotId: 'bot-researcher',
          sourceBotName: 'Idea Researcher',
          sourceBotColor: 'amber',
          sourceBotShape: 'circle',
          text: 'Your specialist team is ready. Ask me anything directly, or type `@` to delegate straight to **Idea Researcher**, **Code Architect**, or **Launch Marketer** — each backed by its own AI model.',
        },
      ],
      routines: [
        {
          id: 'rt-progress',
          title: 'Research bots progress check',
          prompt: 'Summarize recent progress across our active research topics and suggest the single highest-leverage next step.',
          enabled: false,
          mode: 'auto',
          scheduleKind: 'weekdays',
          intervalHours: 3,
        },
        {
          id: 'rt-standup',
          title: 'Daily 8 AM bot standup',
          prompt: 'Give a crisp 3-bullet morning standup: top priority today, open risk, and one quick win.',
          enabled: false,
          mode: 'auto',
          scheduleKind: 'daily',
          hour: 8,
          minute: 0,
        },
      ],
      library: [],
    },
    {
      id: 'bot-researcher',
      name: 'Idea Researcher',
      handle: 'IdeaResearcher',
      modelBotId: 'grok',
      color: 'amber',
      shape: 'circle',
      about: 'Deep researcher focused on trending markets, Reddit pain points, competitor teardown, and crisp ranked shortlists.',
      pinned: true,
      isPrimary: false,
      createdAt: now,
      updatedAt: now,
      messages: [],
      routines: [],
      library: [],
    },
    {
      id: 'bot-architect',
      name: 'Code Architect',
      handle: 'CodeArchitect',
      modelBotId: 'claudeWeb',
      color: 'emerald',
      shape: 'pill',
      about: 'Systems engineer specializing in architecture reviews, TypeScript debugging, security audits, and minimal clean diffs.',
      pinned: true,
      isPrimary: false,
      createdAt: now,
      updatedAt: now,
      messages: [],
      routines: [],
      library: [],
    },
    {
      id: 'bot-marketer',
      name: 'Launch Marketer',
      handle: 'LaunchMarketer',
      modelBotId: 'chatgptWeb',
      color: 'sky',
      shape: 'triangle',
      about: 'Product marketer crafting punchy headlines, launch posts, store listing copy, and clear user-facing messaging.',
      pinned: false,
      isPrimary: false,
      createdAt: now,
      updatedAt: now,
      messages: [],
      routines: [],
      library: [],
    },
  ]

  return {
    activeBotId: 'bot-chief',
    bots,
    dailyAutoRuns: { date: getLocalDateKey(), count: 0 },
  }
}

export function parseBotMention(
  input: string,
  bots: CustomBot[],
): { targetBot: CustomBot | null; taskText: string } {
  const trimmed = input.trim()
  if (!trimmed.startsWith('@')) {
    return { targetBot: null, taskText: trimmed }
  }
  const sorted = [...bots].sort((a, b) => b.name.length - a.name.length)
  const lower = trimmed.toLowerCase()
  for (const bot of sorted) {
    for (const candidate of [`@${bot.name.toLowerCase()}`, `@${bot.handle.toLowerCase()}`]) {
      if (lower === candidate || lower.startsWith(`${candidate} `) || lower.startsWith(`${candidate}:`) || lower.startsWith(`${candidate}\n`)) {
        const rest = trimmed.slice(candidate.length).replace(/^[\s:,-]+/, '').trim()
        return { targetBot: bot, taskText: rest || trimmed }
      }
    }
  }
  return { targetBot: null, taskText: trimmed }
}

export function buildBotPrompt({
  bot,
  allBots,
  isFirstTurnInTab,
  userPrompt,
  remainingHops,
}: {
  bot: CustomBot
  allBots: CustomBot[]
  isFirstTurnInTab: boolean
  userPrompt: string
  remainingHops: number
}): string {
  const sections: string[] = []
  const others = allBots.filter((b) => b.id !== bot.id)

  if (isFirstTurnInTab) {
    const lines = [
      `You are "${bot.name}"${bot.isPrimary ? ' (the user’s Primary Bot / Chief of Staff)' : ''} inside BuddyBeep.`,
    ]
    if (bot.about.trim()) lines.push(`About you: ${bot.about.trim()}`)
    if (others.length) {
      lines.push(
        `Other bots on this team:\n${others.map((o) => `- ${o.name}: ${o.about.trim().slice(0, 120) || 'Specialist bot'}`).join('\n')}`,
      )
    }
    sections.push(lines.join('\n'))
  }

  if (remainingHops > 0 && others.length > 0) {
    sections.push(
      [
        `Optional team tools (${remainingHops} hop${remainingHops === 1 ? '' : 's'} left):`,
        `- delegate_to_bot(name, task): Delegate a focused task to another bot and get their result back.`,
        `- set_primary_bot(name): Switch the starred Primary Bot after user request.`,
        `- save_to_library(title, content): Save an important report or artifact to this bot's Library.`,
        `To invoke one tool, emit ONE block: <buddy_tool>{"tool":"delegate_to_bot","args":{"name":"...","task":"..."}}</buddy_tool>`,
        `Otherwise answer normally without <buddy_tool>.`,
      ].join('\n'),
    )
  } else if (remainingHops <= 0) {
    sections.push('Do NOT emit <buddy_tool>. Give your concise final answer directly.')
  }

  sections.push(userPrompt.trim())
  return sections.join('\n\n')
}

export function setPrimaryBot(store: BotHubStore, botId: string): BotHubStore {
  if (!store.bots.some((b) => b.id === botId)) return store
  return {
    ...store,
    bots: store.bots.map((b) => ({
      ...b,
      isPrimary: b.id === botId,
      pinned: b.id === botId ? true : b.pinned,
    })),
  }
}

export function upsertBot(store: BotHubStore, bot: CustomBot): BotHubStore {
  const exists = store.bots.some((b) => b.id === bot.id)
  const bots = exists
    ? store.bots.map((b) => (b.id === bot.id ? bot : b))
    : [...store.bots, bot]
  return { ...store, bots }
}

export function deleteBot(store: BotHubStore, botId: string): BotHubStore {
  const remaining = store.bots.filter((b) => b.id !== botId)
  if (!remaining.length) return createDefaultBotHubStore()
  const hadPrimary = store.bots.find((b) => b.id === botId)?.isPrimary
  const bots = hadPrimary
    ? remaining.map((b, idx) => (idx === 0 ? { ...b, isPrimary: true, pinned: true } : b))
    : remaining
  const activeBotId = store.activeBotId === botId ? bots[0].id : store.activeBotId
  return { ...store, activeBotId, bots }
}

export function appendBotMessage(store: BotHubStore, botId: string, msg: BotThreadMessage): BotHubStore {
  return {
    ...store,
    bots: store.bots.map((b) => {
      if (b.id !== botId) return b
      return {
        ...b,
        updatedAt: msg.timestamp,
        messages: [...b.messages, msg].slice(-MAX_BOT_MESSAGES),
      }
    }),
  }
}

export function upsertBotLibraryItem(store: BotHubStore, botId: string, item: BotLibraryItem): BotHubStore {
  return {
    ...store,
    bots: store.bots.map((b) => {
      if (b.id !== botId) return b
      const rest = b.library.filter((i) => i.id !== item.id)
      return { ...b, library: [item, ...rest].slice(0, MAX_BOT_LIBRARY_ITEMS) }
    }),
  }
}

export function deleteBotLibraryItem(store: BotHubStore, botId: string, itemId: string): BotHubStore {
  return {
    ...store,
    bots: store.bots.map((b) =>
      b.id === botId ? { ...b, library: b.library.filter((i) => i.id !== itemId) } : b,
    ),
  }
}

export function toggleBotRoutine(
  store: BotHubStore,
  botId: string,
  routineId: string,
  enabled: boolean,
  nowMs = Date.now(),
): BotHubStore {
  return {
    ...store,
    bots: store.bots.map((b) => {
      if (b.id !== botId) return b
      return {
        ...b,
        routines: b.routines.map((r) => {
          if (r.id !== routineId) return r
          return {
            ...r,
            enabled,
            missedRun: enabled ? r.missedRun : false,
            nextRunAt: enabled ? new Date(computeNextRoutineRunAt(r, nowMs)).toISOString() : undefined,
          }
        }),
      }
    }),
  }
}

export function upsertBotRoutine(
  store: BotHubStore,
  botId: string,
  routine: BotRoutine,
  nowMs = Date.now(),
): BotHubStore {
  const prepared: BotRoutine = {
    ...routine,
    nextRunAt: routine.enabled ? routine.nextRunAt ?? new Date(computeNextRoutineRunAt(routine, nowMs)).toISOString() : undefined,
  }
  return {
    ...store,
    bots: store.bots.map((b) => {
      if (b.id !== botId) return b
      const exists = b.routines.some((r) => r.id === prepared.id)
      const routines = exists
        ? b.routines.map((r) => (r.id === prepared.id ? prepared : r))
        : [...b.routines, prepared]
      return { ...b, routines }
    }),
  }
}

export function deleteBotRoutine(store: BotHubStore, botId: string, routineId: string): BotHubStore {
  return {
    ...store,
    bots: store.bots.map((b) =>
      b.id === botId ? { ...b, routines: b.routines.filter((r) => r.id !== routineId) } : b,
    ),
  }
}

export function filterBots(bots: CustomBot[], query: string): CustomBot[] {
  const q = query.trim().toLowerCase()
  if (!q) return bots
  return bots.filter(
    (b) =>
      b.name.toLowerCase().includes(q) ||
      b.handle.toLowerCase().includes(q) ||
      b.about.toLowerCase().includes(q) ||
      b.messages.some((m) => m.text.toLowerCase().includes(q)),
  )
}

export function formatBotThreadAsMarkdown(bot: CustomBot, modelNames: Record<string, string>): string {
  const lines = [
    '---',
    `title: ${JSON.stringify(bot.name)}`,
    `model: ${JSON.stringify(modelNames[bot.modelBotId] ?? bot.modelBotId)}`,
    `primary: ${bot.isPrimary}`,
    `updated_at: ${bot.updatedAt}`,
    'source: buddybeep',
    '---',
    '',
    `# ${bot.name}`,
    '',
    bot.about ? `> ${bot.about.trim()}\n` : '',
    '---',
    '',
  ]
  for (const m of bot.messages) {
    if (m.sender === 'user') {
      lines.push(`## You`, '', m.text.trim(), '')
    } else if (m.sender === 'report') {
      lines.push(`## Report · ${m.sourceBotName ?? 'Bot'}`, '', m.text.trim(), '')
    } else {
      lines.push(`## ${bot.name}`, '', m.error ? `> Error: ${m.error}` : m.text.trim(), '')
    }
    lines.push('---', '')
  }
  return lines.join('\n')
}
