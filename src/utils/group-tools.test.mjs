import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildToolResultPrompt,
  buildToolsInstructionBlock,
  BUILTIN_GROUP_TOOLS,
  DEFAULT_HOP_BUDGET,
  deleteRoomNote,
  formatNotesForTool,
  nextHopBudget,
  parseBuddyToolBlocks,
  requiresToolApproval,
  resolveParticipantByHandle,
  upsertRoomNote,
} from './group-tools.ts'

test('parseBuddyToolBlocks handles plain prose, single block, fenced block, and malformed JSON', () => {
  const plain = parseBuddyToolBlocks('Just a normal helpful answer.')
  assert.equal(plain.cleanText, 'Just a normal helpful answer.')
  assert.equal(plain.calls.length, 0)
  assert.equal(plain.parseErrors.length, 0)

  const single = parseBuddyToolBlocks(
    'Let me double-check with Claude.\n<buddy_tool>{"tool":"ask_participant","args":{"handle":"Claude","question":"Check SQL"}}</buddy_tool>',
  )
  assert.equal(single.cleanText, 'Let me double-check with Claude.')
  assert.equal(single.calls.length, 1)
  assert.equal(single.calls[0].tool, 'ask_participant')
  assert.equal(single.calls[0].args.handle, 'Claude')

  const fenced = parseBuddyToolBlocks(
    '```xml\n<buddy_tool>{"tool":"write_note","args":{"title":"Spec","content":"v1"}}</buddy_tool>\n```',
  )
  assert.equal(fenced.cleanText, '')
  assert.equal(fenced.calls.length, 1)
  assert.equal(fenced.calls[0].tool, 'write_note')

  const malformed = parseBuddyToolBlocks('Oops <buddy_tool>{bad json}</buddy_tool>')
  assert.equal(malformed.cleanText, 'Oops')
  assert.equal(malformed.calls.length, 0)
  assert.equal(malformed.parseErrors.length, 1)
})

test('resolveParticipantByHandle matches case-insensitively and blocks self-calls', () => {
  const participants = [
    { id: 'p1', handle: 'Gemini' },
    { id: 'p2', handle: 'Claude' },
    { id: 'p3', handle: 'Critic' },
  ]
  assert.equal(resolveParticipantByHandle(participants, '@claude', 'p1')?.id, 'p2')
  assert.equal(resolveParticipantByHandle(participants, 'critic', 'p1')?.id, 'p3')
  assert.equal(resolveParticipantByHandle(participants, '@Gemini', 'p1'), null)
  assert.equal(resolveParticipantByHandle(participants, '@unknown', 'p1'), null)
})

test('requiresToolApproval enforces tiered trust and session approval overrides', () => {
  assert.equal(BUILTIN_GROUP_TOOLS.length, 7)
  assert.equal(requiresToolApproval('ask_participant'), false)
  assert.equal(requiresToolApproval('handoff_to'), false)
  assert.equal(requiresToolApproval('write_note'), false)
  assert.equal(requiresToolApproval('read_notes'), false)
  assert.equal(requiresToolApproval('web_search'), true)
  assert.equal(requiresToolApproval('read_active_tab'), true)
  assert.equal(requiresToolApproval('capture_screenshot'), true)
  assert.equal(requiresToolApproval('unknown_tool'), true)

  const trusted = new Set(['web_search'])
  assert.equal(requiresToolApproval('web_search', BUILTIN_GROUP_TOOLS, trusted), false)
  assert.equal(requiresToolApproval('read_active_tab', BUILTIN_GROUP_TOOLS, trusted), true)
})

test('Room Scratchpad note upsert, delete, format, and hop budget helpers work', () => {
  let notes = []
  notes = upsertRoomNote(notes, { id: 'n1', title: 'Plan', content: 'Draft 1', authorHandle: 'Gemini', now: '2026-12-25T00:00:00Z' })
  notes = upsertRoomNote(notes, { id: 'n2', title: 'plan', content: 'Draft 2', authorHandle: 'Claude', now: '2026-12-25T00:01:00Z' })
  assert.equal(notes.length, 1)
  assert.equal(notes[0].id, 'n1')
  assert.equal(notes[0].content, 'Draft 2')
  assert.match(formatNotesForTool(notes), /### Plan \(@Claude\)/)

  notes = deleteRoomNote(notes, 'n1')
  assert.equal(notes.length, 0)
  assert.match(formatNotesForTool(notes), /empty/i)

  assert.equal(DEFAULT_HOP_BUDGET, 3)
  assert.equal(nextHopBudget(3), 5)
  assert.equal(nextHopBudget(5), 1)
})

test('tool instruction and result prompts adapt cleanly when remainingHops hits 0', () => {
  const blockOpen = buildToolsInstructionBlock({
    participants: [{ id: 'p1', handle: 'Gemini' }, { id: 'p2', handle: 'Claude' }],
    selfParticipantId: 'p1',
    notes: [],
    remainingHops: 3,
  })
  assert.match(blockOpen, /3 hops remaining/)
  assert.match(blockOpen, /@Claude/)
  assert.match(blockOpen, /<buddy_tool>/)

  const blockExhausted = buildToolsInstructionBlock({
    participants: [{ id: 'p1', handle: 'Gemini' }],
    selfParticipantId: 'p1',
    notes: [],
    remainingHops: 0,
  })
  assert.match(blockExhausted, /Do NOT emit any <buddy_tool>/)

  const res = buildToolResultPrompt({
    tool: 'ask_participant',
    args: { handle: 'Claude', question: 'Check' },
    result: 'Looks solid.',
    remainingHops: 0,
  })
  assert.match(res, /<buddy_tool_result tool="ask_participant">/)
  assert.match(res, /0 hops left/)
})
