export type ToolTier = 'in_room' | 'external'
export type ToolCallStatus = 'pending_approval' | 'running' | 'completed' | 'denied' | 'error'

export interface ToolInputProperty {
  type: string
  description: string
}

export interface ToolDefinition {
  name: string
  description: string
  tier: ToolTier
  inputSchema: {
    type: 'object'
    properties: Record<string, ToolInputProperty>
    required?: string[]
  }
}

export interface RoomNote {
  id: string
  title: string
  content: string
  authorHandle: string
  updatedAt: string
}

export interface ToolCallRecord {
  id: string
  tool: string
  args: Record<string, unknown>
  tier: ToolTier
  status: ToolCallStatus
  result?: string
  error?: string
  targetHandle?: string
  startedAt?: string
  completedAt?: string
}

export interface ParsedToolInvocation {
  tool: string
  args: Record<string, unknown>
  raw: string
}

export interface ParseBuddyToolResult {
  cleanText: string
  calls: ParsedToolInvocation[]
  parseErrors: string[]
}

export const DEFAULT_HOP_BUDGET = 3
export const MAX_HOP_BUDGET = 6
export const HOP_BUDGET_CYCLE = [1, 2, 3, 5] as const
export const MAX_ROOM_NOTES = 30
export const MAX_NOTE_CHARS = 8000
export const MAX_TOOL_RESULT_CHARS = 6000

export const BUILTIN_GROUP_TOOLS: ToolDefinition[] = [
  {
    name: 'ask_participant',
    description: 'Ask another Participant in this Room a focused question and receive their reply back so you can synthesize a final answer.',
    tier: 'in_room',
    inputSchema: {
      type: 'object',
      properties: {
        handle: { type: 'string', description: 'Teammate @handle (without @ or with @).' },
        question: { type: 'string', description: 'Clear, concise question for that Participant.' },
      },
      required: ['handle', 'question'],
    },
  },
  {
    name: 'handoff_to',
    description: 'Pass the baton one-way to another Participant in this Room so they take over the next step.',
    tier: 'in_room',
    inputSchema: {
      type: 'object',
      properties: {
        handle: { type: 'string', description: 'Teammate @handle to hand off to.' },
        task: { type: 'string', description: 'Specific task or instruction for them.' },
      },
      required: ['handle', 'task'],
    },
  },
  {
    name: 'write_note',
    description: 'Save or update a shared note in the Room Scratchpad visible to all Participants and the user.',
    tier: 'in_room',
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Short unique title for the note.' },
        content: { type: 'string', description: 'Note content (concise Markdown).' },
      },
      required: ['title', 'content'],
    },
  },
  {
    name: 'read_notes',
    description: 'Read all notes currently saved in the Room Scratchpad.',
    tier: 'in_room',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'web_search',
    description: 'Search the public web for up-to-date facts (requires user approval).',
    tier: 'external',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Short, focused search query.' },
      },
      required: ['query'],
    },
  },
  {
    name: 'read_active_tab',
    description: 'Read the active browser tab text or YouTube transcript (requires user approval).',
    tier: 'external',
    inputSchema: {
      type: 'object',
      properties: {
        kind: { type: 'string', description: 'Optional: "page" or "youtube".' },
      },
    },
  },
  {
    name: 'capture_screenshot',
    description: 'Capture a screenshot of the currently visible browser tab (requires user approval).',
    tier: 'external',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
]

export function getToolDefinition(
  name: string,
  tools: ToolDefinition[] = BUILTIN_GROUP_TOOLS,
): ToolDefinition | undefined {
  return tools.find((t) => t.name === name)
}

export function requiresToolApproval(
  toolName: string,
  tools: ToolDefinition[] = BUILTIN_GROUP_TOOLS,
  trustedTools?: Set<string>,
): boolean {
  const def = getToolDefinition(toolName, tools)
  if (!def) return true
  if (def.tier === 'in_room') return false
  return !trustedTools?.has(toolName)
}

