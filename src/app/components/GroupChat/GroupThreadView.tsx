import { Menu, Transition } from '@headlessui/react'
import { FC, Fragment } from 'react'
import { FiArrowRight, FiCornerUpLeft, FiDownload, FiSend, FiSquare } from 'react-icons/fi'
import { BotId } from '~app/bots'
import { OutputImage } from '~app/bots/abstract-bot'
import Markdown from '~app/components/Markdown'
import { CHATBOTS } from '~app/consts'
import { ParticipantStreamState } from '~app/hooks/use-group-chat'
import { getRolePreset, GroupMessage, GroupParticipant } from '~utils/group-chat-engine'
import { sanitizeImageSrc } from '~utils/security'
import { cx } from '~/utils'
import GroupToolCallCard from './GroupToolCallCard'

interface GroupThreadViewProps {
  participants: GroupParticipant[]
  messages: GroupMessage[]
  streaming: Record<string, ParticipantStreamState>
  generating: boolean
  onReply: (message: GroupMessage) => void
  onHandoff: (message: GroupMessage, targetParticipantId: string) => void
  onApproveToolCall?: (messageId: string, callId: string, trustForSession?: boolean) => void
  onDenyToolCall?: (messageId: string, callId: string) => void
  onStopParticipant: (participantId: string) => void
  onInspectImage?: (img: OutputImage, label: string) => void
  onContinueInSingleChat?: (botId: BotId, prompt: string) => void
}

function formatSeconds(ms?: number | null): string {
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms <= 0) return ''
  return `${(ms / 1000).toFixed(ms >= 10000 ? 1 : 2)}s`
}

