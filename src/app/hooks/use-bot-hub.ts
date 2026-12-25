import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Browser from 'webextension-polyfill'
import { BotId, BotInstance, createBotInstance } from '~app/bots'
import { OutputImage } from '~app/bots/abstract-bot'
import { CHATBOTS } from '~app/consts'
import { compressImageFile } from '~app/utils/image-compression'
import { GrabbedTabContext } from '~app/utils/tab-context'
import { BOT_HUB_STORAGE_KEY, loadBotHubStore, mutateBotHubStore } from '~services/bot-hub'
import { uuid } from '~utils'
import {
  appendBotMessage,
  BotAvatarColor,
  BotAvatarShape,
  BotHubStore,
  BotRoutine,
  BotThreadMessage,
  buildBotPrompt,
  computeNextRoutineRunAt,
  createDefaultBotHubStore,
  CustomBot,
  deleteBot,
  deleteBotLibraryItem,
  deleteBotRoutine,
  markMissedRoutines,
  parseBotMention,
  setPrimaryBot,
  toggleBotRoutine,
  toBotHandle,
  upsertBot,
  upsertBotLibraryItem,
  upsertBotRoutine,
} from '~utils/bot-hub-engine'
import { ChatError } from '~utils/errors'
import { buildToolResultPrompt, parseBuddyToolBlocks, ToolCallRecord } from '~utils/group-tools'

export interface BotStreamState {
  text: string
  images: OutputImage[]
  elapsedMs: number
  generating: boolean
}

function getModelNames(): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [id, info] of Object.entries(CHATBOTS)) {
    out[id] = info.name
  }
  return out
}

