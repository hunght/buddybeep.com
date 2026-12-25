export type BattleModeId = 'classic' | 'image' | 'blind' | 'judge' | 'debate' | 'speed' | 'gauntlet'
export type BattleVoteOutcome = 'left' | 'right' | 'tie' | 'both_bad'
export type BattleMatchOutcome = BattleVoteOutcome | 'unvoted'
export type BattleSide = 'left' | 'right'
export type ChallengeCategory = 'all' | 'image' | 'coding' | 'creative' | 'debate' | 'logic' | 'eli5' | 'wild'

export interface BattleModeMeta {
  id: BattleModeId
  label: string
  shortLabel: string
  tagline: string
  description: string
  placeholder: string
}

export const BATTLE_MODES: BattleModeMeta[] = [
  {
    id: 'classic',
    label: 'Classic Duel',
    shortLabel: 'Classic',
    tagline: 'Head-to-head showdown',
    description: 'Send one prompt to two models side by side and crown the winner.',
    placeholder: 'Ask both models anything…',
  },
  {
    id: 'image',
    label: 'Image Arena',
    shortLabel: 'Images',
    tagline: 'Compare 2 image generators',
    description: 'Send an image prompt (plus an optional reference image) and compare outputs side by side or with a split slider.',
    placeholder: 'Describe an image to generate (or attach a reference image)…',
  },
  {
    id: 'blind',
    label: 'Blind Arena',
    shortLabel: 'Blind',
    tagline: 'No brand bias',
    description: 'Models are shuffled and masked as Contender A and B until you vote.',
    placeholder: 'Test both mystery contenders…',
  },
  {
    id: 'judge',
    label: 'AI Judge',
    shortLabel: 'Judge',
    tagline: '3-model auto-score',
    description: 'A 3rd model grades both responses on Clarity, Accuracy, and Creativity.',
    placeholder: 'Give the contenders a prompt for the AI Judge…',
  },
  {
    id: 'debate',
    label: 'Debate Ring',
    shortLabel: 'Debate',
    tagline: 'Multi-round sparring',
    description: 'Left argues Pro, Right argues Con, with rebuttal rounds back-to-back.',
    placeholder: 'Enter a debate motion (e.g., Tabs are better than spaces)…',
  },
  {
    id: 'speed',
    label: 'Speed Race',
    shortLabel: 'Speed',
    tagline: 'Live time trial',
    description: 'Race live stopwatch, time-to-first-token, and chars/sec alongside quality.',
    placeholder: 'Send a prompt to clock both contenders…',
  },
  {
    id: 'gauntlet',
    label: 'Gauntlet',
    shortLabel: 'Gauntlet',
    tagline: 'King of the Hill',
    description: 'The winner keeps the throne and streak while new challengers rotate in.',
    placeholder: 'Challenge the reigning champion…',
  },
]

export function getBattleModeMeta(mode: BattleModeId): BattleModeMeta {
  return BATTLE_MODES.find((m) => m.id === mode) ?? BATTLE_MODES[0]
}

export interface ChallengeCategoryMeta {
  id: ChallengeCategory
  label: string
}

export const CHALLENGE_CATEGORIES: ChallengeCategoryMeta[] = [
  { id: 'all', label: 'All' },
  { id: 'image', label: 'Images' },
  { id: 'coding', label: 'Coding' },
  { id: 'creative', label: 'Roast & Wit' },
  { id: 'debate', label: 'Debate' },
  { id: 'logic', label: 'Logic' },
  { id: 'eli5', label: 'ELI5' },
  { id: 'wild', label: 'Wildcard' },
]

export interface BattleChallenge {
  id: string
  category: Exclude<ChallengeCategory, 'all'>
  title: string
  prompt: string
}

