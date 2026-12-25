import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BotId, BotInstance, createBotInstance } from '~app/bots'
import { OutputImage } from '~app/bots/abstract-bot'
import { CHATBOTS } from '~app/consts'
import { useEnabledBots } from '~app/hooks/use-enabled-bots'
import { compressImageFile } from '~app/utils/image-compression'
import { requestHostPermission } from '~app/utils/permissions'
import { captureActiveTabScreenshot, grabActiveTabContext, GrabbedTabContext } from '~app/utils/tab-context'
import { searchRelatedContext } from '~services/agent/web-search'
import { loadMcpServers } from '~services/mcp-servers'
import {
  loadGroupChatStore,
  removeGroupRoom,
  saveGroupRoom,
  setActiveGroupRoomId,
} from '~services/group-chat'
import { uuid } from '~utils'
import { ChatError } from '~utils/errors'
import {
  assignUniqueHandles,
  buildParticipantPrompt,
  createEmptyGroupStore,
  createGroupRoom,
  deriveRoomTitle,
  GroupBotCount,
  GroupChatStore,
  GroupExecutionMode,
  GroupMessage,
  GroupParticipant,
  GroupRolePresetId,
  GroupRoom,
  GroupRoomTemplate,
  GroupTriggerMode,
  GroupViewMode,
  MAX_GROUP_IMAGE_SRC_CHARS,
  parseMentionTargets,
  resizeGroupRoom,
  upsertGroupRoom,
} from '~utils/group-chat-engine'
import {
  buildToolResultPrompt,
  buildToolsInstructionBlock,
  BUILTIN_GROUP_TOOLS,
  DEFAULT_HOP_BUDGET,
  deleteRoomNote,
  formatNotesForTool,
  getToolDefinition,
  parseBuddyToolBlocks,
  requiresToolApproval,
  resolveParticipantByHandle,
  ToolCallRecord,
  upsertRoomNote,
} from '~utils/group-tools'
import {
  getEnabledMcpTools,
  invokeMcpServerTool,
  McpServerConfig,
  normalizeMcpServerUrl,
  resolveMcpToolCall,
} from '~utils/mcp-client'

export interface ParticipantStreamState {
  text: string
  images: OutputImage[]
  startedAt: number
  elapsedMs: number
  generating: boolean
}

function getBotNames(): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [id, info] of Object.entries(CHATBOTS)) {
    out[id] = info.name
  }
  return out
}

