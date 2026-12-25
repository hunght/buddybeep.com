import { FC, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  FiArrowUp,
  FiBookmark,
  FiCamera,
  FiFileText,
  FiPlay,
  FiPlus,
  FiShare,
  FiShield,
  FiSidebar,
  FiSquare,
  FiVideo,
  FiX,
} from 'react-icons/fi'
import { GoImage } from 'react-icons/go'
import { BotId } from '~app/bots'
import GroupToolCallCard from '~app/components/GroupChat/GroupToolCallCard'
import Markdown from '~app/components/Markdown'
import { CHATBOTS } from '~app/consts'
import { BotStreamState } from '~app/hooks/use-bot-hub'
import {
  hasHostPermission,
  PROVIDER_PERMISSION_INFO,
  requestHostPermission,
} from '~app/utils/permissions'
import { captureActiveTabScreenshot, grabActiveTabContext, GrabbedTabContext } from '~app/utils/tab-context'
import {
  CustomBot,
  formatBotThreadAsMarkdown,
} from '~utils/bot-hub-engine'
import { sanitizeImageSrc } from '~utils/security'
import { cx } from '~/utils'
import BotMascotAvatar from './BotMascotAvatar'
import BotMentionPopover from './BotMentionPopover'

interface BotThreadStageProps {
  bot: CustomBot
  allBots: CustomBot[]
  modelNames: Record<string, string>
  streaming?: BotStreamState
  inspectorOpen: boolean
  onToggleInspector: () => void
  onSelectBot: (botId: string) => void
  onSend: (text: string, options?: { image?: File; context?: GrabbedTabContext | null }) => void
  onStop: () => void
  onSaveToLibrary: (title: string, content: string, sourceBotName?: string) => void
  onRunRoutineNow: (routineId: string) => void
}