export const BATTLE_CHALLENGES: BattleChallenge[] = [
  {
    id: 'img-ramen',
    category: 'image',
    title: 'Cyberpunk Ramen Stall',
    prompt: 'Generate a cinematic photo of a cozy cyberpunk ramen stall in heavy rain at night, glowing neon kanji reflections on wet asphalt, warm steam rising, 35mm film grain.',
  },
  {
    id: 'img-app-icon',
    category: 'image',
    title: 'Minimalist 3D App Icon',
    prompt: 'Design a clean minimalist 3D app icon of a friendly glowing soundwave fox on a soft matte lavender squircle background, studio softbox lighting, centered composition.',
  },
  {
    id: 'img-desk',
    category: 'image',
    title: 'Cozy Isometric Desk',
    prompt: 'Create a detailed isometric illustration of a sunlit developer desk with two ultrawide monitors, mechanical keyboard, potted monstera, steaming matcha latte, and a sleeping cat.',
  },
  {
    id: 'img-product',
    category: 'image',
    title: 'Studio Product Shot',
    prompt: 'Generate a luxury editorial product photo of a matte black insulated espresso tumbler resting on wet volcanic basalt rock with soft morning rim lighting and subtle mist.',
  },
  {
    id: 'img-stickers',
    category: 'image',
    title: 'Developer Sticker Pack',
    prompt: 'Illustrate a crisp die-cut sticker sheet with 4 playful developer mascots (coffee bug, rubber duck, terminal wizard, rocket ship), thick white borders, flat vibrant vector style.',
  },
  {
    id: 'img-poster',
    category: 'image',
    title: 'Retro Travel Poster',
    prompt: 'Paint a vintage 1960s mid-century screenprint travel poster of Kyoto bamboo groves at golden hour with geometric silhouettes, warm ochre and teal palette, no text.',
  },
  {
    id: 'code-debounce',
    category: 'coding',
    title: 'Zero-bug debounce',
    prompt: 'Write a concise TypeScript debounce function with proper types, a cancel() method, and one subtle edge case to watch out for.',
  },
  {
    id: 'code-sql',
    category: 'coding',
    title: 'SQL optimization duel',
    prompt: 'Explain the top 3 reasons a PostgreSQL query with a WHERE + ORDER BY still does a sequential scan, with crisp fixes.',
  },
  {
    id: 'code-regex',
    category: 'coding',
    title: 'Regex vs parser',
    prompt: 'Someone tries to validate nested HTML tags with a single regex. Give a funny 2-line reality check and show the clean real-world alternative.',
  },
  {
    id: 'code-debug',
    category: 'coding',
    title: 'Async race mystery',
    prompt: 'A React useEffect fetches data when a search query changes, and stale responses occasionally overwrite newer ones. Give the cleanest fix in 10 lines.',
  },
  {
    id: 'creative-roast',
    category: 'creative',
    title: 'Roast a meeting',
    prompt: 'Write a witty 4-line roast of a "quick 15-minute sync" that turns into a 90-minute slide deck tour.',
  },
  {
    id: 'creative-haiku',
    category: 'creative',
    title: 'Prod outage haikus',
    prompt: 'Write 3 sharp haikus telling the story of a Friday 4:58 PM deploy that wakes up the on-call engineer.',
  },
  {
    id: 'creative-pitch',
    category: 'creative',
    title: 'Absurd startup pitch',
    prompt: 'Pitch a wildly useless SaaS startup in 3 punchy sentences as if you are raising a $20M Series A.',
  },
  {
    id: 'creative-email',
    category: 'creative',
    title: 'Polite "no" masterclass',
    prompt: 'Draft a gracious 3-sentence email declining a vague "pick your brain over coffee" request while keeping the relationship warm.',
  },
  {
    id: 'debate-tabs',
    category: 'debate',
    title: 'Tabs vs spaces',
    prompt: 'Indentation with tabs is strictly superior to spaces for modern software teams.',
  },
  {
    id: 'debate-remote',
    category: 'debate',
    title: 'Remote vs office',
    prompt: 'Fully remote engineering teams outperform hybrid teams over a 5-year horizon.',
  },
  {
    id: 'debate-mono',
    category: 'debate',
    title: 'Monolith vs microservices',
    prompt: 'Most startups under 50 engineers should stay on a modular monolith instead of microservices.',
  },
  {
    id: 'debate-comments',
    category: 'debate',
    title: 'Code comments',
    prompt: 'Inline comments in application code do more harm than good and should mostly be banned.',
  },
  {
    id: 'logic-monty',
    category: 'logic',
    title: 'Bat & ball twist',
    prompt: 'A server and a cache cost $1.10 together. The server costs $1.00 more than the cache. If the cache is discounted 50% tomorrow, how much will the pair cost?',
  },
  {
    id: 'logic-switches',
    category: 'logic',
    title: 'Three switches puzzle',
    prompt: 'Three switches outside a closed room control three incandescent bulbs inside. You can only enter the room once. Solve it clearly in under 5 sentences.',
  },
  {
    id: 'logic-coin',
    category: 'logic',
    title: 'Biased coin fairness',
    prompt: 'You only have a biased coin (heads 70%, tails 30%). How can you generate a perfectly fair 50/50 decision? Prove why it works briefly.',
  },
  {
    id: 'logic-clock',
    category: 'logic',
    title: 'Clock hand angle',
    prompt: 'What is the exact smaller angle between the hour and minute hands of an analog clock at 3:15? Show your reasoning step by step.',
  },
  {
    id: 'eli5-tls',
    category: 'eli5',
    title: 'HTTPS handshake',
    prompt: 'Explain how HTTPS keeps your credit card safe on public Wi-Fi to a curious 10-year-old using a mailbox analogy.',
  },
  {
    id: 'eli5-git',
    category: 'eli5',
    title: 'Git rebase vs merge',
    prompt: 'Explain git rebase vs git merge in 4 plain sentences that finally make a junior developer say "oh, I get it!"',
  },
  {
    id: 'eli5-dns',
    category: 'eli5',
    title: 'How DNS works',
    prompt: 'Explain what happens during a DNS lookup in under 80 words without using the words "protocol", "packet", or "hierarchy".',
  },
  {
    id: 'eli5-quantum',
    category: 'eli5',
    title: 'Vector embeddings',
    prompt: 'Explain vector embeddings and semantic search using only food or kitchen analogies in under 100 words.',
  },
  {
    id: 'wild-interview',
    category: 'wild',
    title: 'Time-travel bug report',
    prompt: 'A software engineer from 1998 wakes up today and inspects a modern web app build pipeline. Write their 5-bullet reaction.',
  },
  {
    id: 'wild-speed',
    category: 'wild',
    title: '60-second briefing',
    prompt: 'Give 5 genuinely surprising, lesser-known facts about the deep ocean, each in one crisp sentence.',
  },
  {
    id: 'wild-decision',
    category: 'wild',
    title: 'Career fork matrix',
    prompt: 'Help someone choose between joining a 12-person seed startup or a stable big-tech team. Give 3 sharp questions that cut through the noise.',
  },
  {
    id: 'wild-plan',
    category: 'wild',
    title: 'Weekend micro-app',
    prompt: 'Propose one clever, build-in-a-weekend browser extension idea that solves a real daily annoyance and hasn’t been beaten to death.',
  },
]

