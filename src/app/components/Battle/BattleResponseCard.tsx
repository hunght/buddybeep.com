import { FC } from 'react'
import ConfettiExplosion from 'react-confetti-explosion'
import { FiArrowRight, FiCheck, FiDownload, FiHelpCircle, FiMaximize2, FiZap } from 'react-icons/fi'
import { BotId } from '~app/bots'
import { OutputImage } from '~app/bots/abstract-bot'
import Markdown from '~app/components/Markdown'
import { CHATBOTS } from '~app/consts'
import { BattleRoundEntry } from '~app/hooks/use-battle-slot'
import { sanitizeImageSrc } from '~utils/security'
import { cx } from '~/utils'

interface Props {
  botId: BotId
  slotLabel: string
  masked?: boolean
  revealed?: boolean
  roleBadge?: string | null
  responseText: string | null
  images?: OutputImage[]
  errorText?: string | null
  rounds?: BattleRoundEntry[]
  generating: boolean
  elapsedMs?: number | null
  firstTokenMs?: number | null
  charsPerSec?: number | null
  wordCount?: number
  isFastest?: boolean
  emphasizeSpeed?: boolean
  isWinner: boolean
  isTie?: boolean
  hasVoted: boolean
  eloDelta?: number | null
  showConfetti?: boolean
  onInspectImage?: (img: OutputImage) => void
  onContinueWith?: () => void
}

function formatSeconds(ms?: number | null): string {
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms <= 0) return '—'
  return `${(ms / 1000).toFixed(ms >= 10000 ? 1 : 2)}s`
}

