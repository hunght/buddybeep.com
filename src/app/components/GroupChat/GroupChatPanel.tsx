import { FC, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { FiCornerUpLeft, FiDownload, FiMessageCircle, FiShield, FiUsers, FiX } from 'react-icons/fi'
import { BotId } from '~app/bots'
import { OutputImage } from '~app/bots/abstract-bot'
import BattleImageCompareModal from '~app/components/Battle/BattleImageCompareModal'
import Button from '~app/components/Button'
import ChatMessageInput from '~app/components/Chat/ChatMessageInput'
import { useGroupChat } from '~app/hooks/use-group-chat'
import {
  hasHostPermission,
  PROVIDER_PERMISSION_INFO,
  requestHostPermissions,
} from '~app/utils/permissions'
import { captureActiveTabScreenshot, grabActiveTabContext, GrabbedTabContext } from '~app/utils/tab-context'
import {
  buildGroupExportFilename,
  formatGroupRoomAsMarkdown,
  GROUP_ROOM_TEMPLATES,
  GROUP_STARTER_PROMPTS,
  GroupMessage,
} from '~utils/group-chat-engine'
import { cx } from '~/utils'
import GroupChatHeader from './GroupChatHeader'
import GroupGridView from './GroupGridView'
import GroupScratchpadBar from './GroupScratchpadBar'
import GroupThreadView from './GroupThreadView'

interface GroupChatPanelProps {
  layout?: 'narrow' | 'wide'
  groupChat: ReturnType<typeof useGroupChat>
  onOpenFullGroupChat?: () => void
  onContinueInSingleChat?: (botId: BotId, prompt: string) => void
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

const GroupChatPanel: FC<GroupChatPanelProps> = ({
  layout = 'narrow',
  groupChat,
  onOpenFullGroupChat,
  onContinueInSingleChat,
}) => {
  const isWide = layout === 'wide'
  const { activeRoom, streaming, generating, botNames } = groupChat
  const scrollRef = useRef<HTMLDivElement>(null)

  const [draftPrompt, setDraftPrompt] = useState<{ text: string; nonce: number } | null>(null)
  const [replyTo, setReplyTo] = useState<GroupMessage | null>(null)
  const [context, setContext] = useState<GrabbedTabContext | null>(null)
  const [screenshot, setScreenshot] = useState<File | null>(null)
  const [missingPermissions, setMissingPermissions] = useState<Array<{ origin: string; domain: string }>>([])
  const [lightbox, setLightbox] = useState<{ img: OutputImage; label: string } | null>(null)

  const requiredPermissions = useMemo(() => {
    const seen = new Set<string>()
    const list: Array<{ origin: string; domain: string }> = []
    for (const p of activeRoom.participants) {
      const info = PROVIDER_PERMISSION_INFO[p.botId as BotId]
      if (info && !seen.has(info.origin)) {
        seen.add(info.origin)
        list.push({ origin: info.origin, domain: info.domain })
      }
    }
    return list
  }, [activeRoom.participants])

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

  // Auto-scroll thread view as messages/streams arrive
  useEffect(() => {
    if (!isWide || activeRoom.viewMode === 'thread') {
      const el = scrollRef.current
      if (el) el.scrollTop = el.scrollHeight
    }
  }, [activeRoom.messages.length, activeRoom.viewMode, isWide, streaming])

  const handleInsertMention = useCallback((handle: string) => {
    setDraftPrompt({ text: `@${handle} `, nonce: Date.now() })
  }, [])

  const handleReply = useCallback((msg: GroupMessage) => {
    setReplyTo(msg)
    if (msg.handle) {
      setDraftPrompt({ text: `@${msg.handle} `, nonce: Date.now() })
    }
  }, [])

  const handleSubmit = useCallback(
    async (input: string, image?: File) => {
      if (missingPermissions.length > 0) {
        const granted = await requestHostPermissions(missingPermissions.map((m) => m.origin))
        await refreshPermissions()
        if (!granted) return
      }
      const attached = image ?? screenshot ?? undefined
      const currentContext = context
      const currentReply = replyTo
      setContext(null)
      setScreenshot(null)
      setReplyTo(null)
      await groupChat.sendMessage(input, {
        image: attached,
        context: currentContext,
        ...(currentReply ? { replyToMessageId: currentReply.id } : {}),
      })
    },
    [context, groupChat, missingPermissions, refreshPermissions, replyTo, screenshot],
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

  const handleExport = useCallback(() => {
    const md = formatGroupRoomAsMarkdown(activeRoom, botNames)
    downloadMarkdown(buildGroupExportFilename(activeRoom), md)
  }, [activeRoom, botNames])

  const effectiveViewMode = isWide ? activeRoom.viewMode : 'thread'
  const hasMessages = activeRoom.messages.length > 0

  return (
    <div className={cx('flex flex-col flex-1 min-h-0 overflow-hidden gap-2.5', isWide ? 'px-4 py-3' : 'px-2.5 py-2')}>
      <GroupChatHeader
        room={activeRoom}
        layout={layout}
        streaming={streaming}
        generating={generating}
        onResize={groupChat.resizeParticipants}
        onChangeViewMode={groupChat.setViewMode}
        onChangeExecutionMode={groupChat.setExecutionMode}
        onToggleSharedContext={(next) => groupChat.updateRoomSettings({ sharedContext: next })}
        onToggleTools={groupChat.setToolsEnabled}
        onChangeHopBudget={groupChat.setHopBudget}
        mcpToolCount={groupChat.mcpToolCount}
        onUpdateParticipant={groupChat.updateParticipant}
        onInsertMention={handleInsertMention}
        onOpenFullGroupChat={onOpenFullGroupChat}
      />

      {(activeRoom.toolsEnabled || (activeRoom.notes?.length ?? 0) > 0) && (
        <GroupScratchpadBar
          notes={activeRoom.notes ?? []}
          onAddNote={(title, content) => groupChat.addRoomNote(title, content, 'User')}
          onDeleteNote={groupChat.removeRoomNote}
        />
      )}

      {missingPermissions.length > 0 && (
        <div className="px-3 py-2 rounded-xl border border-primary-border bg-secondary/70 flex items-center justify-between gap-2 text-xs shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <FiShield size={13} className="shrink-0 opacity-75" />
            <span className="text-primary-text truncate">
              Allow access to {missingPermissions.map((m) => m.domain).join(', ')} to run all bots in this room.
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

      {/* Room Content */}
      <div
        ref={scrollRef}
        className={cx('flex-1 min-h-0 overflow-y-auto flex flex-col', effectiveViewMode === 'grid' && 'overflow-hidden')}
      >
        {!hasMessages && !generating ? (
          <div className="flex flex-col gap-4 py-3">
            {/* Templates */}
            <div className="rounded-2xl border border-primary-border bg-white/80 dark:bg-white/[0.03] p-4 flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-lg bg-primary-blue/10 text-primary-blue flex items-center justify-center shrink-0">
                  <FiUsers size={14} />
                </span>
                <div>
                  <p className="text-xs font-semibold text-primary-text">Start a 2, 3, or 4-bot Room</p>
                  <p className="text-[11px] text-secondary-text">
                    Broadcast to everyone, target with <code className="font-mono">@handle</code>, or switch between Parallel & Relay.
                  </p>
                </div>
              </div>
              <div className={cx('grid gap-2', isWide ? 'grid-cols-2' : 'grid-cols-1')}>
                {GROUP_ROOM_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => groupChat.createNewRoom({ templateId: tpl.id })}
                    className="rounded-xl border border-primary-border bg-white dark:bg-white/[0.04] px-3 py-2.5 text-left hover:border-primary-blue/60 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-primary-text">{tpl.label}</p>
                      {tpl.toolsEnabled && (
                        <span className="px-1.5 py-0.5 rounded bg-primary-blue/10 text-primary-blue text-[10px] font-semibold">
                          Tools ON
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-secondary-text mt-0.5">{tpl.tagline}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Starter Prompts */}
            <div className={cx('grid gap-2', isWide ? 'grid-cols-2' : 'grid-cols-1')}>
              {GROUP_STARTER_PROMPTS.map((sp) => (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => setDraftPrompt({ text: sp.prompt, nonce: Date.now() })}
                  className="rounded-xl border border-primary-border bg-white/75 dark:bg-white/[0.03] px-3 py-2.5 text-left hover:border-primary-blue/50 transition-colors"
                >
                  <p className="text-xs font-semibold text-primary-text">{sp.title}</p>
                  <p className="text-[11px] text-secondary-text line-clamp-2 mt-0.5">{sp.prompt}</p>
                </button>
              ))}
            </div>
          </div>
        ) : effectiveViewMode === 'grid' ? (
          <GroupGridView
            participants={activeRoom.participants}
            messages={activeRoom.messages}
            streaming={streaming}
            onApproveToolCall={groupChat.approveToolCall}
            onDenyToolCall={groupChat.denyToolCall}
            onStopParticipant={groupChat.stopParticipant}
            onInspectImage={(img, label) => setLightbox({ img, label })}
            onContinueInSingleChat={onContinueInSingleChat}
          />
        ) : (
          <GroupThreadView
            participants={activeRoom.participants}
            messages={activeRoom.messages}
            streaming={streaming}
            generating={generating}
            onReply={handleReply}
            onHandoff={(msg, targetId) => void groupChat.handoffMessage(msg, targetId)}
            onApproveToolCall={groupChat.approveToolCall}
            onDenyToolCall={groupChat.denyToolCall}
            onStopParticipant={groupChat.stopParticipant}
            onInspectImage={(img, label) => setLightbox({ img, label })}
            onContinueInSingleChat={onContinueInSingleChat}
          />
        )}
      </div>

      {/* Post-turn Collaboration Bar */}
      {hasMessages && (
        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-black/[0.025] dark:bg-white/[0.04] border border-primary-border text-[11px] shrink-0 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              disabled={generating}
              onClick={() => void groupChat.runDiscussRound()}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary-blue/10 text-primary-blue font-medium hover:bg-primary-blue/20 disabled:opacity-40"
            >
              <FiMessageCircle size={11} />
              Discuss Round
            </button>
            <span className="text-secondary-text hidden sm:inline">
              {activeRoom.executionMode === 'relay'
                ? 'Relay runs bots sequentially'
                : 'No @mention sends to all bots'}
            </span>
          </div>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-secondary-text hover:text-primary-text hover:bg-secondary font-medium"
          >
            <FiDownload size={11} />
            Export .md
          </button>
        </div>
      )}

      {/* Reply Banner */}
      {replyTo && (
        <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-primary-blue/[0.08] border border-primary-blue/25 text-xs shrink-0">
          <span className="inline-flex items-center gap-1.5 min-w-0 truncate text-primary-text">
            <FiCornerUpLeft size={12} className="text-primary-blue shrink-0" />
            Replying to <strong>@{replyTo.handle ?? 'Bot'}</strong>: {replyTo.text}
          </span>
          <button
            type="button"
            aria-label="Cancel reply"
            onClick={() => setReplyTo(null)}
            className="p-0.5 rounded text-secondary-text hover:text-primary-text shrink-0"
          >
            <FiX size={12} />
          </button>
        </div>
      )}

      {/* Quick @mention Bar */}
      <div className="flex items-center gap-1 overflow-x-auto pb-0.5 shrink-0">
        <span className="text-[10px] font-medium text-secondary-text shrink-0 mr-0.5">To:</span>
        <button
          type="button"
          onClick={() => setDraftPrompt({ text: '', nonce: Date.now() })}
          className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-black/[0.05] dark:bg-white/10 text-primary-text hover:bg-primary-blue/15 hover:text-primary-blue shrink-0"
        >
          All ({activeRoom.participants.length})
        </button>
        {activeRoom.participants.map((p) => (
          <button
            key={`mention-${p.id}`}
            type="button"
            onClick={() => handleInsertMention(p.handle)}
            className="px-2 py-0.5 rounded-full text-[10px] font-medium border border-primary-border bg-white/80 dark:bg-white/[0.04] text-secondary-text hover:text-primary-blue hover:border-primary-blue/50 shrink-0"
          >
            @{p.handle}
          </button>
        ))}
      </div>

      {/* Shared Composer */}
      <ChatMessageInput
        mode="compact"
        disabled={generating}
        autoFocus={isWide}
        supportImageInput={true}
        placeholder={`Message all ${activeRoom.participants.length} bots, or @mention one (e.g. @${activeRoom.participants[0]?.handle ?? 'Gemini'})…`}
        onSubmit={(input, image) => void handleSubmit(input, image)}
        draftPrompt={draftPrompt}
        context={context}
        onClearContext={() => setContext(null)}
        screenshot={screenshot}
        onClearScreenshot={() => setScreenshot(null)}
        onGrabContext={handleGrabContext}
        onCaptureScreenshot={handleCaptureScreenshot}
        actionButton={
          generating ? (
            <Button text="Stop" color="flat" size="tiny" onClick={groupChat.stopAll} />
          ) : (
            <Button text="Send" color="primary" type="submit" size="tiny" />
          )
        }
      />

      {lightbox && (
        <BattleImageCompareModal
          open={true}
          initialMode="single"
          singleImage={lightbox}
          leftLabel={lightbox.label}
          rightLabel=""
          leftImages={[lightbox.img]}
          rightImages={[]}
          hasVoted={true}
          onClose={() => setLightbox(null)}
        />
      )}
    </div>
  )
}

export default GroupChatPanel