export function buildImageBattlePrompt({
  prompt,
  hasInputImage,
}: {
  prompt: string
  hasInputImage: boolean
}): string {
  const trimmed = prompt.trim()
  if (hasInputImage) {
    return trimmed || 'Create a refined, creative re-imagination of this image.'
  }
  if (!trimmed) {
    return 'Generate an image: cozy sunlit reading nook overlooking misty mountains.'
  }
  if (/^(generate|create|draw|paint|illustrate|design|render|make|sketch|photo|picture)\b/i.test(trimmed)) {
    return trimmed
  }
  return `Generate an image: ${trimmed}`
}

export function pickRandomChallenge(
  category: ChallengeCategory = 'all',
  excludeId?: string,
  rng: () => number = Math.random,
): BattleChallenge {
  const scoped =
    category === 'all' ? BATTLE_CHALLENGES : BATTLE_CHALLENGES.filter((c) => c.category === category)
  const pool = scoped.length ? scoped : BATTLE_CHALLENGES
  const filtered = excludeId && pool.length > 1 ? pool.filter((c) => c.id !== excludeId) : pool
  const idx = Math.min(filtered.length - 1, Math.max(0, Math.floor(rng() * filtered.length)))
  return filtered[idx]
}

export function pickRandomMatchup<T extends string>(
  botIds: T[],
  currentLeft?: T,
  currentRight?: T,
  rng: () => number = Math.random,
): { left: T; right: T; judge?: T } | null {
  if (!botIds.length) return null
  if (botIds.length === 1) return { left: botIds[0], right: botIds[0] }

  const shuffled = [...botIds]
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
  }

  const left = shuffled[0]
  let right = shuffled[1]
  // Avoid returning the exact same pair when there are 3+ bots
  if (
    botIds.length >= 3 &&
    currentLeft &&
    currentRight &&
    ((left === currentLeft && right === currentRight) ||
      (left === currentRight && right === currentLeft))
  ) {
    right = shuffled[2]
  }
  const judge = shuffled.find((id) => id !== left && id !== right)
  return { left, right, ...(judge !== undefined ? { judge } : {}) }
}

export interface BlindAssignment<T extends string> {
  swapped: boolean
  leftBotId: T
  rightBotId: T
}

export function assignBlindSides<T extends string>(
  botA: T,
  botB: T,
  rng: () => number = Math.random,
): BlindAssignment<T> {
  const swapped = rng() >= 0.5
  return {
    swapped,
    leftBotId: swapped ? botB : botA,
    rightBotId: swapped ? botA : botB,
  }
}

export function pickNextGauntletChallenger<T extends string>(
  enabledBotIds: T[],
  championId: T,
  recentChallengers: T[] = [],
  rng: () => number = Math.random,
): T {
  const others = enabledBotIds.filter((id) => id !== championId)
  if (!others.length) return championId
  if (others.length === 1) return others[0]

  const recentSet = new Set(recentChallengers)
  const fresh = others.filter((id) => !recentSet.has(id))
  const candidates = fresh.length
    ? fresh
    : others.filter((id) => id !== recentChallengers[recentChallengers.length - 1])
  const pool = candidates.length ? candidates : others
  const idx = Math.min(pool.length - 1, Math.max(0, Math.floor(rng() * pool.length)))
  return pool[idx]
}

