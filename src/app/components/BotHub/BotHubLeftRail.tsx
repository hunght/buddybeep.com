import { FC, useMemo, useState } from 'react'
import { FiPlus, FiSearch, FiUsers, FiX } from 'react-icons/fi'
import { CustomBot, filterBots, toPlainPreview } from '~utils/bot-hub-engine'
import { cx } from '~/utils'
import BotMascotAvatar from './BotMascotAvatar'

interface BotHubLeftRailProps {
  bots: CustomBot[]
  activeBotId: string
  streamingByBotId: Record<string, { generating: boolean }>
  onSelectBot: (botId: string) => void
  onOpenCreate: () => void
  onOpenGroupRooms: () => void
}

const BotHubLeftRail: FC<BotHubLeftRailProps> = ({
  bots,
  activeBotId,
  streamingByBotId,
  onSelectBot,
  onOpenCreate,
  onOpenGroupRooms,
}) => {
  const [searching, setSearching] = useState(false)
  const [query, setQuery] = useState('')

  const filtered = useMemo(() => filterBots(bots, query), [bots, query])
  const pinnedBots = useMemo(() => bots.filter((b) => b.pinned), [bots])

  return (
    <aside
      aria-label="Bots roster"
      className="w-[248px] shrink-0 h-full border-r border-black/10 dark:border-white/[0.08] bg-[#f4f4f1] dark:bg-[#161618] flex flex-col overflow-hidden"
    >
      {/* Top Bar */}
      <div className="px-3 pt-3 pb-2 flex items-center justify-between gap-2 shrink-0">
        {searching ? (
          <div className="relative flex-1 min-w-0">
            <FiSearch
              size={12}
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-secondary-text"
            />
            <input
              type="search"
              autoFocus
              aria-label="Search bots"
              placeholder="Search bots…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full rounded-full bg-white dark:bg-white/[0.08] border border-black/10 dark:border-white/10 pl-7 pr-7 py-1 text-xs text-primary-text focus:outline-none focus:border-primary-blue"
            />
            <button
              type="button"
              aria-label="Close bot search"
              onClick={() => {
                setQuery('')
                setSearching(false)
              }}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-secondary-text hover:text-primary-text"
            >
              <FiX size={12} />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-xs font-semibold text-primary-text px-1">Bots</span>
            <button
              type="button"
              onClick={onOpenGroupRooms}
              title="Open 2–4 Bot Group Rooms"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/[0.05] dark:bg-white/[0.08] text-[10px] font-medium text-secondary-text hover:text-primary-text whitespace-nowrap"
            >
              <FiUsers size={10} />
              Rooms 2–4
            </button>
          </div>
        )}

        <div className="flex items-center gap-1 shrink-0">
          {!searching && (
            <button
              type="button"
              aria-label="Search bots"
              onClick={() => setSearching(true)}
              className="w-7 h-7 rounded-full bg-black/[0.05] dark:bg-white/[0.08] hover:bg-black/10 dark:hover:bg-white/15 flex items-center justify-center text-secondary-text hover:text-primary-text"
            >
              <FiSearch size={13} />
            </button>
          )}
          <button
            type="button"
            aria-label="Create new bot"
            title="Create new bot"
            onClick={onOpenCreate}
            className="w-7 h-7 rounded-full bg-black/[0.05] dark:bg-white/[0.08] hover:bg-black/10 dark:hover:bg-white/15 flex items-center justify-center text-secondary-text hover:text-primary-text"
          >
            <FiPlus size={14} />
          </button>
        </div>
      </div>

      {/* Pinned Bots Grid (3 columns like Grok Bot) */}
      {!query && pinnedBots.length > 0 && (
        <div className="px-3 pb-3 pt-1 shrink-0">
          <div className="grid grid-cols-3 gap-2">
            {pinnedBots.map((bot) => {
              const active = bot.id === activeBotId
              const busy = Boolean(streamingByBotId[bot.id]?.generating)
              return (
                <button
                  key={`pin-${bot.id}`}
                  type="button"
                  onClick={() => onSelectBot(bot.id)}
                  className={cx(
                    'flex flex-col items-center gap-1.5 rounded-2xl p-1.5 transition-colors',
                    active
                      ? 'bg-black/[0.08] dark:bg-white/[0.12]'
                      : 'hover:bg-black/[0.04] dark:hover:bg-white/[0.06]',
                  )}
                >
                  <div className="relative">
                    <BotMascotAvatar
                      color={bot.color}
                      shape={bot.shape}
                      size="lg"
                      isPrimary={bot.isPrimary}
                    />
                    {busy && (
                      <span className="absolute top-0 right-0 w-2.5 h-2.5 rounded-full bg-primary-blue border-2 border-white dark:border-[#161618] animate-pulse" />
                    )}
                  </div>
                  <span className="text-[11px] font-medium text-primary-text truncate w-full text-center">
                    {bot.name}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* Bot Roster List */}
      <div className="flex-1 min-h-0 overflow-y-auto px-2 pb-3 flex flex-col gap-0.5">
        {filtered.map((bot) => {
          const active = bot.id === activeBotId
          const busy = Boolean(streamingByBotId[bot.id]?.generating)
          const lastMsg = bot.messages[bot.messages.length - 1]
          const hasMissed = bot.routines.some((r) => r.missedRun)
          const preview = busy
            ? 'Thinking…'
            : toPlainPreview(lastMsg?.text ?? '') || bot.about.trim() || 'Ready to help'

          return (
            <button
              key={bot.id}
              type="button"
              onClick={() => onSelectBot(bot.id)}
              className={cx(
                'w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors',
                active
                  ? 'bg-black/[0.08] dark:bg-white/[0.12]'
                  : 'hover:bg-black/[0.04] dark:hover:bg-white/[0.06]',
              )}
            >
              <div className="relative shrink-0">
                <BotMascotAvatar color={bot.color} shape={bot.shape} size="md" isPrimary={bot.isPrimary} />
                {hasMissed && (
                  <span
                    title="Missed routine"
                    className="absolute top-0 right-0 w-2.5 h-2.5 rounded-full bg-amber-500 border-2 border-white dark:border-[#161618]"
                  />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-semibold text-primary-text truncate">{bot.name}</span>
                  {busy && <span className="w-1.5 h-1.5 rounded-full bg-primary-blue animate-pulse shrink-0" />}
                </div>
                <p className="text-[11px] text-secondary-text truncate mt-0.5">{preview}</p>
              </div>
            </button>
          )
        })}

        {filtered.length === 0 && (
          <p className="text-center text-xs text-secondary-text py-6">No matching bots.</p>
        )}
      </div>
    </aside>
  )
}

export default BotHubLeftRail
