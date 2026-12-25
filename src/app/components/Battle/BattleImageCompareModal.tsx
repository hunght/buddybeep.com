import { FC, useState } from 'react'
import { FiColumns, FiDownload, FiSliders, FiX } from 'react-icons/fi'
import { OutputImage } from '~app/bots/abstract-bot'
import { sanitizeImageSrc } from '~utils/security'
import { cx } from '~/utils'

interface BattleImageCompareModalProps {
  open: boolean
  initialMode?: 'slider' | 'side-by-side' | 'single'
  singleImage?: { img: OutputImage; label: string } | null
  leftLabel: string
  rightLabel: string
  leftImages: OutputImage[]
  rightImages: OutputImage[]
  hasVoted: boolean
  onVoteLeft?: () => void
  onVoteRight?: () => void
  onClose: () => void
}

const BattleImageCompareModal: FC<BattleImageCompareModalProps> = ({
  open,
  initialMode = 'slider',
  singleImage,
  leftLabel,
  rightLabel,
  leftImages,
  rightImages,
  hasVoted,
  onVoteLeft,
  onVoteRight,
  onClose,
}) => {
  const canSlider = leftImages.length > 0 && rightImages.length > 0
  const [viewMode, setViewMode] = useState<'slider' | 'side-by-side' | 'single'>(
    singleImage ? 'single' : canSlider ? initialMode : 'side-by-side',
  )
  const [sliderPos, setSliderPos] = useState(50)
  const [pairIdx, setPairIdx] = useState(0)

  if (!open) return null

  const safeLeft = sanitizeImageSrc(leftImages[pairIdx]?.src ?? leftImages[0]?.src)
  const safeRight = sanitizeImageSrc(rightImages[pairIdx]?.src ?? rightImages[0]?.src)
  const safeSingle = singleImage ? sanitizeImageSrc(singleImage.img.src) : undefined
  const maxPairs = Math.max(leftImages.length, rightImages.length)

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Compare generated images"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl max-h-[92vh] rounded-2xl border border-white/15 bg-[#18181b] text-white shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-sm font-semibold truncate">
              {viewMode === 'single' && singleImage ? singleImage.label : `${leftLabel} vs ${rightLabel}`}
            </span>
            {canSlider && viewMode !== 'single' && (
              <div className="inline-flex rounded-lg bg-white/10 p-0.5 text-[11px] font-medium">
                <button
                  type="button"
                  onClick={() => setViewMode('slider')}
                  className={cx(
                    'inline-flex items-center gap-1 px-2 py-1 rounded-md',
                    viewMode === 'slider' ? 'bg-white text-black' : 'text-white/75 hover:text-white',
                  )}
                >
                  <FiSliders size={11} />
                  Split Slider
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('side-by-side')}
                  className={cx(
                    'inline-flex items-center gap-1 px-2 py-1 rounded-md',
                    viewMode === 'side-by-side' ? 'bg-white text-black' : 'text-white/75 hover:text-white',
                  )}
                >
                  <FiColumns size={11} />
                  Side by Side
                </button>
              </div>
            )}
            {viewMode !== 'single' && maxPairs > 1 && (
              <div className="inline-flex items-center gap-1">
                {Array.from({ length: maxPairs }).map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setPairIdx(idx)}
                    className={cx(
                      'w-6 h-6 rounded-md text-[11px] font-semibold',
                      pairIdx === idx ? 'bg-primary-blue text-white' : 'bg-white/10 text-white/70 hover:text-white',
                    )}
                  >
                    {idx + 1}
                  </button>
                ))}
              </div>
            )}
          </div>
          <button
            type="button"
            aria-label="Close image compare"
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10"
          >
            <FiX size={16} />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-auto p-4 flex flex-col items-center justify-center gap-3">
          {viewMode === 'single' && safeSingle ? (
            <div className="flex flex-col items-center gap-3 w-full">
              <img
                src={safeSingle}
                alt={singleImage?.img.alt || 'Generated image'}
                className="max-h-[70vh] max-w-full object-contain rounded-xl border border-white/10"
              />
              <a
                href={safeSingle}
                download="buddybeep-image.png"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-medium"
              >
                <FiDownload size={13} />
                Download PNG
              </a>
            </div>
          ) : viewMode === 'slider' && safeLeft && safeRight ? (
            <div className="w-full max-w-3xl flex flex-col gap-3">
              <div className="relative w-full aspect-square max-h-[65vh] rounded-xl overflow-hidden border border-white/15 bg-black/50 select-none">
                <img
                  src={safeRight}
                  alt={rightLabel}
                  className="absolute inset-0 w-full h-full object-contain"
                />
                <div
                  className="absolute inset-0 overflow-hidden"
                  style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}
                >
                  <img
                    src={safeLeft}
                    alt={leftLabel}
                    className="absolute inset-0 w-full h-full object-contain bg-[#18181b]"
                  />
                </div>
                <div
                  className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-white shadow-[0_0_8px_rgba(0,0,0,0.8)]"
                  style={{ left: `${sliderPos}%` }}
                />
                <span className="pointer-events-none absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-black/70 text-[11px] font-semibold">
                  {leftLabel}
                </span>
                <span className="pointer-events-none absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md bg-black/70 text-[11px] font-semibold">
                  {rightLabel}
                </span>
              </div>
              <div className="flex items-center gap-3 px-1">
                <span className="text-[11px] text-white/70 truncate max-w-[140px]">{leftLabel}</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={sliderPos}
                  aria-label="Compare slider"
                  onChange={(e) => setSliderPos(Number(e.target.value))}
                  className="flex-1 accent-purple-500 cursor-ew-resize"
                />
                <span className="text-[11px] text-white/70 truncate max-w-[140px]">{rightLabel}</span>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full">
              {safeLeft && (
                <div className="flex flex-col gap-2 items-center">
                  <div className="w-full flex items-center justify-between text-xs font-semibold">
                    <span>{leftLabel}</span>
                    <a
                      href={safeLeft}
                      download={`buddybeep-${leftLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-[11px] font-normal"
                    >
                      <FiDownload size={11} />
                      Download
                    </a>
                  </div>
                  <img
                    src={safeLeft}
                    alt={leftLabel}
                    className="max-h-[60vh] w-full object-contain rounded-xl border border-white/10 bg-black/30"
                  />
                </div>
              )}
              {safeRight && (
                <div className="flex flex-col gap-2 items-center">
                  <div className="w-full flex items-center justify-between text-xs font-semibold">
                    <span>{rightLabel}</span>
                    <a
                      href={safeRight}
                      download={`buddybeep-${rightLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-[11px] font-normal"
                    >
                      <FiDownload size={11} />
                      Download
                    </a>
                  </div>
                  <img
                    src={safeRight}
                    alt={rightLabel}
                    className="max-h-[60vh] w-full object-contain rounded-xl border border-white/10 bg-black/30"
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {!hasVoted && viewMode !== 'single' && onVoteLeft && onVoteRight && (
          <div className="px-4 py-3 border-t border-white/10 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                onVoteLeft()
                onClose()
              }}
              className="px-4 py-1.5 rounded-lg bg-primary-blue hover:opacity-90 text-xs font-semibold"
            >
              Vote {leftLabel}
            </button>
            <button
              type="button"
              onClick={() => {
                onVoteRight()
                onClose()
              }}
              className="px-4 py-1.5 rounded-lg bg-purple-600 hover:opacity-90 text-xs font-semibold"
            >
              Vote {rightLabel}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

export default BattleImageCompareModal