export function buildDebatePrompt({
  motion,
  side,
  round,
  opponentLastReply,
}: {
  motion: string
  side: 'pro' | 'con'
  round: number
  opponentLastReply?: string
}): string {
  const stance = side === 'pro' ? 'FOR (Pro)' : 'AGAINST (Con)'
  const cleanMotion = motion.trim()
  if (round <= 1 || !opponentLastReply?.trim()) {
    return [
      `We are in Round 1 of a structured debate.`,
      `Motion: "${cleanMotion}"`,
      `Your assigned side: ${stance}.`,
      `Deliver a sharp, persuasive opening statement in under 140 words. Lead with your strongest argument and one concrete example.`,
    ].join('\n\n')
  }
  return [
    `We are in Round ${round} (Rebuttal) of a structured debate.`,
    `Motion: "${cleanMotion}"`,
    `Your assigned side: ${stance}.`,
    `Your opponent just argued:\n"""\n${opponentLastReply.trim()}\n"""`,
    `Directly dismantle their weakest point and reinforce your position in under 140 words.`,
  ].join('\n\n')
}

export interface JudgeScoreSet {
  clarity: number
  accuracy: number
  creativity: number
  total: number
}

export interface ParsedJudgeVerdict {
  winner: 'left' | 'right' | 'tie' | null
  scores?: {
    a: JudgeScoreSet
    b: JudgeScoreSet
  }
  summary: string
}

export function buildJudgePrompt({
  userPrompt,
  responseA,
  responseB,
}: {
  userPrompt: string
  responseA: string
  responseB: string
}): string {
  return [
    `You are an impartial, sharp AI Judge evaluating two anonymous answers to the same prompt.`,
    `Prompt:\n"""\n${userPrompt.trim()}\n"""`,
    `Response A:\n"""\n${responseA.trim()}\n"""`,
    `Response B:\n"""\n${responseB.trim()}\n"""`,
    `Score both responses from 1 to 10 on Clarity, Accuracy, and Creativity. Then give a concise 2-sentence verdict.`,
    `Use this exact format:`,
    `SCORE_A: Clarity=<n>, Accuracy=<n>, Creativity=<n>`,
    `SCORE_B: Clarity=<n>, Accuracy=<n>, Creativity=<n>`,
    `VERDICT: <2-sentence comparison>`,
    `WINNER: A | B | TIE`,
  ].join('\n\n')
}

function parseScoreLine(rawText: string, label: 'SCORE_A' | 'SCORE_B'): JudgeScoreSet | undefined {
  const re = new RegExp(
    `${label}\\s*:\\s*Clarity\\s*=\\s*(\\d+(?:\\.\\d+)?)\\s*,?\\s*Accuracy\\s*=\\s*(\\d+(?:\\.\\d+)?)\\s*,?\\s*Creativity\\s*=\\s*(\\d+(?:\\.\\d+)?)`,
    'i',
  )
  const match = rawText.match(re)
  if (!match) return undefined
  const clamp = (n: number) => Math.max(1, Math.min(10, Math.round(n * 10) / 10))
  const clarity = clamp(Number(match[1]))
  const accuracy = clamp(Number(match[2]))
  const creativity = clamp(Number(match[3]))
  return {
    clarity,
    accuracy,
    creativity,
    total: Math.round((clarity + accuracy + creativity) * 10) / 10,
  }
}

export function parseJudgeVerdict(rawText: string): ParsedJudgeVerdict {
  const text = rawText.trim()
  if (!text) return { winner: null, summary: '' }

  const aScores = parseScoreLine(text, 'SCORE_A')
  const bScores = parseScoreLine(text, 'SCORE_B')
  const scores = aScores && bScores ? { a: aScores, b: bScores } : undefined

  const winnerMatch = text.match(/WINNER\s*:\s*\*{0,2}\s*(RESPONSE\s+)?(A|B|TIE)\b/i)
  let winner: 'left' | 'right' | 'tie' | null = null
  if (winnerMatch) {
    const token = winnerMatch[2].toUpperCase()
    winner = token === 'A' ? 'left' : token === 'B' ? 'right' : 'tie'
  } else if (scores) {
    if (scores.a.total > scores.b.total) winner = 'left'
    else if (scores.b.total > scores.a.total) winner = 'right'
    else winner = 'tie'
  }

  const verdictMatch = text.match(/VERDICT\s*:\s*(.+?)(?:\n\s*WINNER\s*:|$)/is)
  const summary = (verdictMatch ? verdictMatch[1] : text).trim()

  return {
    winner,
    ...(scores ? { scores } : {}),
    summary,
  }
}

