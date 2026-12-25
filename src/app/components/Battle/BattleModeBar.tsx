import { FC } from 'react'
import {
  FiAward,
  FiClock,
  FiEyeOff,
  FiImage,
  FiMaximize2,
  FiMessageCircle,
  FiTrendingUp,
  FiZap,
} from 'react-icons/fi'
import { BATTLE_MODES, BattleModeId } from '~utils/battle-engine'
import { cx } from '~/utils'

const MODE_ICONS: Record<BattleModeId, FC<{ size?: number; className?: string }>> = {
  classic: FiZap,
  image: FiImage,
  blind: FiEyeOff,
  judge: FiAward,
  debate: FiMessageCircle,
  speed: FiClock,
  gauntlet: FiTrendingUp,
}

const NARROW_MODES: BattleModeId[] = ['classic', 'image', 'blind', 'debate', 'speed']

interface BattleModeBarProps {
  mode: BattleModeId
  onChange: (mode: BattleModeId) => void
  layout: 'narrow' | 'wide'
  disabled?: boolean
  onOpenFullArena?: () => void
}

const BattleModeBar: FC<BattleModeBarProps> = ({
  mode,
  onChange,
  layout,
  disabled,
  onOpenFullArena,
}) => {
  const isWide = layout === 'wide'
  const modes = isWide ? BATTLE_MODES : BATTLE_MODES.filter((m) => NARROW_MODES.includes(m.id))

  return (
    <div className="flex items-center justify-between gap-2 flex-wrap">
      <div
        role="tablist"
        aria-label="Battle mode"
        className={cx(
          'flex items-center gap-1 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] p-1 overflow-x-auto',
          !isWide && 'flex-1 min-w-0',
        )}
      >
        {modes.map((m) => {
          const Icon = MODE_ICONS[m.id]
          const active = mode === m.id
          return (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={active}
              title={m.description}
              disabled={disabled && !active}
              onClick={() => onChange(m.id)}
              className={cx(
                'inline-flex items-center gap-1.5 rounded-lg font-medium transition-all whitespace-nowrap shrink-0',
                isWide ? 'px-2.5 py-1.5 text-xs' : 'px-2 py-1 text-[11px]',
                active
                  ? 'bg-white dark:bg-white/15 text-primary-text shadow-sm'
                  : 'text-secondary-text hover:text-primary-text disabled:opacity-40',
              )}
            >
              <Icon size={isWide ? 13 : 11} className={cx(active && 'text-primary-blue')} />
              <span>{isWide ? m.label : m.shortLabel}</span>
            </button>
          )
        })}
      </div>

      {!isWide && onOpenFullArena && (
        <button
          type="button"
          onClick={onOpenFullArena}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-primary-border text-[11px] font-medium text-secondary-text hover:text-primary-text hover:bg-secondary shrink-0 whitespace-nowrap"
          title="Open full-size AI Battle Arena"
        >
          <FiMaximize2 size={11} />
          <span>Full Arena</span>
        </button>
      )}
    </div>
  )
}

export default BattleModeBar