function fileToDataUrl(file: File): Promise<{ src: string; alt?: string } | undefined> {
  return new Promise((resolve) => {
    try {
      const reader = new FileReader()
      reader.onload = () => {
        const result = reader.result
        if (typeof result === 'string' && result.startsWith('data:image/') && result.length <= MAX_GROUP_IMAGE_SRC_CHARS) {
          resolve({ src: result, alt: file.name || 'Attached image' })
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

export function useGroupChat() {
  const enabledBots = useEnabledBots()
  const enabledIds = useMemo(() => enabledBots.map((b) => b.botId), [enabledBots])
  const botNames = useMemo(() => getBotNames(), [])

  const [store, setStore] = useState<GroupChatStore>(createEmptyGroupStore)
  const [draftRoom, setDraftRoom] = useState<GroupRoom>(() =>
    createGroupRoom({
      id: uuid(),
      count: 2,
      enabledBotIds: ['gemini', 'chatgptWeb', 'claudeWeb', 'grok'],
      botNames: getBotNames(),
    }),
  )
  const [loaded, setLoaded] = useState(false)
  const [streaming, setStreaming] = useState<Record<string, ParticipantStreamState>>({})
  const [awaitingApprovalCount, setAwaitingApprovalCount] = useState(0)
  const [mcpServers, setMcpServers] = useState<McpServerConfig[]>([])

  const botInstancesRef = useRef<Map<string, { botId: BotId; instance: BotInstance }>>(new Map())
  const hasSpokenRef = useRef<Set<string>>(new Set())
  const abortsRef = useRef<Map<string, AbortController>>(new Map())
  const timersRef = useRef<Map<string, number>>(new Map())
  const activeRoomRef = useRef<GroupRoom>(draftRoom)
  const streamingRef = useRef<Record<string, ParticipantStreamState>>({})
  const trustedToolsRef = useRef<Set<string>>(new Set())
  const mcpServersRef = useRef<McpServerConfig[]>([])
  const pendingApprovalsRef = useRef<
    Map<
      string,
      {
        tool: string
        resolve: (decision: { approved: boolean; trustForSession?: boolean }) => void
      }
    >
  >(new Map())

  const activeRoom = useMemo(() => {
    if (store.activeRoomId) {
      const found = store.rooms.find((r) => r.id === store.activeRoomId)
      if (found) return found
    }
    return draftRoom
  }, [draftRoom, store.activeRoomId, store.rooms])

  activeRoomRef.current = activeRoom
  streamingRef.current = streaming
  mcpServersRef.current = mcpServers

  const mcpTools = useMemo(() => getEnabledMcpTools(mcpServers), [mcpServers])
  const allTools = useMemo(() => [...BUILTIN_GROUP_TOOLS, ...mcpTools], [mcpTools])
  const allToolsRef = useRef(allTools)
  allToolsRef.current = allTools

  const generating = useMemo(
    () => Object.values(streaming).some((s) => s.generating) || awaitingApprovalCount > 0,
    [awaitingApprovalCount, streaming],
  )

  const clearTimer = useCallback((participantId: string) => {
    const t = timersRef.current.get(participantId)
    if (t !== undefined) {
      window.clearInterval(t)
      timersRef.current.delete(participantId)
    }
  }, [])

  const denyAllPendingApprovals = useCallback(() => {
    for (const entry of pendingApprovalsRef.current.values()) {
      entry.resolve({ approved: false })
    }
    pendingApprovalsRef.current.clear()
    setAwaitingApprovalCount(0)
  }, [])

  const resetBotInstances = useCallback(() => {
    denyAllPendingApprovals()
    trustedToolsRef.current.clear()
    for (const ac of abortsRef.current.values()) ac.abort()
    abortsRef.current.clear()
    for (const t of timersRef.current.values()) window.clearInterval(t)
    timersRef.current.clear()
    for (const entry of botInstancesRef.current.values()) {
      entry.instance.resetConversation()
    }
    botInstancesRef.current.clear()
    hasSpokenRef.current.clear()
    setStreaming({})
  }, [denyAllPendingApprovals])

  // Load saved rooms and MCP servers once on mount
  useEffect(() => {
    let cancelled = false
    void Promise.all([loadGroupChatStore(), loadMcpServers()]).then(([saved, servers]) => {
      if (cancelled) return
      const nextActiveId = saved.activeRoomId && saved.rooms.some((r) => r.id === saved.activeRoomId)
        ? saved.activeRoomId
        : saved.rooms[0]?.id ?? null
      setStore({ activeRoomId: nextActiveId, rooms: saved.rooms })
      setMcpServers(servers)
      setLoaded(true)
    })
    return () => {
      cancelled = true
    }
  }, [])

  // Flush active in-flight replies and abort on unmount
  useEffect(() => {
    return () => {
      for (const entry of pendingApprovalsRef.current.values()) {
        entry.resolve({ approved: false })
      }
      pendingApprovalsRef.current.clear()

      const liveStreaming = streamingRef.current
      const room = activeRoomRef.current
      const pendingReplies: GroupMessage[] = []
      for (const [participantId, st] of Object.entries(liveStreaming)) {
        if (st.generating && (st.text.trim() || st.images.length > 0)) {
          const p = room.participants.find((item) => item.id === participantId)
          if (p) {
            pendingReplies.push({
              id: uuid(),
              timestamp: new Date().toISOString(),
              sender: 'bot',
              participantId: p.id,
              botId: p.botId,
              handle: p.handle,
              label: p.label,
              role: p.role,
              text: st.text,
              ...(st.images.length ? { images: st.images } : {}),
              elapsedMs: st.elapsedMs,
            })
          }
        }
      }
      if (pendingReplies.length > 0) {
        const flushed: GroupRoom = {
          ...room,
          updatedAt: new Date().toISOString(),
          messages: [...room.messages, ...pendingReplies],
        }
        void saveGroupRoom(flushed, true)
      }
      for (const ac of abortsRef.current.values()) ac.abort()
      for (const t of timersRef.current.values()) window.clearInterval(t)
    }
  }, [])

  const commitRoomLocalAndPersist = useCallback((nextRoom: GroupRoom, persist = true) => {
    activeRoomRef.current = nextRoom
    setStore((prev) => {
      if (!persist && prev.activeRoomId !== nextRoom.id && !prev.rooms.some((r) => r.id === nextRoom.id)) {
        return prev
      }
      const next = upsertGroupRoom(prev, nextRoom)
      return { activeRoomId: nextRoom.id, rooms: next.rooms }
    })
    if (persist) {
      void saveGroupRoom(nextRoom, true).then((saved) => {
        setStore((prev) => {
          const latest = prev.rooms.find((r) => r.id === nextRoom.id)
          if (latest && latest.updatedAt > nextRoom.updatedAt) {
            return { ...saved, activeRoomId: prev.activeRoomId, rooms: prev.rooms }
          }
          return saved
        })
      })
    } else {
      setDraftRoom(nextRoom)
    }
  }, [])

  const ensureBotInstance = useCallback((participant: GroupParticipant): BotInstance => {
    const botId = (participant.botId in CHATBOTS ? participant.botId : 'gemini') as BotId
    const existing = botInstancesRef.current.get(participant.id)
    if (existing && existing.botId === botId) {
      return existing.instance
    }
    if (existing) {
      existing.instance.resetConversation()
      hasSpokenRef.current.delete(participant.id)
    }
    const instance = createBotInstance(botId)
    botInstancesRef.current.set(participant.id, { botId, instance })
    return instance
  }, [])

  const appendMessageToRoom = useCallback((roomId: string, message: GroupMessage) => {
    const current = activeRoomRef.current
    if (current.id !== roomId) return current
    const updated: GroupRoom = {
      ...current,
      updatedAt: new Date().toISOString(),
      messages: [...current.messages, message],
    }
    activeRoomRef.current = updated
    setStore((prev) => {
      const next = upsertGroupRoom(prev, updated)
      return { activeRoomId: updated.id, rooms: next.rooms }
    })
    void saveGroupRoom(updated, true)
    return updated
  }, [])

  const updateMessageToolCall = useCallback(
    (roomId: string, messageId: string, callId: string, patch: Partial<ToolCallRecord>) => {
      const current = activeRoomRef.current
      if (current.id !== roomId) return
      const messages = current.messages.map((m) => {
        if (m.id !== messageId || !m.toolCalls?.length) return m
        return {
          ...m,
          toolCalls: m.toolCalls.map((tc) => (tc.id === callId ? { ...tc, ...patch } : tc)),
        }
      })
      const updated: GroupRoom = {
        ...current,
        updatedAt: new Date().toISOString(),
        messages,
      }
      activeRoomRef.current = updated
      setStore((prev) => {
        const next = upsertGroupRoom(prev, updated)
        return { activeRoomId: updated.id, rooms: next.rooms }
      })
      void saveGroupRoom(updated, true)
    },
    [],
  )

  const approveToolCall = useCallback((_messageId: string, callId: string, trustForSession = false) => {
    const entry = pendingApprovalsRef.current.get(callId)
    if (!entry) return
    pendingApprovalsRef.current.delete(callId)
    setAwaitingApprovalCount(pendingApprovalsRef.current.size)
    if (trustForSession) {
      trustedToolsRef.current.add(entry.tool)
    }
    if (entry.tool === 'web_search') {
      void requestHostPermission('https://*.duckduckgo.com/*')
    } else {
      const mcpMatch = resolveMcpToolCall(entry.tool, mcpServersRef.current)
      if (mcpMatch) {
        const checked = normalizeMcpServerUrl(mcpMatch.server.url)
        if (checked.ok && checked.isLocal) {
          void requestHostPermission(checked.originPattern)
        }
      }
    }
    entry.resolve({ approved: true, trustForSession })
  }, [])

  const denyToolCall = useCallback((_messageId: string, callId: string) => {
    const entry = pendingApprovalsRef.current.get(callId)
    if (!entry) return
    pendingApprovalsRef.current.delete(callId)
    setAwaitingApprovalCount(pendingApprovalsRef.current.size)
    entry.resolve({ approved: false })
  }, [])

  const addRoomNote = useCallback(
    (title: string, content: string, authorHandle = 'User') => {
      const room = activeRoomRef.current
      const notes = upsertRoomNote(room.notes ?? [], {
        id: uuid(),
        title,
        content,
        authorHandle,
      })
      const updated: GroupRoom = { ...room, updatedAt: new Date().toISOString(), notes }
      commitRoomLocalAndPersist(updated, true)
      return notes
    },
    [commitRoomLocalAndPersist],
  )

  const removeRoomNote = useCallback(
    (noteId: string) => {
      const room = activeRoomRef.current
      const notes = deleteRoomNote(room.notes ?? [], noteId)
      const updated: GroupRoom = { ...room, updatedAt: new Date().toISOString(), notes }
      commitRoomLocalAndPersist(updated, room.messages.length > 0 || store.rooms.some((r) => r.id === room.id))
    },
    [commitRoomLocalAndPersist, store.rooms],
  )

  const runSingleParticipant = useCallback(
    async ({
      roomSnapshot,
      participant,
      userPrompt,
      image,
      replyToMessage,
      triggerMode,
      priorMessages,
      toolsInstruction,
      bypassWrapper = false,
    }: {
      roomSnapshot: GroupRoom
      participant: GroupParticipant
      userPrompt: string
      image?: File
      replyToMessage?: GroupMessage
      triggerMode: GroupTriggerMode
      priorMessages: GroupMessage[]
      toolsInstruction?: string
      bypassWrapper?: boolean
    }): Promise<GroupMessage> => {
      abortsRef.current.get(participant.id)?.abort()
      clearTimer(participant.id)

      const abortController = new AbortController()
      abortsRef.current.set(participant.id, abortController)
      const startedAt = performance.now()
      const instance = ensureBotInstance(participant)
      const isFirstTurnInTab = !hasSpokenRef.current.has(participant.id)

      const fullPrompt = bypassWrapper
        ? userPrompt
        : buildParticipantPrompt({
            participant,
            allParticipants: roomSnapshot.participants,
            messages: priorMessages,
            userPrompt,
            sharedContext: roomSnapshot.sharedContext,
            isFirstTurnInTab,
            replyToMessage,
            triggerMode,
            toolsInstruction,
          })

      setStreaming((prev) => ({
        ...prev,
        [participant.id]: {
          text: '',
          images: [],
          startedAt,
          elapsedMs: 0,
          generating: true,
        },
      }))

      const timerId = window.setInterval(() => {
        const elapsed = Math.max(0, Math.round(performance.now() - startedAt))
        setStreaming((prev) => {
          const cur = prev[participant.id]
          if (!cur?.generating) return prev
          return { ...prev, [participant.id]: { ...cur, elapsedMs: elapsed } }
        })
      }, 150)
      timersRef.current.set(participant.id, timerId)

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
          const nextText = answer.text ?? ''
          const nextImages = Array.isArray(answer.images) ? answer.images : finalImages
          finalText = nextText
          finalImages = nextImages
          const elapsed = Math.max(1, Math.round(performance.now() - startedAt))
          setStreaming((prev) => ({
            ...prev,
            [participant.id]: {
              text: nextText,
              images: nextImages,
              startedAt,
              elapsedMs: elapsed,
              generating: true,
            },
          }))
        }
        if (!abortController.signal.aborted) {
          hasSpokenRef.current.add(participant.id)
        }
      } catch (err: unknown) {
        if (!abortController.signal.aborted) {
          finalError = err instanceof ChatError ? err.message : (err as Error)?.message || 'Failed to generate reply.'
        }
      }

      const elapsedMs = Math.max(1, Math.round(performance.now() - startedAt))
      clearTimer(participant.id)
      if (abortsRef.current.get(participant.id) === abortController) {
        abortsRef.current.delete(participant.id)
      }
      setStreaming((prev) => {
        const next = { ...prev }
        delete next[participant.id]
        return next
      })

      return {
        id: uuid(),
        timestamp: new Date().toISOString(),
        sender: 'bot',
        participantId: participant.id,
        botId: participant.botId,
        handle: participant.handle,
        label: participant.label,
        role: participant.role,
        text: finalText,
        ...(finalImages.length ? { images: finalImages } : {}),
        ...(finalError ? { error: finalError } : {}),
        elapsedMs,
      }
    },
    [clearTimer, ensureBotInstance],
  )

  const runParticipantWithTools = useCallback(
    async ({
      roomSnapshot,
      participant,
      userPrompt,
      image,
      replyToMessage,
      triggerMode,
      priorMessages,
      hopState,
      bypassWrapper = false,
    }: {
      roomSnapshot: GroupRoom
      participant: GroupParticipant
      userPrompt: string
      image?: File
      replyToMessage?: GroupMessage
      triggerMode: GroupTriggerMode
      priorMessages: GroupMessage[]
      hopState: { remaining: number }
      bypassWrapper?: boolean
    }): Promise<GroupMessage[]> => {
      const toolsEnabled = Boolean(roomSnapshot.toolsEnabled)
      const availableTools = allToolsRef.current
      const toolsInstruction = toolsEnabled
        ? buildToolsInstructionBlock({
            tools: availableTools,
            participants: roomSnapshot.participants,
            selfParticipantId: participant.id,
            notes: activeRoomRef.current.notes ?? [],
            remainingHops: hopState.remaining,
          })
        : undefined

      const reply = await runSingleParticipant({
        roomSnapshot,
        participant,
        userPrompt,
        image,
        replyToMessage,
        triggerMode,
        priorMessages,
        toolsInstruction,
        bypassWrapper,
      })

      if (!toolsEnabled || reply.error) {
        appendMessageToRoom(roomSnapshot.id, reply)
        return [reply]
      }

      const parsed = parseBuddyToolBlocks(reply.text)
      if (!parsed.calls.length) {
        if (parsed.parseErrors.length) {
          const errRecord: ToolCallRecord = {
            id: uuid(),
            tool: 'invalid_tool_call',
            args: {},
            tier: 'in_room',
            status: 'error',
            error: parsed.parseErrors[0],
            completedAt: new Date().toISOString(),
          }
          const withErr: GroupMessage = { ...reply, text: parsed.cleanText, toolCalls: [errRecord] }
          appendMessageToRoom(roomSnapshot.id, withErr)
          return [withErr]
        }
        appendMessageToRoom(roomSnapshot.id, reply)
        return [reply]
      }

      const req = parsed.calls[0]
      const def = getToolDefinition(req.tool, availableTools)
      const targetHandleArg = typeof req.args.handle === 'string' ? req.args.handle.replace(/^@+/, '') : undefined

      if (hopState.remaining <= 0) {
        const cappedRecord: ToolCallRecord = {
          id: uuid(),
          tool: req.tool,
          args: req.args,
          tier: def?.tier ?? 'external',
          status: 'denied',
          error: 'Hop budget exhausted (0 remaining).',
          ...(targetHandleArg ? { targetHandle: targetHandleArg } : {}),
          completedAt: new Date().toISOString(),
        }
        const msg: GroupMessage = {
          ...reply,
          text: parsed.cleanText || 'Hop budget reached — stopping further tool calls.',
          toolCalls: [cappedRecord],
        }
        appendMessageToRoom(roomSnapshot.id, msg)
        return [msg]
      }

      const needsApproval = requiresToolApproval(req.tool, availableTools, trustedToolsRef.current)
      const callId = uuid()
      const record: ToolCallRecord = {
        id: callId,
        tool: req.tool,
        args: req.args,
        tier: def?.tier ?? 'external',
        status: needsApproval ? 'pending_approval' : 'running',
        ...(targetHandleArg ? { targetHandle: targetHandleArg } : {}),
        startedAt: new Date().toISOString(),
      }
      const toolMsg: GroupMessage = {
        ...reply,
        text: parsed.cleanText,
        toolCalls: [record],
      }
      appendMessageToRoom(roomSnapshot.id, toolMsg)

      if (needsApproval) {
        const decision = await new Promise<{ approved: boolean; trustForSession?: boolean }>((resolve) => {
          pendingApprovalsRef.current.set(callId, { tool: req.tool, resolve })
          setAwaitingApprovalCount(pendingApprovalsRef.current.size)
        })
        if (!decision.approved) {
          updateMessageToolCall(roomSnapshot.id, toolMsg.id, callId, {
            status: 'denied',
            error: 'Skipped by user.',
            completedAt: new Date().toISOString(),
          })
          return [toolMsg]
        }
        updateMessageToolCall(roomSnapshot.id, toolMsg.id, callId, { status: 'running' })
      }

      hopState.remaining = Math.max(0, hopState.remaining - 1)
      let toolResult = ''
      let toolError: string | undefined
      let followUpImage: File | undefined
      const emitted: GroupMessage[] = [toolMsg]

      try {
        if (req.tool === 'write_note') {
          const title = typeof req.args.title === 'string' ? req.args.title : 'Untitled note'
          const content = typeof req.args.content === 'string' ? req.args.content : ''
          if (!content.trim()) throw new Error('Note content is required.')
          addRoomNote(title, content, participant.handle)
          toolResult = `Saved note "${title}" to the Room Scratchpad.`
        } else if (req.tool === 'read_notes') {
          toolResult = formatNotesForTool(activeRoomRef.current.notes ?? [])
        } else if (req.tool === 'ask_participant') {
          const target = resolveParticipantByHandle(
            roomSnapshot.participants,
            String(req.args.handle ?? ''),
            participant.id,
          )
          if (!target) {
            throw new Error(`Unknown or invalid teammate handle "${String(req.args.handle ?? '')}".`)
          }
          const question = typeof req.args.question === 'string' ? req.args.question.trim() : ''
          if (!question) throw new Error('Question text is required.')
          const targetReply = await runSingleParticipant({
            roomSnapshot,
            participant: target,
            userPrompt: `Question from @${participant.handle}: ${question}`,
            triggerMode: 'turn',
            priorMessages: activeRoomRef.current.messages,
          })
          appendMessageToRoom(roomSnapshot.id, targetReply)
          emitted.push(targetReply)
          if (targetReply.error) throw new Error(targetReply.error)
          toolResult = targetReply.text || '(empty reply)'
        } else if (req.tool === 'handoff_to') {
          const target = resolveParticipantByHandle(
            roomSnapshot.participants,
            String(req.args.handle ?? ''),
            participant.id,
          )
          if (!target) {
            throw new Error(`Unknown or invalid teammate handle "${String(req.args.handle ?? '')}".`)
          }
          const task = typeof req.args.task === 'string' ? req.args.task.trim() : 'Take the next step.'
          updateMessageToolCall(roomSnapshot.id, toolMsg.id, callId, {
            status: 'completed',
            result: `Handed off to @${target.handle}.`,
            completedAt: new Date().toISOString(),
          })
          const nextMsgs = await runParticipantWithTools({
            roomSnapshot,
            participant: target,
            userPrompt: `Handed off from @${participant.handle}: ${task}`,
            triggerMode: 'handoff',
            priorMessages: activeRoomRef.current.messages,
            hopState,
          })
          return [...emitted, ...nextMsgs]
        } else if (req.tool === 'web_search') {
          const query = typeof req.args.query === 'string' ? req.args.query.trim() : ''
          if (!query) throw new Error('Search query is required.')
          const searchText = await searchRelatedContext(query)
          toolResult = searchText || 'No web search results found.'
        } else if (req.tool === 'read_active_tab') {
          const rawKind = typeof req.args.kind === 'string' ? req.args.kind.toLowerCase() : undefined
          const kind = rawKind === 'youtube' ? 'youtube' : rawKind === 'page' ? 'page' : undefined
          const grabbed = await grabActiveTabContext(kind)
          if (!grabbed) throw new Error('No readable content found on the active tab.')
          toolResult = `Title: ${grabbed.title}\n\n${grabbed.text}`
        } else if (req.tool === 'capture_screenshot') {
          followUpImage = await captureActiveTabScreenshot()
          toolResult = 'Captured visible tab screenshot (attached to this follow-up turn).'
        } else {
          const mcpMatch = resolveMcpToolCall(req.tool, mcpServersRef.current)
          if (!mcpMatch) {
            throw new Error(`Tool "${req.tool}" is not available in this Room.`)
          }
          toolResult = await invokeMcpServerTool(mcpMatch.server, mcpMatch.rawToolName, req.args)
        }
      } catch (err: unknown) {
        toolError = (err as Error)?.message || 'Tool execution failed.'
      }

      updateMessageToolCall(roomSnapshot.id, toolMsg.id, callId, {
        status: toolError ? 'error' : 'completed',
        ...(toolError ? { error: toolError } : { result: toolResult }),
        completedAt: new Date().toISOString(),
      })

      const followUpPrompt = buildToolResultPrompt({
        tool: req.tool,
        args: req.args,
        result: toolResult,
        error: toolError,
        remainingHops: hopState.remaining,
      })
      const nextMsgs = await runParticipantWithTools({
        roomSnapshot,
        participant,
        userPrompt: followUpPrompt,
        image: followUpImage,
        triggerMode: 'turn',
        priorMessages: activeRoomRef.current.messages,
        hopState,
        bypassWrapper: true,
      })
      return [...emitted, ...nextMsgs]
    },
    [addRoomNote, appendMessageToRoom, runSingleParticipant, updateMessageToolCall],
  )

  const executeTargets = useCallback(
    async ({
      room,
      targets,
      userPrompt,
      image,
      replyToMessage,
      triggerMode,
      priorMessages,
    }: {
      room: GroupRoom
      targets: GroupParticipant[]
      userPrompt: string
      image?: File
      replyToMessage?: GroupMessage
      triggerMode: GroupTriggerMode
      priorMessages: GroupMessage[]
    }) => {
      if (!targets.length) return
      const roomBudget = room.hopBudget ?? DEFAULT_HOP_BUDGET
      if (room.executionMode === 'relay' && targets.length > 1) {
        const hopState = { remaining: roomBudget }
        let runningMessages = [...priorMessages]
        for (const participant of targets) {
          const added = await runParticipantWithTools({
            roomSnapshot: room,
            participant,
            userPrompt,
            image,
            replyToMessage,
            triggerMode,
            priorMessages: runningMessages,
            hopState,
          })
          runningMessages = [...runningMessages, ...added]
        }
      } else {
        await Promise.all(
          targets.map(async (participant) => {
            const hopState = { remaining: roomBudget }
            await runParticipantWithTools({
              roomSnapshot: room,
              participant,
              userPrompt,
              image,
              replyToMessage,
              triggerMode,
              priorMessages,
              hopState,
            })
          }),
        )
      }
    },
    [runParticipantWithTools],
  )

  const sendMessage = useCallback(
    async (
      input: string,
      options?: {
        image?: File
        context?: GrabbedTabContext | null
        explicitTargetIds?: string[]
        replyToMessageId?: string
      },
    ) => {
      const room = activeRoomRef.current
      const contextualInput = options?.context
        ? `Context from ${options.context.kind === 'youtube' ? 'YouTube transcript' : 'webpage'} (${options.context.title}):\n\n${options.context.text}\n\n---\n\n${input}`
        : input
      const trimmed = contextualInput.trim()
      if (!trimmed && !options?.image) return

      const displayPrompt = input.trim() || (options?.image ? 'Analyze or remix the attached image' : '')
      const parsed = options?.explicitTargetIds?.length
        ? { targetIds: options.explicitTargetIds, isBroadcast: false }
        : parseMentionTargets(input, room.participants)
      const targets = room.participants.filter((p) => parsed.targetIds.includes(p.id))
      if (!targets.length) return

      const replyToMessage = options?.replyToMessageId
        ? room.messages.find((m) => m.id === options.replyToMessageId)
        : undefined
      const attachedData = options?.image ? await fileToDataUrl(options.image) : undefined

      const userMessage: GroupMessage = {
        id: uuid(),
        timestamp: new Date().toISOString(),
        sender: 'user',
        text: displayPrompt,
        ...(attachedData ? { images: [attachedData] } : {}),
        targetParticipantIds: targets.map((p) => p.id),
        ...(replyToMessage ? { replyToMessageId: replyToMessage.id } : {}),
      }

      const nextTitle =
        room.messages.length === 0 && room.title === 'New Room' ? deriveRoomTitle(displayPrompt) : room.title
      const priorMessages = [...room.messages]
      const nextRoom: GroupRoom = {
        ...room,
        title: nextTitle,
        updatedAt: new Date().toISOString(),
        messages: [...priorMessages, userMessage],
      }
      commitRoomLocalAndPersist(nextRoom, true)

      await executeTargets({
        room: nextRoom,
        targets,
        userPrompt: trimmed,
        image: options?.image,
        replyToMessage,
        triggerMode: 'turn',
        priorMessages,
      })
    },
    [commitRoomLocalAndPersist, executeTargets],
  )

  const runDiscussRound = useCallback(async () => {
    const room = activeRoomRef.current
    if (!room.messages.length || generating) return
    const roundMsg: GroupMessage = {
      id: uuid(),
      timestamp: new Date().toISOString(),
      sender: 'user',
      text: 'Discussion round: respond to what the other participants just said.',
      targetParticipantIds: room.participants.map((p) => p.id),
    }
    const priorMessages = [...room.messages]
    const nextRoom: GroupRoom = {
      ...room,
      updatedAt: new Date().toISOString(),
      messages: [...priorMessages, roundMsg],
    }
    commitRoomLocalAndPersist(nextRoom, true)
    await executeTargets({
      room: nextRoom,
      targets: nextRoom.participants,
      userPrompt: '',
      triggerMode: 'discuss',
      priorMessages,
    })
  }, [commitRoomLocalAndPersist, executeTargets, generating])

  const handoffMessage = useCallback(
    async (sourceMessage: GroupMessage, targetParticipantId: string) => {
      const room = activeRoomRef.current
      if (generating) return
      const target = room.participants.find((p) => p.id === targetParticipantId)
      if (!target) return
      const sourceLabel =
        sourceMessage.sender === 'user' ? 'User' : `@${sourceMessage.handle ?? sourceMessage.label ?? 'Bot'}`
      const marker: GroupMessage = {
        id: uuid(),
        timestamp: new Date().toISOString(),
        sender: 'user',
        text: `Handed off ${sourceLabel}'s message to @${target.handle}.`,
        targetParticipantIds: [target.id],
        replyToMessageId: sourceMessage.id,
      }
      const priorMessages = [...room.messages]
      const nextRoom: GroupRoom = {
        ...room,
        updatedAt: new Date().toISOString(),
        messages: [...priorMessages, marker],
      }
      commitRoomLocalAndPersist(nextRoom, true)
      await executeTargets({
        room: nextRoom,
        targets: [target],
        userPrompt: `Build on, review, or take the next step from ${sourceLabel}'s message above.`,
        replyToMessage: sourceMessage,
        triggerMode: 'handoff',
        priorMessages,
      })
    },
    [commitRoomLocalAndPersist, executeTargets, generating],
  )

  const stopParticipant = useCallback(
    (participantId: string) => {
      abortsRef.current.get(participantId)?.abort()
      clearTimer(participantId)
      setStreaming((prev) => {
        const cur = prev[participantId]
        if (!cur) return prev
        const next = { ...prev }
        delete next[participantId]
        return next
      })
    },
    [clearTimer],
  )

  const stopAll = useCallback(() => {
    denyAllPendingApprovals()
    for (const ac of abortsRef.current.values()) ac.abort()
    abortsRef.current.clear()
    for (const t of timersRef.current.values()) window.clearInterval(t)
    timersRef.current.clear()
    setStreaming({})
  }, [denyAllPendingApprovals])

  const selectRoom = useCallback(
    (roomId: string) => {
      if (roomId === activeRoomRef.current.id) return
      resetBotInstances()
      setStore((prev) => ({ ...prev, activeRoomId: roomId }))
      void setActiveGroupRoomId(roomId)
    },
    [resetBotInstances],
  )

  const createNewRoom = useCallback(
    (options?: { count?: GroupBotCount; templateId?: GroupRoomTemplate['id'] }) => {
      resetBotInstances()
      const room = createGroupRoom({
        id: uuid(),
        count: options?.count ?? (activeRoomRef.current.participants.length as GroupBotCount),
        templateId: options?.templateId,
        enabledBotIds: enabledIds,
        botNames,
      })
      setDraftRoom(room)
      commitRoomLocalAndPersist(room, Boolean(options?.templateId))
    },
    [botNames, commitRoomLocalAndPersist, enabledIds, resetBotInstances],
  )

  const resizeParticipants = useCallback(
    (count: GroupBotCount) => {
      const room = activeRoomRef.current
      if (room.participants.length === count) return
      const next = resizeGroupRoom(room, count, enabledIds, botNames)
      const keepIds = new Set(next.participants.map((p) => p.id))
      for (const id of [...botInstancesRef.current.keys()]) {
        if (!keepIds.has(id)) {
          botInstancesRef.current.get(id)?.instance.resetConversation()
          botInstancesRef.current.delete(id)
          hasSpokenRef.current.delete(id)
        }
      }
      commitRoomLocalAndPersist(next, next.messages.length > 0 || store.rooms.some((r) => r.id === next.id))
    },
    [botNames, commitRoomLocalAndPersist, enabledIds, store.rooms],
  )

  const updateParticipant = useCallback(
    (
      participantId: string,
      patch: Partial<Pick<GroupParticipant, 'botId' | 'role' | 'customRole'>>,
    ) => {
      const room = activeRoomRef.current
      const old = room.participants.find((p) => p.id === participantId)
      if (!old) return
      if (patch.botId && patch.botId !== old.botId) {
        botInstancesRef.current.get(participantId)?.instance.resetConversation()
        botInstancesRef.current.delete(participantId)
        hasSpokenRef.current.delete(participantId)
      }
      const raw = room.participants.map((p) => (p.id === participantId ? { ...p, ...patch } : p))
      const next: GroupRoom = {
        ...room,
        updatedAt: new Date().toISOString(),
        participants: assignUniqueHandles(raw, botNames),
      }
      commitRoomLocalAndPersist(next, next.messages.length > 0 || store.rooms.some((r) => r.id === next.id))
    },
    [botNames, commitRoomLocalAndPersist, store.rooms],
  )

  const updateRoomSettings = useCallback(
    (
      patch: Partial<
        Pick<GroupRoom, 'viewMode' | 'executionMode' | 'sharedContext' | 'title' | 'toolsEnabled' | 'hopBudget'>
      >,
    ) => {
      const room = activeRoomRef.current
      const next: GroupRoom = {
        ...room,
        ...patch,
        updatedAt: new Date().toISOString(),
      }
      commitRoomLocalAndPersist(next, next.messages.length > 0 || store.rooms.some((r) => r.id === next.id))
    },
    [commitRoomLocalAndPersist, store.rooms],
  )

  const deleteRoom = useCallback(
    (roomId: string) => {
      if (activeRoomRef.current.id === roomId) {
        resetBotInstances()
      }
      void removeGroupRoom(roomId).then((next) => {
        setStore(next)
        if (!next.activeRoomId) {
          setDraftRoom(
            createGroupRoom({
              id: uuid(),
              count: 2,
              enabledBotIds: enabledIds,
              botNames,
            }),
          )
        }
      })
    },
    [botNames, enabledIds, resetBotInstances],
  )

  return {
    loaded,
    store,
    activeRoom,
    streaming,
    generating,
    enabledIds,
    botNames,
    sendMessage,
    runDiscussRound,
    handoffMessage,
    approveToolCall,
    denyToolCall,
    addRoomNote,
    removeRoomNote,
    stopAll,
    stopParticipant,
    selectRoom,
    createNewRoom,
    resizeParticipants,
    updateParticipant,
    updateRoomSettings,
    deleteRoom,
    setRolePreset: (participantId: string, role: GroupRolePresetId) =>
      updateParticipant(participantId, { role }),
    setViewMode: (viewMode: GroupViewMode) => updateRoomSettings({ viewMode }),
    setExecutionMode: (executionMode: GroupExecutionMode) => updateRoomSettings({ executionMode }),
    setToolsEnabled: (toolsEnabled: boolean) => {
      if (toolsEnabled) void loadMcpServers().then(setMcpServers)
      updateRoomSettings({ toolsEnabled })
    },
    setHopBudget: (hopBudget: number) => updateRoomSettings({ hopBudget }),
    mcpToolCount: mcpTools.length,
  }
}