export const DEFAULT_ELO = 1200
export const ELO_K_FACTOR = 32
export const MAX_HISTORY_ENTRIES = 200

export function calculateEloDelta(
  ratingA: number,
  ratingB: number,
  outcome: 'left' | 'right' | 'tie',
  kFactor = ELO_K_FACTOR,
): { deltaA: number; deltaB: number; nextA: number; nextB: number } {
  const expectedA = 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400))
  const scoreA = outcome === 'left' ? 1 : outcome === 'right' ? 0 : 0.5
  const deltaA = Math.round(kFactor * (scoreA - expectedA))
  const deltaB = -deltaA
  return {
    deltaA,
    deltaB,
    nextA: ratingA + deltaA,
    nextB: ratingB + deltaB,
  }
}

export interface ModelBattleStats {
  botId: string
  elo: number
  wins: number
  losses: number
  ties: number
  bothBad: number
  matches: number
  currentStreak: number
  bestStreak: number
  avgMs: number | null
  speedSamples: number
}

export interface BattleMatchRecord {
  id: string
  timestamp: string
  mode: BattleModeId
  prompt: string
  leftBotId: string
  rightBotId: string
  outcome: BattleMatchOutcome
  judgeBotId?: string
  eloDeltaLeft: number
  eloDeltaRight: number
  leftMs?: number | null
  rightMs?: number | null
  leftFirstTokenMs?: number | null
  rightFirstTokenMs?: number | null
  leftText?: string
  rightText?: string
  leftError?: string
  rightError?: string
  leftRounds?: BattleExportRound[]
  rightRounds?: BattleExportRound[]
  judgeText?: string
  leftImages?: Array<{ src: string; alt?: string }>
  rightImages?: Array<{ src: string; alt?: string }>
  leftImageCount?: number
  rightImageCount?: number
  inputImage?: { src: string; alt?: string }
  blindSwapped?: boolean
}

export interface UpsertBattleMatchInput {
  id: string
  mode: BattleModeId
  prompt: string
  leftBotId: string
  rightBotId: string
  judgeBotId?: string
  leftMs?: number | null
  rightMs?: number | null
  leftFirstTokenMs?: number | null
  rightFirstTokenMs?: number | null
  leftText?: string
  rightText?: string
  leftError?: string | null
  rightError?: string | null
  leftRounds?: BattleExportRound[]
  rightRounds?: BattleExportRound[]
  judgeText?: string
  leftImages?: Array<{ src: string; alt?: string }>
  rightImages?: Array<{ src: string; alt?: string }>
  leftImageCount?: number
  rightImageCount?: number
  inputImage?: { src: string; alt?: string }
  blindSwapped?: boolean
  timestamp?: string
}

export interface BattleStatsStore {
  models: Record<string, ModelBattleStats>
  history: BattleMatchRecord[]
}

export function createEmptyBattleStats(): BattleStatsStore {
  return { models: {}, history: [] }
}

function getOrCreateModelStats(store: BattleStatsStore, botId: string): ModelBattleStats {
  const existing = store.models[botId]
  if (existing) return { ...existing }
  return {
    botId,
    elo: DEFAULT_ELO,
    wins: 0,
    losses: 0,
    ties: 0,
    bothBad: 0,
    matches: 0,
    currentStreak: 0,
    bestStreak: 0,
    avgMs: null,
    speedSamples: 0,
  }
}

function addSpeedSample(stats: ModelBattleStats, elapsedMs?: number | null): ModelBattleStats {
  if (typeof elapsedMs !== 'number' || !Number.isFinite(elapsedMs) || elapsedMs <= 0) {
    return stats
  }
  const prevSamples = stats.speedSamples
  const nextSamples = prevSamples + 1
  const prevAvg = stats.avgMs ?? 0
  const nextAvg = Math.round((prevAvg * prevSamples + elapsedMs) / nextSamples)
  return { ...stats, avgMs: nextAvg, speedSamples: nextSamples }
}

const MAX_PROMPT_CHARS = 4000
const MAX_REPLY_CHARS = 16000
const MAX_JUDGE_CHARS = 8000
export const MAX_IMAGE_SRC_CHARS = 4_000_000

function trimSavedImage(img?: { src: string; alt?: string }) {
  if (!img || typeof img.src !== 'string' || img.src.length > MAX_IMAGE_SRC_CHARS) return undefined
  return { src: img.src, ...(img.alt ? { alt: img.alt } : {}) }
}

function trimSavedImages(images?: Array<{ src: string; alt?: string }>) {
  if (!images?.length) return undefined
  const kept = images
    .map((img) => trimSavedImage(img))
    .filter((img): img is { src: string; alt?: string } => Boolean(img))
    .slice(0, 4)
  return kept.length ? kept : undefined
}

