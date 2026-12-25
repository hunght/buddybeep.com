import { FC } from 'react'
import { BOT_AVATAR_COLORS, BotAvatarColor, BotAvatarShape } from '~utils/bot-hub-engine'
import { cx } from '~/utils'

interface BotMascotAvatarProps {
  color: BotAvatarColor
  shape: BotAvatarShape
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'
  isPrimary?: boolean
  className?: string
}

const SIZE_CLASSES: Record<NonNullable<BotMascotAvatarProps['size']>, string> = {
  xs: 'w-5 h-5',
  sm: 'w-7 h-7',
  md: 'w-9 h-9',
  lg: 'w-12 h-12',
  xl: 'w-16 h-16',
}

const BotMascotAvatar: FC<BotMascotAvatarProps> = ({
  color,
  shape,
  size = 'md',
  isPrimary = false,
  className,
}) => {
  const palette = BOT_AVATAR_COLORS[color] ?? BOT_AVATAR_COLORS.white

  return (
    <span className={cx('relative inline-flex items-center justify-center shrink-0', SIZE_CLASSES[size], className)}>
      <svg viewBox="0 0 64 64" className="w-full h-full drop-shadow-sm" aria-hidden="true">
        {shape === 'circle' && <circle cx="32" cy="32" r="28" fill={palette.fill} />}
        {shape === 'squircle' && <rect x="6" y="6" width="52" height="52" rx="18" fill={palette.fill} />}
        {shape === 'pill' && (
          <path
            d="M12 34C10 18 20 10 34 10C48 10 56 20 56 34C56 46 48 54 34 54C18 54 14 48 12 34Z"
            fill={palette.fill}
          />
        )}
        {shape === 'cloud' && (
          <path
            d="M18 48C10 48 6 42 8 34C6 26 12 18 20 18C24 10 36 10 42 16C52 16 58 24 56 34C58 42 52 48 44 48H18Z"
            fill={palette.fill}
          />
        )}
        {shape === 'triangle' && (
          <path
            d="M16 14C20 8 54 22 54 32C54 42 20 56 16 50C12 44 12 20 16 14Z"
            fill={palette.fill}
          />
        )}

        {/* Minimalist tilted eyes inspired by Grok Bot mascots */}
        <g transform="rotate(-12 32 32)">
          <ellipse cx="26" cy="28" rx="3.2" ry="6.2" fill={palette.eye} />
          <ellipse cx="38" cy="29" rx="3.2" ry="6.2" fill={palette.eye} />
        </g>
      </svg>

      {isPrimary && size !== 'xs' && (
        <span
          title="Primary Bot"
          className={cx(
            'absolute -bottom-0.5 -right-0.5 rounded-full bg-amber-400 text-zinc-900 border-2 border-white dark:border-[#161618] flex items-center justify-center font-bold',
            size === 'xl' ? 'w-5 h-5 text-[10px]' : 'w-4 h-4 text-[9px]',
          )}
        >
          ★
        </span>
      )}
    </span>
  )
}

export default BotMascotAvatar
