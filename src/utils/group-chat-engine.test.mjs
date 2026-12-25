import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildGroupExportFilename,
  buildParticipantPrompt,
  createEmptyGroupStore,
  createGroupRoom,
  deleteGroupRoom,
  deriveRoomTitle,
  filterGroupRooms,
  formatGroupRoomAsMarkdown,
  MAX_DELTA_CONTEXT_CHARS,
  MAX_GROUP_IMAGE_SRC_CHARS,
  parseMentionTargets,
  resizeGroupRoom,
  upsertGroupRoom,
} from './group-chat-engine.ts'

const BOT_NAMES = {
  gemini: 'Gemini',
  chatgptWeb: 'ChatGPT',
  claudeWeb: 'Claude',
  grok: 'Grok',
}

test('createGroupRoom and resizeGroupRoom handle 2, 3, and 4 bots including duplicate providers', () => {
  const two = createGroupRoom({
    id: 'r1',
    count: 2,
    enabledBotIds: ['gemini', 'chatgptWeb', 'claudeWeb', 'grok'],
    botNames: BOT_NAMES,
  })
  assert.equal(two.participants.length, 2)
  assert.deepEqual(
    two.participants.map((p) => p.handle),
    ['Gemini', 'ChatGPT'],
  )

  const three = resizeGroupRoom(two, 3, ['gemini', 'chatgptWeb', 'claudeWeb', 'grok'], BOT_NAMES)
  assert.equal(three.participants.length, 3)
  assert.deepEqual(
    three.participants.map((p) => p.handle),
    ['Gemini', 'ChatGPT', 'Claude'],
  )

  const four = resizeGroupRoom(three, 4, ['gemini', 'chatgptWeb', 'claudeWeb', 'grok'], BOT_NAMES)
  assert.equal(four.participants.length, 4)
  assert.deepEqual(
    four.participants.map((p) => p.handle),
    ['Gemini', 'ChatGPT', 'Claude', 'Grok'],
  )

  // With only 2 enabled providers, 4-bot room wraps and assigns unique handles
  const dupFour = createGroupRoom({
    id: 'r-dup',
    count: 4,
    enabledBotIds: ['claudeWeb', 'gemini'],
    botNames: BOT_NAMES,
  })
  assert.deepEqual(
    dupFour.participants.map((p) => p.handle),
    ['Gemini', 'Claude', 'Gemini2', 'Claude2'],
  )

  // Template with roles uses role handles
  const team = createGroupRoom({
    id: 'r-team',
    templateId: 'team-3',
    enabledBotIds: ['gemini', 'chatgptWeb', 'claudeWeb', 'grok'],
    botNames: BOT_NAMES,
  })
  assert.equal(team.executionMode, 'relay')
  assert.deepEqual(
    team.participants.map((p) => p.handle),
    ['Researcher', 'Writer', 'Critic'],
  )

  // Shrinking keeps messages
  const withMsg = {
    ...four,
    messages: [{ id: 'm1', timestamp: '2026-12-25T00:00:00.000Z', sender: 'user', text: 'Keep me' }],
  }
  const shrunk = resizeGroupRoom(withMsg, 2, ['gemini', 'chatgptWeb', 'claudeWeb', 'grok'], BOT_NAMES)
  assert.equal(shrunk.participants.length, 2)
  assert.equal(shrunk.messages.length, 1)
})