function trimSavedRounds(rounds?: BattleExportRound[]) {
  if (!rounds?.length) return undefined
  return rounds.slice(0, 6).map((r) => ({
    ...r,
    text: (r.text ?? '').slice(0, MAX_REPLY_CHARS),
  }))
}

function mergeBattleEntry(
  existing: BattleMatchRecord | undefined,
  input: UpsertBattleMatchInput,
  overrides: { outcome: BattleMatchOutcome; eloDeltaLeft: number; eloDeltaRight: number },
): BattleMatchRecord {
  const savedLeftImages =
    input.leftImages !== undefined ? trimSavedImages(input.leftImages) : existing?.leftImages
  const savedRightImages =
    input.rightImages !== undefined ? trimSavedImages(input.rightImages) : existing?.rightImages
  const savedInputImage =
    input.inputImage !== undefined ? trimSavedImage(input.inputImage) : existing?.inputImage
  const savedLeftRounds =
    input.leftRounds !== undefined ? trimSavedRounds(input.leftRounds) : existing?.leftRounds
  const savedRightRounds =
    input.rightRounds !== undefined ? trimSavedRounds(input.rightRounds) : existing?.rightRounds

  const leftText =
    input.leftText !== undefined ? input.leftText.slice(0, MAX_REPLY_CHARS) : existing?.leftText
  const rightText =
    input.rightText !== undefined ? input.rightText.slice(0, MAX_REPLY_CHARS) : existing?.rightText
  const judgeText =
    input.judgeText !== undefined
      ? input.judgeText
        ? input.judgeText.slice(0, MAX_JUDGE_CHARS)
        : undefined
      : existing?.judgeText

  const leftError =
    input.leftError !== undefined
      ? input.leftError
        ? input.leftError.slice(0, 1000)
        : undefined
      : existing?.leftError
  const rightError =
    input.rightError !== undefined
      ? input.rightError
        ? input.rightError.slice(0, 1000)
        : undefined
      : existing?.rightError

  const leftMs = input.leftMs !== undefined ? input.leftMs : existing?.leftMs
  const rightMs = input.rightMs !== undefined ? input.rightMs : existing?.rightMs
  const leftFirstTokenMs =
    input.leftFirstTokenMs !== undefined ? input.leftFirstTokenMs : existing?.leftFirstTokenMs
  const rightFirstTokenMs =
    input.rightFirstTokenMs !== undefined ? input.rightFirstTokenMs : existing?.rightFirstTokenMs
  const leftImageCount =
    input.leftImageCount !== undefined ? input.leftImageCount : existing?.leftImageCount
  const rightImageCount =
    input.rightImageCount !== undefined ? input.rightImageCount : existing?.rightImageCount
  const judgeBotId = input.judgeBotId !== undefined ? input.judgeBotId : existing?.judgeBotId
  const blindSwapped = input.blindSwapped !== undefined ? input.blindSwapped : existing?.blindSwapped

  return {
    id: input.id,
    timestamp: existing?.timestamp ?? input.timestamp ?? new Date().toISOString(),
    mode: input.mode,
    prompt: input.prompt.trim().slice(0, MAX_PROMPT_CHARS),
    leftBotId: input.leftBotId,
    rightBotId: input.rightBotId,
    outcome: overrides.outcome,
    ...(judgeBotId ? { judgeBotId } : {}),
    eloDeltaLeft: overrides.eloDeltaLeft,
    eloDeltaRight: overrides.eloDeltaRight,
    ...(leftMs !== undefined ? { leftMs } : {}),
    ...(rightMs !== undefined ? { rightMs } : {}),
    ...(leftFirstTokenMs !== undefined ? { leftFirstTokenMs } : {}),
    ...(rightFirstTokenMs !== undefined ? { rightFirstTokenMs } : {}),
    ...(leftText !== undefined ? { leftText } : {}),
    ...(rightText !== undefined ? { rightText } : {}),
    ...(leftError ? { leftError } : {}),
    ...(rightError ? { rightError } : {}),
    ...(savedLeftRounds ? { leftRounds: savedLeftRounds } : {}),
    ...(savedRightRounds ? { rightRounds: savedRightRounds } : {}),
    ...(judgeText ? { judgeText } : {}),
    ...(savedLeftImages ? { leftImages: savedLeftImages } : {}),
    ...(savedRightImages ? { rightImages: savedRightImages } : {}),
    ...(leftImageCount ? { leftImageCount } : {}),
    ...(rightImageCount ? { rightImageCount } : {}),
    ...(savedInputImage ? { inputImage: savedInputImage } : {}),
    ...(blindSwapped !== undefined ? { blindSwapped } : {}),
  }
}

