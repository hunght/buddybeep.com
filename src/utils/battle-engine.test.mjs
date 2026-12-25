import assert from 'node:assert/strict'
import test from 'node:test'
import {
  assignBlindSides,
  BATTLE_MODES,
  buildBattleExportFilename,
  buildDebatePrompt,
  buildImageBattlePrompt,
  buildJudgePrompt,
  calculateEloDelta,
  createEmptyBattleStats,
  DEFAULT_ELO,
  deleteBattleMatch,
  filterBattleHistory,
  formatBattleAsMarkdown,
  MAX_HISTORY_ENTRIES,
  MAX_IMAGE_SRC_CHARS,
  parseJudgeVerdict,
  pickNextGauntletChallenger,
  pickRandomChallenge,
  pickRandomMatchup,
  rankLeaderboard,
  recordBattleOutcome,
  upsertBattleMatch,
} from './battle-engine.ts'
import { sanitizeImageSrc } from './security.ts'

test('calculateEloDelta handles equal ratings, upsets, and ties zero-sum', () => {
  const equal = calculateEloDelta(1200, 1200, 'left')
  assert.equal(equal.deltaA, 16)
  assert.equal(equal.deltaB, -16)
  assert.equal(equal.nextA, 1216)
  assert.equal(equal.nextB, 1184)

  const upset = calculateEloDelta(1100, 1300, 'left')
  assert.ok(upset.deltaA > 20, `expected upset delta > 20, got ${upset.deltaA}`)
  assert.equal(upset.deltaA + upset.deltaB, 0)

  const tie = calculateEloDelta(1100, 1300, 'tie')
  assert.ok(tie.deltaA > 0)
  assert.ok(tie.deltaB < 0)
  assert.equal(tie.deltaA + tie.deltaB, 0)
})

test('assignBlindSides shuffles deterministically based on rng', () => {
  const normal = assignBlindSides('gemini', 'claudeWeb', () => 0.1)
  assert.equal(normal.swapped, false)
  assert.equal(normal.leftBotId, 'gemini')
  assert.equal(normal.rightBotId, 'claudeWeb')

  const swapped = assignBlindSides('gemini', 'claudeWeb', () => 0.9)
  assert.equal(swapped.swapped, true)
  assert.equal(swapped.leftBotId, 'claudeWeb')
  assert.equal(swapped.rightBotId, 'gemini')
})

test('buildDebatePrompt handles opening statement and rebuttal rounds', () => {
  const proR1 = buildDebatePrompt({ motion: 'Tabs beat spaces', side: 'pro', round: 1 })
  assert.match(proR1, /Round 1/)
  assert.match(proR1, /FOR \(Pro\)/)
  assert.match(proR1, /Tabs beat spaces/)

  const conR2 = buildDebatePrompt({
    motion: 'Tabs beat spaces',
    side: 'con',
    round: 2,
    opponentLastReply: 'Tabs let everyone pick their own width.',
  })
  assert.match(conR2, /Round 2/)
  assert.match(conR2, /AGAINST \(Con\)/)
  assert.match(conR2, /Tabs let everyone pick their own width\./)
})

test('buildJudgePrompt anonymizes answers and parseJudgeVerdict parses all formats', () => {
  const prompt = buildJudgePrompt({
    userPrompt: 'Explain recursion',
    responseA: 'Alpha answer',
    responseB: 'Beta answer',
  })
  assert.match(prompt, /Response A/)
  assert.match(prompt, /Response B/)
  assert.match(prompt, /WINNER: A \| B \| TIE/)

  const structured = parseJudgeVerdict(`
SCORE_A: Clarity=9, Accuracy=8, Creativity=7
SCORE_B: Clarity=6, Accuracy=8, Creativity=6
VERDICT: Response A explains the base case more clearly.
WINNER: A
`)
  assert.equal(structured.winner, 'left')
  assert.equal(structured.scores?.a.total, 24)
  assert.equal(structured.scores?.b.total, 20)
  assert.match(structured.summary, /base case/)

  const tie = parseJudgeVerdict('VERDICT: Both are equally strong.\nWINNER: TIE')
  assert.equal(tie.winner, 'tie')

  const fallback = parseJudgeVerdict('grok.com reply 1')
  assert.equal(fallback.winner, null)
  assert.equal(fallback.scores, undefined)
  assert.equal(fallback.summary, 'grok.com reply 1')
})

test('pickNextGauntletChallenger rotates without repeating champion or immediate prior challenger', () => {
  const bots = ['gemini', 'claudeWeb', 'grok']
  const first = pickNextGauntletChallenger(bots, 'gemini', ['claudeWeb'], () => 0.1)
  assert.equal(first, 'grok')

  const afterAllSeen = pickNextGauntletChallenger(bots, 'gemini', ['claudeWeb', 'grok'], () => 0.5)
  assert.equal(afterAllSeen, 'claudeWeb')
})

