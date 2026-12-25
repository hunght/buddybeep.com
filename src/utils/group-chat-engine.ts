import type { RoomNote, ToolCallRecord } from './group-tools'

export type GroupBotCount = 2 | 3 | 4
export type GroupViewMode = 'thread' | 'grid'
export type GroupExecutionMode = 'parallel' | 'relay'
export type GroupRolePresetId = 'none' | 'researcher' | 'architect' | 'coder' | 'writer' | 'critic' | 'lead'
export type GroupTriggerMode = 'turn' | 'discuss' | 'handoff'

export interface GroupRolePreset {
  id: GroupRolePresetId
  label: string
  instruction: string
}

export interface GroupParticipant {
  id: string
  botId: string
  handle: string
  label: string
  role: GroupRolePresetId
  customRole?: string
}

export interface GroupMessageImage {
  src: string
  alt?: string
}

export interface GroupMessage {
  id: string
  timestamp: string
  sender: 'user' | 'bot'
  participantId?: string
  botId?: string
  handle?: string
  label?: string
  role?: GroupRolePresetId
  text: string
  images?: GroupMessageImage[]
  error?: string
  targetParticipantIds?: string[]
  replyToMessageId?: string
  elapsedMs?: number | null
  toolCalls?: ToolCallRecord[]
}

export interface GroupRoom {
  id: string
  title: string
  createdAt: string
  updatedAt: string
  viewMode: GroupViewMode
  executionMode: GroupExecutionMode
  sharedContext: boolean
  toolsEnabled?: boolean
  hopBudget?: number
  notes?: RoomNote[]
  participants: GroupParticipant[]
  messages: GroupMessage[]
}

export interface GroupChatStore {
  activeRoomId: string | null
  rooms: GroupRoom[]
}

export interface GroupRoomTemplate {
  id: 'pair-2' | 'team-3' | 'allhands-4' | 'squad-3'
  label: string
  tagline: string
  count: GroupBotCount
  executionMode: GroupExecutionMode
  roles: GroupRolePresetId[]
  toolsEnabled?: boolean
  hopBudget?: number
}

export interface GroupStarterPrompt {
  id: string
  title: string
  prompt: string
}

export const MAX_GROUP_ROOMS = 50
export const MAX_MESSAGES_PER_ROOM = 200
export const MAX_DELTA_CONTEXT_CHARS = 8000
export const MAX_GROUP_IMAGE_SRC_CHARS = 4_000_000
const MAX_ROOM_TITLE_CHARS = 52
const MAX_MESSAGE_TEXT_CHARS = 16000

export const GROUP_ROLE_PRESETS: GroupRolePreset[] = [
  { id: 'none', label: 'No role', instruction: '' },
  {
    id: 'researcher',
    label: 'Researcher',
    instruction: 'Focus on facts, evidence, trade-offs, and key unknowns. Keep notes structured and crisp.',
  },
  {
    id: 'architect',
    label: 'Architect',
    instruction: 'Think in systems, boundaries, interfaces, and long-term trade-offs. Recommend a clear design.',
  },
  {
    id: 'coder',
    label: 'Coder',
    instruction: 'Deliver clean, pragmatic, copy-pasteable implementation details and flag concrete edge cases.',
  },
  {
    id: 'writer',
    label: 'Writer',
    instruction: 'Craft clear, engaging, tight prose tailored to the audience. Cut fluff.',
  },
  {
    id: 'critic',
    label: 'Critic',
    instruction: 'Stress-test assumptions, spot blind spots or risks, and propose sharp, actionable fixes.',
  },
  {
    id: 'lead',
    label: 'Lead',
    instruction: 'Synthesize everyone’s input, resolve conflicts, and output one crisp prioritized decision or next step.',
  },
]

export function getRolePreset(role: GroupRolePresetId): GroupRolePreset {
  return GROUP_ROLE_PRESETS.find((r) => r.id === role) ?? GROUP_ROLE_PRESETS[0]
}