test('parseMentionTargets supports broadcast, single, multiple, role handles, and unknown handles', () => {
  const room = createGroupRoom({
    id: 'r1',
    templateId: 'team-3',
    enabledBotIds: ['gemini', 'chatgptWeb', 'claudeWeb', 'grok'],
    botNames: BOT_NAMES,
  })
  const allIds = room.participants.map((p) => p.id)

  const broadcast = parseMentionTargets('Give me a quick plan', room.participants)
  assert.equal(broadcast.isBroadcast, true)
  assert.deepEqual(broadcast.targetIds, allIds)

  const single = parseMentionTargets('@Critic what is missing?', room.participants)
  assert.equal(single.isBroadcast, false)
  assert.deepEqual(single.targetIds, [room.participants[2].id])

  const multi = parseMentionTargets('Hey @researcher and @writer, draft this', room.participants)
  assert.equal(multi.isBroadcast, false)
  assert.deepEqual(multi.targetIds, [room.participants[0].id, room.participants[1].id])

  const unknown = parseMentionTargets('@nobody hello there', room.participants)
  assert.equal(unknown.isBroadcast, true)
  assert.deepEqual(unknown.targetIds, allIds)
})

test('buildParticipantPrompt computes delta shared context, caps length, and handles discuss/handoff', () => {
  const room = createGroupRoom({
    id: 'r1',
    templateId: 'team-3',
    enabledBotIds: ['gemini', 'chatgptWeb', 'claudeWeb', 'grok'],
    botNames: BOT_NAMES,
  })
  const [researcher, writer, critic] = room.participants
  const messages = [
    { id: 'u1', timestamp: '2026-12-25T00:00:01.000Z', sender: 'user', text: 'Plan launch' },
    { id: 'b1', timestamp: '2026-12-25T00:00:02.000Z', sender: 'bot', participantId: researcher.id, handle: researcher.handle, text: 'Old research finding' },
    { id: 'b2', timestamp: '2026-12-25T00:00:03.000Z', sender: 'bot', participantId: writer.id, handle: writer.handle, text: 'Writer draft v1' },
    { id: 'b3', timestamp: '2026-12-25T00:00:04.000Z', sender: 'bot', participantId: critic.id, handle: critic.handle, text: 'Critic spotted risk X' },
  ]

  // Follow-up turn for Researcher includes only unseen messages after b1
  const deltaPrompt = buildParticipantPrompt({
    participant: researcher,
    allParticipants: room.participants,
    messages,
    userPrompt: 'Update your notes',
    sharedContext: true,
    isFirstTurnInTab: false,
  })
  assert.doesNotMatch(deltaPrompt, /Old research finding/)
  assert.match(deltaPrompt, /Writer draft v1/)
  assert.match(deltaPrompt, /Critic spotted risk X/)
  assert.match(deltaPrompt, /Update your notes/)

  // First turn in tab includes intro, role, and teammate roster
  const firstPrompt = buildParticipantPrompt({
    participant: critic,
    allParticipants: room.participants,
    messages,
    userPrompt: '',
    sharedContext: true,
    isFirstTurnInTab: true,
    triggerMode: 'discuss',
  })
  assert.match(firstPrompt, /You are @Critic/)
  assert.match(firstPrompt, /@Researcher/)
  assert.match(firstPrompt, /Discussion round:/)

  // Shared context off omits teammate messages
  const independent = buildParticipantPrompt({
    participant: researcher,
    allParticipants: room.participants,
    messages,
    userPrompt: 'Fresh answer',
    sharedContext: false,
    isFirstTurnInTab: false,
  })
  assert.doesNotMatch(independent, /Writer draft v1/)
  assert.doesNotMatch(independent, /Critic spotted risk X/)
  assert.equal(independent, 'Fresh answer')

  // Delta context stays capped cleanly
  const hugeMessages = [
    { id: 'h1', timestamp: '2026-12-25T00:00:01.000Z', sender: 'bot', participantId: writer.id, handle: writer.handle, text: 'A'.repeat(12000) },
  ]
  const capped = buildParticipantPrompt({
    participant: critic,
    allParticipants: room.participants,
    messages: hugeMessages,
    userPrompt: 'Short ask',
    sharedContext: true,
    isFirstTurnInTab: false,
  })
  assert.ok(capped.length < MAX_DELTA_CONTEXT_CHARS + 200)
})

