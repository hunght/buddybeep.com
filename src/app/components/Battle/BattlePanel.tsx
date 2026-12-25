import { useAtom } from 'jotai'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  FiArrowRight,
  FiDownload,
  FiEye,
  FiMessageCircle,
  FiRefreshCw,
  FiShield,
  FiShuffle,
  FiSliders,
  FiThumbsDown,
  FiTrendingUp,
} from 'react-icons/fi'
import { BotId } from '~app/bots'
import { OutputImage } from '~app/bots/abstract-bot'
import Button from '~app/components/Button'
import ChatMessageInput from '~app/components/Chat/ChatMessageInput'
import { CHATBOTS } from '~app/consts'
import { useBattleSlot } from '~app/hooks/use-battle-slot'
import { useEnabledBots } from '~app/hooks/use-enabled-bots'
import { pendingBattleAtom } from '~app/state/handoffAtom'
import {
  hasHostPermission,
  PROVIDER_PERMISSION_INFO,
  requestHostPermissions,
} from '~app/utils/permissions'
import { captureActiveTabScreenshot, grabActiveTabContext, GrabbedTabContext } from '~app/utils/tab-context'
import {
  loadActiveBattleId,
  loadBattleStats,
  recordBattleMatch,
  saveActiveBattleId,
  upsertBattleHistory,
} from '~services/battle-stats'
import { uuid } from '~utils'
import {
  assignBlindSides,
  BattleMatchRecord,
  BattleModeId,
  BattleStatsStore,
  BattleVoteOutcome,
  buildBattleExportFilename,
  buildDebatePrompt,
  buildImageBattlePrompt,
  buildJudgePrompt,
  formatBattleAsMarkdown,
  getBattleModeMeta,
  MAX_IMAGE_SRC_CHARS,
  parseJudgeVerdict,
  pickNextGauntletChallenger,
  pickRandomChallenge,
  pickRandomMatchup,
  UpsertBattleMatchInput,
} from '~utils/battle-engine'
import { cx } from '~/utils'
import BattleImageCompareModal from './BattleImageCompareModal'
import BattleJudgePanel from './BattleJudgePanel'
import BattleModeBar from './BattleModeBar'
import BattlePromptBar from './BattlePromptBar'
import BattleResponseCard from './BattleResponseCard'
import BattleStageHeader from './BattleStageHeader'

interface BattlePanelProps {
  layout?: 'narrow' | 'wide'
  resetNonce?: number
  replayMatch?: BattleMatchRecord | null
  onClearReplay?: () => void
  onReplayMatchChange?: (match: BattleMatchRecord | null) => void
  onContinueWithWinner?: (botId: BotId, prompt: string) => void
  onOpenFullArena?: () => void
  stats?: BattleStatsStore
  onStatsChange?: (next: BattleStatsStore) => void
}

function fileToDataUrl(file: File): Promise<{ src: string; alt?: string } | undefined> {
  return new Promise((resolve) => {
    try {
      const reader = new FileReader()
      reader.onload = () => {
        const result = reader.result
        if (typeof result === 'string' && result.startsWith('data:image/') && result.length <= MAX_IMAGE_SRC_CHARS) {
          resolve({ src: result, alt: file.name || 'Reference input' })
        } else {
          resolve(undefined)
        }
      }
      reader.onerror = () => resolve(undefined)
      reader.readAsDataURL(file)
    } catch {
      resolve(undefined)
    }
  })
}

