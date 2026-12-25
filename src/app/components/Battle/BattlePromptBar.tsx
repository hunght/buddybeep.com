import { FC, useEffect, useMemo, useState } from 'react'
import { FiRefreshCw, FiShuffle } from 'react-icons/fi'
import {
  BATTLE_CHALLENGES,
  BattleChallenge,
  BattleModeId,
  CHALLENGE_CATEGORIES,
  ChallengeCategory,
  getBattleModeMeta,
} from '~utils/battle-engine'
import { cx } from '~/utils'

interface BattlePromptBarProps {
  mode: BattleModeId
  layout: 'narrow' | 'wide'
  onPickPrompt: (prompt: string) => void
  onSurpriseMe: () => void
}

const BattlePromptBar: FC<BattlePromptBarProps> = ({
  mode,
  layout,
  onPickPrompt,
  onSurpriseMe,
}) => {
  const isWide = layout === 'wide'
  const modeMeta = getBattleModeMeta(mode)
  const defaultCat: ChallengeCategory = mode === 'image' ? 'image' : mode === 'debate' ? 'debate' : 'all'
  const [category, setCategory] = useState<ChallengeCategory>(defaultCat)
  const [offset, setOffset] = useState(0)

  useEffect(() => {
    setCategory(mode === 'image' ? 'image' : mode === 'debate' ? 'debate' : 'all')
    setOffset(0)
  }, [mode])

  const pool = useMemo(() => {
    const filtered =
      category === 'all' ? BATTLE_CHALLENGES : BATTLE_CHALLENGES.filter((c) => c.category === category)
    return filtered.length ? filtered : BATTLE_CHALLENGES
  }, [category])

  const visibleChallenges: BattleChallenge[] = useMemo(() => {
    const count = isWide ? 6 : 3
    const result: BattleChallenge[] = []
    for (let i = 0; i < Math.min(count, pool.length); i++) {
      result.push(pool[(offset + i) % pool.length])
    }
    return result
  }, [isWide, offset, pool])

  if (!isWide) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-center px-3 gap-3">
        <div className="space-y-1">
          <p className="text-sm font-semibold text-primary-text">{modeMeta.label}</p>
          <p className="text-xs text-secondary-text max-w-[260px] leading-relaxed">
            {modeMeta.description}
          </p>
        </div>
        <div className="flex flex-col gap-1.5 w-full max-w-[300px]">
          {visibleChallenges.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => onPickPrompt(c.prompt)}
              className="w-full text-left px-3 py-2 rounded-xl border border-primary-border bg-white/80 dark:bg-white/[0.04] hover:border-primary-blue/50 text-xs transition-colors"
            >
              <span className="font-semibold text-primary-text block">{c.title}</span>
              <span className="text-secondary-text line-clamp-1">{c.prompt}</span>
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onSurpriseMe}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-secondary text-xs font-medium text-primary-text hover:opacity-85"
        >
          <FiShuffle size={12} />
          Surprise Me
        </button>
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col items-center justify-center px-4 py-6 max-w-4xl mx-auto w-full gap-5">
      <div className="text-center space-y-1.5">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-primary-blue/10 text-primary-blue text-[11px] font-semibold tracking-wide uppercase">
          {modeMeta.tagline}
        </div>
        <h2 className="text-xl font-semibold text-primary-text tracking-tight">{modeMeta.label}</h2>
        <p className="text-sm text-secondary-text max-w-xl mx-auto">{modeMeta.description}</p>
      </div>

      <div className="flex items-center justify-center gap-1.5 flex-wrap">
        {CHALLENGE_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => {
              setCategory(cat.id)
              setOffset(0)
            }}
            className={cx(
              'px-2.5 py-1 rounded-full text-xs font-medium transition-colors',
              category === cat.id
                ? 'bg-primary-text text-primary-background'
                : 'bg-black/[0.04] dark:bg-white/[0.06] text-secondary-text hover:text-primary-text',
            )}
          >
            {cat.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setOffset((prev) => (prev + 3) % pool.length)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium border border-primary-border text-secondary-text hover:text-primary-text hover:bg-secondary"
          title="Shuffle challenge deck"
        >
          <FiRefreshCw size={11} />
          Shuffle
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2.5 w-full">
        {visibleChallenges.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => onPickPrompt(c.prompt)}
            className="group text-left p-3.5 rounded-2xl border border-primary-border bg-white/85 dark:bg-white/[0.04] hover:border-primary-blue/60 hover:shadow-sm transition-all flex flex-col gap-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-primary-text group-hover:text-primary-blue transition-colors truncate">
                {c.title}
              </span>
              <span className="text-[10px] uppercase tracking-wider text-secondary-text shrink-0">
                {c.category}
              </span>
            </div>
            <p className="text-xs text-secondary-text leading-relaxed line-clamp-3">{c.prompt}</p>
          </button>
        ))}
      </div>
    </div>
  )
}

export default BattlePromptBar