test('store upsert/filter/delete, image caps, and markdown export work cleanly', () => {
  const goodImg = { src: 'data:image/png;base64,' + 'B'.repeat(300000), alt: 'gen' }
  const tooBigImg = { src: 'data:image/png;base64,' + 'Z'.repeat(MAX_GROUP_IMAGE_SRC_CHARS + 500), alt: 'huge' }

  const room = createGroupRoom({
    id: 'r1',
    count: 4,
    enabledBotIds: ['gemini', 'chatgptWeb', 'claudeWeb', 'grok'],
    botNames: BOT_NAMES,
    title: deriveRoomTitle('Plan our 2026 extension launch'),
    now: '2026-12-25T02:00:00.000Z',
  })
  room.messages.push({
    id: 'm1',
    timestamp: '2026-12-25T02:00:01.000Z',
    sender: 'user',
    text: 'Plan launch',
  })
  room.messages.push({
    id: 'm2',
    timestamp: '2026-12-25T02:00:02.000Z',
    sender: 'bot',
    participantId: room.participants[0].id,
    botId: 'gemini',
    handle: 'Gemini',
    text: 'Here is a visual concept.',
    images: [goodImg, tooBigImg],
    elapsedMs: 1400,
  })

  let store = createEmptyGroupStore()
  store = upsertGroupRoom(store, room)
  store.activeRoomId = room.id
  assert.equal(store.rooms.length, 1)
  assert.equal(store.rooms[0].messages[1].images.length, 1)
  assert.equal(store.rooms[0].messages[1].images[0].src, goodImg.src)

  assert.equal(filterGroupRooms(store.rooms, 'launch').length, 1)
  assert.equal(filterGroupRooms(store.rooms, 'grok').length, 1)
  assert.equal(filterGroupRooms(store.rooms, 'nonexistent').length, 0)

  const md = formatGroupRoomAsMarkdown(store.rooms[0], BOT_NAMES)
  assert.match(md, /mode: "Group Chat"/)
  assert.match(md, /participants: 4/)
  assert.match(md, /## @Gemini \(1\.40s\)/)
  assert.match(buildGroupExportFilename(room, new Date('2026-12-25T00:00:00.000Z')), /^buddybeep-group-plan-our-2026-extension-launch-2026-12-25\.md$/)

  const afterDelete = deleteGroupRoom(store, room.id)
  assert.equal(afterDelete.rooms.length, 0)
  assert.equal(afterDelete.activeRoomId, null)
})

test('Agent Squad (Tools) template enables tools, hop budget, notes, and markdown export', () => {
  const squad = createGroupRoom({
    id: 'r-squad',
    templateId: 'squad-3',
    enabledBotIds: ['gemini', 'chatgptWeb', 'claudeWeb', 'grok'],
    botNames: BOT_NAMES,
  })
  assert.equal(squad.toolsEnabled, true)
  assert.equal(squad.hopBudget, 3)
  assert.deepEqual(
    squad.participants.map((p) => p.handle),
    ['Researcher', 'Coder', 'Critic'],
  )
  squad.notes = [
    { id: 'n1', title: 'Decision', content: 'Use composite index', authorHandle: 'Researcher', updatedAt: '2026-12-25T00:00:00Z' },
  ]
  squad.messages.push({
    id: 'm1',
    timestamp: '2026-12-25T00:00:01Z',
    sender: 'bot',
    handle: 'Researcher',
    text: 'Verified with Critic.',
    toolCalls: [
      { id: 'tc1', tool: 'ask_participant', args: { handle: 'Critic', question: 'Check' }, tier: 'in_room', status: 'completed' },
    ],
  })
  const md = formatGroupRoomAsMarkdown(squad, BOT_NAMES)
  assert.match(md, /tools_enabled: true/)
  assert.match(md, /## Room Scratchpad/)
  assert.match(md, /### Decision \(@Researcher\)/)
  assert.match(md, /Tool `ask_participant` \(completed\)/)
})