const TOOL_BLOCK_RE = /(?:```[a-zA-Z]*\s*\n?)?<buddy_tool>\s*([\s\S]*?)\s*<\/buddy_tool>(?:\s*\n?```)?/gi

export function parseBuddyToolBlocks(rawText: string): ParseBuddyToolResult {
  if (!rawText || !/<buddy_tool>/i.test(rawText)) {
    return { cleanText: rawText, calls: [], parseErrors: [] }
  }
  const calls: ParsedToolInvocation[] = []
  const parseErrors: string[] = []
  const cleanText = rawText
    .replace(TOOL_BLOCK_RE, (fullMatch, inner: string) => {
      const trimmed = (inner ?? '').trim()
      try {
        const parsed = JSON.parse(trimmed) as { tool?: unknown; name?: unknown; args?: unknown; arguments?: unknown }
        const toolName =
          typeof parsed?.tool === 'string'
            ? parsed.tool.trim()
            : typeof parsed?.name === 'string'
              ? parsed.name.trim()
              : ''
        if (!toolName) {
          parseErrors.push('Tool call JSON is missing a valid "tool" name.')
          return ''
        }
        const rawArgs = parsed.args ?? parsed.arguments ?? {}
        const args = rawArgs && typeof rawArgs === 'object' && !Array.isArray(rawArgs)
          ? (rawArgs as Record<string, unknown>)
          : {}
        calls.push({ tool: toolName, args, raw: fullMatch })
      } catch {
        parseErrors.push('Could not parse <buddy_tool> JSON payload.')
      }
      return ''
    })
    .replace(/\n{3,}/g, '\n\n')
    .trim()

  return { cleanText, calls, parseErrors }
}

export function resolveParticipantByHandle<T extends { id: string; handle: string }>(
  participants: T[],
  rawHandle: string,
  excludeParticipantId?: string,
): T | null {
  const normalized = rawHandle.trim().replace(/^@+/, '').toLowerCase()
  if (!normalized) return null
  const found = participants.find((p) => p.handle.toLowerCase() === normalized)
  if (!found) return null
  if (excludeParticipantId && found.id === excludeParticipantId) return null
  return found
}

export function upsertRoomNote(
  notes: RoomNote[],
  input: {
    id: string
    title: string
    content: string
    authorHandle: string
    now?: string
  },
): RoomNote[] {
  const cleanTitle = input.title.trim().slice(0, 120) || 'Untitled note'
  const cleanContent = input.content.trim().slice(0, MAX_NOTE_CHARS)
  const timestamp = input.now ?? new Date().toISOString()
  const existingIdx = notes.findIndex((n) => n.title.toLowerCase() === cleanTitle.toLowerCase())
  const nextNote: RoomNote = {
    id: existingIdx >= 0 ? notes[existingIdx].id : input.id,
    title: existingIdx >= 0 ? notes[existingIdx].title : cleanTitle,
    content: cleanContent,
    authorHandle: input.authorHandle,
    updatedAt: timestamp,
  }
  const rest = existingIdx >= 0 ? notes.filter((_, idx) => idx !== existingIdx) : notes
  return [nextNote, ...rest].slice(0, MAX_ROOM_NOTES)
}

export function deleteRoomNote(notes: RoomNote[], noteId: string): RoomNote[] {
  return notes.filter((n) => n.id !== noteId)
}

export function formatNotesForTool(notes: RoomNote[]): string {
  if (!notes.length) return 'The Room Scratchpad is currently empty.'
  return notes
    .map((n) => `### ${n.title} (@${n.authorHandle})\n${n.content}`)
    .join('\n\n')
    .slice(0, MAX_TOOL_RESULT_CHARS)
}