export const GROUP_ROOM_TEMPLATES: GroupRoomTemplate[] = [
  {
    id: 'pair-2',
    label: '2-Bot Pair',
    tagline: 'Fast back-and-forth with two models',
    count: 2,
    executionMode: 'parallel',
    roles: ['none', 'none'],
  },
  {
    id: 'team-3',
    label: '3-Bot Team',
    tagline: 'Researcher → Writer → Critic relay',
    count: 3,
    executionMode: 'relay',
    roles: ['researcher', 'writer', 'critic'],
  },
  {
    id: 'allhands-4',
    label: '4-Bot All-Hands',
    tagline: 'All 4 models answer at the same time',
    count: 4,
    executionMode: 'parallel',
    roles: ['none', 'none', 'none', 'none'],
  },
  {
    id: 'squad-3',
    label: 'Agent Squad (Tools)',
    tagline: '3 bots with Tools & shared Scratchpad ON',
    count: 3,
    executionMode: 'parallel',
    roles: ['researcher', 'coder', 'critic'],
    toolsEnabled: true,
    hopBudget: 3,
  },
]

export const GROUP_STARTER_PROMPTS: GroupStarterPrompt[] = [
  {
    id: 'starter-product',
    title: 'Product brainstorm',
    prompt: 'Pitch one high-impact feature for a developer browser extension, outline the MVP, and list the top 2 risks.',
  },
  {
    id: 'starter-arch',
    title: 'Architecture + critique',
    prompt: 'Should a solo founder build an MVP as a modular monolith or serverless functions? Give a concrete recommendation.',
  },
  {
    id: 'starter-launch',
    title: 'Launch copy + review',
    prompt: 'Draft a punchy 2-sentence Product Hunt tagline and a 3-bullet launch summary for a local-first AI tool.',
  },
  {
    id: 'starter-brief',
    title: '4-angle research brief',
    prompt: 'Explain the biggest practical shifts in AI coding workflows this year from speed, quality, privacy, and cost angles.',
  },
]

export function createEmptyGroupStore(): GroupChatStore {
  return {
    activeRoomId: null,
    rooms: [],
  }
}

function sanitizeHandleBase(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9]+/g, '').trim()
  return cleaned || 'Bot'
}

export function assignUniqueHandles(
  participants: GroupParticipant[],
  botNames: Record<string, string>,
): GroupParticipant[] {
  const used = new Map<string, number>()
  return participants.map((p) => {
    const providerName = botNames[p.botId] ?? p.botId
    const rolePreset = getRolePreset(p.role)
    const preferredBase = p.role !== 'none' ? sanitizeHandleBase(rolePreset.label) : sanitizeHandleBase(providerName)
    const key = preferredBase.toLowerCase()
    const count = (used.get(key) ?? 0) + 1
    used.set(key, count)
    const handle = count === 1 ? preferredBase : `${preferredBase}${count}`
    const label = p.role !== 'none' ? `${providerName} · ${rolePreset.label}` : providerName
    return {
      ...p,
      handle,
      label: count === 1 ? label : `${label} ${count}`,
    }
  })
}

const PREFERRED_PROVIDER_ORDER = ['gemini', 'chatgptWeb', 'claudeWeb', 'grok']

export function pickProviderForSlot(
  enabledBotIds: string[],
  existingBotIds: string[],
): string {
  const pool = enabledBotIds.length ? enabledBotIds : PREFERRED_PROVIDER_ORDER
  const ordered = [
    ...PREFERRED_PROVIDER_ORDER.filter((id) => pool.includes(id)),
    ...pool.filter((id) => !PREFERRED_PROVIDER_ORDER.includes(id)),
  ]
  const unused = ordered.find((id) => !existingBotIds.includes(id))
  if (unused) return unused
  return ordered[existingBotIds.length % ordered.length]
}

