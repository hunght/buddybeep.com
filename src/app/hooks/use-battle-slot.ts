import { useCallback, useEffect, useRef, useState } from 'react'
import { BotId, BotInstance, createBotInstance } from '~app/bots'
import { OutputImage } from '~app/bots/abstract-bot'
import { compressImageFile } from '~app/utils/image-compression'
import { ChatError } from '~utils/errors'

export interface BattleRoundEntry {
  round: number
  label: string
  text: string
  images: OutputImage[]
  elapsedMs: number | null
}

export interface BattleSlotResult {
  text: string
  images: OutputImage[]
  error: string | null
  elapsedMs: number | null
  firstTokenMs: number | null
}

export interface BattleSlotState {
  botId: BotId
  text: string
  images: OutputImage[]
  error: string | null
  generating: boolean
  firstTokenMs: number | null
  elapsedMs: number | null
  charCount: number
  wordCount: number
  charsPerSec: number | null
  rounds: BattleRoundEntry[]
}

function countWords(text: string): number {
  const trimmed = text.trim()
  if (!trimmed) return 0
  return trimmed.split(/\s+/).length
}

export function useBattleSlot(botId: BotId) {
  const botRef = useRef<BotInstance | null>(null)
  const activeBotIdRef = useRef<BotId | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const timerRef = useRef<number | null>(null)
  const startedAtRef = useRef<number>(0)

  const [state, setState] = useState<BattleSlotState>({
    botId,
    text: '',
    images: [],
    error: null,
    generating: false,
    firstTokenMs: null,
    elapsedMs: null,
    charCount: 0,
    wordCount: 0,
    charsPerSec: null,
    rounds: [],
  })

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current)
      timerRef.current = null
    }
  }, [])

  useEffect(() => {
    if (activeBotIdRef.current !== botId) {
      abortRef.current?.abort()
      clearTimer()
      botRef.current?.resetConversation()
      botRef.current = createBotInstance(botId)
      activeBotIdRef.current = botId
      setState({
        botId,
        text: '',
        images: [],
        error: null,
        generating: false,
        firstTokenMs: null,
        elapsedMs: null,
        charCount: 0,
        wordCount: 0,
        charsPerSec: null,
        rounds: [],
      })
    }
  }, [botId, clearTimer])

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
      clearTimer()
    }
  }, [clearTimer])

  const stop = useCallback(() => {
    abortRef.current?.abort()
    clearTimer()
    setState((prev) => ({
      ...prev,
      generating: false,
    }))
  }, [clearTimer])

  const reset = useCallback(() => {
    abortRef.current?.abort()
    clearTimer()
    botRef.current?.resetConversation()
    setState({
      botId,
      text: '',
      images: [],
      error: null,
      generating: false,
      firstTokenMs: null,
      elapsedMs: null,
      charCount: 0,
      wordCount: 0,
      charsPerSec: null,
      rounds: [],
    })
  }, [botId, clearTimer])

  const send = useCallback(
    async (
      prompt: string,
      options?: {
        image?: File
        round?: number
        roundLabel?: string
        keepConversation?: boolean
      },
    ): Promise<BattleSlotResult> => {
      abortRef.current?.abort()
      clearTimer()

      const keepConversation = options?.keepConversation ?? false
      if (!botRef.current || activeBotIdRef.current !== botId) {
        botRef.current = createBotInstance(botId)
        activeBotIdRef.current = botId
      } else if (!keepConversation) {
        botRef.current.resetConversation()
      }

      const abortController = new AbortController()
      abortRef.current = abortController
      const startedAt = performance.now()
      startedAtRef.current = startedAt
      const roundNum = options?.round ?? 1
      const roundLabel = options?.roundLabel ?? `Round ${roundNum}`

      setState((prev) => ({
        botId,
        text: '',
        images: [],
        error: null,
        generating: true,
        firstTokenMs: null,
        elapsedMs: 0,
        charCount: 0,
        wordCount: 0,
        charsPerSec: null,
        rounds: keepConversation
          ? [...prev.rounds, { round: roundNum, label: roundLabel, text: '', images: [], elapsedMs: null }]
          : [{ round: roundNum, label: roundLabel, text: '', images: [], elapsedMs: null }],
      }))

      timerRef.current = window.setInterval(() => {
        const elapsed = Math.max(0, Math.round(performance.now() - startedAtRef.current))
        setState((prev) => {
          if (!prev.generating) return prev
          const cps = elapsed > 100 && prev.charCount > 0 ? Math.round((prev.charCount / elapsed) * 1000) : null
          return { ...prev, elapsedMs: elapsed, charsPerSec: cps }
        })
      }, 100)

      let finalText = ''
      let finalImages: OutputImage[] = []
      let finalError: string | null = null
      let firstTokenMs: number | null = null

      try {
        const compressedImage = options?.image ? await compressImageFile(options.image) : undefined
        const stream = await botRef.current.sendMessage({
          prompt,
          image: compressedImage,
          signal: abortController.signal,
        })
        for await (const answer of stream) {
          if (abortController.signal.aborted) break
          const nextText = answer.text ?? ''
          const nextImages = Array.isArray(answer.images) ? answer.images : finalImages
          if (firstTokenMs === null && (nextText.length > 0 || nextImages.length > 0)) {
            firstTokenMs = Math.max(1, Math.round(performance.now() - startedAt))
          }
          finalText = nextText
          finalImages = nextImages
          const elapsed = Math.max(1, Math.round(performance.now() - startedAt))
          const charCount = nextText.length
          const wordCount = countWords(nextText)
          const charsPerSec = charCount > 0 ? Math.round((charCount / elapsed) * 1000) : null

          setState((prev) => {
            const nextRounds = [...prev.rounds]
            if (nextRounds.length > 0) {
              nextRounds[nextRounds.length - 1] = {
                ...nextRounds[nextRounds.length - 1],
                text: nextText,
                images: nextImages,
              }
            }
            return {
              ...prev,
              text: nextText,
              images: nextImages,
              firstTokenMs,
              elapsedMs: elapsed,
              charCount,
              wordCount,
              charsPerSec,
              rounds: nextRounds,
            }
          })
        }
      } catch (err: unknown) {
        if (!abortController.signal.aborted) {
          const message = err instanceof ChatError ? err.message : (err as Error)?.message || 'Failed to generate reply.'
          finalError = message
        }
      }

      const finalElapsed = Math.max(1, Math.round(performance.now() - startedAt))
      if (abortRef.current === abortController) {
        clearTimer()
        setState((prev) => {
          const nextRounds = [...prev.rounds]
          if (nextRounds.length > 0) {
            nextRounds[nextRounds.length - 1] = {
              ...nextRounds[nextRounds.length - 1],
              text: finalText || nextRounds[nextRounds.length - 1].text,
              images: finalImages.length ? finalImages : nextRounds[nextRounds.length - 1].images,
              elapsedMs: finalElapsed,
            }
          }
          return {
            ...prev,
            text: finalText || prev.text,
            images: finalImages.length ? finalImages : prev.images,
            error: finalError,
            generating: false,
            firstTokenMs: firstTokenMs ?? prev.firstTokenMs,
            elapsedMs: finalElapsed,
            charCount: finalText.length,
            wordCount: countWords(finalText),
            charsPerSec: finalText.length > 0 ? Math.round((finalText.length / finalElapsed) * 1000) : null,
            rounds: nextRounds,
          }
        })
      }

      return {
        text: finalText,
        images: finalImages,
        error: finalError,
        elapsedMs: finalElapsed,
        firstTokenMs,
      }
    },
    [botId, clearTimer],
  )

  const hydrate = useCallback(
    (
      targetBotId: BotId,
      snapshot: {
        text?: string
        images?: OutputImage[]
        error?: string | null
        elapsedMs?: number | null
        firstTokenMs?: number | null
        rounds?: BattleRoundEntry[]
      },
    ) => {
      abortRef.current?.abort()
      clearTimer()
      if (activeBotIdRef.current !== targetBotId) {
        botRef.current?.resetConversation()
        botRef.current = createBotInstance(targetBotId)
        activeBotIdRef.current = targetBotId
      }
      const nextText = snapshot.text ?? ''
      const nextImages = snapshot.images ?? []
      const nextElapsed = snapshot.elapsedMs ?? null
      const charCount = nextText.length
      const charsPerSec =
        nextElapsed && nextElapsed > 0 && charCount > 0 ? Math.round((charCount / nextElapsed) * 1000) : null
      setState({
        botId: targetBotId,
        text: nextText,
        images: nextImages,
        error: snapshot.error ?? null,
        generating: false,
        firstTokenMs: snapshot.firstTokenMs ?? null,
        elapsedMs: nextElapsed,
        charCount,
        wordCount: countWords(nextText),
        charsPerSec,
        rounds: snapshot.rounds ?? [],
      })
    },
    [clearTimer],
  )

  return {
    ...state,
    send,
    stop,
    reset,
    hydrate,
  }
}
