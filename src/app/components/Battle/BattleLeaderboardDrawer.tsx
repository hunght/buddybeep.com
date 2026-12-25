import { FC, useMemo, useState } from 'react'
import { FiAward, FiSearch, FiTrash2, FiX } from 'react-icons/fi'
import { CHATBOTS } from '~app/consts'
import { BotId } from '~app/bots'
import {
  BattleMatchRecord,
  BattleStatsStore,
  filterBattleHistory,
  getBattleModeMeta,
  rankLeaderboard,
} from '~utils/battle-engine'
import { cx } from '~/utils'

interface BattleLeaderboardDrawerProps {
  open: boolean
  activeTab: 'leaderboard' | 'history'
  onChangeTab: (tab: 'leaderboard' | 'history') => void
  stats: BattleStatsStore
  enabledBotIds: BotId[]
  selectedMatchId?: string | null
  onSelectMatch?: (match: BattleMatchRecord) => void
  onDeleteMatch?: (id: string) => void
  onClose: () => void
  onResetStats: () => void
}

const BattleLeaderboardDrawer: FC<BattleLeaderboardDrawerProps> = ({
  open,
  activeTab,
  onChangeTab,
  stats,
  enabledBotIds,
  selectedMatchId,
  onSelectMatch,
  onDeleteMatch,
  onClose,
  onResetStats,
}) => {
  const [confirmReset, setConfirmReset] = useState(false)
  const [historyQuery, setHistoryQuery] = useState('')

  const rows = useMemo(() => rankLeaderboard(stats, enabledBotIds), [enabledBotIds, stats])
  const filteredHistory = useMemo(
    () => filterBattleHistory(stats.history, historyQuery),
    [historyQuery, stats.history],
  )

  if (!open) return null

  return (
    <aside
      aria-label="Battle Leaderboard"
      className="w-[320px] shrink-0 h-full border-l border-primary-border bg-[#f7f7f3] dark:bg-[#19191d] flex flex-col overflow-hidden"
    >
      <div className="px-3.5 py-3 border-b border-primary-border flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FiAward size={15} className="text-primary-blue" />
          <span className="text-sm font-semibold text-primary-text">
            {activeTab === 'history' ? 'Battle History' : 'Local Leaderboard'}
          </span>
        </div>
        <button
          type="button"
          aria-label="Close Leaderboard"
          onClick={onClose}
          className="p-1 rounded-lg text-secondary-text hover:text-primary-text hover:bg-secondary"
        >
          <FiX size={15} />
        </button>
      </div>

      <div className="px-3 pt-2.5 pb-1.5 flex flex-col gap-2">
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] p-1">
          {([
            ['leaderboard', `Rankings (${rows.length})`],
            ['history', `History (${stats.history.length})`],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => onChangeTab(key)}
              className={cx(
                'px-2 py-1 rounded-lg text-xs font-medium transition-colors',
                activeTab === key ? 'bg-white dark:bg-white/15 text-primary-text shadow-sm' : 'text-secondary-text',
              )}
            >
              {label}
            </button>
          ))}
        </div>

        {activeTab === 'history' && stats.history.length > 0 && (
          <div className="relative">
            <FiSearch
              size={12}
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-secondary-text"
            />
            <input
              type="search"
              aria-label="Search battle history"
              placeholder="Search history…"
              value={historyQuery}
              onChange={(e) => setHistoryQuery(e.target.value)}
              className="w-full rounded-lg border border-primary-border bg-white/90 dark:bg-white/[0.05] pl-7 pr-7 py-1 text-xs text-primary-text placeholder:text-secondary-text/75 focus:outline-none focus:border-primary-blue"
            />
            {historyQuery && (
              <button
                type="button"
                aria-label="Clear history search"
                onClick={() => setHistoryQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-secondary-text hover:text-primary-text"
              >
                <FiX size={11} />
              </button>
            )}
          </div>
        )}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-3 py-2 flex flex-col gap-2">
        {activeTab === 'leaderboard' ? (
          rows.map((row) => {
            const bot = CHATBOTS[row.botId as BotId]
            const label = bot?.name ?? row.botId
            const rankBadge =
              row.rank === 1 ? '#1' : row.rank === 2 ? '#2' : row.rank === 3 ? '#3' : `${row.rank}`
            return (
              <div
                key={row.botId}
                className="rounded-xl border border-primary-border bg-white/85 dark:bg-white/[0.04] px-3 py-2.5 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={cx(
                      'w-6 h-6 rounded-lg text-[10px] font-bold flex items-center justify-center shrink-0 tabular-nums',
                      row.rank === 1
                        ? 'bg-amber-400/25 text-amber-800 dark:text-amber-200'
                        : row.rank === 2
                          ? 'bg-slate-400/25 text-slate-700 dark:text-slate-200'
                          : row.rank === 3
                            ? 'bg-orange-400/20 text-orange-800 dark:text-orange-200'
                            : 'bg-black/5 dark:bg-white/10 text-secondary-text',
                    )}
                  >
                    {rankBadge}
                  </span>
                  {bot?.avatar && (
                    <img src={bot.avatar} alt="" className="w-4 h-4 rounded-sm object-contain shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-primary-text truncate">{label}</p>
                    <p className="text-[10px] text-secondary-text tabular-nums">
                      {row.wins}W-{row.losses}L-{row.ties}T · {row.winRate}%
                      {row.bestStreak > 1 ? ` · Best ${row.bestStreak}W` : ''}
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0 tabular-nums">
                  <p className="text-xs font-bold text-primary-text">{row.elo}</p>
                  <p className="text-[10px] text-secondary-text">
                    {row.avgMs ? `${(row.avgMs / 1000).toFixed(1)}s` : 'Elo'}
                  </p>
                </div>
              </div>
            )
          })
        ) : filteredHistory.length === 0 ? (
          <div className="text-center py-8 text-xs text-secondary-text">
            {stats.history.length
              ? 'No matching battles found.'
              : 'No battles recorded yet. Run an AI battle and it will be saved here automatically.'}
          </div>
        ) : (
          filteredHistory.map((item) => {
            const leftName = CHATBOTS[item.leftBotId as BotId]?.name ?? item.leftBotId
            const rightName = CHATBOTS[item.rightBotId as BotId]?.name ?? item.rightBotId
            const modeLabel = getBattleModeMeta(item.mode).shortLabel
            const outcomeText =
              item.outcome === 'left'
                ? `${leftName} won`
                : item.outcome === 'right'
                  ? `${rightName} won`
                  : item.outcome === 'tie'
                    ? 'Tie'
                    : item.outcome === 'unvoted'
                      ? 'Unvoted'
                      : 'Both bad'
            const isSelected = selectedMatchId === item.id
            const savedImageCount = (item.leftImages?.length ?? 0) + (item.rightImages?.length ?? 0)
            const hasSavedReplies = Boolean(
              item.leftText || item.rightText || item.leftError || item.rightError || savedImageCount > 0,
            )

            return (
              <div
                key={item.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectMatch?.(item)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    onSelectMatch?.(item)
                  }
                }}
                className={cx(
                  'group relative rounded-xl border px-3 py-2 flex flex-col gap-1 text-left transition-colors cursor-pointer',
                  isSelected
                    ? 'border-primary-blue bg-primary-blue/[0.08]'
                    : 'border-primary-border bg-white/85 dark:bg-white/[0.04] hover:border-primary-blue/50',
                )}
              >
                <div className="flex items-center justify-between gap-2 text-[10px]">
                  <span className="font-semibold uppercase tracking-wider text-primary-blue truncate">
                    {modeLabel}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <span className="text-secondary-text tabular-nums">
                      {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                    {onDeleteMatch && (
                      <button
                        type="button"
                        aria-label="Delete match"
                        title="Delete match"
                        onClick={(e) => {
                          e.stopPropagation()
                          onDeleteMatch(item.id)
                        }}
                        className="p-0.5 rounded text-secondary-text hover:text-rose-600 hover:bg-rose-500/10 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
                      >
                        <FiTrash2 size={11} />
                      </button>
                    )}
                  </div>
                </div>
                <p className="text-xs font-medium text-primary-text line-clamp-2">{item.prompt}</p>
                <p className="text-[10px] text-secondary-text truncate">
                  {leftName} vs {rightName}
                </p>
                <div className="flex items-center justify-between gap-2 text-[10px]">
                  <span
                    className={cx(
                      'truncate font-medium',
                      item.outcome === 'unvoted'
                        ? 'px-1.5 py-0.5 rounded bg-black/[0.06] dark:bg-white/[0.08] text-secondary-text'
                        : 'text-primary-text/80',
                    )}
                  >
                    {outcomeText}
                    {savedImageCount > 0 ? ` · ${savedImageCount} ${savedImageCount === 1 ? 'image' : 'images'}` : ''}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0 tabular-nums text-secondary-text">
                    {!hasSavedReplies && <span className="opacity-70">summary only</span>}
                    {item.eloDeltaLeft !== 0 && (
                      <span>
                        {item.eloDeltaLeft > 0 ? `+${item.eloDeltaLeft}` : item.eloDeltaLeft} /{' '}
                        {item.eloDeltaRight > 0 ? `+${item.eloDeltaRight}` : item.eloDeltaRight}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )
          })
        )}
      </div>

      <div className="px-3 py-2.5 border-t border-primary-border flex items-center justify-between gap-2 text-[11px]">
        <span className="text-secondary-text">Stored locally only</span>
        {confirmReset ? (
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                onResetStats()
                setConfirmReset(false)
              }}
              className="px-2 py-1 rounded-md bg-rose-600 text-white font-medium"
            >
              Confirm
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="px-2 py-1 rounded-md bg-secondary text-primary-text"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            disabled={stats.history.length === 0}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-secondary-text hover:text-rose-600 hover:bg-rose-500/10 disabled:opacity-40"
          >
            <FiTrash2 size={11} />
            Reset
          </button>
        )}
      </div>
    </aside>
  )
}

export default BattleLeaderboardDrawer