test('pickRandomChallenge and pickRandomMatchup respect categories, exclusions, and distinct bots', () => {
  const debate = pickRandomChallenge('debate', undefined, () => 0.2)
  assert.equal(debate.category, 'debate')

  const second = pickRandomChallenge('debate', debate.id, () => 0.0)
  assert.equal(second.category, 'debate')
  assert.notEqual(second.id, debate.id)

  const matchup = pickRandomMatchup(['gemini', 'claudeWeb', 'grok'], 'gemini', 'claudeWeb', () => 0.5)
  assert.ok(matchup)
  assert.notEqual(matchup.left, matchup.right)
  assert.ok(matchup.judge)
  assert.notEqual(matchup.judge, matchup.left)
  assert.notEqual(matchup.judge, matchup.right)
})

test('recordBattleOutcome tracks Elo, streaks, both_bad, history cap, and leaderboard ranking', () => {
  let store = createEmptyBattleStats()
  const r1 = recordBattleOutcome(store, {
    id: 'm1',
    mode: 'classic',
    prompt: 'P1',
    leftBotId: 'gemini',
    rightBotId: 'claudeWeb',
    outcome: 'left',
    leftMs: 1200,
    rightMs: 1800,
  })
  store = r1.store
  assert.equal(r1.eloDelta.left, 16)
  assert.equal(store.models.gemini.currentStreak, 1)
  assert.equal(store.models.gemini.avgMs, 1200)

  const r2 = recordBattleOutcome(store, {
    id: 'm2',
    mode: 'classic',
    prompt: 'P2',
    leftBotId: 'gemini',
    rightBotId: 'claudeWeb',
    outcome: 'left',
    leftMs: 1400,
  })
  store = r2.store
  assert.equal(store.models.gemini.currentStreak, 2)
  assert.equal(store.models.gemini.bestStreak, 2)
  assert.equal(store.models.gemini.avgMs, 1300)

  const r3 = recordBattleOutcome(store, {
    id: 'm3',
    mode: 'blind',
    prompt: 'P3',
    leftBotId: 'gemini',
    rightBotId: 'claudeWeb',
    outcome: 'both_bad',
  })
  store = r3.store
  assert.equal(r3.eloDelta.left, 0)
  assert.equal(r3.eloDelta.right, 0)
  assert.equal(store.models.gemini.bothBad, 1)
  assert.equal(store.models.gemini.currentStreak, 0)
  assert.equal(store.models.gemini.bestStreak, 2)

  for (let i = 0; i < MAX_HISTORY_ENTRIES + 15; i++) {
    store = recordBattleOutcome(store, {
      id: `cap-${i}`,
      mode: 'speed',
      prompt: `Prompt ${i}`,
      leftBotId: 'gemini',
      rightBotId: 'grok',
      outcome: 'tie',
    }).store
  }
  assert.equal(store.history.length, MAX_HISTORY_ENTRIES)

  const ranked = rankLeaderboard(store, ['gemini', 'claudeWeb', 'grok'])
  assert.equal(ranked[0].botId, 'gemini')
  assert.ok(ranked[0].elo >= DEFAULT_ELO)
  assert.equal(ranked[0].rank, 1)
})