export function createGroupRoom({
  id,
  count,
  templateId,
  enabledBotIds,
  botNames,
  now = new Date().toISOString(),
  title = 'New Room',
}: {
  id: string
  count?: GroupBotCount
  templateId?: GroupRoomTemplate['id']
  enabledBotIds: string[]
  botNames: Record<string, string>
  now?: string
  title?: string
}): GroupRoom {
  const template = templateId ? GROUP_ROOM_TEMPLATES.find((t) => t.id === templateId) : undefined
  const targetCount: GroupBotCount = template?.count ?? count ?? 2
  const executionMode: GroupExecutionMode = template?.executionMode ?? 'parallel'
  const chosenBotIds: string[] = []
  const rawParticipants: GroupParticipant[] = []

  for (let i = 0; i < targetCount; i++) {
    const botId = pickProviderForSlot(enabledBotIds, chosenBotIds)
    chosenBotIds.push(botId)
    const role: GroupRolePresetId = template?.roles[i] ?? 'none'
    rawParticipants.push({
      id: `${id}-p${i + 1}`,
      botId,
      handle: botNames[botId] ?? botId,
      label: botNames[botId] ?? botId,
      role,
    })
  }

  return {
    id,
    title,
    createdAt: now,
    updatedAt: now,
    viewMode: 'thread',
    executionMode,
    sharedContext: true,
    toolsEnabled: template?.toolsEnabled ?? false,
    hopBudget: template?.hopBudget ?? 3,
    notes: [],
    participants: assignUniqueHandles(rawParticipants, botNames),
    messages: [],
  }
}

export function resizeGroupRoom(
  room: GroupRoom,
  targetCount: GroupBotCount,
  enabledBotIds: string[],
  botNames: Record<string, string>,
  now = new Date().toISOString(),
): GroupRoom {
  let nextParticipants: GroupParticipant[]
  if (targetCount < room.participants.length) {
    nextParticipants = room.participants.slice(0, targetCount)
  } else if (targetCount > room.participants.length) {
    nextParticipants = [...room.participants]
    const existingBotIds = nextParticipants.map((p) => p.botId)
    let suffix = nextParticipants.length + 1
    const usedIds = new Set(nextParticipants.map((p) => p.id))
    while (nextParticipants.length < targetCount) {
      let pid = `${room.id}-p${suffix}`
      while (usedIds.has(pid)) {
        suffix += 1
        pid = `${room.id}-p${suffix}`
      }
      usedIds.add(pid)
      const botId = pickProviderForSlot(enabledBotIds, existingBotIds)
      existingBotIds.push(botId)
      nextParticipants.push({
        id: pid,
        botId,
        handle: botNames[botId] ?? botId,
        label: botNames[botId] ?? botId,
        role: 'none',
      })
      suffix += 1
    }
  } else {
    return room
  }

  return {
    ...room,
    updatedAt: now,
    participants: assignUniqueHandles(nextParticipants, botNames),
  }
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function parseMentionTargets(
  input: string,
  participants: GroupParticipant[],
): { targetIds: string[]; isBroadcast: boolean } {
  const matched: string[] = []
  for (const p of participants) {
    const pattern = new RegExp(`(^|[^\\w@])@${escapeRegExp(p.handle)}\\b`, 'i')
    if (pattern.test(input)) {
      matched.push(p.id)
    }
  }
  if (matched.length > 0) {
    return { targetIds: matched, isBroadcast: false }
  }
  return { targetIds: participants.map((p) => p.id), isBroadcast: true }
}

function formatTranscriptLine(msg: GroupMessage, participantMap: Map<string, GroupParticipant>): string {
  if (msg.sender === 'user') {
    return `[User]: ${msg.text.trim()}`
  }
  const p = msg.participantId ? participantMap.get(msg.participantId) : undefined
  const who = msg.handle ?? p?.handle ?? msg.label ?? msg.botId ?? 'Assistant'
  const body = msg.text.trim() || (msg.error ? `(error: ${msg.error})` : '')
  return `[@${who}]: ${body}`
}

function truncateDeltaLines(lines: string[], maxChars: number): string {
  if (!lines.length) return ''
  const kept: string[] = []
  let total = 0
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i]
    const added = line.length + (kept.length ? 2 : 0)
    if (kept.length > 0 && total + added > maxChars) break
    kept.unshift(line.length > maxChars ? line.slice(-maxChars) : line)
    total += Math.min(line.length, maxChars) + (kept.length > 1 ? 2 : 0)
  }
  return kept.join('\n\n')
}

