import { FC } from 'react'
import { cx } from '~/utils'
import { CHATBOTS } from '~app/consts'
import { BotId } from '~app/bots'
import Markdown from '~app/components/Markdown'

interface Props {
  botId: BotId
  responseText: string | null
  generating: boolean
  isWinner: boolean
  hasVoted: boolean
  onVote: () => void
}

const accentColors: Partial<Record<BotId, { border: string; glow: string; bg: string; button: string }>> = {
  claude: {
    border: 'border-purple-400',
    glow: 'shadow-[0_0_20px_rgba(168,85,247,0.4)]',
    bg: 'bg-purple-500/10',
    button: 'bg-purple-500',
  },
  claudeWeb: {
    border: 'border-orange-400',
    glow: 'shadow-[0_0_20px_rgba(251,146,60,0.4)]',
    bg: 'bg-orange-500/10',
    button: 'bg-orange-500',
  },
  chatgptWeb: {
    border: 'border-emerald-400',
    glow: 'shadow-[0_0_20px_rgba(52,211,153,0.4)]',
    bg: 'bg-emerald-500/10',
    button: 'bg-emerald-500',
  },
  gemini: {
    border: 'border-blue-400',
    glow: 'shadow-[0_0_20px_rgba(59,130,246,0.4)]',
    bg: 'bg-blue-500/10',
    button: 'bg-blue-500',
  },
  grok: {
    border: 'border-zinc-500',
    glow: 'shadow-[0_0_20px_rgba(113,113,122,0.4)]',
    bg: 'bg-zinc-500/10',
    button: 'bg-zinc-700',
  },
  ollama: {
    border: 'border-indigo-400',
    glow: 'shadow-[0_0_20px_rgba(129,140,248,0.4)]',
    bg: 'bg-indigo-500/10',
    button: 'bg-indigo-500',
  },
}

const BattleResponseCard: FC<Props> = ({ botId, responseText, generating, isWinner, hasVoted, onVote }) => {
  const bot = CHATBOTS[botId]
  const colors = accentColors[botId] ?? {
    border: 'border-primary-blue',
    glow: 'shadow-[0_0_20px_rgba(59,130,246,0.3)]',
    bg: 'bg-gray-500/10',
    button: 'bg-primary-blue',
  }

  return (
    <div
      className={cx(
        'flex flex-col rounded-xl border p-3 transition-all duration-300',
        isWinner ? cx(colors.border, colors.glow) : 'border-primary-border',
        hasVoted && !isWinner && 'opacity-50',
      )}
    >
      <div className="flex items-center gap-2 mb-2">
        <img src={bot.avatar} className="w-5 h-5 rounded-full object-contain" />
        <span className="text-sm font-semibold text-primary-text">{bot.name}</span>
        {isWinner && <span className="text-sm">👑</span>}
      </div>

      <div className="flex-1 min-h-[60px] max-h-[200px] overflow-y-auto text-sm">
        {responseText ? (
          <Markdown>{responseText}</Markdown>
        ) : generating ? (
          <div className="flex items-center gap-2 text-secondary-text">
            <div className="flex gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-current animate-bounce [animation-delay:0ms]" />
              <span className="w-1.5 h-1.5 rounded-full bg-current animate-bounce [animation-delay:150ms]" />
              <span className="w-1.5 h-1.5 rounded-full bg-current animate-bounce [animation-delay:300ms]" />
            </div>
            <span>Thinking...</span>
          </div>
        ) : (
          <span className="text-secondary-text italic">Waiting for battle...</span>
        )}
      </div>

      {responseText && !generating && (
        <button
          onClick={onVote}
          disabled={hasVoted}
          className={cx(
            'mt-2 self-center px-4 py-1.5 rounded-lg text-xs font-semibold transition-all',
            isWinner
              ? cx('text-white', colors.button)
              : hasVoted
                ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600',
          )}
        >
          {isWinner ? '👑 Winner!' : 'Vote'}
        </button>
      )}
    </div>
  )
}

export default BattleResponseCard