const BattleResponseCard: FC<Props> = ({
  botId,
  slotLabel,
  masked = false,
  revealed = true,
  roleBadge,
  responseText,
  images = [],
  errorText,
  rounds = [],
  generating,
  elapsedMs,
  firstTokenMs,
  charsPerSec,
  wordCount = 0,
  isFastest = false,
  emphasizeSpeed = false,
  isWinner,
  isTie = false,
  hasVoted,
  eloDelta,
  showConfetti = false,
  onInspectImage,
  onContinueWith,
}) => {
  const bot = CHATBOTS[botId] ?? CHATBOTS.gemini
  const hideIdentity = masked && !revealed
  const displayName = hideIdentity ? slotLabel : bot.name
  const hasMultipleRounds = rounds.length > 1
  const hasImages = images.length > 0
  const canContinue = Boolean((responseText || hasImages) && !generating && onContinueWith && !hideIdentity)
  const isContenderB = slotLabel.endsWith('B')

  return (
    <div
      className={cx(
        'relative flex flex-col rounded-2xl border p-3.5 bg-white/90 dark:bg-white/[0.03] transition-all h-full min-h-[160px]',
        isWinner
          ? 'border-primary-blue ring-2 ring-primary-blue/25 shadow-sm'
          : isTie
            ? 'border-amber-500/60 ring-1 ring-amber-500/20'
            : 'border-primary-border',
        hasVoted && !isWinner && !isTie && 'opacity-75',
      )}
    >
      {showConfetti && (
        <div className="pointer-events-none absolute left-1/2 top-4 -translate-x-1/2 z-20">
          <ConfettiExplosion force={0.5} duration={2200} particleCount={55} width={420} />
        </div>
      )}

      {/* Card Header */}
      <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-black/5 dark:border-white/5">
        <div className="flex items-center gap-2 min-w-0">
          {hideIdentity ? (
            <span
              className={cx(
                'w-5 h-5 rounded-md flex items-center justify-center shrink-0',
                isContenderB
                  ? 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                  : 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
              )}
            >
              <FiHelpCircle size={13} />
            </span>
          ) : (
            <img src={bot.avatar} alt="" className="w-5 h-5 rounded-sm object-contain shrink-0" />
          )}
          <span className="text-xs font-semibold text-primary-text truncate">{displayName}</span>
          {!hideIdentity && masked && revealed && (
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-black/[0.05] dark:bg-white/10 text-secondary-text shrink-0">
              {slotLabel}
            </span>
          )}
          {roleBadge && (
            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-secondary text-primary-text shrink-0">
              {roleBadge}
            </span>
          )}
          {generating && <span className="w-2 h-2 rounded-full bg-primary-blue animate-pulse shrink-0" />}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isFastest && !generating && (
            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold">
              <FiZap size={10} />
              Fastest
            </span>
          )}
          {hasVoted && !hideIdentity && typeof eloDelta === 'number' && eloDelta !== 0 && (
            <span
              className={cx(
                'px-1.5 py-0.5 rounded-full text-[10px] font-semibold tabular-nums',
                eloDelta > 0
                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : 'bg-rose-500/10 text-rose-700 dark:text-rose-300',
              )}
            >
              {eloDelta > 0 ? `+${eloDelta}` : eloDelta} Elo
            </span>
          )}
          {isWinner && (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-primary-blue">
              <FiCheck size={11} /> Winner
            </span>
          )}
          {isTie && <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-300">Tie</span>}
        </div>
      </div>

      {/* Metrics Strip */}
      {(generating || responseText || hasImages || errorText) && (
        <div
          className={cx(
            'flex items-center gap-3 text-[11px] text-secondary-text tabular-nums mb-2 flex-wrap',
            emphasizeSpeed && 'px-2.5 py-1.5 rounded-lg bg-secondary/70 font-medium text-primary-text',
          )}
        >
          <span>Time: {formatSeconds(elapsedMs)}</span>
          {typeof firstTokenMs === 'number' && <span>TTFT: {formatSeconds(firstTokenMs)}</span>}
          {typeof charsPerSec === 'number' && charsPerSec > 0 && <span>{charsPerSec} ch/s</span>}
          {wordCount > 0 && <span>{wordCount} words</span>}
          {hasImages && <span>{images.length} {images.length === 1 ? 'image' : 'images'}</span>}
        </div>
      )}

      {/* Body */}
      <div className="flex-1 min-h-[80px] overflow-y-auto text-[13.5px] leading-[1.58] text-primary-text pr-1">
        {hasImages && !hasMultipleRounds && (
          <div className={cx('grid gap-2 mb-2.5', images.length === 1 ? 'grid-cols-1' : 'grid-cols-2')}>
            {images.map((img, idx) => {
              const safeSrc = sanitizeImageSrc(img.src)
              if (!safeSrc) return null
              return (
                <div
                  key={`${idx}-${safeSrc.slice(0, 32)}`}
                  className="relative group/img rounded-xl overflow-hidden border border-primary-border bg-black/[0.03] dark:bg-white/[0.04]"
                >
                  <button
                    type="button"
                    onClick={() => onInspectImage?.(img)}
                    className="block w-full focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-blue"
                    aria-label="Zoom generated image"
                  >
                    <img
                      src={safeSrc}
                      alt={img.alt || 'Generated image'}
                      className="w-full max-h-[340px] object-contain"
                    />
                  </button>
                  <div className="absolute top-2 right-2 flex items-center gap-1 opacity-0 group-hover/img:opacity-100 focus-within:opacity-100 transition-opacity">
                    {onInspectImage && (
                      <button
                        type="button"
                        onClick={() => onInspectImage(img)}
                        aria-label="Inspect image"
                        title="Inspect image"
                        className="p-1.5 rounded-lg bg-black/65 text-white hover:bg-black/80"
                      >
                        <FiMaximize2 size={12} />
                      </button>
                    )}
                    <a
                      href={safeSrc}
                      download={`buddybeep-${displayName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${idx + 1}.png`}
                      aria-label="Download image"
                      title="Download image"
                      className="p-1.5 rounded-lg bg-black/65 text-white hover:bg-black/80"
                    >
                      <FiDownload size={12} />
                    </a>
                  </div>
                </div>
              )
            })}
          </div>
        )}
        {hasMultipleRounds ? (
          <div className="flex flex-col gap-3">
            {rounds.map((r) => (
              <div
                key={r.round}
                className="rounded-xl border border-black/5 dark:border-white/10 bg-black/[0.015] dark:bg-white/[0.02] p-2.5"
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-secondary-text">
                    {r.label}
                  </span>
                  {r.elapsedMs && (
                    <span className="text-[10px] text-secondary-text tabular-nums">
                      {formatSeconds(r.elapsedMs)}
                    </span>
                  )}
                </div>
                {r.text ? <Markdown>{r.text}</Markdown> : <span className="text-xs text-secondary-text">Thinking…</span>}
              </div>
            ))}
          </div>
        ) : responseText ? (
          <Markdown>{responseText}</Markdown>
        ) : hasImages ? null : errorText ? (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-800 dark:text-rose-200">
            {errorText}
          </div>
        ) : generating ? (
          <div className="flex items-center gap-1.5 text-xs text-secondary-text py-2">
            <span>Thinking…</span>
          </div>
        ) : (
          <span className="text-xs text-secondary-text">Waiting for a prompt…</span>
        )}
      </div>

      {/* Footer Actions */}
      {canContinue && (
        <div className="mt-2.5 pt-2 border-t border-black/5 dark:border-white/5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onContinueWith}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium text-secondary-text hover:text-primary-text hover:bg-secondary"
          >
            Continue in {bot.name}
            <FiArrowRight size={11} />
          </button>
        </div>
      )}
    </div>
  )
}

export default BattleResponseCard