export function buildParticipantPrompt({
  participant,
  allParticipants,
  messages,
  userPrompt,
  sharedContext,
  isFirstTurnInTab,
  replyToMessage,
  triggerMode = 'turn',
  toolsInstruction,
}: {
  participant: GroupParticipant
  allParticipants: GroupParticipant[]
  messages: GroupMessage[]
  userPrompt: string
  sharedContext: boolean
  isFirstTurnInTab: boolean
  replyToMessage?: GroupMessage
  triggerMode?: GroupTriggerMode
  toolsInstruction?: string
}): string {
  const sections: string[] = []
  const rolePreset = getRolePreset(participant.role)
  const roleNote = participant.customRole?.trim() || rolePreset.instruction
  const teammates = allParticipants
    .filter((p) => p.id !== participant.id)
    .map((p) => `@${p.handle}${p.role !== 'none' ? ` (${getRolePreset(p.role).label})` : ''}`)

  if (isFirstTurnInTab && (sharedContext || roleNote)) {
    const introLines = [
      `You are @${participant.handle} in a shared BuddyBeep Group Chat room${teammates.length ? ` with ${teammates.join(', ')}` : ''}.`,
    ]
    if (roleNote) introLines.push(`Your role: ${roleNote}`)
    introLines.push('Keep your answer concise, direct, and easy to scan inside a group chat.')
    sections.push(introLines.join('\n'))
  }

  if (sharedContext && messages.length > 0) {
    let lastSelfIdx = -1
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].sender === 'bot' && messages[i].participantId === participant.id && !messages[i].error) {
        lastSelfIdx = i
        break
      }
    }
    const deltaMessages = isFirstTurnInTab ? messages : messages.slice(lastSelfIdx + 1)
    const relevant = deltaMessages.filter((m) => {
      if (m.sender === 'bot' && m.participantId === participant.id && !isFirstTurnInTab) return false
      if (m.sender === 'bot' && !m.text.trim() && !m.error) return false
      if (m.sender === 'user' && !m.text.trim()) return false
      return true
    })
    if (relevant.length > 0) {
      const pMap = new Map(allParticipants.map((p) => [p.id, p]))
      const formatted = relevant.map((m) => formatTranscriptLine(m, pMap))
      const capped = truncateDeltaLines(formatted, MAX_DELTA_CONTEXT_CHARS)
      if (capped) {
        sections.push(`Recent room messages since your last turn:\n${capped}`)
      }
    }
  }

  if (replyToMessage && replyToMessage.text.trim()) {
    const author =
      replyToMessage.sender === 'user' ? 'User' : `@${replyToMessage.handle ?? replyToMessage.label ?? 'Bot'}`
    sections.push(`Replying specifically to ${author}:\n"""\n${replyToMessage.text.trim().slice(0, 2000)}\n"""`)
  }

  if (toolsInstruction?.trim()) {
    sections.push(toolsInstruction.trim())
  }

  if (triggerMode === 'discuss') {
    sections.push(
      `Discussion round: Respond directly to what the other participants just said above. Agree, challenge, refine, or synthesize concisely.`,
    )
  } else if (triggerMode === 'handoff') {
    sections.push(
      userPrompt.trim() ||
        `This message was handed off to you. Build on, critique, or complete the work concisely.`,
    )
  } else if (userPrompt.trim()) {
    sections.push(userPrompt.trim())
  }

  return sections.join('\n\n')
}

export function deriveRoomTitle(prompt: string): string {
  const cleaned = prompt.replace(/\s+/g, ' ').trim()
  if (!cleaned) return 'New Room'
  return cleaned.length <= MAX_ROOM_TITLE_CHARS
    ? cleaned
    : `${cleaned.slice(0, MAX_ROOM_TITLE_CHARS - 1).trimEnd()}…`
}

function trimImage(img?: GroupMessageImage): GroupMessageImage | undefined {
  if (!img || typeof img.src !== 'string' || img.src.length > MAX_GROUP_IMAGE_SRC_CHARS) return undefined
  return { src: img.src, ...(img.alt ? { alt: img.alt } : {}) }
}

function trimMessages(messages: GroupMessage[]): GroupMessage[] {
  return messages.slice(-MAX_MESSAGES_PER_ROOM).map((m) => {
    const keptImages = m.images
      ?.map((img) => trimImage(img))
      .filter((img): img is GroupMessageImage => Boolean(img))
      .slice(0, 4)
    return {
      ...m,
      text: (m.text ?? '').slice(0, MAX_MESSAGE_TEXT_CHARS),
      ...(m.error ? { error: m.error.slice(0, 1000) } : {}),
      ...(keptImages?.length ? { images: keptImages } : { images: undefined }),
    }
  })
}

