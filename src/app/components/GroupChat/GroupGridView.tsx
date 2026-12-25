import { FC } from 'react'
import { FiArrowRight, FiSquare } from 'react-icons/fi'
import { BotId } from '~app/bots'
import { OutputImage } from '~app/bots/abstract-bot'
import Markdown from '~app/components/Markdown'
import { CHATBOTS } from '~app/consts'
import { ParticipantStreamState } from '~app/hooks/use-group-chat'
import { getRolePreset, GroupMessage, GroupParticipant } from '~utils/group-chat-engine'
import { sanitizeImageSrc } from '~utils/security'
import { cx } from '~/utils'
import GroupToolCallCard from './GroupToolCallCard'

interface GroupGridViewProps {
  participants: GroupParticipant[]
  messages: GroupMessage[]
  streaming: Record<string, ParticipantStreamState>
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

const GroupGridView: FC<GroupGridViewProps> = ({
  participants,
  messages,
  streaming,
  onApproveToolCall,
  onDenyToolCall,
  onStopParticipant,
  onInspectImage,
  onContinueInSingleChat,
}) => {
  const gridCols =
    participants.length === 3 ? 'grid-cols-3' : 'grid-cols-2'

  return (
    <div className={cx('grid gap-3 flex-1 min-h-0', gridCols)}>
      {participants.map((p) => {
        const bot = CHATBOTS[p.botId as BotId] ?? CHATBOTS.gemini
        const st = streaming[p.id]
        const isBusy = Boolean(st?.generating)
        const roleLabel = p.role !== 'none' ? getRolePreset(p.role).label : null

        const paneMessages = messages.filter((m) => {
          if (m.sender === 'user') {
            return !m.targetParticipantIds?.length || m.targetParticipantIds.includes(p.id)
          }
          return m.participantId === p.id
        })
        const lastBotMsg = [...paneMessages].reverse().find((m) => m.sender === 'bot' && !m.error && m.text)

        return (
          <div
            key={p.id}
            className={cx(
              'flex flex-col rounded-2xl border bg-white/90 dark:bg-white/[0.03] overflow-hidden min-h-[200px]',
              isBusy ? 'border-primary-blue/60' : 'border-primary-border',
            )}
          >
            {/* Pane Header */}
            <div className="px-3 py-2 border-b border-black/5 dark:border-white/10 flex items-center justify-between gap-2 bg-black/[0.015] dark:bg-white/[0.02] shrink-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <img src={bot.avatar} alt="" className="w-4 h-4 rounded-sm object-contain shrink-0" />
                <span className="text-xs font-semibold text-primary-text truncate">@{p.handle}</span>
                {roleLabel && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-secondary text-secondary-text font-medium shrink-0">
                    {roleLabel}
                  </span>
                )}
                {isBusy && <span className="w-1.5 h-1.5 rounded-full bg-primary-blue animate-pulse shrink-0" />}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {isBusy && (
                  <>
                    <span className="text-[10px] text-secondary-text tabular-nums">
                      {formatSeconds(st.elapsedMs)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onStopParticipant(p.id)}
                      className="p-1 rounded text-secondary-text hover:text-rose-600 hover:bg-rose-500/10"
                      aria-label={`Stop ${p.handle}`}
                    >
                      <FiSquare size={10} />
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Pane Messages */}
            <div className="flex-1 min-h-0 overflow-y-auto px-3 py-2.5 flex flex-col gap-2.5 text-xs">
              {paneMessages.map((m) =>
                m.sender === 'user' ? (
                  <div
                    key={m.id}
                    className="self-end max-w-[92%] rounded-xl rounded-tr-sm bg-primary-blue/10 text-primary-text px-2.5 py-1.5 text-[12px]"
                  >
                    <p className="whitespace-pre-wrap break-words">{m.text}</p>
                  </div>
                ) : (
                  <div key={m.id} className="flex flex-col gap-1.5">
                    {m.images?.map((img, idx) => {
                      const safeSrc = sanitizeImageSrc(img.src)
                      if (!safeSrc) return null
                      return (
                        <button
                          key={`${m.id}-gimg-${idx}`}
                          type="button"
                          onClick={() => onInspectImage?.(img, `@${p.handle}`)}
                          className="rounded-lg overflow-hidden border border-primary-border"
                        >
                          <img src={safeSrc} alt={img.alt || 'Generated image'} className="w-full max-h-[180px] object-contain" />
                        </button>
                      )
                    })}
                    {m.toolCalls?.length ? (
                      <div className="flex flex-col gap-1">
                        {m.toolCalls.map((tc) => (
                          <GroupToolCallCard
                            key={tc.id}
                            call={tc}
                            onApprove={
                              onApproveToolCall
                                ? (callId, trust) => onApproveToolCall(m.id, callId, trust)
                                : undefined
                            }
                            onDeny={onDenyToolCall ? (callId) => onDenyToolCall(m.id, callId) : undefined}
                          />
                        ))}
                      </div>
                    ) : null}
                    {m.error ? (
                      <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-2 py-1.5 text-rose-800 dark:text-rose-200">
                        {m.error}
                      </div>
                    ) : (
                      <div className="text-[12.5px] leading-relaxed text-primary-text">
                        <Markdown>{m.text}</Markdown>
                      </div>
                    )}
                    {m.elapsedMs ? (
                      <span className="text-[10px] text-secondary-text tabular-nums">{formatSeconds(m.elapsedMs)}</span>
                    ) : null}
                  </div>
                ),
              )}

              {isBusy && (
                <div className="text-[12.5px] leading-relaxed text-primary-text">
                  {st.text ? <Markdown>{st.text}</Markdown> : <span className="text-secondary-text">Thinking…</span>}
                </div>
              )}

              {!paneMessages.length && !isBusy && (
                <span className="text-secondary-text">Waiting for a prompt…</span>
              )}
            </div>

            {onContinueInSingleChat && lastBotMsg && !isBusy && (
              <div className="px-3 py-1.5 border-t border-black/5 dark:border-white/5 flex justify-end shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    onContinueInSingleChat(
                      (p.botId as BotId),
                      `Continuing from BuddyBeep Group Chat (@${p.handle}):\n\n${lastBotMsg.text}\n\nLet's continue from here.`,
                    )
                  }
                  className="inline-flex items-center gap-1 text-[10px] font-medium text-secondary-text hover:text-primary-text"
                >
                  Continue in {bot.name}
                  <FiArrowRight size={10} />
                </button>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

export default GroupGridView