export function useBotHub() {
  const modelNames = useMemo(() => getModelNames(), [])
  const [store, setStore] = useState<BotHubStore>(() => createDefaultBotHubStore())
  const [loaded, setLoaded] = useState(false)
  const [streamingByBotId, setStreamingByBotId] = useState<Record<string, BotStreamState>>({})

  const storeRef = useRef(store)
  storeRef.current = store
  const instancesRef = useRef<Map<string, { modelBotId: BotId; instance: BotInstance }>>(new Map())
  const hasSpokenRef = useRef<Set<string>>(new Set())
  const abortsRef = useRef<Map<string, AbortController>>(new Map())
  const timersRef = useRef<Map<string, number>>(new Map())

  const activeBot = useMemo(() => {
    const found = store.bots.find((b) => b.id === store.activeBotId)
    return found ?? store.bots[0]
  }, [store.activeBotId, store.bots])

  const primaryBot = useMemo(() => store.bots.find((b) => b.isPrimary) ?? store.bots[0], [store.bots])
  const generating = useMemo(
    () => Object.values(streamingByBotId).some((s) => s.generating),
    [streamingByBotId],
  )

  useEffect(() => {
    let cancelled = false
    void loadBotHubStore().then((loadedStore) => {
      if (cancelled) return
      const checked = markMissedRoutines(loadedStore)
      setStore(checked.store)
      setLoaded(true)
      if (checked.changed) {
        void mutateBotHubStore(() => checked.store)
      }
    })
    const onChanged = (changes: Record<string, Browser.Storage.StorageChange>, area: string) => {
      if (area !== 'local' || !changes[BOT_HUB_STORAGE_KEY]?.newValue) return
      const next = changes[BOT_HUB_STORAGE_KEY].newValue as BotHubStore
      if (next?.bots?.length) {
        setStore(next)
      }
    }
    try {
      Browser.storage.onChanged?.addListener?.(onChanged)
    } catch {
      // Ignore listener errors in restricted contexts
    }
    return () => {
      cancelled = true
      try {
        Browser.storage.onChanged?.removeListener?.(onChanged)
      } catch {
        // Ignore listener cleanup errors
      }
      for (const ac of abortsRef.current.values()) ac.abort()
      for (const t of timersRef.current.values()) window.clearInterval(t)
    }
  }, [])

  const applyMutation = useCallback(async (updater: (cur: BotHubStore) => BotHubStore) => {
    setStore((prev) => {
      const next = updater(prev)
      storeRef.current = next
      return next
    })
    const saved = await mutateBotHubStore(updater)
    setStore(saved)
    storeRef.current = saved
    return saved
  }, [])

  const clearTimer = useCallback((botId: string) => {
    const t = timersRef.current.get(botId)
    if (t !== undefined) {
      window.clearInterval(t)
      timersRef.current.delete(botId)
    }
  }, [])

  const ensureInstance = useCallback((bot: CustomBot): BotInstance => {
    const modelId = (bot.modelBotId in CHATBOTS ? bot.modelBotId : 'gemini') as BotId
    const existing = instancesRef.current.get(bot.id)
    if (existing && existing.modelBotId === modelId) return existing.instance
    if (existing) {
      existing.instance.resetConversation()
      hasSpokenRef.current.delete(bot.id)
    }
    const instance = createBotInstance(modelId)
    instancesRef.current.set(bot.id, { modelBotId: modelId, instance })
    return instance
  }, [])

  const runBotModel = useCallback(
    async ({
      bot,
      userPrompt,
      image,
      remainingHops,
      bypassWrapper = false,
      routineTitle,
    }: {
      bot: CustomBot
      userPrompt: string
      image?: File
      remainingHops: number
      bypassWrapper?: boolean
      routineTitle?: string
    }): Promise<BotThreadMessage> => {
      abortsRef.current.get(bot.id)?.abort()
      clearTimer(bot.id)

      const abortController = new AbortController()
      abortsRef.current.set(bot.id, abortController)
      const startedAt = performance.now()
      const instance = ensureInstance(bot)
      const isFirstTurnInTab = !hasSpokenRef.current.has(bot.id)

      const fullPrompt = bypassWrapper
        ? userPrompt
        : buildBotPrompt({
            bot,
            allBots: storeRef.current.bots,
            isFirstTurnInTab,
            userPrompt,
            remainingHops,
          })

      setStreamingByBotId((prev) => ({
        ...prev,
        [bot.id]: { text: '', images: [], elapsedMs: 0, generating: true },
      }))

      const timer = window.setInterval(() => {
        const elapsed = Math.max(0, Math.round(performance.now() - startedAt))
        setStreamingByBotId((prev) => {
          const cur = prev[bot.id]
          if (!cur?.generating) return prev
          return { ...prev, [bot.id]: { ...cur, elapsedMs: elapsed } }
        })
      }, 150)
      timersRef.current.set(bot.id, timer)

      let finalText = ''
      let finalImages: OutputImage[] = []
      let finalError: string | undefined

      try {
        const compressedImage = image ? await compressImageFile(image) : undefined
        const stream = await instance.sendMessage({
          prompt: fullPrompt,
          image: compressedImage,
          signal: abortController.signal,
        })
        for await (const answer of stream) {
          if (abortController.signal.aborted) break
          finalText = answer.text ?? ''
          finalImages = Array.isArray(answer.images) ? answer.images : finalImages
          const elapsed = Math.max(1, Math.round(performance.now() - startedAt))
          setStreamingByBotId((prev) => ({
            ...prev,
            [bot.id]: { text: finalText, images: finalImages, elapsedMs: elapsed, generating: true },
          }))
        }
        if (!abortController.signal.aborted) hasSpokenRef.current.add(bot.id)
      } catch (err: unknown) {
        if (!abortController.signal.aborted) {
          finalError = err instanceof ChatError ? err.message : (err as Error)?.message || 'Failed to generate reply.'
        }
      }

      const elapsedMs = Math.max(1, Math.round(performance.now() - startedAt))
      clearTimer(bot.id)
      if (abortsRef.current.get(bot.id) === abortController) {
        abortsRef.current.delete(bot.id)
      }
      setStreamingByBotId((prev) => {
        const next = { ...prev }
        delete next[bot.id]
        return next
      })

      return {
        id: uuid(),
        timestamp: new Date().toISOString(),
        sender: 'bot',
        text: finalText,
        ...(finalImages.length ? { images: finalImages } : {}),
        ...(finalError ? { error: finalError } : {}),
        elapsedMs,
        ...(routineTitle ? { routineTitle } : {}),
      }
    },
    [clearTimer, ensureInstance],
  )

  const runBotWithTools = useCallback(
    async ({
      bot,
      userPrompt,
      image,
      hopState,
      bypassWrapper = false,
    }: {
      bot: CustomBot
      userPrompt: string
      image?: File
      hopState: { remaining: number }
      bypassWrapper?: boolean
    }): Promise<BotThreadMessage> => {
      const reply = await runBotModel({
        bot,
        userPrompt,
        image,
        remainingHops: hopState.remaining,
        bypassWrapper,
      })

      if (reply.error) {
        await applyMutation((cur) => appendBotMessage(cur, bot.id, reply))
        return reply
      }

      const parsed = parseBuddyToolBlocks(reply.text)
      if (!parsed.calls.length || hopState.remaining <= 0) {
        const cleanReply = parsed.calls.length ? { ...reply, text: parsed.cleanText || reply.text } : reply
        await applyMutation((cur) => appendBotMessage(cur, bot.id, cleanReply))
        return cleanReply
      }

      const req = parsed.calls[0]
      hopState.remaining -= 1
      let resultText = ''
      let toolError: string | undefined

      try {
        if (req.tool === 'delegate_to_bot') {
          const targetName = String(req.args.name ?? req.args.handle ?? '').trim()
          const task = String(req.args.task ?? req.args.question ?? '').trim()
          const target = storeRef.current.bots.find(
            (b) =>
              b.id !== bot.id &&
              (b.name.toLowerCase() === targetName.toLowerCase() ||
                b.handle.toLowerCase() === targetName.replace(/^@+/, '').toLowerCase()),
          )
          if (!target) throw new Error(`Unknown bot "${targetName}".`)
          if (!task) throw new Error('Task text is required.')
          const delegatedAt = new Date().toISOString()
          await applyMutation((cur) =>
            appendBotMessage(cur, target.id, {
              id: uuid(),
              timestamp: delegatedAt,
              sender: 'user',
              text: task,
            }),
          )
          const targetReply = await runBotModel({
            bot: target,
            userPrompt: `Delegated from ${bot.name}: ${task}`,
            remainingHops: 0,
          })
          await applyMutation((cur) => {
            let next = appendBotMessage(cur, target.id, targetReply)
            next = appendBotMessage(next, bot.id, {
              id: uuid(),
              timestamp: targetReply.timestamp,
              sender: 'report',
              sourceBotId: target.id,
              sourceBotName: target.name,
              sourceBotColor: target.color,
              sourceBotShape: target.shape,
              text: targetReply.error
                ? `**${target.name}** encountered an error: ${targetReply.error}`
                : targetReply.text,
            })
            return next
          })
          resultText = targetReply.error ? `ERROR: ${targetReply.error}` : targetReply.text
        } else if (req.tool === 'set_primary_bot') {
          const targetName = String(req.args.name ?? '').trim()
          const target = storeRef.current.bots.find(
            (b) =>
              b.name.toLowerCase() === targetName.toLowerCase() ||
              b.handle.toLowerCase() === targetName.replace(/^@+/, '').toLowerCase(),
          )
          if (!target) throw new Error(`Unknown bot "${targetName}".`)
          await applyMutation((cur) => setPrimaryBot(cur, target.id))
          resultText = `${target.name} is now the Primary Bot.`
        } else if (req.tool === 'save_to_library') {
          const title = String(req.args.title ?? 'Saved note').trim()
          const content = String(req.args.content ?? '').trim()
          if (!content) throw new Error('Content is required.')
          await applyMutation((cur) =>
            upsertBotLibraryItem(cur, bot.id, {
              id: uuid(),
              title,
              content,
              createdAt: new Date().toISOString(),
              sourceBotName: bot.name,
            }),
          )
          resultText = `Saved "${title}" to ${bot.name}'s Library.`
        } else {
          throw new Error(`Unsupported bot tool "${req.tool}".`)
        }
      } catch (err: unknown) {
        toolError = (err as Error)?.message || 'Tool failed.'
      }

      const tcRecord: ToolCallRecord = {
        id: uuid(),
        tool: req.tool,
        args: req.args,
        tier: 'in_room',
        status: toolError ? 'error' : 'completed',
        ...(toolError ? { error: toolError } : { result: resultText }),
        completedAt: new Date().toISOString(),
      }
      await applyMutation((cur) =>
        appendBotMessage(cur, bot.id, {
          ...reply,
          text: parsed.cleanText,
          toolCalls: [tcRecord],
        }),
      )

      const followUp = buildToolResultPrompt({
        tool: req.tool,
        args: req.args,
        result: resultText,
        error: toolError,
        remainingHops: hopState.remaining,
      })
      return runBotWithTools({
        bot,
        userPrompt: followUp,
        hopState,
        bypassWrapper: true,
      })
    },
    [applyMutation, runBotModel],
  )

  const sendMessage = useCallback(
    async (botId: string, input: string, options?: { image?: File; context?: GrabbedTabContext | null }) => {
      const currentBot = storeRef.current.bots.find((b) => b.id === botId)
      if (!currentBot) return
      const contextual = options?.context
        ? `Context from ${options.context.kind === 'youtube' ? 'YouTube transcript' : 'webpage'} (${options.context.title}):\n\n${options.context.text}\n\n---\n\n${input}`
        : input
      if (!contextual.trim() && !options?.image) return

      const displayPrompt = input.trim() || (options?.image ? 'Analyze the attached image.' : '')
      await applyMutation((cur) =>
        appendBotMessage(cur, botId, {
          id: uuid(),
          timestamp: new Date().toISOString(),
          sender: 'user',
          text: displayPrompt,
        }),
      )

      const { targetBot, taskText } = parseBotMention(input, storeRef.current.bots)
      if (targetBot && targetBot.id !== currentBot.id) {
        const delegatedPrompt = options?.context
          ? `Context (${options.context.title}):\n${options.context.text}\n\n---\n\n${taskText}`
          : taskText
        await applyMutation((cur) =>
          appendBotMessage(cur, targetBot.id, {
            id: uuid(),
            timestamp: new Date().toISOString(),
            sender: 'user',
            text: taskText,
          }),
        )
        const reply = await runBotModel({
          bot: targetBot,
          userPrompt: delegatedPrompt,
          image: options?.image,
          remainingHops: 0,
        })
        await applyMutation((cur) => {
          let next = appendBotMessage(cur, targetBot.id, reply)
          next = appendBotMessage(next, currentBot.id, {
            id: uuid(),
            timestamp: reply.timestamp,
            sender: 'report',
            sourceBotId: targetBot.id,
            sourceBotName: targetBot.name,
            sourceBotColor: targetBot.color,
            sourceBotShape: targetBot.shape,
            text: reply.error
              ? `**${targetBot.name}** encountered an error: ${reply.error}`
              : reply.text,
          })
          return next
        })
        return
      }

      await runBotWithTools({
        bot: currentBot,
        userPrompt: contextual,
        image: options?.image,
        hopState: { remaining: 3 },
      })
    },
    [applyMutation, runBotModel, runBotWithTools],
  )

  const runRoutineNow = useCallback(
    async (botId: string, routineId: string) => {
      const bot = storeRef.current.bots.find((b) => b.id === botId)
      const routine = bot?.routines.find((r) => r.id === routineId)
      if (!bot || !routine) return

      const reply = await runBotModel({
        bot,
        userPrompt: `Scheduled routine "${routine.title}":\n${routine.prompt}`,
        remainingHops: 0,
        routineTitle: routine.title,
      })

      const nowIso = new Date().toISOString()
      await applyMutation((cur) => {
        let next = upsertBotRoutine(cur, bot.id, {
          ...routine,
          lastRunAt: nowIso,
          missedRun: false,
          lastStatus: reply.error ? 'error' : 'ok',
          nextRunAt: routine.enabled ? new Date(computeNextRoutineRunAt(routine)).toISOString() : undefined,
        })
        next = appendBotMessage(next, bot.id, reply)
        const primary = next.bots.find((b) => b.isPrimary)
        if (primary && primary.id !== bot.id) {
          next = appendBotMessage(next, primary.id, {
            id: uuid(),
            timestamp: nowIso,
            sender: 'report',
            sourceBotId: bot.id,
            sourceBotName: bot.name,
            sourceBotColor: bot.color,
            sourceBotShape: bot.shape,
            routineTitle: routine.title,
            text: reply.error ? `Routine **${routine.title}** failed: ${reply.error}` : reply.text,
          })
        }
        return next
      })
    },
    [applyMutation, runBotModel],
  )

  const selectBot = useCallback(
    (botId: string) => {
      void applyMutation((cur) => ({ ...cur, activeBotId: botId }))
    },
    [applyMutation],
  )

  const createBot = useCallback(
    (input: {
      name: string
      modelBotId: string
      color: BotAvatarColor
      shape: BotAvatarShape
      about: string
      pinned: boolean
    }) => {
      const now = new Date().toISOString()
      const bot: CustomBot = {
        id: `bot-${uuid()}`,
        name: input.name.trim(),
        handle: toBotHandle(input.name),
        modelBotId: input.modelBotId,
        color: input.color,
        shape: input.shape,
        about: input.about.trim(),
        pinned: input.pinned,
        isPrimary: false,
        createdAt: now,
        updatedAt: now,
        messages: [],
        routines: [],
        library: [],
      }
      void applyMutation((cur) => ({ ...upsertBot(cur, bot), activeBotId: bot.id }))
      return bot
    },
    [applyMutation],
  )

  const updateBot = useCallback(
    (botId: string, patch: Partial<Pick<CustomBot, 'name' | 'modelBotId' | 'color' | 'shape' | 'about' | 'pinned'>>) => {
      void applyMutation((cur) => {
        const target = cur.bots.find((b) => b.id === botId)
        if (!target) return cur
        if (patch.modelBotId && patch.modelBotId !== target.modelBotId) {
          instancesRef.current.get(botId)?.instance.resetConversation()
          instancesRef.current.delete(botId)
          hasSpokenRef.current.delete(botId)
        }
        const updated: CustomBot = {
          ...target,
          ...patch,
          ...(patch.name ? { handle: toBotHandle(patch.name) } : {}),
          updatedAt: new Date().toISOString(),
        }
        return upsertBot(cur, updated)
      })
    },
    [applyMutation],
  )

  const removeBot = useCallback(
    (botId: string) => {
      instancesRef.current.get(botId)?.instance.resetConversation()
      instancesRef.current.delete(botId)
      hasSpokenRef.current.delete(botId)
      void applyMutation((cur) => deleteBot(cur, botId))
    },
    [applyMutation],
  )

  const setPrimary = useCallback((botId: string) => {
    void applyMutation((cur) => setPrimaryBot(cur, botId))
  }, [applyMutation])

  const toggleRoutine = useCallback((botId: string, routineId: string, enabled: boolean) => {
    void applyMutation((cur) => toggleBotRoutine(cur, botId, routineId, enabled))
  }, [applyMutation])

  const addRoutine = useCallback(
    (botId: string, input: Omit<BotRoutine, 'id' | 'enabled'> & { enabled?: boolean }) => {
      const routine: BotRoutine = {
        ...input,
        id: `rt-${uuid()}`,
        enabled: input.enabled ?? true,
      }
      void applyMutation((cur) => upsertBotRoutine(cur, botId, routine))
    },
    [applyMutation],
  )

  const removeRoutine = useCallback((botId: string, routineId: string) => {
    void applyMutation((cur) => deleteBotRoutine(cur, botId, routineId))
  }, [applyMutation])

  const saveToLibrary = useCallback((botId: string, input: { title: string; content: string; sourceBotName?: string }) => {
    void applyMutation((cur) =>
      upsertBotLibraryItem(cur, botId, {
        id: `lib-${uuid()}`,
        title: input.title.trim() || 'Saved output',
        content: input.content.trim(),
        createdAt: new Date().toISOString(),
        sourceBotName: input.sourceBotName,
      }),
    )
  }, [applyMutation])

  const removeLibraryItem = useCallback((botId: string, itemId: string) => {
    void applyMutation((cur) => deleteBotLibraryItem(cur, botId, itemId))
  }, [applyMutation])

  const stopGenerating = useCallback((botId: string) => {
    abortsRef.current.get(botId)?.abort()
    clearTimer(botId)
    setStreamingByBotId((prev) => {
      const next = { ...prev }
      delete next[botId]
      return next
    })
  }, [clearTimer])

  return {
    loaded,
    store,
    activeBot,
    primaryBot,
    modelNames,
    streamingByBotId,
    generating,
    selectBot,
    sendMessage,
    runRoutineNow,
    createBot,
    updateBot,
    removeBot,
    setPrimary,
    toggleRoutine,
    addRoutine,
    removeRoutine,
    saveToLibrary,
    removeLibraryItem,
    stopGenerating,
  }
}