const GroupThreadView: FC<GroupThreadViewProps> = ({
  participants,
  messages,
  streaming,
  generating,
  onReply,
  onHandoff,
  onApproveToolCall,
  onDenyToolCall,
  onStopParticipant,
  onInspectImage,
  onContinueInSingleChat,
}) => {
  const participantById = new Map(participants.map((p) => [p.id, p]))
  const messageById = new Map(messages.map((m) => [m.id, m]))
  const liveEntries = participants.filter((p) => streaming[p.id]?.generating)

  return (
    <div className="flex flex-col gap-3 pb-2">
      {messages.map((msg) => {
        if (msg.sender === 'user') {
          const targetLabels = msg.targetParticipantIds?.length
            ? msg.targetParticipantIds.length === participants.length
              ? `All (${participants.length})`
              : msg.targetParticipantIds
                  .map((id) => {
                    const p = participantById.get(id)
                    return p ? `@${p.handle}` : ''
                  })
                  .filter(Boolean)
                  .join(' ')
            : null
          const replyRef = msg.replyToMessageId ? messageById.get(msg.replyToMessageId) : undefined

          return (
            <div key={msg.id} className="flex flex-col items-end gap-1">
              <div className="flex items-center gap-1.5 text-[10px] text-secondary-text">
                {targetLabels && (
                  <span className="px-1.5 py-0.5 rounded-full bg-primary-blue/10 text-primary-blue font-medium">
                    → {targetLabels}
                  </span>
                )}
                <span>You</span>
              </div>
              <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-primary-blue text-white px-3.5 py-2.5 text-[13.5px] leading-relaxed shadow-sm flex flex-col gap-2">
                {replyRef && (
                  <div className="text-[11px] bg-white/15 rounded-lg px-2 py-1 truncate opacity-90">
                    Replying to {replyRef.sender === 'user' ? 'You' : `@${replyRef.handle ?? 'Bot'}`}: {replyRef.text}
                  </div>
                )}
                {msg.images?.map((img, idx) => {
                  const safeSrc = sanitizeImageSrc(img.src)
                  if (!safeSrc) return null
                  return (
                    <img
                      key={`${msg.id}-img-${idx}`}
                      src={safeSrc}
                      alt={img.alt || 'Attached image'}
                      className="max-h-[200px] rounded-lg object-contain border border-white/20"
                    />
                  )
                })}
                <p className="whitespace-pre-wrap break-words">{msg.text}</p>
              </div>
            </div>
          )
        }

        const p = msg.participantId ? participantById.get(msg.participantId) : undefined
        const botId = (msg.botId ?? p?.botId ?? 'gemini') as BotId
        const bot = CHATBOTS[botId] ?? CHATBOTS.gemini
        const handle = msg.handle ?? p?.handle ?? bot.name
        const role = msg.role ?? p?.role ?? 'none'
        const roleLabel = role !== 'none' ? getRolePreset(role).label : null
        const others = participants.filter((item) => item.id !== msg.participantId)

        return (
          <div key={msg.id} className="flex items-start gap-2.5 group">
            <img
              src={bot.avatar}
              alt=""
              className="w-6 h-6 rounded-md object-contain shrink-0 mt-1 border border-black/5 dark:border-white/10 bg-white dark:bg-white/5 p-0.5"
            />
            <div className="flex-1 min-w-0 rounded-2xl rounded-tl-sm border border-primary-border bg-white/95 dark:bg-white/[0.04] px-3.5 py-2.5 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-xs font-semibold text-primary-text truncate">@{handle}</span>
                  <span className="text-[11px] text-secondary-text truncate">{bot.name}</span>
                  {roleLabel && (
                    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-secondary text-secondary-text">
                      {roleLabel}
                    </span>
                  )}
                </div>
                {msg.elapsedMs ? (
                  <span className="text-[10px] text-secondary-text tabular-nums">{formatSeconds(msg.elapsedMs)}</span>
                ) : null}
              </div>

              {msg.images?.length ? (
                <div className={cx('grid gap-2', msg.images.length === 1 ? 'grid-cols-1' : 'grid-cols-2')}>
                  {msg.images.map((img, idx) => {
                    const safeSrc = sanitizeImageSrc(img.src)
                    if (!safeSrc) return null
                    return (
                      <div
                        key={`${msg.id}-out-${idx}`}
                        className="relative rounded-xl overflow-hidden border border-primary-border bg-black/[0.03]"
                      >
                        <button
                          type="button"
                          onClick={() => onInspectImage?.(img, `@${handle}`)}
                          className="block w-full"
                        >
                          <img
                            src={safeSrc}
                            alt={img.alt || 'Generated image'}
                            className="w-full max-h-[300px] object-contain"
                          />
                        </button>
                        <a
                          href={safeSrc}
                          download={`buddybeep-${handle.toLowerCase()}-${idx + 1}.png`}
                          aria-label="Download image"
                          className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/65 text-white hover:bg-black/80"
                        >
                          <FiDownload size={12} />
                        </a>
                      </div>
                    )
                  })}
                </div>
              ) : null}

              {msg.toolCalls?.length ? (
                <div className="flex flex-col gap-1.5">
                  {msg.toolCalls.map((tc) => (
                    <GroupToolCallCard
                      key={tc.id}
                      call={tc}
                      onApprove={
                        onApproveToolCall
                          ? (callId, trust) => onApproveToolCall(msg.id, callId, trust)
                          : undefined
                      }
                      onDeny={onDenyToolCall ? (callId) => onDenyToolCall(msg.id, callId) : undefined}
                    />
                  ))}
                </div>
              ) : null}

              {msg.error ? (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-800 dark:text-rose-200">
                  {msg.error}
                </div>
              ) : msg.text ? (
                <div className="text-[13.5px] leading-[1.58] text-primary-text">
                  <Markdown>{msg.text}</Markdown>
                </div>
              ) : null}

              {/* Per-message Collaboration Actions */}
              {!msg.error && (msg.text || msg.images?.length) && (
                <div className="pt-1 border-t border-black/5 dark:border-white/5 flex items-center gap-1.5 flex-wrap text-[11px]">
                  <button
                    type="button"
                    disabled={generating}
                    onClick={() => onReply(msg)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-secondary-text hover:text-primary-text hover:bg-secondary disabled:opacity-40"
                  >
                    <FiCornerUpLeft size={11} />
                    Reply
                  </button>

                  {others.length > 0 && (
                    <Menu as="div" className="relative inline-block">
                      <Menu.Button
                        disabled={generating}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-secondary-text hover:text-primary-text hover:bg-secondary disabled:opacity-40"
                      >
                        <FiSend size={11} />
                        Hand off to…
                      </Menu.Button>
                      <Transition
                        as={Fragment}
                        enter="transition ease-out duration-100"
                        enterFrom="opacity-0 scale-95"
                        enterTo="opacity-100 scale-100"
                        leave="transition ease-in duration-75"
                        leaveFrom="opacity-100 scale-100"
                        leaveTo="opacity-0 scale-95"
                      >
                        <Menu.Items className="absolute left-0 z-30 mt-1 min-w-[165px] rounded-xl border border-primary-border bg-primary-background shadow-lg py-1 focus:outline-none">
                          {others.map((target) => {
                            const tb = CHATBOTS[target.botId as BotId] ?? CHATBOTS.gemini
                            return (
                              <Menu.Item key={target.id}>
                                {({ active }) => (
                                  <button
                                    type="button"
                                    onClick={() => onHandoff(msg, target.id)}
                                    className={cx(
                                      'w-full px-2.5 py-1.5 text-left flex items-center gap-2 text-xs',
                                      active && 'bg-secondary',
                                    )}
                                  >
                                    <img src={tb.avatar} alt="" className="w-3.5 h-3.5 rounded-sm object-contain" />
                                    <span className="truncate">@{target.handle}</span>
                                  </button>
                                )}
                              </Menu.Item>
                            )
                          })}
                        </Menu.Items>
                      </Transition>
                    </Menu>
                  )}

                  {onContinueInSingleChat && (
                    <button
                      type="button"
                      onClick={() =>
                        onContinueInSingleChat(
                          botId,
                          `Continuing from BuddyBeep Group Chat (@${handle}):\n\n${msg.text}\n\nLet's continue from here.`,
                        )
                      }
                      className="ml-auto inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-secondary-text hover:text-primary-text hover:bg-secondary"
                    >
                      Continue in {bot.name}
                      <FiArrowRight size={11} />
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        )
      })}

      {/* Live Streaming Bubbles */}
      {liveEntries.map((p) => {
        const st = streaming[p.id]
        const bot = CHATBOTS[p.botId as BotId] ?? CHATBOTS.gemini
        return (
          <div key={`live-${p.id}`} className="flex items-start gap-2.5">
            <img
              src={bot.avatar}
              alt=""
              className="w-6 h-6 rounded-md object-contain shrink-0 mt-1 border border-primary-blue/30 bg-white dark:bg-white/5 p-0.5"
            />
            <div className="flex-1 min-w-0 rounded-2xl rounded-tl-sm border border-primary-blue/40 bg-primary-blue/[0.03] px-3.5 py-2.5 flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-semibold text-primary-text">@{p.handle}</span>
                  <span className="w-1.5 h-1.5 rounded-full bg-primary-blue animate-pulse" />
                  <span className="text-[10px] text-secondary-text tabular-nums">{formatSeconds(st.elapsedMs)}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onStopParticipant(p.id)}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium text-secondary-text hover:text-rose-600 hover:bg-rose-500/10"
                >
                  <FiSquare size={9} />
                  Stop
                </button>
              </div>
              {st.text ? (
                <div className="text-[13.5px] leading-[1.58] text-primary-text">
                  <Markdown>{st.text}</Markdown>
                </div>
              ) : (
                <span className="text-xs text-secondary-text">Thinking…</span>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

export default GroupThreadView
