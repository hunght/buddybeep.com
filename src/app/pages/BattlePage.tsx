import { useNavigate } from '@tanstack/react-router'
import { useSetAtom } from 'jotai'
import { useCallback, useEffect, useState } from 'react'
import { FiBarChart2, FiClock, FiRotateCcw, FiZap } from 'react-icons/fi'
import { BotId } from '~app/bots'
import BattleLeaderboardDrawer from '~app/components/Battle/BattleLeaderboardDrawer'
import BattlePanel from '~app/components/Battle/BattlePanel'
import { useEnabledBots } from '~app/hooks/use-enabled-bots'
import { pendingHandoffAtom } from '~app/state/handoffAtom'
import { loadBattleStats, removeBattleMatch, resetBattleStats } from '~services/battle-stats'
import { BattleMatchRecord, BattleStatsStore, createEmptyBattleStats } from '~utils/battle-engine'
import { cx } from '~/utils'

export default function BattlePage() {
  const navigate = useNavigate()
  const setPendingHandoff = useSetAtom(pendingHandoffAtom)
  const enabledBots = useEnabledBots()

  const [stats, setStats] = useState<BattleStatsStore>(createEmptyBattleStats)
  const [drawerTab, setDrawerTab] = useState<'leaderboard' | 'history' | null>(null)
  const [replayMatch, setReplayMatch] = useState<BattleMatchRecord | null>(null)
  const [resetNonce, setResetNonce] = useState(0)

  useEffect(() => {
    void loadBattleStats().then(setStats)
  }, [])

  const handleResetStats = useCallback(() => {
    void resetBattleStats().then((empty) => {
      setStats(empty)
      setReplayMatch(null)
    })
  }, [])

  const handleDeleteMatch = useCallback(
    (id: string) => {
      void removeBattleMatch(id).then((next) => {
        setStats(next)
        setReplayMatch((prev) => (prev?.id === id ? null : prev))
      })
    },
    [],
  )

  const toggleDrawer = useCallback((target: 'leaderboard' | 'history') => {
    setDrawerTab((prev) => (prev === target ? null : target))
  }, [])

  const enabledBotIds = enabledBots.map((b) => b.botId)

  return (
    <div className="flex flex-col overflow-hidden bg-primary-background dark:text-primary-text rounded-2xl h-full border border-black/5 dark:border-white/5 shadow-sm">
      {/* Arena Header */}
      <header className="px-4 py-2.5 border-b border-primary-border flex items-center justify-between gap-3 shrink-0 bg-white/80 dark:bg-black/20">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-xl bg-primary-blue/10 text-primary-blue flex items-center justify-center shrink-0">
            <FiZap size={16} />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-semibold text-primary-text tracking-tight truncate">
                AI Battle Arena
              </h1>
              <span className="px-2 py-0.5 rounded-full bg-secondary text-[10px] font-semibold text-secondary-text tabular-nums shrink-0">
                {stats.history.length} {stats.history.length === 1 ? 'match' : 'matches'}
              </span>
            </div>
            <p className="text-[11px] text-secondary-text truncate">
              Pit models head-to-head across 7 modes with local Elo rankings
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setReplayMatch(null)
              setResetNonce((n) => n + 1)
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-primary-border text-xs font-medium text-secondary-text hover:text-primary-text hover:bg-secondary"
          >
            <FiRotateCcw size={13} />
            New Match
          </button>
          <button
            type="button"
            aria-expanded={drawerTab === 'history'}
            onClick={() => toggleDrawer('history')}
            className={cx(
              'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors',
              drawerTab === 'history'
                ? 'bg-primary-blue text-white'
                : 'border border-primary-border text-primary-text hover:bg-secondary',
            )}
          >
            <FiClock size={13} />
            History
          </button>
          <button
            type="button"
            aria-expanded={drawerTab === 'leaderboard'}
            onClick={() => toggleDrawer('leaderboard')}
            className={cx(
              'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors',
              drawerTab === 'leaderboard'
                ? 'bg-primary-blue text-white'
                : 'border border-primary-border text-primary-text hover:bg-secondary',
            )}
          >
            <FiBarChart2 size={13} />
            Leaderboard
          </button>
        </div>
      </header>

      {/* Main Arena + Optional Leaderboard/History Drawer */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        <BattlePanel
          layout="wide"
          resetNonce={resetNonce}
          stats={stats}
          onStatsChange={setStats}
          replayMatch={replayMatch}
          onClearReplay={() => setReplayMatch(null)}
          onReplayMatchChange={setReplayMatch}
          onContinueWithWinner={(botId: BotId, prompt: string) => {
            setPendingHandoff({ targetBotId: botId, prompt })
            navigate({ to: '/chat/$botId', params: { botId } })
          }}
        />
        <BattleLeaderboardDrawer
          open={drawerTab !== null}
          activeTab={drawerTab ?? 'leaderboard'}
          onChangeTab={(next) => setDrawerTab(next)}
          stats={stats}
          enabledBotIds={enabledBotIds}
          selectedMatchId={replayMatch?.id ?? null}
          onSelectMatch={(match) => setReplayMatch(match)}
          onDeleteMatch={handleDeleteMatch}
          onClose={() => setDrawerTab(null)}
          onResetStats={handleResetStats}
        />
      </div>
    </div>
  )
}