export function buildToolsInstructionBlock({
  tools = BUILTIN_GROUP_TOOLS,
  participants,
  selfParticipantId,
  notes,
  remainingHops,
}: {
  tools?: ToolDefinition[]
  participants: Array<{ id: string; handle: string }>
  selfParticipantId: string
  notes: RoomNote[]
  remainingHops: number
}): string {
  if (remainingHops <= 0) {
    return 'Tool budget exhausted for this turn (0 hops remaining). Do NOT emit any <buddy_tool> tags. Give your concise final answer directly to the user.'
  }

  const others = participants
    .filter((p) => p.id !== selfParticipantId)
    .map((p) => `@${p.handle}`)
  const noteTitles = notes.slice(0, 10).map((n) => `"${n.title}"`)
  const toolLines = tools.map((t) => {
    const req = t.inputSchema.required?.length ? ` required: ${t.inputSchema.required.join(', ')}` : ''
    const params = Object.keys(t.inputSchema.properties)
    const sig = params.length ? `(${params.join(', ')})` : '()'
    const tag = t.tier === 'external' ? ' [approval]' : ''
    return `- ${t.name}${sig}${tag}: ${t.description}${req ? ` (${req.trim()})` : ''}`
  })

  return [
    `Room Tools are enabled (${remainingHops} hop${remainingHops === 1 ? '' : 's'} remaining this turn).`,
    others.length ? `Other Participants you can call: ${others.join(', ')}` : '',
    noteTitles.length ? `Scratchpad notes: ${noteTitles.join(', ')}` : 'Scratchpad notes: (none yet)',
    'Available tools:',
    ...toolLines,
    'To call a tool, output ONE block using this exact format (and no other tool block):',
    '<buddy_tool>{"tool":"tool_name","args":{}}</buddy_tool>',
    'Only call a tool when it genuinely helps. Otherwise answer the user normally without <buddy_tool>.',
  ]
    .filter(Boolean)
    .join('\n')
}

export function buildToolResultPrompt({
  tool,
  args,
  result,
  error,
  remainingHops,
}: {
  tool: string
  args: Record<string, unknown>
  result?: string
  error?: string
  remainingHops: number
}): string {
  const payload = error
    ? `ERROR: ${error}`
    : (result ?? '(no output)').slice(0, MAX_TOOL_RESULT_CHARS)
  const guidance =
    remainingHops > 0
      ? `You have ${remainingHops} hop${remainingHops === 1 ? '' : 's'} left. Either synthesize your final answer now or emit one more <buddy_tool> block if strictly necessary.`
      : 'You have 0 hops left. Do NOT emit <buddy_tool>. Synthesize your concise final answer directly for the user.'
  return [
    `Tool result for ${tool}(${JSON.stringify(args)}):`,
    `<buddy_tool_result tool="${tool}">\n${payload}\n</buddy_tool_result>`,
    guidance,
  ].join('\n\n')
}

export function nextHopBudget(current: number): number {
  const idx = HOP_BUDGET_CYCLE.indexOf(current as (typeof HOP_BUDGET_CYCLE)[number])
  if (idx === -1) return DEFAULT_HOP_BUDGET
  return HOP_BUDGET_CYCLE[(idx + 1) % HOP_BUDGET_CYCLE.length]
}

export function summarizeToolArgs(tool: string, args: Record<string, unknown>): string {
  if (tool === 'ask_participant' || tool === 'handoff_to') {
    const handle = typeof args.handle === 'string' ? args.handle.replace(/^@+/, '') : '?'
    const text = typeof args.question === 'string' ? args.question : typeof args.task === 'string' ? args.task : ''
    return `@${handle}${text ? ` · "${text.slice(0, 80)}"` : ''}`
  }
  if (tool === 'write_note') {
    return typeof args.title === 'string' ? `"${args.title.slice(0, 60)}"` : ''
  }
  if (tool === 'web_search') {
    return typeof args.query === 'string' ? `"${args.query.slice(0, 80)}"` : ''
  }
  if (tool === 'read_active_tab') {
    return typeof args.kind === 'string' ? args.kind : 'active tab'
  }
  const entries = Object.entries(args)
  if (!entries.length) return ''
  return entries
    .map(([k, v]) => `${k}=${typeof v === 'string' ? v.slice(0, 40) : JSON.stringify(v)}`)
    .join(', ')
}