test('formatBattleAsMarkdown outputs Obsidian frontmatter, timings, judge verdict, and filename', () => {
  const date = new Date('2026-12-24T10:00:00.000Z')
  assert.equal(buildBattleExportFilename('judge', date), 'buddybeep-battle-judge-2026-12-24.md')

  const md = formatBattleAsMarkdown({
    mode: 'judge',
    prompt: 'Best way to learn Rust?',
    leftName: 'Gemini',
    rightName: 'Claude (Web)',
    leftText: 'Build small CLIs.',
    rightText: 'Read the Book + Rustlings.',
    leftMs: 1100,
    rightMs: 1450,
    judgeName: 'Grok',
    judgeText: 'WINNER: B',
    outcome: 'right',
    date,
  })
  assert.match(md, /^---\n/)
  assert.match(md, /mode: "AI Judge"/)
  assert.match(md, /winner: "Claude \(Web\)"/)
  assert.match(md, /## Gemini \(1\.10s\)/)
  assert.match(md, /## Claude \(Web\) \(1\.45s\)/)
  assert.match(md, /## AI Judge \(Grok\)/)
  assert.match(md, /WINNER: B/)
})

test('image mode, buildImageBattlePrompt, image challenges, markdown image metadata, and sanitizeImageSrc work', () => {
  assert.ok(BATTLE_MODES.some((m) => m.id === 'image' && m.label === 'Image Arena'))

  const imgChallenge = pickRandomChallenge('image', undefined, () => 0.1)
  assert.equal(imgChallenge.category, 'image')

  assert.equal(buildImageBattlePrompt({ prompt: 'a glowing cat', hasInputImage: false }), 'Generate an image: a glowing cat')
  assert.equal(buildImageBattlePrompt({ prompt: 'Draw a glowing cat', hasInputImage: false }), 'Draw a glowing cat')
  assert.equal(buildImageBattlePrompt({ prompt: '', hasInputImage: true }), 'Create a refined, creative re-imagination of this image.')
  assert.equal(buildImageBattlePrompt({ prompt: 'Make this watercolor', hasInputImage: true }), 'Make this watercolor')

  const md = formatBattleAsMarkdown({
    mode: 'image',
    prompt: 'Cyberpunk ramen stall',
    leftName: 'Gemini',
    rightName: 'ChatGPT (Web)',
    leftText: '',
    rightText: 'Here is your image.',
    leftImageCount: 1,
    rightImageCount: 2,
    hasInputImage: true,
    outcome: 'left',
  })
  assert.match(md, /mode: "Image Arena"/)
  assert.match(md, /input_image: true/)
  assert.match(md, /Generated images: 1/)
  assert.match(md, /Generated images: 2/)

  assert.equal(sanitizeImageSrc('https://cdn.example.com/a.png'), 'https://cdn.example.com/a.png')
  assert.equal(sanitizeImageSrc('data:image/png;base64,iVBOR'), 'data:image/png;base64,iVBOR')
  assert.equal(sanitizeImageSrc('data:image/svg+xml;utf8,<svg/>'), 'data:image/svg+xml;utf8,<svg/>')
  assert.equal(sanitizeImageSrc('javascript:alert(1)'), undefined)
  assert.equal(sanitizeImageSrc('data:text/html,<script>alert(1)</script>'), undefined)
  assert.equal(sanitizeImageSrc('file:///etc/passwd'), undefined)
})

test('recordBattleOutcome preserves full transcripts with caps, and filter/delete history work', () => {
  const longText = 'x'.repeat(20000)
  const hugeImg = 'data:image/png;base64,' + 'A'.repeat(MAX_IMAGE_SRC_CHARS + 1000)
  const realisticImg = 'data:image/png;base64,' + 'B'.repeat(300000)
  const goodImg = 'data:image/png;base64,OKIMG'
  let store = createEmptyBattleStats()
  store = recordBattleOutcome(store, {
    id: 'full-1',
    mode: 'judge',
    prompt: 'Compare Postgres vs SQLite',
    leftBotId: 'gemini',
    rightBotId: 'claudeWeb',
    outcome: 'left',
    judgeBotId: 'grok',
    leftText: longText,
    rightText: 'SQLite is embedded.',
    judgeText: 'WINNER: A',
    leftImages: [{ src: goodImg, alt: 'ok' }, { src: realisticImg, alt: 'realistic' }, { src: hugeImg, alt: 'huge' }],
    leftImageCount: 3,
    leftFirstTokenMs: 120,
    rightFirstTokenMs: 250,
  }).store
  store = recordBattleOutcome(store, {
    id: 'full-2',
    mode: 'debate',
    prompt: 'Tabs vs spaces',
    leftBotId: 'chatgptWeb',
    rightBotId: 'grok',
    outcome: 'tie',
    leftText: 'Tabs flex.',
    rightText: 'Spaces align.',
  }).store

  const saved = store.history.find((h) => h.id === 'full-1')
  assert.ok(saved)
  assert.equal(saved.leftText.length, 16000)
  assert.equal(saved.rightText, 'SQLite is embedded.')
  assert.equal(saved.judgeText, 'WINNER: A')
  assert.equal(saved.leftImages.length, 2)
  assert.equal(saved.leftImages[0].src, goodImg)
  assert.equal(saved.leftImages[1].src, realisticImg)
  assert.equal(saved.leftImageCount, 3)
  assert.equal(saved.leftFirstTokenMs, 120)

  assert.equal(filterBattleHistory(store.history, 'postgres').length, 1)
  assert.equal(filterBattleHistory(store.history, 'spaces').length, 1)
  assert.equal(filterBattleHistory(store.history, '').length, 2)

  const afterDelete = deleteBattleMatch(store, 'full-1')
  assert.equal(afterDelete.history.length, 1)
  assert.equal(afterDelete.history[0].id, 'full-2')
})

test('upsertBattleMatch saves unvoted battles in-place and recordBattleOutcome upgrades without double-counting', () => {
  const inputImg = { src: 'data:image/png;base64,' + 'R'.repeat(300000), alt: 'ref' }
  const leftGenImg = { src: 'data:image/png;base64,' + 'L'.repeat(300000), alt: 'left' }

  let store = createEmptyBattleStats()
  store = upsertBattleMatch(store, {
    id: 'live-1',
    mode: 'debate',
    prompt: 'Local-first beats cloud-only',
    leftBotId: 'gemini',
    rightBotId: 'claudeWeb',
    leftText: 'Opening Pro',
    rightText: '',
    leftRounds: [{ round: 1, label: 'Round 1 · Opening (Pro)', text: 'Opening Pro', elapsedMs: 500 }],
    inputImage: inputImg,
    timestamp: '2026-12-25T02:00:00.000Z',
  })

  assert.equal(store.history.length, 1)
  assert.equal(store.history[0].outcome, 'unvoted')
  assert.equal(store.history[0].eloDeltaLeft, 0)
  assert.equal(store.history[0].eloDeltaRight, 0)
  assert.equal(Object.keys(store.models).length, 0)

  // Update same battle in-place with round 2, images, error, and judge verdict
  store = upsertBattleMatch(store, {
    id: 'live-1',
    mode: 'debate',
    prompt: 'Local-first beats cloud-only',
    leftBotId: 'gemini',
    rightBotId: 'claudeWeb',
    judgeBotId: 'grok',
    leftText: 'Rebuttal Pro',
    rightText: 'Rebuttal Con',
    leftError: null,
    rightError: 'Timed out after 60s',
    leftRounds: [
      { round: 1, label: 'Round 1 · Opening (Pro)', text: 'Opening Pro', elapsedMs: 500 },
      { round: 2, label: 'Round 2 · Rebuttal (Pro)', text: 'Rebuttal Pro', elapsedMs: 800 },
    ],
    rightRounds: [
      { round: 1, label: 'Round 1 · Opening (Con)', text: 'Opening Con', elapsedMs: 600 },
      { round: 2, label: 'Round 2 · Rebuttal (Con)', text: 'Rebuttal Con', elapsedMs: 900 },
    ],
    judgeText: 'WINNER: A',
    leftImages: [leftGenImg],
    leftImageCount: 1,
  })

  assert.equal(store.history.length, 1)
  assert.equal(store.history[0].timestamp, '2026-12-25T02:00:00.000Z')
  assert.equal(store.history[0].outcome, 'unvoted')
  assert.equal(store.history[0].leftRounds.length, 2)
  assert.equal(store.history[0].rightError, 'Timed out after 60s')
  assert.equal(store.history[0].judgeText, 'WINNER: A')
  assert.equal(store.history[0].leftImages[0].src, leftGenImg.src)
  assert.equal(store.history[0].inputImage.src, inputImg.src)
  assert.equal(filterBattleHistory(store.history, 'unvoted').length, 1)

  const md = formatBattleAsMarkdown({
    mode: 'debate',
    prompt: 'Local-first beats cloud-only',
    leftName: 'Gemini',
    rightName: 'Claude',
    leftText: 'Rebuttal Pro',
    rightText: 'Rebuttal Con',
    outcome: 'unvoted',
  })
  assert.match(md, /winner: "Unvoted"/)

  // Vote upgrades the existing unvoted match in-place
  const voted = recordBattleOutcome(store, {
    id: 'live-1',
    mode: 'debate',
    prompt: 'Local-first beats cloud-only',
    leftBotId: 'gemini',
    rightBotId: 'claudeWeb',
    outcome: 'left',
    leftText: 'Rebuttal Pro',
    rightText: 'Rebuttal Con',
  })
  store = voted.store
  assert.equal(store.history.length, 1)
  assert.equal(store.history[0].outcome, 'left')
  assert.equal(store.history[0].timestamp, '2026-12-25T02:00:00.000Z')
  assert.equal(voted.eloDelta.left, 16)
  assert.equal(store.models.gemini.elo, 1216)
  assert.equal(store.models.gemini.wins, 1)
  assert.equal(store.models.claudeWeb.elo, 1184)
  assert.equal(store.history[0].leftImages[0].src, leftGenImg.src)
  assert.equal(store.history[0].inputImage.src, inputImg.src)

  // Calling recordBattleOutcome again with the same already-voted id does NOT double-count Elo
  const duplicateVote = recordBattleOutcome(store, {
    id: 'live-1',
    mode: 'debate',
    prompt: 'Local-first beats cloud-only',
    leftBotId: 'gemini',
    rightBotId: 'claudeWeb',
    outcome: 'right',
  })
  assert.equal(duplicateVote.store.history.length, 1)
  assert.equal(duplicateVote.store.models.gemini.elo, 1216)
  assert.equal(duplicateVote.store.models.gemini.wins, 1)
  assert.equal(duplicateVote.eloDelta.left, 16)
  assert.equal(duplicateVote.store.history[0].outcome, 'left')
})
