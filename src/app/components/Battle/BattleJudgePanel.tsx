import { FC } from 'react'
import { FiAward, FiCheck, FiPlay } from 'react-icons/fi'
import { BotId } from '~app/bots'
import Markdown from '~app/components/Markdown'
import { CHATBOTS } from '~app/consts'
import { ParsedJudgeVerdict } from '~utils/battle-engine'
import { cx } from '~/utils'

interface BattleJudgePanelProps {
  judgeBotId: BotId
  leftName: string
  rightName: string
  text: string
  error: string | null
  generating: boolean
  verdict: ParsedJudgeVerdict | null
  canSummon: boolean
  hasVoted: boolean
  onSummon: () => void
  onAcceptVerdict: (outcome: 'left' | 'right' | 'tie') => void
}

const ScoreBar: FC<{ label: string; scoreA: number; scoreB: number }> = ({
  label,
  scoreA,
  scoreB,
}) => (
  <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-[11px] tabular-nums">
    <div className="flex items-center gap-2 justify-end">
      <span className="font-semibold text-primary-text">{scoreA}</span>
      <div className="w-24 h-1.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden flex justify-end">
        <div
          className="h-full rounded-full bg-primary-blue"
          style={{ width: `${Math.min(100, scoreA * 10)}%` }}
        />
      </div>
    </div>
    <span className="text-[10px] uppercase tracking-wider text-secondary-text w-16 text-center">
      {label}
    </span>
    <div className="flex items-center gap-2">
      <div className="w-24 h-1.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
        <div
          className="h-full rounded-full bg-purple-500"
          style={{ width: `${Math.min(100, scoreB * 10)}%` }}
        />
      </div>
      <span className="font-semibold text-primary-text">{scoreB}</span>
    </div>
  </div>
)

const BattleJudgePanel: FC<BattleJudgePanelProps> = ({
  judgeBotId,
  leftName,
  rightName,
  text,
  error,
  generating,
  verdict,
  canSummon,
  hasVoted,
  onSummon,
  onAcceptVerdict,
}) => {
  const judgeBot = CHATBOTS[judgeBotId] ?? CHATBOTS.gemini
  const winnerLabel =
    verdict?.winner === 'left'
      ? leftName
      : verdict?.winner === 'right'
        ? rightName
        : verdict?.winner === 'tie'
          ? 'Tie'
          : null

  return (
    <div className="rounded-2xl border border-purple-500/25 bg-purple-500/[0.04] p-3 flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          <FiAward size={14} className="text-purple-600 dark:text-purple-300 shrink-0" />
          <img src={judgeBot.avatar} alt="" className="w-4 h-4 rounded-sm object-contain shrink-0" />
          <span className="text-xs font-semibold text-primary-text truncate">
            AI Judge · {judgeBot.name}
          </span>
          {generating && <span className="w-2 h-2 rounded-full bg-purple-500 animate-pulse shrink-0" />}
        </div>

        <div className="flex items-center gap-2">
          {verdict?.winner && !generating && !hasVoted && (
            <button
              type="button"
              onClick={() => onAcceptVerdict(verdict.winner!)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-600 text-white text-[11px] font-medium hover:opacity-90"
            >
              <FiCheck size={11} />
              Accept Judge Verdict ({winnerLabel})
            </button>
          )}
          <button
            type="button"
            disabled={!canSummon || generating}
            onClick={onSummon}
            className={cx(
              'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors',
              canSummon && !generating
                ? 'bg-purple-600 text-white hover:opacity-90'
                : 'bg-secondary text-secondary-text cursor-not-allowed opacity-60',
            )}
          >
            <FiPlay size={11} />
            {text ? 'Re-run Judge' : 'Summon AI Judge'}
          </button>
        </div>
      </div>

      {verdict?.scores && (
        <div className="rounded-xl bg-white/80 dark:bg-black/20 border border-purple-500/15 p-2.5 flex flex-col gap-1.5">
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-[11px] font-semibold">
            <span className="text-right text-primary-blue truncate">{leftName}</span>
            <span className="text-[10px] text-secondary-text w-16 text-center tabular-nums">
              {verdict.scores.a.total} / {verdict.scores.b.total}
            </span>
            <span className="text-purple-600 dark:text-purple-300 truncate">{rightName}</span>
          </div>
          <ScoreBar label="Clarity" scoreA={verdict.scores.a.clarity} scoreB={verdict.scores.b.clarity} />
          <ScoreBar label="Accuracy" scoreA={verdict.scores.a.accuracy} scoreB={verdict.scores.b.accuracy} />
          <ScoreBar label="Creativity" scoreA={verdict.scores.a.creativity} scoreB={verdict.scores.b.creativity} />
        </div>
      )}

      {error ? (
        <div className="text-xs text-rose-700 dark:text-rose-300">{error}</div>
      ) : text ? (
        <div className="text-xs leading-relaxed text-primary-text max-h-[140px] overflow-y-auto">
          <Markdown>{verdict?.summary || text}</Markdown>
        </div>
      ) : generating ? (
        <div className="text-xs text-secondary-text">Judge is evaluating both answers…</div>
      ) : (
        <div className="text-xs text-secondary-text">
          {canSummon
            ? 'Both contenders have finished. Click "Summon AI Judge" to score the match.'
            : 'Waiting for both contenders to finish before judging…'}
        </div>
      )}
    </div>
  )
}

export default BattleJudgePanel