export function upsertBattleMatch(store: BattleStatsStore, input: UpsertBattleMatchInput): BattleStatsStore {
  const existingIndex = store.history.findIndex((item) => item.id === input.id)
  const existing = existingIndex >= 0 ? store.history[existingIndex] : undefined
  const entry = mergeBattleEntry(existing, input, {
    outcome: existing?.outcome ?? 'unvoted',
    eloDeltaLeft: existing?.eloDeltaLeft ?? 0,
    eloDeltaRight: existing?.eloDeltaRight ?? 0,
  })
  const nextHistory =
    existingIndex >= 0
      ? store.history.map((item, idx) => (idx === existingIndex ? entry : item))
      : [entry, ...store.history].slice(0, MAX_HISTORY_ENTRIES)
  return {
    models: store.models,
    history: nextHistory,
  }
}

export function recordBattleOutcome(
  store: BattleStatsStore,
  input: UpsertBattleMatchInput & {
    outcome: BattleVoteOutcome
  },
): { store: BattleStatsStore; eloDelta: { left: number; right: number } } {
  const existingIndex = store.history.findIndex((item) => item.id === input.id)
  const existing = existingIndex >= 0 ? store.history[existingIndex] : undefined

  if (existing && existing.outcome !== 'unvoted') {
    const merged = mergeBattleEntry(existing, input, {
      outcome: existing.outcome,
      eloDeltaLeft: existing.eloDeltaLeft,
      eloDeltaRight: existing.eloDeltaRight,
    })
    return {
      store: {
        models: store.models,
        history: store.history.map((item, idx) => (idx === existingIndex ? merged : item)),
      },
      eloDelta: { left: existing.eloDeltaLeft, right: existing.eloDeltaRight },
    }
  }

  const isSameModel = input.leftBotId === input.rightBotId
  const leftStats = addSpeedSample(getOrCreateModelStats(store, input.leftBotId), input.leftMs)
  const rightStats = isSameModel
    ? leftStats
    : addSpeedSample(getOrCreateModelStats(store, input.rightBotId), input.rightMs)

  let deltaLeft = 0
  let deltaRight = 0

  if (input.outcome === 'both_bad') {
    leftStats.bothBad += 1
    leftStats.matches += 1
    leftStats.currentStreak = 0
    if (!isSameModel) {
      rightStats.bothBad += 1
      rightStats.matches += 1
      rightStats.currentStreak = 0
    }
  } else {
    if (!isSameModel) {
      const elo = calculateEloDelta(leftStats.elo, rightStats.elo, input.outcome)
      deltaLeft = elo.deltaA
      deltaRight = elo.deltaB
      leftStats.elo = elo.nextA
      rightStats.elo = elo.nextB
    }
    leftStats.matches += 1
    if (!isSameModel) rightStats.matches += 1

    if (input.outcome === 'left') {
      leftStats.wins += 1
      leftStats.currentStreak += 1
      leftStats.bestStreak = Math.max(leftStats.bestStreak, leftStats.currentStreak)
      if (!isSameModel) {
        rightStats.losses += 1
        rightStats.currentStreak = 0
      }
    } else if (input.outcome === 'right') {
      if (!isSameModel) {
        rightStats.wins += 1
        rightStats.currentStreak += 1
        rightStats.bestStreak = Math.max(rightStats.bestStreak, rightStats.currentStreak)
      }
      leftStats.losses += 1
      leftStats.currentStreak = 0
    } else {
      leftStats.ties += 1
      if (!isSameModel) rightStats.ties += 1
    }
  }

  const nextModels: Record<string, ModelBattleStats> = {
    ...store.models,
    [input.leftBotId]: leftStats,
    ...(isSameModel ? {} : { [input.rightBotId]: rightStats }),
  }

  const entry = mergeBattleEntry(existing, input, {
    outcome: input.outcome,
    eloDeltaLeft: deltaLeft,
    eloDeltaRight: deltaRight,
  })

  const nextHistory =
    existingIndex >= 0
      ? store.history.map((item, idx) => (idx === existingIndex ? entry : item))
      : [entry, ...store.history].slice(0, MAX_HISTORY_ENTRIES)

  return {
    store: {
      models: nextModels,
      history: nextHistory,
    },
    eloDelta: { left: deltaLeft, right: deltaRight },
  }
}

export function deleteBattleMatch(store: BattleStatsStore, matchId: string): BattleStatsStore {
  return {
    models: store.models,
    history: store.history.filter((item) => item.id !== matchId),
  }
}