function downloadMarkdown(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

function BattlePanel({
  layout = 'narrow',
  resetNonce = 0,
  replayMatch = null,
  onClearReplay,
  onReplayMatchChange,
  onContinueWithWinner,
  onOpenFullArena,
  onStatsChange,
}: BattlePanelProps) {
  const enabledBots = useEnabledBots()
  const isWide = layout === 'wide'
  const enabledIds = useMemo(() => enabledBots.map((b) => b.botId), [enabledBots])

  const [mode, setMode] = useState<BattleModeId>('classic')
  const [leftBotId, setLeftBotId] = useState<BotId>('gemini')
  const [rightBotId, setRightBotId] = useState<BotId>('claudeWeb')
  const [judgeBotId, setJudgeBotId] = useState<BotId>('grok')
  const [autoJudge, setAutoJudge] = useState(false)

  const [narrowView, setNarrowView] = useState<'tabbed' | 'stacked'>('tabbed')
  const [activeTab, setActiveTab] = useState<'left' | 'right'>('left')
  const [lastPrompt, setLastPrompt] = useState('')
  const [lastChallengeId, setLastChallengeId] = useState<string | undefined>(undefined)
  const [draftPrompt, setDraftPrompt] = useState<{ text: string; nonce: number } | null>(null)
  const [pendingBattle, setPendingBattle] = useAtom(pendingBattleAtom)

  const [battleStarted, setBattleStarted] = useState(false)
  const [outcome, setOutcome] = useState<BattleVoteOutcome | null>(null)
  const [eloDelta, setEloDelta] = useState<{ left: number; right: number } | null>(null)
  const [confettiSlot, setConfettiSlot] = useState<'left' | 'right' | null>(null)

  // Blind mode state
  const [blindImage, setBlindImage] = useState(false)
  const [blindSwapped, setBlindSwapped] = useState(false)
  const [blindRevealed, setBlindRevealed] = useState(false)

  // Image compare modal & last input image preview
  const [compareModal, setCompareModal] = useState<{
    open: boolean
    mode: 'slider' | 'side-by-side' | 'single'
    single?: { img: OutputImage; label: string } | null
  }>({ open: false, mode: 'slider', single: null })
  const [lastInputImageUrl, setLastInputImageUrl] = useState('')
  const [lastInputImageFile, setLastInputImageFile] = useState<File | undefined>(undefined)

  // Debate mode state
  const [debateRound, setDebateRound] = useState(1)

  // Gauntlet mode state
  const [gauntletStreak, setGauntletStreak] = useState(0)
  const [recentChallengers, setRecentChallengers] = useState<BotId[]>([])
  const [pendingChampion, setPendingChampion] = useState<BotId | null>(null)

  // Context attachments
  const [context, setContext] = useState<GrabbedTabContext | null>(null)
  const [screenshot, setScreenshot] = useState<File | null>(null)
  const [missingPermissions, setMissingPermissions] = useState<Array<{ origin: string; domain: string }>>([])

  const autoJudgedRef = useRef(false)
  const confettiTimerRef = useRef<number | null>(null)
  const activeMatchIdRef = useRef<string | null>(null)
  const inputImageDataRef = useRef<{ src: string; alt?: string } | undefined>(undefined)
  const hasRestoredRef = useRef(false)
  const lastPersistedSigRef = useRef<string>('')
  const latestSnapshotRef = useRef<(() => UpsertBattleMatchInput | null)> (() => null)
  const onStatsChangeRef = useRef(onStatsChange)
  onStatsChangeRef.current = onStatsChange

  const requiredPermissions = useMemo(() => {
    const activeIds: BotId[] = mode === 'judge' ? [leftBotId, rightBotId, judgeBotId] : [leftBotId, rightBotId]
    const seen = new Set<string>()
    const result: Array<{ origin: string; domain: string }> = []
    for (const id of activeIds) {
      const info = PROVIDER_PERMISSION_INFO[id]
      if (info && !seen.has(info.origin)) {
        seen.add(info.origin)
        result.push({ origin: info.origin, domain: info.domain })
      }
    }
    return result
  }, [judgeBotId, leftBotId, mode, rightBotId])

  const refreshPermissions = useCallback(async () => {
    const missing: Array<{ origin: string; domain: string }> = []
    for (const entry of requiredPermissions) {
      const granted = await hasHostPermission(entry.origin)
      if (!granted) missing.push(entry)
    }
    setMissingPermissions(missing)
    return missing
  }, [requiredPermissions])

  useEffect(() => {
    void refreshPermissions()
  }, [refreshPermissions])

  const allowMissingPermissions = useCallback(async () => {
    const missing = missingPermissions.length ? missingPermissions : await refreshPermissions()
    if (!missing.length) return true
    const ok = await requestHostPermissions(missing.map((m) => m.origin))
    await refreshPermissions()
    return ok
  }, [missingPermissions, refreshPermissions])

  // Sync defaults to enabled bots
  useEffect(() => {
    if (!enabledIds.length) return
    if (!enabledIds.includes(leftBotId)) setLeftBotId(enabledIds[0])
    if (!enabledIds.includes(rightBotId) || (enabledIds.length >= 2 && rightBotId === leftBotId)) {
      setRightBotId(enabledIds.find((id) => id !== leftBotId) ?? enabledIds[0])
    }
    if (
      !enabledIds.includes(judgeBotId) ||
      (enabledIds.length >= 3 && (judgeBotId === leftBotId || judgeBotId === rightBotId))
    ) {
      setJudgeBotId(
        enabledIds.find((id) => id !== leftBotId && id !== rightBotId) ??
          enabledIds.find((id) => id !== leftBotId) ??
          enabledIds[0],
      )
    }
  }, [enabledIds, judgeBotId, leftBotId, rightBotId])

  useEffect(() => {
    if (!onStatsChange) return
    void loadBattleStats().then(onStatsChange)
  }, [onStatsChange])

  useEffect(() => {
    return () => {
      if (confettiTimerRef.current !== null) window.clearTimeout(confettiTimerRef.current)
    }
  }, [])

  useEffect(() => {
    return () => {
      if (lastInputImageUrl && lastInputImageUrl.startsWith('blob:')) {
        URL.revokeObjectURL(lastInputImageUrl)
      }
    }
  }, [lastInputImageUrl])

  const leftSlot = useBattleSlot(leftBotId)
  const rightSlot = useBattleSlot(rightBotId)
  const judgeSlot = useBattleSlot(judgeBotId)

  const generating = leftSlot.generating || rightSlot.generating || judgeSlot.generating
  const contendersGenerating = leftSlot.generating || rightSlot.generating
  const modeMeta = getBattleModeMeta(mode)

  const leftBot = CHATBOTS[leftBotId] ?? CHATBOTS.gemini
  const rightBot = CHATBOTS[rightBotId] ?? CHATBOTS.gemini

  const buildCurrentSnapshot = useCallback(
    (overrideId?: string): UpsertBattleMatchInput | null => {
      const id = overrideId ?? activeMatchIdRef.current
      if (!id || !lastPrompt) return null
      return {
        id,
        mode,
        prompt: lastPrompt,
        leftBotId,
        rightBotId,
        ...(mode === 'judge' ? { judgeBotId } : {}),
        leftMs: leftSlot.elapsedMs,
        rightMs: rightSlot.elapsedMs,
        leftFirstTokenMs: leftSlot.firstTokenMs,
        rightFirstTokenMs: rightSlot.firstTokenMs,
        leftText: leftSlot.text,
        rightText: rightSlot.text,
        leftError: leftSlot.error,
        rightError: rightSlot.error,
        leftRounds: leftSlot.rounds.map((r) => ({
          round: r.round,
          label: r.label,
          text: r.text,
          elapsedMs: r.elapsedMs,
        })),
        rightRounds: rightSlot.rounds.map((r) => ({
          round: r.round,
          label: r.label,
          text: r.text,
          elapsedMs: r.elapsedMs,
        })),
        ...(mode === 'judge' ? { judgeText: judgeSlot.text } : {}),
        leftImages: leftSlot.images,
        rightImages: rightSlot.images,
        leftImageCount: leftSlot.images.length,
        rightImageCount: rightSlot.images.length,
        ...(inputImageDataRef.current ? { inputImage: inputImageDataRef.current } : {}),
        blindSwapped,
      }
    },
    [
      blindSwapped,
      judgeBotId,
      judgeSlot.text,
      lastPrompt,
      leftBotId,
      leftSlot.elapsedMs,
      leftSlot.error,
      leftSlot.firstTokenMs,
      leftSlot.images,
      leftSlot.rounds,
      leftSlot.text,
      mode,
      rightBotId,
      rightSlot.elapsedMs,
      rightSlot.error,
      rightSlot.firstTokenMs,
      rightSlot.images,
      rightSlot.rounds,
      rightSlot.text,
    ],
  )

  latestSnapshotRef.current = () => (battleStarted ? buildCurrentSnapshot() : null)

  const persistSnapshot = useCallback((snapshot: UpsertBattleMatchInput | null, force = false) => {
    if (!snapshot) return
    const sig = JSON.stringify([
      snapshot.id,
      snapshot.mode,
      snapshot.prompt,
      snapshot.leftBotId,
      snapshot.rightBotId,
      snapshot.leftText?.length ?? 0,
      snapshot.rightText?.length ?? 0,
      snapshot.leftText?.slice(-64) ?? '',
      snapshot.rightText?.slice(-64) ?? '',
      snapshot.leftError ?? '',
      snapshot.rightError ?? '',
      snapshot.leftRounds?.length ?? 0,
      snapshot.rightRounds?.length ?? 0,
      snapshot.judgeText?.length ?? 0,
      snapshot.leftImages?.length ?? 0,
      snapshot.rightImages?.length ?? 0,
      Boolean(snapshot.inputImage?.src),
    ])
    if (!force && sig === lastPersistedSigRef.current) return
    lastPersistedSigRef.current = sig
    void upsertBattleHistory(snapshot).then((next) => {
      onStatsChangeRef.current?.(next)
    })
  }, [])

  const clearActivePointer = useCallback(() => {
    activeMatchIdRef.current = null
    inputImageDataRef.current = undefined
    lastPersistedSigRef.current = ''
    void saveActiveBattleId(null)
  }, [])

  // Restore last active battle once on mount (unless launching a new pendingBattle or replay)
  const leftHydrate = leftSlot.hydrate
  const rightHydrate = rightSlot.hydrate
  const judgeHydrate = judgeSlot.hydrate
  useEffect(() => {
    if (hasRestoredRef.current) return
    hasRestoredRef.current = true
    if (pendingBattle || replayMatch) {
      if (pendingBattle) void saveActiveBattleId(null)
      return
    }
    let cancelled = false
    void Promise.all([loadActiveBattleId(), loadBattleStats()]).then(([activeId, loadedStats]) => {
      if (cancelled) return
      onStatsChangeRef.current?.(loadedStats)
      if (!activeId) return
      const saved = loadedStats.history.find((item) => item.id === activeId)
      if (!saved) {
        void saveActiveBattleId(null)
        return
      }
      const rLeftId = (saved.leftBotId in CHATBOTS ? saved.leftBotId : 'gemini') as BotId
      const rRightId = (saved.rightBotId in CHATBOTS ? saved.rightBotId : 'claudeWeb') as BotId
      const rJudgeId =
        saved.judgeBotId && saved.judgeBotId in CHATBOTS ? (saved.judgeBotId as BotId) : undefined

      activeMatchIdRef.current = saved.id
      inputImageDataRef.current = saved.inputImage
      setMode(saved.mode)
      setLeftBotId(rLeftId)
      setRightBotId(rRightId)
      if (rJudgeId) setJudgeBotId(rJudgeId)
      setLastPrompt(saved.prompt)
      setLastInputImageUrl(saved.inputImage?.src ?? '')
      setBattleStarted(true)
      setBlindSwapped(saved.blindSwapped ?? false)
      setBlindRevealed(saved.outcome !== 'unvoted' || saved.mode !== 'blind')
      setOutcome(saved.outcome === 'unvoted' ? null : saved.outcome)
      setEloDelta(
        saved.outcome === 'unvoted' ? null : { left: saved.eloDeltaLeft, right: saved.eloDeltaRight },
      )
      setDebateRound(Math.max(saved.leftRounds?.length ?? 0, saved.rightRounds?.length ?? 0, 1))
      leftHydrate(rLeftId, {
        text: saved.leftText,
        images: saved.leftImages,
        error: saved.leftError ?? null,
        elapsedMs: saved.leftMs ?? null,
        firstTokenMs: saved.leftFirstTokenMs ?? null,
        rounds: saved.leftRounds?.map((r) => ({ ...r, images: [], elapsedMs: r.elapsedMs ?? null })),
      })
      rightHydrate(rRightId, {
        text: saved.rightText,
        images: saved.rightImages,
        error: saved.rightError ?? null,
        elapsedMs: saved.rightMs ?? null,
        firstTokenMs: saved.rightFirstTokenMs ?? null,
        rounds: saved.rightRounds?.map((r) => ({ ...r, images: [], elapsedMs: r.elapsedMs ?? null })),
      })
      if (rJudgeId && saved.judgeText) {
        judgeHydrate(rJudgeId, { text: saved.judgeText })
      }
      lastPersistedSigRef.current = JSON.stringify([
        saved.id,
        saved.mode,
        saved.prompt,
        rLeftId,
        rRightId,
        saved.leftText?.length ?? 0,
        saved.rightText?.length ?? 0,
        saved.leftText?.slice(-64) ?? '',
        saved.rightText?.slice(-64) ?? '',
        saved.leftError ?? '',
        saved.rightError ?? '',
        saved.leftRounds?.length ?? 0,
        saved.rightRounds?.length ?? 0,
        saved.judgeText?.length ?? 0,
        saved.leftImages?.length ?? 0,
        saved.rightImages?.length ?? 0,
        Boolean(saved.inputImage?.src),
      ])
    })
    return () => {
      cancelled = true
    }
  }, [judgeHydrate, leftHydrate, pendingBattle, replayMatch, rightHydrate])

  // Auto-save whenever settled battle state changes
  useEffect(() => {
    if (!battleStarted || !activeMatchIdRef.current || generating) return
    persistSnapshot(buildCurrentSnapshot())
  }, [battleStarted, buildCurrentSnapshot, generating, persistSnapshot])

  // Flush any partial active battle when leaving the view/tab mid-stream
  useEffect(() => {
    return () => {
      const snap = latestSnapshotRef.current()
      if (snap) {
        void upsertBattleHistory(snap).then((next) => {
          onStatsChangeRef.current?.(next)
        })
      }
    }
  }, [])

  const resetRoundState = useCallback(
    (keepActivePointer = false) => {
      leftSlot.reset()
      rightSlot.reset()
      judgeSlot.reset()
      setBattleStarted(false)
      setOutcome(null)
      setEloDelta(null)
      setConfettiSlot(null)
      setBlindRevealed(false)
      setDebateRound(1)
      autoJudgedRef.current = false
      if (!keepActivePointer) {
        clearActivePointer()
      }
    },
    [clearActivePointer, judgeSlot, leftSlot, rightSlot],
  )

  const prevResetNonce = useRef(resetNonce)
  useEffect(() => {
    if (resetNonce !== prevResetNonce.current) {
      prevResetNonce.current = resetNonce
      resetRoundState()
      setLastPrompt('')
    }
  }, [resetNonce, resetRoundState])

  const handleModeChange = useCallback(
    (nextMode: BattleModeId) => {
      if (replayMatch) onClearReplay?.()
      if (nextMode === mode) return
      setMode(nextMode)
      resetRoundState()
      if (nextMode === 'gauntlet') {
        setGauntletStreak(0)
        setPendingChampion(null)
        setRecentChallengers([rightBotId])
      } else if (nextMode === 'image') {
        const imgBots: BotId[] = (['gemini', 'chatgptWeb', 'grok'] as BotId[]).filter((id) =>
          enabledIds.includes(id),
        )
        if (imgBots.length >= 2) {
          if (!imgBots.includes(leftBotId)) setLeftBotId(imgBots[0])
          if (!imgBots.includes(rightBotId) || rightBotId === leftBotId) {
            const pick = imgBots.find((id) => id !== (imgBots.includes(leftBotId) ? leftBotId : imgBots[0]))
            if (pick) setRightBotId(pick)
          }
        }
      }
    },
    [enabledIds, leftBotId, mode, onClearReplay, replayMatch, resetRoundState, rightBotId],
  )

  useEffect(() => {
    if (!pendingBattle) return
    clearActivePointer()
    if (pendingBattle.mode && pendingBattle.mode !== mode) {
      handleModeChange(pendingBattle.mode)
    }
    setDraftPrompt({ text: pendingBattle.prompt, nonce: Date.now() })
    setPendingBattle(null)
  }, [clearActivePointer, handleModeChange, mode, pendingBattle, setPendingBattle])

  const runJudge = useCallback(() => {
    if (!lastPrompt || !leftSlot.text || !rightSlot.text) return
    const firstText = blindSwapped && mode === 'blind' ? rightSlot.text : leftSlot.text
    const secondText = blindSwapped && mode === 'blind' ? leftSlot.text : rightSlot.text
    const prompt = buildJudgePrompt({
      userPrompt: lastPrompt,
      responseA: firstText,
      responseB: secondText,
    })
    const judgeInfo = PROVIDER_PERMISSION_INFO[judgeBotId]
    if (judgeInfo && missingPermissions.some((m) => m.origin === judgeInfo.origin)) {
      void requestHostPermissions([judgeInfo.origin]).then((ok) => {
        void refreshPermissions()
        if (ok) void judgeSlot.send(prompt)
      })
      return
    }
    void judgeSlot.send(prompt)
  }, [
    blindSwapped,
    judgeBotId,
    judgeSlot,
    lastPrompt,
    leftSlot.text,
    missingPermissions,
    mode,
    refreshPermissions,
    rightSlot.text,
  ])

  // Auto-trigger judge once when both contenders finish
  useEffect(() => {
    if (
      mode === 'judge' &&
      autoJudge &&
      battleStarted &&
      !contendersGenerating &&
      leftSlot.text &&
      rightSlot.text &&
      !judgeSlot.text &&
      !judgeSlot.generating &&
      !autoJudgedRef.current
    ) {
      autoJudgedRef.current = true
      runJudge()
    }
  }, [
    autoJudge,
    battleStarted,
    contendersGenerating,
    judgeSlot.generating,
    judgeSlot.text,
    leftSlot.text,
    mode,
    rightSlot.text,
    runJudge,
  ])

  const onSubmit = useCallback(
    async (input: string, image?: File) => {
      if (missingPermissions.length > 0) {
        const granted = await requestHostPermissions(missingPermissions.map((m) => m.origin))
        await refreshPermissions()
        if (!granted) return
      }

      if (replayMatch) onClearReplay?.()

      const contextualInput = context
        ? `Context from ${context.kind === 'youtube' ? 'YouTube transcript' : 'webpage'} (${context.title}):\n\n${context.text}\n\n---\n\n${input}`
        : input
      const attached = image ?? screenshot ?? undefined
      const displayPrompt = input.trim() || (attached ? 'Creative remix of attached image' : '')
      const matchId = uuid()
      const assignment =
        mode === 'blind' || (mode === 'image' && blindImage) ? assignBlindSides(leftBotId, rightBotId) : null
      const nextBlindSwapped = assignment?.swapped ?? false

      activeMatchIdRef.current = matchId
      lastPersistedSigRef.current = ''
      inputImageDataRef.current = undefined
      void saveActiveBattleId(matchId)

      setOutcome(null)
      setEloDelta(null)
      setConfettiSlot(null)
      setBattleStarted(true)
      setLastPrompt(displayPrompt)
      setLastInputImageFile(attached)
      setLastInputImageUrl((prev) => {
        if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev)
        return attached ? URL.createObjectURL(attached) : ''
      })
      setContext(null)
      setScreenshot(null)
      setDebateRound(1)
      autoJudgedRef.current = false
      judgeSlot.reset()

      if (assignment) {
        setBlindSwapped(nextBlindSwapped)
        setBlindRevealed(false)
      } else {
        setBlindSwapped(false)
        setBlindRevealed(true)
      }

      const persistedInputImage = attached ? await fileToDataUrl(attached) : undefined
      if (activeMatchIdRef.current === matchId) {
        inputImageDataRef.current = persistedInputImage
      }

      // Immediately save initial match entry so even interrupted battles appear in history
      persistSnapshot(
        {
          id: matchId,
          mode,
          prompt: displayPrompt,
          leftBotId,
          rightBotId,
          ...(mode === 'judge' ? { judgeBotId } : {}),
          leftText: '',
          rightText: '',
          ...(persistedInputImage ? { inputImage: persistedInputImage } : {}),
          blindSwapped: nextBlindSwapped,
        },
        true,
      )

      if (mode === 'debate') {
        const proPrompt = buildDebatePrompt({ motion: contextualInput, side: 'pro', round: 1 })
        const conPrompt = buildDebatePrompt({ motion: contextualInput, side: 'con', round: 1 })
        void leftSlot.send(proPrompt, { image: attached, round: 1, roundLabel: 'Round 1 · Opening (Pro)' })
        void rightSlot.send(conPrompt, { image: attached, round: 1, roundLabel: 'Round 1 · Opening (Con)' })
      } else if (mode === 'image') {
        const imagePrompt = buildImageBattlePrompt({
          prompt: contextualInput,
          hasInputImage: Boolean(attached),
        })
        void leftSlot.send(imagePrompt, { image: attached, round: 1, roundLabel: 'Generated Image' })
        void rightSlot.send(imagePrompt, { image: attached, round: 1, roundLabel: 'Generated Image' })
      } else {
        void leftSlot.send(contextualInput, { image: attached, round: 1, roundLabel: 'Response' })
        void rightSlot.send(contextualInput, { image: attached, round: 1, roundLabel: 'Response' })
      }
    },
    [
      blindImage,
      context,
      judgeBotId,
      judgeSlot,
      leftBotId,
      leftSlot,
      missingPermissions,
      mode,
      onClearReplay,
      persistSnapshot,
      refreshPermissions,
      replayMatch,
      rightBotId,
      rightSlot,
      screenshot,
    ],
  )

  const handleNextDebateRound = useCallback(() => {
    if (generating || !lastPrompt) return
    const nextRound = debateRound + 1
    setDebateRound(nextRound)
    const proPrompt = buildDebatePrompt({
      motion: lastPrompt,
      side: 'pro',
      round: nextRound,
      opponentLastReply: rightSlot.text,
    })
    const conPrompt = buildDebatePrompt({
      motion: lastPrompt,
      side: 'con',
      round: nextRound,
      opponentLastReply: leftSlot.text,
    })
    void leftSlot.send(proPrompt, {
      round: nextRound,
      roundLabel: `Round ${nextRound} · Rebuttal (Pro)`,
      keepConversation: true,
    })
    void rightSlot.send(conPrompt, {
      round: nextRound,
      roundLabel: `Round ${nextRound} · Rebuttal (Con)`,
      keepConversation: true,
    })
  }, [debateRound, generating, lastPrompt, leftSlot, rightSlot])

  const swapModels = useCallback(() => {
    if (generating) return
    setLeftBotId(rightBotId)
    setRightBotId(leftBotId)
    setOutcome(null)
    setEloDelta(null)
  }, [generating, leftBotId, rightBotId])

  const randomizeMatchup = useCallback(() => {
    if (generating) return
    const picked = pickRandomMatchup(enabledIds, leftBotId, rightBotId)
    if (!picked) return
    setLeftBotId(picked.left)
    setRightBotId(picked.right)
    if (picked.judge) setJudgeBotId(picked.judge)
    resetRoundState()
  }, [enabledIds, generating, leftBotId, resetRoundState, rightBotId])

  const handleSurpriseMe = useCallback(() => {
    const category = mode === 'image' ? 'image' : mode === 'debate' ? 'debate' : 'all'
    const challenge = pickRandomChallenge(category, lastChallengeId)
    setLastChallengeId(challenge.id)
    setDraftPrompt({ text: challenge.prompt, nonce: Date.now() })
  }, [lastChallengeId, mode])

  const handlePickPrompt = useCallback((prompt: string) => {
    setDraftPrompt({ text: prompt, nonce: Date.now() })
  }, [])

  const castVote = useCallback(
    async (chosen: BattleVoteOutcome) => {
      if (outcome !== null) return
      setOutcome(chosen)
      setBlindRevealed(true)

      if (chosen === 'left' || chosen === 'right') {
        setConfettiSlot(chosen)
        if (confettiTimerRef.current !== null) window.clearTimeout(confettiTimerRef.current)
        confettiTimerRef.current = window.setTimeout(() => setConfettiSlot(null), 2400)
      }

      if (mode === 'gauntlet') {
        if (chosen === 'left') {
          setGauntletStreak((s) => s + 1)
          setPendingChampion(leftBotId)
        } else if (chosen === 'right') {
          setGauntletStreak(1)
          setPendingChampion(rightBotId)
        } else if (chosen === 'both_bad') {
          setGauntletStreak(0)
          setPendingChampion(leftBotId)
        } else {
          setPendingChampion(leftBotId)
        }
      }

      const matchId = activeMatchIdRef.current ?? uuid()
      activeMatchIdRef.current = matchId
      const result = await recordBattleMatch({
        id: matchId,
        mode,
        prompt: lastPrompt || '(empty prompt)',
        leftBotId,
        rightBotId,
        outcome: chosen,
        ...(mode === 'judge' ? { judgeBotId } : {}),
        leftMs: leftSlot.elapsedMs,
        rightMs: rightSlot.elapsedMs,
        leftFirstTokenMs: leftSlot.firstTokenMs,
        rightFirstTokenMs: rightSlot.firstTokenMs,
        leftText: leftSlot.text,
        rightText: rightSlot.text,
        leftError: leftSlot.error,
        rightError: rightSlot.error,
        leftRounds: leftSlot.rounds.map((r) => ({
          round: r.round,
          label: r.label,
          text: r.text,
          elapsedMs: r.elapsedMs,
        })),
        rightRounds: rightSlot.rounds.map((r) => ({
          round: r.round,
          label: r.label,
          text: r.text,
          elapsedMs: r.elapsedMs,
        })),
        judgeText: mode === 'judge' ? judgeSlot.text : undefined,
        leftImages: leftSlot.images,
        rightImages: rightSlot.images,
        leftImageCount: leftSlot.images.length,
        rightImageCount: rightSlot.images.length,
        ...(inputImageDataRef.current ? { inputImage: inputImageDataRef.current } : {}),
        blindSwapped,
      })
      setEloDelta(result.eloDelta)
      onStatsChange?.(result.store)
    },
    [
      blindSwapped,
      judgeBotId,
      judgeSlot.text,
      lastPrompt,
      leftBotId,
      leftSlot.elapsedMs,
      leftSlot.error,
      leftSlot.firstTokenMs,
      leftSlot.images,
      leftSlot.rounds,
      leftSlot.text,
      mode,
      onStatsChange,
      outcome,
      rightBotId,
      rightSlot.elapsedMs,
      rightSlot.error,
      rightSlot.firstTokenMs,
      rightSlot.images,
      rightSlot.rounds,
      rightSlot.text,
    ],
  )

  const castReplayVote = useCallback(
    async (chosen: BattleVoteOutcome) => {
      if (!replayMatch || replayMatch.outcome !== 'unvoted') return
      const result = await recordBattleMatch({
        id: replayMatch.id,
        mode: replayMatch.mode,
        prompt: replayMatch.prompt,
        leftBotId: replayMatch.leftBotId,
        rightBotId: replayMatch.rightBotId,
        outcome: chosen,
        judgeBotId: replayMatch.judgeBotId,
        leftMs: replayMatch.leftMs,
        rightMs: replayMatch.rightMs,
        leftFirstTokenMs: replayMatch.leftFirstTokenMs,
        rightFirstTokenMs: replayMatch.rightFirstTokenMs,
        leftText: replayMatch.leftText,
        rightText: replayMatch.rightText,
        leftError: replayMatch.leftError,
        rightError: replayMatch.rightError,
        leftRounds: replayMatch.leftRounds,
        rightRounds: replayMatch.rightRounds,
        judgeText: replayMatch.judgeText,
        leftImages: replayMatch.leftImages,
        rightImages: replayMatch.rightImages,
        leftImageCount: replayMatch.leftImageCount,
        rightImageCount: replayMatch.rightImageCount,
        inputImage: replayMatch.inputImage,
      })
      onStatsChange?.(result.store)
      const updated = result.store.history.find((item) => item.id === replayMatch.id) ?? null
      onReplayMatchChange?.(updated)
    },
    [onReplayMatchChange, onStatsChange, replayMatch],
  )

  const handleNextChallenger = useCallback(() => {
    const champ = pendingChampion ?? leftBotId
    const nextChallenger = pickNextGauntletChallenger(enabledIds, champ, recentChallengers)
    setLeftBotId(champ)
    setRightBotId(nextChallenger)
    setRecentChallengers((prev) => [...prev.slice(-4), nextChallenger])
    setPendingChampion(null)
    resetRoundState()
  }, [enabledIds, leftBotId, pendingChampion, recentChallengers, resetRoundState])

  const handleRematch = useCallback(() => {
    if (!lastPrompt && !lastInputImageFile) return
    void onSubmit(lastPrompt, lastInputImageFile)
  }, [lastInputImageFile, lastPrompt, onSubmit])

  const handleExportMarkdown = useCallback(() => {
    const md = formatBattleAsMarkdown({
      mode,
      prompt: lastPrompt,
      leftName: leftBot.name,
      rightName: rightBot.name,
      leftText: leftSlot.text,
      rightText: rightSlot.text,
      leftRounds: leftSlot.rounds,
      rightRounds: rightSlot.rounds,
      leftMs: leftSlot.elapsedMs,
      rightMs: rightSlot.elapsedMs,
      leftImageCount: leftSlot.images.length,
      rightImageCount: rightSlot.images.length,
      hasInputImage: Boolean(lastInputImageFile),
      judgeName: mode === 'judge' ? (CHATBOTS[judgeBotId]?.name ?? judgeBotId) : undefined,
      judgeText: mode === 'judge' ? judgeSlot.text : undefined,
      outcome,
    })
    downloadMarkdown(buildBattleExportFilename(mode), md)
  }, [
    judgeBotId,
    judgeSlot.text,
    lastInputImageFile,
    lastPrompt,
    leftBot.name,
    leftSlot.elapsedMs,
    leftSlot.images.length,
    leftSlot.rounds,
    leftSlot.text,
    mode,
    outcome,
    rightBot.name,
    rightSlot.elapsedMs,
    rightSlot.images.length,
    rightSlot.rounds,
    rightSlot.text,
  ])

  const continueWith = useCallback(
    (side: 'left' | 'right') => {
      if (!onContinueWithWinner) return
      const targetId = side === 'left' ? leftBotId : rightBotId
      const reply = side === 'left' ? leftSlot.text : rightSlot.text
      const prompt = lastPrompt
        ? `Continuing from our AI Battle Arena (${modeMeta.label}).\n\nPrompt: ${lastPrompt}\n\nYour earlier reply:\n${reply}\n\nPlease expand or let me ask follow-ups.`
        : reply
      onContinueWithWinner(targetId, prompt)
    },
    [lastPrompt, leftBotId, leftSlot.text, modeMeta.label, onContinueWithWinner, rightBotId, rightSlot.text],
  )

  const handleGrabContext = useCallback(async (kind?: 'page' | 'youtube') => {
    try {
      const grabbed = await grabActiveTabContext(kind)
      if (grabbed) setContext(grabbed)
      return grabbed
    } catch {
      return null
    }
  }, [])

  const handleCaptureScreenshot = useCallback(async () => {
    try {
      const file = await captureActiveTabScreenshot()
      setScreenshot(file)
      return file
    } catch {
      return null
    }
  }, [])

  const fastestSide: 'left' | 'right' | null = useMemo(() => {
    if (contendersGenerating || !leftSlot.elapsedMs || !rightSlot.elapsedMs) return null
    if (!leftSlot.text || !rightSlot.text) return null
    if (Math.abs(leftSlot.elapsedMs - rightSlot.elapsedMs) < 5) return null
    return leftSlot.elapsedMs < rightSlot.elapsedMs ? 'left' : 'right'
  }, [contendersGenerating, leftSlot.elapsedMs, leftSlot.text, rightSlot.elapsedMs, rightSlot.text])

  const judgeVerdict = useMemo(
    () => (mode === 'judge' && judgeSlot.text ? parseJudgeVerdict(judgeSlot.text) : null),
    [judgeSlot.text, mode],
  )

  const isBlindMode = mode === 'blind' || (mode === 'image' && blindImage)
  const blindMasked = isBlindMode && battleStarted && !blindRevealed
  const bothReady =
    battleStarted &&
    !contendersGenerating &&
    Boolean(leftSlot.text || leftSlot.images.length > 0 || leftSlot.error) &&
    Boolean(rightSlot.text || rightSlot.images.length > 0 || rightSlot.error)
  const canCompareSlider = leftSlot.images.length > 0 && rightSlot.images.length > 0

  const visualSlots: Array<{ visual: 'A' | 'B'; canonical: 'left' | 'right' }> =
    isBlindMode && blindSwapped
      ? [
          { visual: 'A', canonical: 'right' },
          { visual: 'B', canonical: 'left' },
        ]
      : [
          { visual: 'A', canonical: 'left' },
          { visual: 'B', canonical: 'right' },
        ]

  const renderCard = (visual: 'A' | 'B', canonical: 'left' | 'right') => {
    const slot = canonical === 'left' ? leftSlot : rightSlot
    const botId = canonical === 'left' ? leftBotId : rightBotId
    const roleBadge =
      mode === 'debate'
        ? canonical === 'left'
          ? 'Pro'
          : 'Con'
        : mode === 'gauntlet'
          ? canonical === 'left'
            ? gauntletStreak > 0
              ? `Champion · ${gauntletStreak}W`
              : 'Champion'
            : 'Challenger'
          : null

    return (
      <BattleResponseCard
        key={`${visual}-${canonical}`}
        botId={botId}
        slotLabel={`Contender ${visual}`}
        masked={isBlindMode}
        revealed={blindRevealed}
        roleBadge={roleBadge}
        responseText={slot.text || null}
        images={slot.images}
        errorText={slot.error}
        rounds={slot.rounds}
        generating={slot.generating}
        elapsedMs={slot.elapsedMs}
        firstTokenMs={slot.firstTokenMs}
        charsPerSec={slot.charsPerSec}
        wordCount={slot.wordCount}
        isFastest={fastestSide === canonical}
        emphasizeSpeed={mode === 'speed'}
        isWinner={outcome === canonical}
        isTie={outcome === 'tie'}
        hasVoted={outcome !== null}
        eloDelta={eloDelta ? (canonical === 'left' ? eloDelta.left : eloDelta.right) : null}
        showConfetti={confettiSlot === canonical}
        onInspectImage={(img) =>
          setCompareModal({
            open: true,
            mode: 'single',
            single: { img, label: blindMasked ? `Contender ${visual}` : (CHATBOTS[botId]?.name ?? botId) },
          })
        }
        onContinueWith={onContinueWithWinner ? () => continueWith(canonical) : undefined}
      />
    )
  }

  const slotA = visualSlots[0]
  const slotB = visualSlots[1]
  const cardA = renderCard(slotA.visual, slotA.canonical)
  const cardB = renderCard(slotB.visual, slotB.canonical)

  const winnerName =
    outcome === 'left'
      ? leftBot.name
      : outcome === 'right'
        ? rightBot.name
        : outcome === 'tie'
          ? 'Tie'
          : outcome === 'both_bad'
            ? 'Both bad'
            : null

  return (
    <div className={cx('flex flex-col flex-1 min-h-0 overflow-hidden gap-2.5', isWide ? 'px-4 py-3' : 'px-2.5 py-2')}>
      <BattleModeBar
        mode={mode}
        onChange={handleModeChange}
        layout={layout}
        disabled={generating}
        onOpenFullArena={onOpenFullArena}
      />

      <BattleStageHeader
        mode={mode}
        layout={layout}
        leftBotId={leftBotId}
        rightBotId={rightBotId}
        judgeBotId={judgeBotId}
        autoJudge={autoJudge}
        blindImage={blindImage}
        blindMasked={blindMasked}
        generating={generating}
        gauntletStreak={gauntletStreak}
        onChangeLeft={(id) => {
          setLeftBotId(id)
          setOutcome(null)
          setEloDelta(null)
        }}
        onChangeRight={(id) => {
          setRightBotId(id)
          setOutcome(null)
          setEloDelta(null)
        }}
        onChangeJudge={(id) => setJudgeBotId(id)}
        onToggleAutoJudge={setAutoJudge}
        onToggleBlindImage={setBlindImage}
        onSwap={swapModels}
        onRandomize={randomizeMatchup}
        narrowView={narrowView}
        onChangeNarrowView={setNarrowView}
      />

      {/* Just-in-time optional host permission strip */}
      {missingPermissions.length > 0 && (
        <div className="px-3 py-2 rounded-xl border border-primary-border bg-secondary/70 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <FiShield size={13} className="shrink-0 opacity-75" />
            <span className="text-primary-text truncate">
              Allow access to {missingPermissions.map((m) => m.domain).join(', ')} to run this battle directly in your Chrome session.
            </span>
          </div>
          <button
            type="button"
            className="shrink-0 px-2.5 py-1 rounded-lg bg-primary-blue text-white font-medium text-[11px]"
            onClick={() => void allowMissingPermissions()}
          >
            Allow site access
          </button>
        </div>
      )}

      {/* Active prompt banner */}
      {!replayMatch && battleStarted && lastPrompt && (
        <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-primary-border text-xs">
          <div className="flex items-center gap-2 min-w-0">
            {lastInputImageUrl && (
              <img
                src={lastInputImageUrl}
                alt="Reference input"
                className="w-6 h-6 rounded-md object-cover border border-primary-border shrink-0"
              />
            )}
            <span className="truncate text-primary-text">
              <span className="font-semibold text-secondary-text mr-1.5">
                {mode === 'debate' ? 'Motion:' : 'Prompt:'}
              </span>
              {lastPrompt}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {canCompareSlider && (
              <button
                type="button"
                onClick={() => setCompareModal({ open: true, mode: 'slider', single: null })}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-primary-blue text-white font-medium"
              >
                <FiSliders size={11} />
                Compare Slider
              </button>
            )}
            {blindMasked && (
              <button
                type="button"
                onClick={() => setBlindRevealed(true)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-800 dark:text-amber-200 font-medium"
              >
                <FiEye size={11} />
                Reveal
              </button>
            )}
          </div>
        </div>
      )}

      {/* Narrow Tab Switcher */}
      {!isWide && battleStarted && narrowView === 'tabbed' && (
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-secondary/70 p-1">
          {[slotA, slotB].map((s) => {
            const busy = s.canonical === 'left' ? leftSlot.generating : rightSlot.generating
            const bot = s.canonical === 'left' ? leftBot : rightBot
            const label = blindMasked ? `Contender ${s.visual}` : bot.name
            return (
              <button
                key={s.visual}
                type="button"
                onClick={() => setActiveTab(s.visual === 'A' ? 'left' : 'right')}
                className={cx(
                  'px-2 py-1 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 truncate',
                  (s.visual === 'A' ? 'left' : 'right') === activeTab
                    ? 'bg-primary-background text-primary-text shadow-sm'
                    : 'text-secondary-text',
                )}
              >
                <span className="truncate">{label}</span>
                {busy && <span className="w-1.5 h-1.5 rounded-full bg-primary-blue animate-pulse shrink-0" />}
              </button>
            )
          })}
        </div>
      )}

      {/* Stage Area */}
      <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-2.5">
        {replayMatch ? (() => {
          const rLeftId = replayMatch.leftBotId as BotId
          const rRightId = replayMatch.rightBotId as BotId
          const rLeftName = CHATBOTS[rLeftId]?.name ?? rLeftId
          const rRightName = CHATBOTS[rRightId]?.name ?? rRightId
          const rModeMeta = getBattleModeMeta(replayMatch.mode)
          const rJudgeId = (replayMatch.judgeBotId ?? judgeBotId) as BotId
          const rWinnerName =
            replayMatch.outcome === 'left'
              ? rLeftName
              : replayMatch.outcome === 'right'
                ? rRightName
                : replayMatch.outcome === 'tie'
                  ? 'Tie'
                  : replayMatch.outcome === 'unvoted'
                    ? 'Unvoted'
                    : 'Both bad'
          const rHasVoted = replayMatch.outcome !== 'unvoted'
          const rCanSlider = Boolean(replayMatch.leftImages?.length && replayMatch.rightImages?.length)
          const rLeftRounds = replayMatch.leftRounds?.map((r) => ({
            ...r,
            images: [],
            elapsedMs: r.elapsedMs ?? null,
          }))
          const rRightRounds = replayMatch.rightRounds?.map((r) => ({
            ...r,
            images: [],
            elapsedMs: r.elapsedMs ?? null,
          }))
          const rVerdict = replayMatch.judgeText ? parseJudgeVerdict(replayMatch.judgeText) : null

          return (
            <div className="flex flex-col gap-2.5 flex-1 min-h-0">
              <div className="px-3 py-2 rounded-xl border border-primary-blue/25 bg-primary-blue/[0.08] flex items-center justify-between gap-2 flex-wrap text-xs">
                <div className="flex items-center gap-2 min-w-0 flex-wrap">
                  <span className="font-semibold text-primary-blue">Viewing saved battle</span>
                  <span className="px-2 py-0.5 rounded-full bg-white/80 dark:bg-white/10 text-[10px] font-semibold text-primary-text">
                    {rModeMeta.label}
                  </span>
                  <span className="text-[11px] text-secondary-text tabular-nums">
                    {new Date(replayMatch.timestamp).toLocaleString()}
                  </span>
                  <span className="text-[11px] font-medium text-primary-text">
                    Result: {rWinnerName}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {rCanSlider && (
                    <button
                      type="button"
                      onClick={() => setCompareModal({ open: true, mode: 'slider', single: null })}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary-blue text-white font-medium"
                    >
                      <FiSliders size={11} />
                      Compare Slider
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const md = formatBattleAsMarkdown({
                        mode: replayMatch.mode,
                        prompt: replayMatch.prompt,
                        leftName: rLeftName,
                        rightName: rRightName,
                        leftText: replayMatch.leftText ?? '',
                        rightText: replayMatch.rightText ?? '',
                        leftRounds: replayMatch.leftRounds,
                        rightRounds: replayMatch.rightRounds,
                        leftMs: replayMatch.leftMs,
                        rightMs: replayMatch.rightMs,
                        leftImageCount: replayMatch.leftImageCount,
                        rightImageCount: replayMatch.rightImageCount,
                        judgeName: replayMatch.judgeBotId ? (CHATBOTS[rJudgeId]?.name ?? rJudgeId) : undefined,
                        judgeText: replayMatch.judgeText,
                        outcome: replayMatch.outcome,
                        date: new Date(replayMatch.timestamp),
                      })
                      downloadMarkdown(buildBattleExportFilename(replayMatch.mode, new Date(replayMatch.timestamp)), md)
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/85 dark:bg-white/10 border border-primary-border text-primary-text font-medium hover:bg-secondary"
                  >
                    <FiDownload size={11} />
                    Export .md
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClearReplay?.()
                      setMode(replayMatch.mode)
                      if (enabledIds.includes(rLeftId)) setLeftBotId(rLeftId)
                      if (enabledIds.includes(rRightId)) setRightBotId(rRightId)
                      setDraftPrompt({ text: replayMatch.prompt, nonce: Date.now() })
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/85 dark:bg-white/10 border border-primary-border text-primary-text font-medium hover:bg-secondary"
                  >
                    <FiRefreshCw size={11} />
                    Rematch
                  </button>
                  {(replayMatch.outcome === 'left' || replayMatch.outcome === 'right') && onContinueWithWinner && (
                    <button
                      type="button"
                      onClick={() => {
                        const targetId = replayMatch.outcome === 'left' ? rLeftId : rRightId
                        const reply = replayMatch.outcome === 'left' ? (replayMatch.leftText ?? '') : (replayMatch.rightText ?? '')
                        const prompt = `Continuing from our saved AI Battle Arena (${rModeMeta.label}).\n\nPrompt: ${replayMatch.prompt}\n\nYour earlier reply:\n${reply}\n\nPlease expand or let me ask follow-ups.`
                        onContinueWithWinner(targetId, prompt)
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary-blue text-white font-medium hover:opacity-90"
                    >
                      Continue with winner
                      <FiArrowRight size={11} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onClearReplay?.()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-primary-border text-secondary-text hover:text-primary-text hover:bg-secondary font-medium"
                  >
                    Back to Live
                  </button>
                </div>
              </div>

              <div className="px-3 py-1.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-primary-border text-xs text-primary-text flex items-center gap-2">
                {replayMatch.inputImage?.src && (
                  <img
                    src={replayMatch.inputImage.src}
                    alt={replayMatch.inputImage.alt ?? 'Reference input'}
                    className="w-6 h-6 rounded-md object-cover border border-primary-border shrink-0"
                  />
                )}
                <div className="min-w-0">
                  <span className="font-semibold text-secondary-text mr-1.5">Prompt:</span>
                  {replayMatch.prompt}
                </div>
              </div>

              <div className={cx('grid gap-3 flex-1 min-h-[240px]', isWide ? 'grid-cols-2' : 'grid-cols-1')}>
                <BattleResponseCard
                  botId={rLeftId}
                  slotLabel="Contender A"
                  masked={false}
                  revealed={true}
                  responseText={replayMatch.leftText ?? null}
                  images={replayMatch.leftImages}
                  errorText={replayMatch.leftError ?? null}
                  rounds={rLeftRounds}
                  generating={false}
                  elapsedMs={replayMatch.leftMs}
                  firstTokenMs={replayMatch.leftFirstTokenMs}
                  isWinner={replayMatch.outcome === 'left'}
                  isTie={replayMatch.outcome === 'tie'}
                  hasVoted={rHasVoted}
                  eloDelta={rHasVoted ? replayMatch.eloDeltaLeft : null}
                  onInspectImage={(img) =>
                    setCompareModal({ open: true, mode: 'single', single: { img, label: rLeftName } })
                  }
                  onContinueWith={
                    onContinueWithWinner && (replayMatch.leftText || replayMatch.leftImages?.length)
                      ? () =>
                          onContinueWithWinner(
                            rLeftId,
                            `Continuing from our saved AI Battle Arena (${rModeMeta.label}).\n\nPrompt: ${replayMatch.prompt}\n\nYour earlier reply:\n${replayMatch.leftText ?? ''}`,
                          )
                      : undefined
                  }
                />
                <BattleResponseCard
                  botId={rRightId}
                  slotLabel="Contender B"
                  masked={false}
                  revealed={true}
                  responseText={replayMatch.rightText ?? null}
                  images={replayMatch.rightImages}
                  errorText={replayMatch.rightError ?? null}
                  rounds={rRightRounds}
                  generating={false}
                  elapsedMs={replayMatch.rightMs}
                  firstTokenMs={replayMatch.rightFirstTokenMs}
                  isWinner={replayMatch.outcome === 'right'}
                  isTie={replayMatch.outcome === 'tie'}
                  hasVoted={rHasVoted}
                  eloDelta={rHasVoted ? replayMatch.eloDeltaRight : null}
                  onInspectImage={(img) =>
                    setCompareModal({ open: true, mode: 'single', single: { img, label: rRightName } })
                  }
                  onContinueWith={
                    onContinueWithWinner && (replayMatch.rightText || replayMatch.rightImages?.length)
                      ? () =>
                          onContinueWithWinner(
                            rRightId,
                            `Continuing from our saved AI Battle Arena (${rModeMeta.label}).\n\nPrompt: ${replayMatch.prompt}\n\nYour earlier reply:\n${replayMatch.rightText ?? ''}`,
                          )
                      : undefined
                  }
                />
              </div>

              {!rHasVoted && (
                <div className="grid grid-cols-4 gap-1.5">
                  <button
                    type="button"
                    onClick={() => void castReplayVote('left')}
                    className="px-2 py-1.5 rounded-xl border border-primary-border bg-white dark:bg-white/[0.05] text-xs font-medium hover:border-primary-blue hover:text-primary-blue truncate"
                  >
                    {isWide ? `Vote ${rLeftName}` : 'Left wins'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void castReplayVote('tie')}
                    className="px-2 py-1.5 rounded-xl border border-primary-border bg-white dark:bg-white/[0.05] text-xs font-medium hover:border-amber-500 hover:text-amber-700"
                  >
                    Tie
                  </button>
                  <button
                    type="button"
                    onClick={() => void castReplayVote('both_bad')}
                    className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-xl border border-primary-border bg-white dark:bg-white/[0.05] text-xs font-medium hover:border-rose-500 hover:text-rose-600"
                  >
                    <FiThumbsDown size={11} />
                    <span className="truncate">{isWide ? 'Both Bad' : 'Bad'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void castReplayVote('right')}
                    className="px-2 py-1.5 rounded-xl border border-primary-border bg-white dark:bg-white/[0.05] text-xs font-medium hover:border-primary-blue hover:text-primary-blue truncate"
                  >
                    {isWide ? `Vote ${rRightName}` : 'Right wins'}
                  </button>
                </div>
              )}

              {replayMatch.judgeText && (
                <BattleJudgePanel
                  judgeBotId={rJudgeId}
                  leftName={rLeftName}
                  rightName={rRightName}
                  text={replayMatch.judgeText}
                  error={null}
                  generating={false}
                  verdict={rVerdict}
                  canSummon={false}
                  hasVoted={rHasVoted}
                  onSummon={() => {}}
                  onAcceptVerdict={(pick) => void castReplayVote(pick)}
                />
              )}
            </div>
          )
        })() : !battleStarted ? (
          <BattlePromptBar
            mode={mode}
            layout={layout}
            onPickPrompt={handlePickPrompt}
            onSurpriseMe={handleSurpriseMe}
          />
        ) : (
          <>
            {isWide ? (
              <div className="grid grid-cols-2 gap-3 flex-1 min-h-[260px]">
                {cardA}
                {cardB}
              </div>
            ) : narrowView === 'tabbed' ? (
              <div className="flex-1 min-h-[200px]">{activeTab === 'left' ? cardA : cardB}</div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {cardA}
                {cardB}
              </div>
            )}

            {mode === 'judge' && (
              <BattleJudgePanel
                judgeBotId={judgeBotId}
                leftName={leftBot.name}
                rightName={rightBot.name}
                text={judgeSlot.text}
                error={judgeSlot.error}
                generating={judgeSlot.generating}
                verdict={judgeVerdict}
                canSummon={bothReady}
                hasVoted={outcome !== null}
                onSummon={runJudge}
                onAcceptVerdict={(pick) => void castVote(pick)}
              />
            )}
          </>
        )}
      </div>

      {/* Debate Next Round Action */}
      {!replayMatch && mode === 'debate' && bothReady && outcome === null && (
        <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-emerald-500/[0.08] border border-emerald-500/20 text-xs">
          <span className="text-primary-text font-medium inline-flex items-center gap-1.5">
            <FiMessageCircle size={13} className="text-emerald-600" />
            Round {debateRound} complete
          </span>
          <button
            type="button"
            onClick={handleNextDebateRound}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-600 text-white font-medium hover:opacity-90"
          >
            Next Round: Rebuttal
            <FiArrowRight size={12} />
          </button>
        </div>
      )}

      {/* Voting Bar */}
      {!replayMatch && bothReady && outcome === null && (
        <div className="grid grid-cols-4 gap-1.5">
          <button
            type="button"
            onClick={() => void castVote(slotA.canonical)}
            className="px-2 py-1.5 rounded-xl border border-primary-border bg-white dark:bg-white/[0.05] text-xs font-medium hover:border-primary-blue hover:text-primary-blue truncate"
          >
            {blindMasked ? 'Vote Contender A' : isWide ? `Vote ${slotA.canonical === 'left' ? leftBot.name : rightBot.name}` : 'Left wins'}
          </button>
          <button
            type="button"
            onClick={() => void castVote('tie')}
            className="px-2 py-1.5 rounded-xl border border-primary-border bg-white dark:bg-white/[0.05] text-xs font-medium hover:border-amber-500 hover:text-amber-700"
          >
            Tie
          </button>
          <button
            type="button"
            onClick={() => void castVote('both_bad')}
            className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-xl border border-primary-border bg-white dark:bg-white/[0.05] text-xs font-medium hover:border-rose-500 hover:text-rose-600"
          >
            <FiThumbsDown size={11} />
            <span className="truncate">{isWide ? 'Both Bad' : 'Bad'}</span>
          </button>
          <button
            type="button"
            onClick={() => void castVote(slotB.canonical)}
            className="px-2 py-1.5 rounded-xl border border-primary-border bg-white dark:bg-white/[0.05] text-xs font-medium hover:border-primary-blue hover:text-primary-blue truncate"
          >
            {blindMasked ? 'Vote Contender B' : isWide ? `Vote ${slotB.canonical === 'left' ? leftBot.name : rightBot.name}` : 'Right wins'}
          </button>
        </div>
      )}

      {/* Post-Vote Winner & Action Bar */}
      {!replayMatch && outcome && (
        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-primary-blue/10 border border-primary-blue/25 text-xs flex-wrap">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-semibold text-primary-text truncate">Result: {winnerName}</span>
            {mode === 'gauntlet' && gauntletStreak > 0 && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold text-[10px]">
                <FiTrendingUp size={10} />
                Streak {gauntletStreak}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {mode === 'gauntlet' && (
              <button
                type="button"
                onClick={handleNextChallenger}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-medium hover:opacity-90"
              >
                Next Challenger
                <FiArrowRight size={11} />
              </button>
            )}
            <button
              type="button"
              onClick={handleRematch}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/80 dark:bg-white/10 border border-primary-border text-primary-text font-medium hover:bg-secondary"
            >
              <FiRefreshCw size={11} />
              Rematch
            </button>
            <button
              type="button"
              onClick={handleExportMarkdown}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/80 dark:bg-white/10 border border-primary-border text-primary-text font-medium hover:bg-secondary"
            >
              <FiDownload size={11} />
              Export .md
            </button>
            {(outcome === 'left' || outcome === 'right') && onContinueWithWinner && (
              <button
                type="button"
                onClick={() => continueWith(outcome)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary-blue text-white font-medium hover:opacity-90"
              >
                Continue with winner
                <FiArrowRight size={11} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Composer */}
      <ChatMessageInput
        mode="compact"
        disabled={generating}
        autoFocus={isWide}
        supportImageInput={true}
        placeholder={modeMeta.placeholder}
        onSubmit={(input, image) => void onSubmit(input, image)}
        draftPrompt={draftPrompt}
        context={context}
        onClearContext={() => setContext(null)}
        screenshot={screenshot}
        onClearScreenshot={() => setScreenshot(null)}
        onGrabContext={handleGrabContext}
        onCaptureScreenshot={handleCaptureScreenshot}
        extraTools={
          <button
            type="button"
            aria-label="Surprise Me"
            title="Pick a random fun challenge"
            disabled={generating}
            onClick={handleSurpriseMe}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-secondary-text hover:text-primary-text hover:bg-secondary disabled:opacity-40 whitespace-nowrap"
          >
            <FiShuffle size={11} />
            Surprise Me
          </button>
        }
        actionButton={
          generating ? (
            <Button
              text="Stop"
              color="flat"
              size="tiny"
              onClick={() => {
                leftSlot.stop()
                rightSlot.stop()
                judgeSlot.stop()
                persistSnapshot(buildCurrentSnapshot(), true)
              }}
            />
          ) : (
            <Button text={isWide ? 'Battle' : 'Compare'} color="primary" type="submit" size="tiny" />
          )
        }
      />

      {compareModal.open && (
        <BattleImageCompareModal
          open={compareModal.open}
          initialMode={compareModal.mode}
          singleImage={compareModal.single}
          leftLabel={
            replayMatch
              ? (CHATBOTS[replayMatch.leftBotId as BotId]?.name ?? replayMatch.leftBotId)
              : blindMasked
                ? 'Contender A'
                : (slotA.canonical === 'left' ? leftBot.name : rightBot.name)
          }
          rightLabel={
            replayMatch
              ? (CHATBOTS[replayMatch.rightBotId as BotId]?.name ?? replayMatch.rightBotId)
              : blindMasked
                ? 'Contender B'
                : (slotB.canonical === 'left' ? leftBot.name : rightBot.name)
          }
          leftImages={
            replayMatch
              ? (replayMatch.leftImages ?? [])
              : (slotA.canonical === 'left' ? leftSlot.images : rightSlot.images)
          }
          rightImages={
            replayMatch
              ? (replayMatch.rightImages ?? [])
              : (slotB.canonical === 'left' ? leftSlot.images : rightSlot.images)
          }
          hasVoted={Boolean(replayMatch) || outcome !== null}
          onVoteLeft={replayMatch ? undefined : () => void castVote(slotA.canonical)}
          onVoteRight={replayMatch ? undefined : () => void castVote(slotB.canonical)}
          onClose={() => setCompareModal({ open: false, mode: 'slider', single: null })}
        />
      )}
    </div>
  )
}

export default BattlePanel
