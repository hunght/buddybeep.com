import assert from 'node:assert/strict'
import test from 'node:test'
import {
  appendBotMessage,
  buildBotPrompt,
  canConsumeAutoRun,
  computeNextRoutineRunAt,
  consumeAutoRun,
  createDefaultBotHubStore,
  deleteBot,
  deleteBotLibraryItem,
  deleteBotRoutine,
  filterBots,
  formatBotThreadAsMarkdown,
  formatRoutineSchedule,
  markMissedRoutines,
  MAX_DAILY_AUTO_RUNS,
  parseBotMention,
  parseRoutineAlarmName,
  routineAlarmName,
  setPrimaryBot,
  toggleBotRoutine,
  toPlainPreview,
  upsertBotLibraryItem,
  upsertBotRoutine,
} from './bot-hub-engine.ts'

test('starter store seeds 4 multi-model bots with Primary Bot and paused routines', () => {
  const store = createDefaultBotHubStore('2026-12-25T00:00:00Z')
  assert.equal(store.bots.length, 4)
  const chief = store.bots.find((b) => b.isPrimary)
  assert.equal(chief?.name, 'Buddy Chief')
  assert.equal(chief?.pinned, true)
  assert.equal(chief?.routines.length, 2)
  assert.equal(chief?.routines.every((r) => !r.enabled), true)
  assert.equal(new Set(store.bots.map((b) => b.modelBotId)).size, 4)
})

test('parseBotMention resolves multi-word names and handles case-insensitively', () => {
  const store = createDefaultBotHubStore()
  const hit1 = parseBotMention('@Code Architect review the auth guard', store.bots)
  assert.equal(hit1.targetBot?.id, 'bot-architect')
  assert.equal(hit1.taskText, 'review the auth guard')

  const hit2 = parseBotMention('@idearesearcher: list 3 trends', store.bots)
  assert.equal(hit2.targetBot?.id, 'bot-researcher')
  assert.equal(hit2.taskText, 'list 3 trends')

  const miss = parseBotMention('Just a regular prompt', store.bots)
  assert.equal(miss.targetBot, null)
  assert.equal(miss.taskText, 'Just a regular prompt')
})

test('routine schedule formatting, alarm names, missed runs, and daily auto-run cap', () => {
  assert.equal(routineAlarmName('bot-chief', 'rt-1'), 'buddybeep-routine:bot-chief::rt-1')
  assert.deepEqual(parseRoutineAlarmName('buddybeep-routine:bot-chief::rt-1'), {
    botId: 'bot-chief',
    routineId: 'rt-1',
  })
  assert.equal(parseRoutineAlarmName('other-alarm'), null)

  let store = createDefaultBotHubStore()
  const baseMs = Date.UTC(2026, 11, 25, 6, 0, 0) // Fri Dec 25, 2026
  store = toggleBotRoutine(store, 'bot-chief', 'rt-progress', true, baseMs)
  const rt = store.bots[0].routines[0]
  assert.equal(formatRoutineSchedule(rt), 'Every 3 hours on weekdays')
  assert.ok(Date.parse(rt.nextRunAt) > baseMs)

  const daily = { id: 'd1', title: 'Daily', prompt: 'hi', enabled: true, mode: 'auto', scheduleKind: 'daily', hour: 8, minute: 0 }
  assert.equal(formatRoutineSchedule(daily), 'Daily at 8 AM')
  assert.ok(computeNextRoutineRunAt(daily, baseMs) > baseMs)

  // Force overdue by 2 hours -> markMissedRoutines flags missedRun
  store = upsertBotRoutine(store, 'bot-chief', {
    ...rt,
    nextRunAt: new Date(baseMs - 2 * 3600 * 1000).toISOString(),
  })
  const checked = markMissedRoutines(store, baseMs)
  assert.equal(checked.changed, true)
  assert.equal(checked.store.bots[0].routines[0].missedRun, true)

  // Daily auto-run cap
  let capped = checked.store
  for (let i = 0; i < MAX_DAILY_AUTO_RUNS; i++) {
    assert.equal(canConsumeAutoRun(capped, '2026-12-25'), true)
    capped = consumeAutoRun(capped, '2026-12-25')
  }
  assert.equal(canConsumeAutoRun(capped, '2026-12-25'), false)
  assert.equal(canConsumeAutoRun(capped, '2026-12-26'), true)

  const afterDel = deleteBotRoutine(capped, 'bot-chief', 'rt-progress')
  assert.equal(afterDel.bots[0].routines.length, 1)
})

test('primary bot switching, deletion fallback, library CRUD, prompt, filter, and markdown', () => {
  let store = createDefaultBotHubStore()
  store = setPrimaryBot(store, 'bot-architect')
  assert.equal(store.bots.find((b) => b.id === 'bot-architect')?.isPrimary, true)
  assert.equal(store.bots.find((b) => b.id === 'bot-chief')?.isPrimary, false)

  store = deleteBot(store, 'bot-architect')
  assert.equal(store.bots.some((b) => b.isPrimary), true)

  store = upsertBotLibraryItem(store, 'bot-chief', {
    id: 'lib-1',
    title: 'Q4 Memo',
    content: 'Ship BuddyBeep 2.0',
    createdAt: '2026-12-25T00:00:00Z',
  })
  assert.equal(store.bots.find((b) => b.id === 'bot-chief')?.library.length, 1)
  store = deleteBotLibraryItem(store, 'bot-chief', 'lib-1')
  assert.equal(store.bots.find((b) => b.id === 'bot-chief')?.library.length, 0)

  store = appendBotMessage(store, 'bot-chief', {
    id: 'm1',
    timestamp: '2026-12-25T01:00:00Z',
    sender: 'user',
    text: 'Check launch readiness',
  })
  assert.equal(filterBots(store.bots, 'readiness').length, 1)

  const prompt = buildBotPrompt({
    bot: store.bots.find((b) => b.id === 'bot-chief'),
    allBots: store.bots,
    isFirstTurnInTab: true,
    userPrompt: 'Plan sprint',
    remainingHops: 3,
  })
  assert.match(prompt, /delegate_to_bot/)
  assert.match(prompt, /Idea Researcher/)

  const md = formatBotThreadAsMarkdown(store.bots.find((b) => b.id === 'bot-chief'), { gemini: 'Gemini' })
  assert.match(md, /# Buddy Chief/)
  assert.match(md, /Check launch readiness/)
})

test('toPlainPreview drops Markdown markers but keeps literal text', () => {
  assert.equal(toPlainPreview('### Plan\n\n- **Ship** the `auth` *fix*\n- See [docs](https://x.dev)'), 'Plan Ship the auth fix See docs')
  assert.equal(toPlainPreview('set_primary_bot uses 2 * 3 * 4'), 'set_primary_bot uses 2 * 3 * 4')
  assert.equal(toPlainPreview(''), '')
})