export function upsertGroupRoom(store: GroupChatStore, room: GroupRoom): GroupChatStore {
  const sanitized: GroupRoom = {
    ...room,
    title: room.title.trim().slice(0, MAX_ROOM_TITLE_CHARS) || 'New Room',
    messages: trimMessages(room.messages),
  }
  const rest = store.rooms.filter((r) => r.id !== sanitized.id)
  const rooms = [sanitized, ...rest]
    .sort((a, b) => (b.updatedAt > a.updatedAt ? 1 : b.updatedAt < a.updatedAt ? -1 : 0))
    .slice(0, MAX_GROUP_ROOMS)
  return {
    activeRoomId: store.activeRoomId,
    rooms,
  }
}

export function deleteGroupRoom(store: GroupChatStore, roomId: string): GroupChatStore {
  const rooms = store.rooms.filter((r) => r.id !== roomId)
  const activeRoomId = store.activeRoomId === roomId ? (rooms[0]?.id ?? null) : store.activeRoomId
  return { activeRoomId, rooms }
}

export function filterGroupRooms(rooms: GroupRoom[], query: string): GroupRoom[] {
  const q = query.trim().toLowerCase()
  if (!q) return rooms
  return rooms.filter(
    (room) =>
      room.title.toLowerCase().includes(q) ||
      room.participants.some(
        (p) => p.handle.toLowerCase().includes(q) || p.label.toLowerCase().includes(q),
      ) ||
      room.messages.some((m) => m.text.toLowerCase().includes(q)),
  )
}

export function buildGroupExportFilename(room: GroupRoom, date = new Date()): string {
  const day = date.toISOString().slice(0, 10)
  const slug = room.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32)
  return `buddybeep-group-${slug || 'room'}-${day}.md`
}

export function formatGroupRoomAsMarkdown(
  room: GroupRoom,
  botNames: Record<string, string>,
): string {
  const participantSummary = room.participants.map((p) => `@${p.handle} (${botNames[p.botId] ?? p.botId})`).join(', ')
  const lines = [
    '---',
    `title: ${JSON.stringify(room.title)}`,
    `mode: "Group Chat"`,
    `participants: ${room.participants.length}`,
    `execution: ${JSON.stringify(room.executionMode)}`,
    `shared_context: ${room.sharedContext}`,
    `tools_enabled: ${Boolean(room.toolsEnabled)}`,
    `updated_at: ${room.updatedAt}`,
    'source: buddybeep',
    '---',
    '',
    `# ${room.title}`,
    '',
    `**Participants:** ${participantSummary}`,
    '',
    '---',
    '',
  ]

  if (room.notes?.length) {
    lines.push('## Room Scratchpad', '')
    for (const note of room.notes) {
      lines.push(`### ${note.title} (@${note.authorHandle})`, '', note.content.trim(), '')
    }
    lines.push('---', '')
  }

  for (const msg of room.messages) {
    if (msg.sender === 'user') {
      lines.push(`## User`, '', msg.text.trim() || '_[Image attached]_', '')
    } else {
      const heading = msg.handle ? `@${msg.handle}` : msg.label ?? msg.botId ?? 'Assistant'
      const timeNote =
        typeof msg.elapsedMs === 'number' && msg.elapsedMs > 0
          ? ` (${(msg.elapsedMs / 1000).toFixed(2)}s)`
          : ''
      lines.push(`## ${heading}${timeNote}`, '')
      if (msg.toolCalls?.length) {
        for (const tc of msg.toolCalls) {
          lines.push(`> Tool \`${tc.tool}\` (${tc.status})`, '')
        }
      }
      if (msg.error) {
        lines.push(`> Error: ${msg.error}`, '')
      } else {
        lines.push(msg.text.trim() || (msg.images?.length ? `_[${msg.images.length} image(s)]_` : ''), '')
      }
    }
    lines.push('---', '')
  }

  return lines.join('\n')
}