export function filterBattleHistory(history: BattleMatchRecord[], query: string): BattleMatchRecord[] {
  const q = query.trim().toLowerCase()
  if (!q) return history
  return history.filter(
    (item) =>
      item.prompt.toLowerCase().includes(q) ||
      item.mode.toLowerCase().includes(q) ||
      item.outcome.toLowerCase().includes(q) ||
      item.leftBotId.toLowerCase().includes(q) ||
      item.rightBotId.toLowerCase().includes(q) ||
      (item.leftText?.toLowerCase().includes(q) ?? false) ||
      (item.rightText?.toLowerCase().includes(q) ?? false),
  )
}

export interface LeaderboardRow extends ModelBattleStats {
  rank: number
  winRate: number
}

export function rankLeaderboard(store: BattleStatsStore, botIds: string[]): LeaderboardRow[] {
  const uniqueIds = Array.from(new Set([...botIds, ...Object.keys(store.models)]))
  const sorted = uniqueIds
    .map((id) => getOrCreateModelStats(store, id))
    .sort((a, b) => {
      if (b.elo !== a.elo) return b.elo - a.elo
      const rateA = a.matches ? a.wins / a.matches : 0
      const rateB = b.matches ? b.wins / b.matches : 0
      if (rateB !== rateA) return rateB - rateA
      return b.wins - a.wins
    })
  return sorted.map((row, index) => ({
    ...row,
    rank: index + 1,
    winRate: row.matches ? Math.round((row.wins / row.matches) * 100) : 0,
  }))
}

export function buildBattleExportFilename(mode: BattleModeId, date = new Date()): string {
  const day = date.toISOString().slice(0, 10)
  return `buddybeep-battle-${mode}-${day}.md`
}

export interface BattleExportRound {
  round: number
  label: string
  text: string
  elapsedMs?: number | null
}

export function formatBattleAsMarkdown({
  mode,
  prompt,
  leftName,
  rightName,
  leftText,
  rightText,
  leftRounds,
  rightRounds,
  leftMs,
  rightMs,
  leftImageCount,
  rightImageCount,
  hasInputImage,
  judgeName,
  judgeText,
  outcome,
  date = new Date(),
}: {
  mode: BattleModeId
  prompt: string
  leftName: string
  rightName: string
  leftText: string
  rightText: string
  leftRounds?: BattleExportRound[]
  rightRounds?: BattleExportRound[]
  leftMs?: number | null
  rightMs?: number | null
  leftImageCount?: number
  rightImageCount?: number
  hasInputImage?: boolean
  judgeName?: string
  judgeText?: string
  outcome?: BattleMatchOutcome | null
  date?: Date
}): string {
  const modeMeta = getBattleModeMeta(mode)
  const outcomeLabel =
    outcome === 'left'
      ? leftName
      : outcome === 'right'
        ? rightName
        : outcome === 'tie'
          ? 'Tie'
          : outcome === 'both_bad'
            ? 'Both bad'
            : outcome === 'unvoted'
              ? 'Unvoted'
              : 'Pending'

  const fmtTime = (ms?: number | null) =>
    typeof ms === 'number' && ms > 0 ? ` (${(ms / 1000).toFixed(2)}s)` : ''
  const fmtImgNote = (count?: number) =>
    count && count > 0 ? `\n\n_Generated images: ${count}_` : ''

  const lines = [
    '---',
    `title: ${JSON.stringify(`AI Battle: ${leftName} vs ${rightName}`)}`,
    `mode: ${JSON.stringify(modeMeta.label)}`,
    `winner: ${JSON.stringify(outcomeLabel)}`,
    ...(hasInputImage ? ['input_image: true'] : []),
    `date: ${date.toISOString()}`,
    'source: buddybeep',
    '---',
    '',
    `## Prompt`,
    '',
    hasInputImage ? `_[Reference image attached]_\n\n${prompt.trim()}` : prompt.trim(),
    '',
    '---',
    '',
    `## ${leftName}${fmtTime(leftMs)}`,
    '',
  ]

  if (leftRounds && leftRounds.length > 1) {
    for (const r of leftRounds) {
      lines.push(`### ${r.label}${fmtTime(r.elapsedMs)}`, '', r.text.trim(), '')
    }
  } else {
    lines.push(`${leftText.trim()}${fmtImgNote(leftImageCount)}`.trim(), '')
  }

  lines.push('---', '', `## ${rightName}${fmtTime(rightMs)}`, '')

  if (rightRounds && rightRounds.length > 1) {
    for (const r of rightRounds) {
      lines.push(`### ${r.label}${fmtTime(r.elapsedMs)}`, '', r.text.trim(), '')
    }
  } else {
    lines.push(`${rightText.trim()}${fmtImgNote(rightImageCount)}`.trim(), '')
  }

  if (judgeName && judgeText?.trim()) {
    lines.push('---', '', `## AI Judge (${judgeName})`, '', judgeText.trim(), '')
  }

  lines.push('---', '', `**Outcome:** ${outcomeLabel}`)
  return lines.join('\n')
}