function downloadMarkdown(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

const BotThreadStage: FC<BotThreadStageProps> = ({
  bot,
  allBots,
  modelNames,
  streaming,
  inspectorOpen,
  onToggleInspector,
  onSelectBot,
  onSend,
  onStop,
  onSaveToLibrary,
  onRunRoutineNow,
}) => {
  const [input, setInput] = useState('')
  const [image, setImage] = useState<File | undefined>(undefined)
  const [context, setContext] = useState<GrabbedTabContext | null>(null)
  const [showAttachMenu, setShowAttachMenu] = useState(false)
  const [mentionQuery, setMentionQuery] = useState<string | null>(null)
  const [mentionIdx, setMentionIdx] = useState(0)
  const [needsPermission, setNeedsPermission] = useState(false)

  const scrollRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const modelInfo = CHATBOTS[bot.modelBotId as BotId] ?? CHATBOTS.gemini
  const permInfo = PROVIDER_PERMISSION_INFO[bot.modelBotId]
  const missedRoutines = useMemo(() => bot.routines.filter((r) => r.missedRun), [bot.routines])

  useEffect(() => {
    if (!permInfo) {
      setNeedsPermission(false)
      return
    }
    let active = true
    void hasHostPermission(permInfo.origin).then((ok) => {
      if (active) setNeedsPermission(!ok)
    })
    return () => {
      active = false
    }
  }, [permInfo])

  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [bot.id, bot.messages.length, streaming?.text])

  const mentionCandidates = useMemo(() => {
    if (mentionQuery === null) return []
    const q = mentionQuery.trim().toLowerCase()
    const others = allBots.filter((b) => b.id !== bot.id)
    if (!q) return others
    return others.filter(
      (b) => b.name.toLowerCase().includes(q) || b.handle.toLowerCase().includes(q),
    )
  }, [allBots, bot.id, mentionQuery])

  const handleInputChange = useCallback((val: string) => {
    setInput(val)
    const match = val.match(/(?:^|\s)@([^@\n]*)$/)
    if (match && !val.includes(' ', (match.index ?? 0) + 1)) {
      setMentionQuery(match[1])
      setMentionIdx(0)
    } else if (val.startsWith('@') && match) {
      setMentionQuery(match[1])
      setMentionIdx(0)
    } else {
      setMentionQuery(null)
    }
  }, [])

  const applyMention = useCallback(
    (target: CustomBot) => {
      setInput((prev) => prev.replace(/@[^@\n]*$/, `@${target.name} `))
      setMentionQuery(null)
      textareaRef.current?.focus()
    },
    [],
  )

  const submitCurrent = useCallback(() => {
    if (streaming?.generating) return
    if (!input.trim() && !image) return
    onSend(input, { image, context })
    setInput('')
    setImage(undefined)
    setContext(null)
    setMentionQuery(null)
  }, [context, image, input, onSend, streaming?.generating])

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (mentionQuery !== null && mentionCandidates.length > 0) {
        if (e.key === 'ArrowDown') {
          e.preventDefault()
          setMentionIdx((i) => (i + 1) % mentionCandidates.length)
          return
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault()
          setMentionIdx((i) => (i - 1 + mentionCandidates.length) % mentionCandidates.length)
          return
        }
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault()
          applyMention(mentionCandidates[mentionIdx] ?? mentionCandidates[0])
          return
        }
        if (e.key === 'Escape') {
          e.preventDefault()
          setMentionQuery(null)
          return
        }
      }
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault()
        submitCurrent()
      }
    },
    [applyMention, mentionCandidates, mentionIdx, mentionQuery, submitCurrent],
  )

  const handleExport = useCallback(() => {
    const md = formatBotThreadAsMarkdown(bot, modelNames)
    downloadMarkdown(`buddybeep-bot-${bot.handle.toLowerCase()}.md`, md)
  }, [bot, modelNames])

  return (
    <section className="flex-1 min-w-0 h-full flex flex-col bg-white dark:bg-[#111113] relative overflow-hidden">
      {/* Header */}
      <header className="h-[52px] shrink-0 px-4 border-b border-black/5 dark:border-white/[0.06] flex items-center justify-between gap-2">
        <div className="w-[96px] shrink-0" />

        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-black/[0.04] dark:bg-white/[0.08] border border-black/5 dark:border-white/10 min-w-0">
          <BotMascotAvatar color={bot.color} shape={bot.shape} size="xs" isPrimary={bot.isPrimary} />
          <span className="text-xs font-semibold text-primary-text truncate">{bot.name}</span>
          <img src={modelInfo.avatar} alt="" className="w-3.5 h-3.5 rounded-sm object-contain shrink-0 opacity-85" />
        </div>

        <div className="flex items-center justify-end gap-1.5 w-[96px] shrink-0">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/[0.04] dark:bg-white/[0.08] hover:bg-black/10 dark:hover:bg-white/15 text-[11px] font-medium text-primary-text"
            title="Export thread as Markdown"
          >
            <FiShare size={11} />
            Share
          </button>
          <button
            type="button"
            aria-label={inspectorOpen ? 'Hide inspector' : 'Show inspector'}
            onClick={onToggleInspector}
            className={cx(
              'p-1.5 rounded-full transition-colors',
              inspectorOpen
                ? 'bg-black/[0.08] dark:bg-white/[0.14] text-primary-text'
                : 'text-secondary-text hover:text-primary-text hover:bg-black/[0.05] dark:hover:bg-white/[0.08]',
            )}
          >
            <FiSidebar size={14} />
          </button>
        </div>
      </header>

      {/* Permission & Missed Routine Banners */}
      {needsPermission && permInfo && (
        <div className="mx-4 mt-2.5 px-3 py-2 rounded-xl border border-primary-border bg-secondary/70 flex items-center justify-between gap-2 text-xs shrink-0">
          <span className="inline-flex items-center gap-2 min-w-0 truncate text-primary-text">
            <FiShield size={13} className="shrink-0 opacity-75" />
            Allow access to {permInfo.domain} to run {bot.name}.
          </span>
          <button
            type="button"
            onClick={() => {
              void requestHostPermission(permInfo.origin).then((ok) => {
                if (ok) setNeedsPermission(false)
              })
            }}
            className="shrink-0 px-2.5 py-1 rounded-lg bg-primary-blue text-white text-[11px] font-medium"
          >
            Allow
          </button>
        </div>
      )}

      {missedRoutines.length > 0 && (
        <div className="mx-4 mt-2.5 px-3 py-2 rounded-xl border border-amber-500/30 bg-amber-500/[0.08] flex items-center justify-between gap-2 text-xs shrink-0">
          <span className="text-amber-900 dark:text-amber-200 truncate">
            Missed routine: <strong>{missedRoutines[0].title}</strong>
          </span>
          <button
            type="button"
            onClick={() => onRunRoutineNow(missedRoutines[0].id)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500 text-zinc-950 text-[11px] font-semibold shrink-0"
          >
            <FiPlay size={10} />
            Run now
          </button>
        </div>
      )}

      {/* Message Stream */}
      <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto px-5 py-4 flex flex-col gap-3">
        {bot.messages.length === 0 && !streaming?.generating && (
          <div className="flex-1 flex flex-col items-center justify-center text-center gap-2 py-12">
            <BotMascotAvatar color={bot.color} shape={bot.shape} size="xl" isPrimary={bot.isPrimary} />
            <h2 className="text-base font-semibold text-primary-text mt-1">{bot.name}</h2>
            <p className="text-xs text-secondary-text max-w-md leading-relaxed">
              {bot.about || `Backed by ${modelInfo.name}. Start chatting or type @ to delegate to a teammate.`}
            </p>
          </div>
        )}

        {bot.messages.map((msg) => {
          if (msg.sender === 'user') {
            return (
              <div key={msg.id} className="flex justify-end">
                <div className="max-w-[78%] rounded-2xl rounded-tr-sm bg-primary-blue text-white px-3.5 py-2 text-[13.5px] leading-relaxed shadow-sm">
                  <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                </div>
              </div>
            )
          }

          if (msg.sender === 'report') {
            return (
              <div key={msg.id} className="group flex flex-col items-start max-w-[85%]">
                <div className="w-full rounded-2xl border border-black/10 dark:border-white/[0.08] bg-black/[0.03] dark:bg-[#1e1e21] px-4 py-3 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => msg.sourceBotId && onSelectBot(msg.sourceBotId)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:underline"
                    >
                      <BotMascotAvatar
                        color={msg.sourceBotColor ?? 'amber'}
                        shape={msg.sourceBotShape ?? 'circle'}
                        size="xs"
                      />
                      <span>{msg.sourceBotName ?? 'Bot'}</span>
                      {msg.routineTitle && (
                        <span className="text-[10px] font-normal text-secondary-text">
                          · {msg.routineTitle}
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onSaveToLibrary(
                          msg.routineTitle || `${msg.sourceBotName ?? 'Bot'} report`,
                          msg.text,
                          msg.sourceBotName,
                        )
                      }
                      className="opacity-0 group-hover:opacity-100 inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] text-secondary-text hover:text-primary-text hover:bg-black/5 dark:hover:bg-white/10 transition-opacity"
                    >
                      <FiBookmark size={10} />
                      Save
                    </button>
                  </div>
                  <div className="text-[13px] leading-[1.55] text-primary-text">
                    <Markdown>{msg.text}</Markdown>
                  </div>
                </div>
              </div>
            )
          }

          return (
            <div key={msg.id} className="group flex flex-col items-start max-w-[85%]">
              <div className="w-full rounded-2xl border border-black/5 dark:border-white/[0.08] bg-[#f7f7f5] dark:bg-[#1c1c1f] px-4 py-3 flex flex-col gap-2">
                {msg.routineTitle && (
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-primary-blue">
                    Routine · {msg.routineTitle}
                  </span>
                )}
                {msg.images?.map((img, idx) => {
                  const safeSrc = sanitizeImageSrc(img.src)
                  if (!safeSrc) return null
                  return (
                    <img
                      key={`${msg.id}-img-${idx}`}
                      src={safeSrc}
                      alt={img.alt || 'Generated image'}
                      className="max-h-[300px] rounded-xl object-contain border border-primary-border"
                    />
                  )
                })}
                {msg.toolCalls?.map((tc) => (
                  <GroupToolCallCard key={tc.id} call={tc} />
                ))}
                {msg.error ? (
                  <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-800 dark:text-rose-200">
                    {msg.error}
                  </div>
                ) : msg.text ? (
                  <div className="text-[13.5px] leading-[1.58] text-primary-text">
                    <Markdown>{msg.text}</Markdown>
                  </div>
                ) : null}

                {!msg.error && msg.text && (
                  <div className="flex justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      type="button"
                      onClick={() => onSaveToLibrary(`${bot.name} note`, msg.text, bot.name)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] text-secondary-text hover:text-primary-text hover:bg-black/5 dark:hover:bg-white/10"
                    >
                      <FiBookmark size={10} />
                      Save to Library
                    </button>
                  </div>
                )}
              </div>
            </div>
          )
        })}

        {streaming?.generating && (
          <div className="flex items-start max-w-[85%]">
            <div className="rounded-2xl border border-primary-blue/35 bg-primary-blue/[0.04] px-4 py-3 text-[13.5px] leading-relaxed text-primary-text flex flex-col gap-1">
              <div className="flex items-center gap-1.5 text-[11px] text-primary-blue font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-primary-blue animate-pulse" />
                <span>{bot.name} · {(streaming.elapsedMs / 1000).toFixed(1)}s</span>
              </div>
              {streaming.text ? <Markdown>{streaming.text}</Markdown> : <span className="text-xs text-secondary-text">Thinking…</span>}
            </div>
          </div>
        )}
      </div>

      {/* Attachment Chips + Grok Bot Pill Composer */}
      <div className="px-4 pb-3 pt-1 shrink-0">
        {(context || image) && (
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            {context && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-secondary text-xs text-primary-text">
                <FiFileText size={11} />
                <span className="truncate max-w-[200px]">{context.title}</span>
                <button type="button" onClick={() => setContext(null)}>
                  <FiX size={11} />
                </button>
              </span>
            )}
            {image && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-secondary text-xs text-primary-text">
                <GoImage size={11} />
                <span className="truncate max-w-[160px]">{image.name}</span>
                <button type="button" onClick={() => setImage(undefined)}>
                  <FiX size={11} />
                </button>
              </span>
            )}
          </div>
        )}

        <div className="relative">
          {mentionQuery !== null && (
            <BotMentionPopover
              bots={mentionCandidates}
              activeIndex={mentionIdx}
              onSelect={applyMention}
            />
          )}

          {showAttachMenu && (
            <div className="absolute left-0 bottom-full mb-2 z-30 w-[200px] rounded-2xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#1f1f22] shadow-xl p-1.5 flex flex-col gap-0.5 text-xs">
              <button
                type="button"
                onClick={() => {
                  setShowAttachMenu(false)
                  fileRef.current?.click()
                }}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 text-left"
              >
                <GoImage size={13} /> Attach image
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowAttachMenu(false)
                  void grabActiveTabContext('page').then((g) => g && setContext(g))
                }}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 text-left"
              >
                <FiFileText size={13} /> Attach @page
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowAttachMenu(false)
                  void grabActiveTabContext('youtube').then((g) => g && setContext(g))
                }}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 text-left"
              >
                <FiVideo size={13} /> Attach @youtube
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowAttachMenu(false)
                  void captureActiveTabScreenshot().then((f) => setImage(f)).catch(() => {})
                }}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 text-left"
              >
                <FiCamera size={13} /> Capture screenshot
              </button>
            </div>
          )}

          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) setImage(f)
              e.target.value = ''
            }}
          />

          <div className="flex items-end gap-2 rounded-[26px] border border-black/10 dark:border-white/[0.12] bg-[#f4f4f1] dark:bg-[#1e1e21] px-2.5 py-2 shadow-sm">
            <button
              type="button"
              aria-label="Attach context or image"
              onClick={() => setShowAttachMenu((v) => !v)}
              className="w-8 h-8 rounded-full hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center text-secondary-text hover:text-primary-text shrink-0"
            >
              <FiPlus size={16} />
            </button>

            <textarea
              ref={textareaRef}
              name="bot-input"
              rows={1}
              placeholder={`Message ${bot.name}, or type @ to delegate…`}
              value={input}
              onChange={(e) => handleInputChange(e.target.value)}
              onKeyDown={handleKeyDown}
              className="flex-1 bg-transparent resize-none border-0 outline-none text-[13.5px] text-primary-text placeholder:text-secondary-text/80 py-1.5 max-h-[120px] leading-snug"
            />

            {streaming?.generating ? (
              <button
                type="button"
                aria-label="Stop"
                onClick={onStop}
                className="w-8 h-8 rounded-full bg-rose-500 text-white flex items-center justify-center shrink-0 hover:opacity-90"
              >
                <FiSquare size={12} />
              </button>
            ) : (
              <button
                type="button"
                aria-label="Send message"
                disabled={!input.trim() && !image}
                onClick={submitCurrent}
                className="w-8 h-8 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 flex items-center justify-center shrink-0 hover:opacity-90 disabled:opacity-30 transition-opacity"
              >
                <FiArrowUp size={15} />
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

export default BotThreadStage
