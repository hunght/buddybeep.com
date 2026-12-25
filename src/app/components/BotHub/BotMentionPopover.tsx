import { FC } from 'react'
import { CustomBot } from '~utils/bot-hub-engine'
import { cx } from '~/utils'
import BotMascotAvatar from './BotMascotAvatar'

interface BotMentionPopoverProps {
  bots: CustomBot[]
  activeIndex: number
  onSelect: (bot: CustomBot) => void
}

const BotMentionPopover: FC<BotMentionPopoverProps> = ({ bots, activeIndex, onSelect }) => {
  if (!bots.length) return null

  return (
    <div
      role="listbox"
      aria-label="Mention a bot"
      className="absolute left-0 right-0 bottom-full mb-2 z-40 max-h-[260px] overflow-y-auto rounded-2xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#1f1f22] shadow-2xl p-1.5"
    >
      {bots.map((bot, idx) => (
        <button
          key={bot.id}
          type="button"
          role="option"
          aria-selected={idx === activeIndex}
          onMouseDown={(e) => {
            e.preventDefault()
            onSelect(bot)
          }}
          className={cx(
            'w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors',
            idx === activeIndex
              ? 'bg-black/[0.06] dark:bg-white/[0.12] text-primary-text'
              : 'text-primary-text hover:bg-black/[0.04] dark:hover:bg-white/[0.07]',
          )}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <BotMascotAvatar color={bot.color} shape={bot.shape} size="xs" isPrimary={bot.isPrimary} />
            <span className="text-xs font-medium truncate">{bot.name}</span>
          </span>
          <span className="text-[11px] text-secondary-text shrink-0">Bot</span>
        </button>
      ))}
    </div>
  )
}

export default BotMentionPopover
