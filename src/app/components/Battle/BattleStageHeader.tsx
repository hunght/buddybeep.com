import { FC } from 'react'
import { FiAward, FiChevronDown, FiHelpCircle, FiRepeat, FiShuffle } from 'react-icons/fi'
import { BotId } from '~app/bots'
import SwitchBotDropdown from '~app/components/SwitchBotDropdown'
import { CHATBOTS } from '~app/consts'
import { BattleModeId } from '~utils/battle-engine'
import { cx } from '~/utils'

interface BattleStageHeaderProps {
  mode: BattleModeId
  layout: 'narrow' | 'wide'
  leftBotId: BotId
  rightBotId: BotId
  judgeBotId: BotId
  autoJudge: boolean
  blindImage: boolean
  blindMasked: boolean
  generating: boolean
  gauntletStreak: number
  onChangeLeft: (id: BotId) => void
  onChangeRight: (id: BotId) => void
  onChangeJudge: (id: BotId) => void
  onToggleAutoJudge: (next: boolean) => void
  onToggleBlindImage: (next: boolean) => void
  onSwap: () => void
  onRandomize: () => void
  narrowView?: 'tabbed' | 'stacked'
  onChangeNarrowView?: (view: 'tabbed' | 'stacked') => void
}

const BattleStageHeader: FC<BattleStageHeaderProps> = ({
  mode,
  layout,
  leftBotId,
  rightBotId,
  judgeBotId,
  autoJudge,
  blindImage,
  blindMasked,
  generating,
  gauntletStreak,
  onChangeLeft,
  onChangeRight,
  onChangeJudge,
  onToggleAutoJudge,
  onToggleBlindImage,
  onSwap,
  onRandomize,
  narrowView = 'tabbed',
  onChangeNarrowView,
}) => {
  const isWide = layout === 'wide'
  const leftBot = CHATBOTS[leftBotId] ?? CHATBOTS.gemini
  const rightBot = CHATBOTS[rightBotId] ?? CHATBOTS.gemini
  const judgeBot = CHATBOTS[judgeBotId] ?? CHATBOTS.gemini

  const leftBadge =
    mode === 'debate'
      ? 'Pro'
      : mode === 'gauntlet'
        ? gauntletStreak > 0
          ? `Champion · ${gauntletStreak}W`
          : 'Champion'
        : null
  const rightBadge = mode === 'debate' ? 'Con' : mode === 'gauntlet' ? 'Challenger' : null

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 min-w-0 flex-1 flex-wrap">
          {blindMasked ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs font-semibold text-amber-800 dark:text-amber-200">
              <FiHelpCircle size={13} />
              <span>Contender A</span>
            </span>
          ) : (
            <div className="inline-flex items-center gap-1.5 min-w-0">
              <SwitchBotDropdown
                selectedBotId={leftBotId}
                onChange={onChangeLeft}
                triggerNode={
                  <span
                    className={cx(
                      'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white dark:bg-white/[0.06] border border-primary-border text-xs font-medium shadow-sm hover:border-primary-blue/50',
                      isWide ? 'max-w-[200px]' : 'max-w-[125px]',
                    )}
                  >
                    <img src={leftBot.avatar} alt="" className="w-4 h-4 rounded-sm object-contain shrink-0" />
                    <span className="truncate">{leftBot.name}</span>
                    <FiChevronDown size={12} className="opacity-65 shrink-0" />
                  </span>
                }
              />
              {leftBadge && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 whitespace-nowrap">
                  {leftBadge}
                </span>
              )}
            </div>
          )}

          <div className="inline-flex items-center gap-1 shrink-0 px-1">
            <span className="text-[10px] font-bold tracking-widest text-secondary-text uppercase">VS</span>
            <button
              type="button"
              aria-label="Swap models"
              title="Swap models"
              onClick={onSwap}
              disabled={generating || blindMasked}
              className="p-1.5 rounded-lg text-secondary-text hover:text-primary-text hover:bg-secondary disabled:opacity-40"
            >
              <FiRepeat size={13} />
            </button>
            <button
              type="button"
              aria-label="Randomize matchup"
              title="Randomize matchup"
              onClick={onRandomize}
              disabled={generating}
              className="p-1.5 rounded-lg text-secondary-text hover:text-primary-text hover:bg-secondary disabled:opacity-40"
            >
              <FiShuffle size={13} />
            </button>
          </div>

          {blindMasked ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-indigo-500/10 border border-indigo-500/25 text-xs font-semibold text-indigo-800 dark:text-indigo-200">
              <FiHelpCircle size={13} />
              <span>Contender B</span>
            </span>
          ) : (
            <div className="inline-flex items-center gap-1.5 min-w-0">
              <SwitchBotDropdown
                selectedBotId={rightBotId}
                onChange={onChangeRight}
                align="right"
                triggerNode={
                  <span
                    className={cx(
                      'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white dark:bg-white/[0.06] border border-primary-border text-xs font-medium shadow-sm hover:border-primary-blue/50',
                      isWide ? 'max-w-[200px]' : 'max-w-[125px]',
                    )}
                  >
                    <img src={rightBot.avatar} alt="" className="w-4 h-4 rounded-sm object-contain shrink-0" />
                    <span className="truncate">{rightBot.name}</span>
                    <FiChevronDown size={12} className="opacity-65 shrink-0" />
                  </span>
                }
              />
              {rightBadge && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/20 whitespace-nowrap">
                  {rightBadge}
                </span>
              )}
            </div>
          )}
        </div>

        {mode === 'image' && isWide && (
          <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-500/[0.08] border border-amber-500/25 text-[11px] font-medium text-amber-800 dark:text-amber-200 cursor-pointer select-none whitespace-nowrap shrink-0">
            <input
              type="checkbox"
              checked={blindImage}
              onChange={(e) => onToggleBlindImage(e.target.checked)}
              className="rounded border-amber-500/40 text-amber-600 focus:ring-amber-500"
            />
            Blind reveal
          </label>
        )}

        {mode === 'judge' && isWide && (
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-xl bg-purple-500/[0.08] border border-purple-500/20 shrink-0">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-purple-800 dark:text-purple-200">
              <FiAward size={12} />
              Judge
            </span>
            <SwitchBotDropdown
              selectedBotId={judgeBotId}
              onChange={onChangeJudge}
              align="right"
              triggerNode={
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-white/80 dark:bg-white/10 text-xs font-medium max-w-[160px]">
                  <img src={judgeBot.avatar} alt="" className="w-3.5 h-3.5 rounded-sm object-contain shrink-0" />
                  <span className="truncate">{judgeBot.name}</span>
                  <FiChevronDown size={11} className="opacity-65 shrink-0" />
                </span>
              }
            />
            <label className="inline-flex items-center gap-1 text-[11px] text-secondary-text cursor-pointer select-none whitespace-nowrap">
              <input
                type="checkbox"
                checked={autoJudge}
                onChange={(e) => onToggleAutoJudge(e.target.checked)}
                className="rounded border-primary-border text-primary-blue focus:ring-primary-blue"
              />
              Auto-judge
            </label>
          </div>
        )}

        {!isWide && onChangeNarrowView && (
          <div className="inline-flex rounded-lg border border-primary-border p-0.5 text-[10px] font-medium shrink-0">
            <button
              type="button"
              onClick={() => onChangeNarrowView('tabbed')}
              className={cx(
                'px-2 py-0.5 rounded-md',
                narrowView === 'tabbed' ? 'bg-secondary text-primary-text' : 'text-secondary-text',
              )}
            >
              Tabs
            </button>
            <button
              type="button"
              onClick={() => onChangeNarrowView('stacked')}
              className={cx(
                'px-2 py-0.5 rounded-md',
                narrowView === 'stacked' ? 'bg-secondary text-primary-text' : 'text-secondary-text',
              )}
            >
              Stack
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

export default BattleStageHeader
