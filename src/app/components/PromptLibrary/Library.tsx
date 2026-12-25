import { Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import {
  FiBookmark,
  FiCheck,
  FiCopy,
  FiEdit2,
  FiPlay,
  FiPlus,
  FiSearch,
  FiStar,
  FiTrash2,
  FiTrendingUp,
  FiX,
  FiZap,
} from 'react-icons/fi'
import { useSetAtom } from 'jotai'
import { BeatLoader } from 'react-spinners'
import useSWR from 'swr'
import { BotId } from '~app/bots'
import { useEnabledBots } from '~app/hooks/use-enabled-bots'
import { promptLibraryAtom } from '~app/state/agentAtom'
import {
  loadFavoritePromptIds,
  loadLocalPrompts,
  Prompt,
  removeLocalPrompt,
  saveLocalPrompt,
  toggleFavoritePromptId,
  updateLocalPrompt,
} from '~services/prompts'
import { uuid } from '~utils'
import { BattleModeId } from '~utils/battle-engine'
import {
  CuratedPrompt,
  extractPromptVariables,
  filterPromptCatalog,
  PROMPT_CATEGORIES,
  PromptCategoryId,
  TRENDING_PROMPTS,
} from '~utils/prompt-catalog'
import { cx } from '~/utils'
import { PromptForm } from './PromptForm'
import PromptFillModal from './PromptFillModal'

interface PromptLibraryProps {
  insertPrompt: ({ botId, agentId }: { botId: BotId; agentId: string | null }) => void
  onRunInChat?: (botId: BotId, prompt: string) => void
  onBattlePrompt?: (prompt: string, mode?: BattleModeId) => void
}

const CATEGORY_LABEL_MAP: Record<string, string> = Object.fromEntries(
  PROMPT_CATEGORIES.map((c) => [c.id, c.label]),
)

const MODE_BADGE_MAP: Partial<Record<BattleModeId, string>> = {
  image: 'Image Arena',
  debate: 'Debate',
  judge: 'AI Judge',
  blind: 'Blind',
}

function PromptLibraryContent({
  insertPrompt,
  onRunInChat,
  onBattlePrompt,
}: PromptLibraryProps) {
  const enabledBots = useEnabledBots()
  const setPromptLibrary = useSetAtom(promptLibraryAtom)
  const defaultBotId: BotId = enabledBots[0]?.botId ?? 'gemini'

  const [view, setView] = useState<'discover' | 'favorites' | 'mine'>('discover')
  const [category, setCategory] = useState<PromptCategoryId>('trending')
  const [query, setQuery] = useState('')
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [savedId, setSavedId] = useState<string | null>(null)
  const [editingPrompt, setEditingPrompt] = useState<Prompt | null>(null)
  const [creating, setCreating] = useState(false)
  const [fillTarget, setFillTarget] = useState<{
    title: string
    prompt: string
    recommendedMode?: BattleModeId
  } | null>(null)

  const syncPromptLibrary = useCallback(
    (prompts: Prompt[]) => {
      setPromptLibrary(
        Object.fromEntries(
          prompts.map((p) => [
            p.agentId,
            { agentId: p.agentId, name: p.name, prompt: p.prompt, avatar: null },
          ]),
        ),
      )
    },
    [setPromptLibrary],
  )

  const { data: userPrompts = [], mutate: mutateUserPrompts } = useSWR<Prompt[]>(
    'local-prompts',
    async () => {
      const prompts = await loadLocalPrompts()
      syncPromptLibrary(prompts)
      return prompts
    },
  )

  const { data: favoriteIds = [], mutate: mutateFavorites } = useSWR<string[]>(
    'favorite-prompts',
    loadFavoritePromptIds,
  )

  useEffect(() => {
    if (!copiedId) return
    const timer = window.setTimeout(() => setCopiedId(null), 1300)
    return () => window.clearTimeout(timer)
  }, [copiedId])

  useEffect(() => {
    if (!savedId) return
    const timer = window.setTimeout(() => setSavedId(null), 1300)
    return () => window.clearTimeout(timer)
  }, [savedId])

  const filteredCurated = useMemo(() => {
    const activeCat: PromptCategoryId | 'favorites' =
      view === 'favorites' ? 'favorites' : category
    return filterPromptCatalog(TRENDING_PROMPTS, {
      category: activeCat,
      query,
      favoriteIds,
    })
  }, [category, favoriteIds, query, view])

  const filteredMine = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return userPrompts
    return userPrompts.filter(
      (p) => p.name.toLowerCase().includes(q) || p.prompt.toLowerCase().includes(q),
    )
  }, [query, userPrompts])

  const categoryCounts = useMemo(() => {
    const counts: Record<PromptCategoryId, number> = {
      trending: 0,
      all: TRENDING_PROMPTS.length,
      coding: 0,
      image: 0,
      research: 0,
      writing: 0,
      productivity: 0,
      career: 0,
    }
    for (const item of TRENDING_PROMPTS) {
      if (item.trending) counts.trending += 1
      counts[item.category] += 1
    }
    return counts
  }, [])

  const handleToggleFavorite = useCallback(
    async (id: string) => {
      const next = await toggleFavoritePromptId(id)
      await mutateFavorites(next, false)
    },
    [mutateFavorites],
  )

  const handleCopy = useCallback(async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedId(id)
    } catch {
      // Ignore clipboard failures
    }
  }, [])

  const handleSaveCopy = useCallback(
    async (sourceId: string, name: string, prompt: string, botId: BotId = defaultBotId) => {
      const next = await saveLocalPrompt({ agentId: uuid(), name, prompt, botId })
      syncPromptLibrary(next)
      await mutateUserPrompts(next, false)
      setSavedId(sourceId)
    },
    [defaultBotId, mutateUserPrompts, syncPromptLibrary],
  )

  const handleSaveCustom = useCallback(
    async ({
      agentId,
      name,
      prompt,
      botId,
    }: {
      agentId?: string
      name: string
      prompt: string
      botId: BotId
    }) => {
      if (editingPrompt && agentId) {
        const next = await updateLocalPrompt(agentId, { name, prompt })
        syncPromptLibrary(next)
        await mutateUserPrompts(next, false)
        setEditingPrompt(null)
      } else {
        const next = await saveLocalPrompt({
          agentId: agentId || uuid(),
          name,
          prompt,
          botId,
        })
        syncPromptLibrary(next)
        await mutateUserPrompts(next, false)
        setCreating(false)
      }
    },
    [editingPrompt, mutateUserPrompts, syncPromptLibrary],
  )

  const handleRemoveCustom = useCallback(
    async (id: string) => {
      const next = await removeLocalPrompt(id)
      syncPromptLibrary(next)
      await mutateUserPrompts(next, false)
    },
    [mutateUserPrompts, syncPromptLibrary],
  )

  const triggerUse = useCallback(
    (title: string, prompt: string, recommendedMode?: BattleModeId, legacyAgentId?: string) => {
      const vars = extractPromptVariables(prompt)
      if (vars.length > 0 && onRunInChat) {
        setFillTarget({ title, prompt, recommendedMode })
        return
      }
      if (onRunInChat) {
        onRunInChat(defaultBotId, prompt)
        return
      }
      insertPrompt({ botId: defaultBotId, agentId: legacyAgentId ?? null })
    },
    [defaultBotId, insertPrompt, onRunInChat],
  )

  const triggerBattle = useCallback(
    (title: string, prompt: string, recommendedMode?: BattleModeId) => {
      if (!onBattlePrompt) return
      const vars = extractPromptVariables(prompt)
      if (vars.length > 0) {
        setFillTarget({ title, prompt, recommendedMode })
        return
      }
      onBattlePrompt(prompt, recommendedMode)
    },
    [onBattlePrompt],
  )

  const renderCuratedCard = (item: CuratedPrompt) => {
    const isFav = favoriteIds.includes(item.id)
    const varCount = extractPromptVariables(item.prompt).length
    const modeLabel = item.recommendedMode ? MODE_BADGE_MAP[item.recommendedMode] : undefined

    return (
      <article
        key={item.id}
        className="group flex flex-col justify-between gap-3 rounded-2xl border border-primary-border bg-white/90 dark:bg-white/[0.04] p-4 hover:border-primary-blue/50 hover:shadow-sm transition-all"
      >
        <div className="flex flex-col gap-2">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap min-w-0">
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-secondary text-secondary-text uppercase tracking-wider">
                {CATEGORY_LABEL_MAP[item.category] ?? item.category}
              </span>
              {item.trending && (
                <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-800 dark:text-amber-300">
                  <FiTrendingUp size={10} />
                  Trending
                </span>
              )}
              {varCount > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-primary-blue/10 text-primary-blue">
                  {varCount} {varCount === 1 ? 'input' : 'inputs'}
                </span>
              )}
              {modeLabel && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                  {modeLabel}
                </span>
              )}
            </div>
            <button
              type="button"
              aria-label={`Favorite ${item.title}`}
              aria-pressed={isFav}
              onClick={() => void handleToggleFavorite(item.id)}
              className={cx(
                'p-1.5 rounded-lg transition-colors shrink-0',
                isFav
                  ? 'text-amber-500 bg-amber-500/10'
                  : 'text-secondary-text hover:text-amber-500 hover:bg-secondary',
              )}
              title={isFav ? 'Remove from favorites' : 'Save to favorites'}
            >
              <FiStar size={14} className={cx(isFav && 'fill-current')} />
            </button>
          </div>

          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-primary-text leading-snug">{item.title}</h3>
            <p className="text-xs text-secondary-text leading-relaxed">{item.description}</p>
          </div>

          <div className="bg-black/[0.025] dark:bg-white/[0.03] border border-black/5 dark:border-white/5 rounded-xl px-3 py-2">
            <p className="text-[11.5px] leading-relaxed text-primary-text/80 line-clamp-3 font-mono">
              {item.prompt}
            </p>
          </div>

          <div className="flex items-center gap-1 flex-wrap">
            {item.tags.slice(0, 3).map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => {
                  setView('discover')
                  setCategory('all')
                  setQuery(tag)
                }}
                className="text-[10px] text-secondary-text hover:text-primary-blue px-1.5 py-0.5 rounded bg-black/[0.03] dark:bg-white/[0.05]"
              >
                #{tag}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-black/5 dark:border-white/5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => triggerUse(item.title, item.prompt, item.recommendedMode)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-primary-blue text-white text-xs font-semibold hover:opacity-90 transition-opacity"
            >
              <FiPlay size={11} />
              Use
            </button>
            {onBattlePrompt && (
              <button
                type="button"
                onClick={() => triggerBattle(item.title, item.prompt, item.recommendedMode)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-primary-blue/25 bg-primary-blue/[0.08] text-primary-blue text-xs font-semibold hover:bg-primary-blue/[0.14] transition-colors"
              >
                <FiZap size={11} />
                Battle
              </button>
            )}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label={`Copy ${item.title}`}
              title="Copy prompt"
              onClick={() => void handleCopy(item.id, item.prompt)}
              className="p-1.5 rounded-lg text-secondary-text hover:text-primary-text hover:bg-secondary"
            >
              {copiedId === item.id ? <FiCheck size={13} className="text-emerald-600" /> : <FiCopy size={13} />}
            </button>
            <button
              type="button"
              aria-label={`Save ${item.title} to My Prompts`}
              title="Save copy to My Prompts (also enables /slash shortcut)"
              onClick={() => void handleSaveCopy(item.id, item.title, item.prompt)}
              className="p-1.5 rounded-lg text-secondary-text hover:text-primary-text hover:bg-secondary"
            >
              {savedId === item.id ? <FiCheck size={13} className="text-emerald-600" /> : <FiBookmark size={13} />}
            </button>
          </div>
        </div>
      </article>
    )
  }

  return (
    <div className="flex flex-col gap-4 p-4 max-w-6xl mx-auto w-full">
      {/* Top Toolbar: Tabs + Live Search + New Prompt */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div
          role="tablist"
          aria-label="Prompt library views"
          className="inline-flex items-center gap-1 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] p-1"
        >
          {(
            [
              ['discover', 'Discover'],
              ['favorites', `Favorites (${favoriteIds.length})`],
              ['mine', `My Prompts (${userPrompts.length})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={view === id}
              onClick={() => setView(id)}
              className={cx(
                'px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap',
                view === id
                  ? 'bg-white dark:bg-white/15 text-primary-text shadow-sm'
                  : 'text-secondary-text hover:text-primary-text',
              )}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 flex-1 min-w-[240px] max-w-md justify-end">
          <div className="relative flex-1">
            <FiSearch
              size={14}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-secondary-text"
            />
            <input
              type="search"
              aria-label="Search prompts"
              placeholder="Search prompts, tags, workflows…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full rounded-xl border border-primary-border bg-white/90 dark:bg-white/[0.05] pl-8 pr-8 py-1.5 text-xs text-primary-text placeholder:text-secondary-text/75 focus:outline-none focus:border-primary-blue focus:ring-2 focus:ring-primary-blue/15"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-secondary-text hover:text-primary-text"
              >
                <FiX size={13} />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              setView('mine')
              setEditingPrompt(null)
              setCreating(true)
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary-blue text-white text-xs font-semibold hover:opacity-90 shrink-0 whitespace-nowrap"
          >
            <FiPlus size={13} />
            New Prompt
          </button>
        </div>
      </div>

      {/* Category Filter Pills (Discover view) */}
      {view === 'discover' && (
        <div className="flex items-center gap-1.5 flex-wrap">
          {PROMPT_CATEGORIES.map((cat) => {
            const active = category === cat.id
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={cx(
                  'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium transition-colors whitespace-nowrap',
                  active
                    ? 'bg-primary-text text-primary-background'
                    : 'bg-black/[0.04] dark:bg-white/[0.06] text-secondary-text hover:text-primary-text',
                )}
              >
                {cat.id === 'trending' && <FiTrendingUp size={11} />}
                <span>{cat.label}</span>
                <span className={cx('text-[10px] tabular-nums', active ? 'opacity-80' : 'opacity-60')}>
                  {categoryCounts[cat.id]}
                </span>
              </button>
            )
          })}
        </div>
      )}

      {/* Main Content */}
      {view === 'mine' ? (
        <div className="flex flex-col gap-4">
          <p className="text-xs text-secondary-text">
            Saved strictly in your local browser storage and automatically available as <code>/slash</code> prompts in the composer.
          </p>

          {(creating || editingPrompt) && (
            <div className="rounded-2xl border border-primary-border bg-white/90 dark:bg-white/[0.04] p-4">
              <PromptForm
                initialData={
                  editingPrompt ?? {
                    agentId: uuid(),
                    name: '',
                    prompt: '',
                    botId: defaultBotId,
                  }
                }
                onSubmit={handleSaveCustom}
                onClose={() => {
                  setCreating(false)
                  setEditingPrompt(null)
                }}
              />
            </div>
          )}

          {filteredMine.length === 0 ? (
            <div className="rounded-2xl border-2 border-dashed border-primary-border p-10 text-center space-y-2">
              <p className="text-sm font-semibold text-primary-text">
                {userPrompts.length ? 'No matching custom prompts' : 'No custom prompts yet'}
              </p>
              <p className="text-xs text-secondary-text">
                Save any trending template with the bookmark icon or create your own from scratch.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredMine.map((p) => (
                <article
                  key={p.agentId}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-primary-border bg-white/90 dark:bg-white/[0.04] p-4"
                >
                  <div className="space-y-1.5">
                    <h3 className="text-sm font-semibold text-primary-text truncate">{p.name}</h3>
                    <div className="bg-black/[0.025] dark:bg-white/[0.03] border border-black/5 dark:border-white/5 rounded-xl px-3 py-2">
                      <p className="text-[11.5px] leading-relaxed text-primary-text/80 line-clamp-4 font-mono">
                        {p.prompt}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-black/5 dark:border-white/5">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => triggerUse(p.name, p.prompt, undefined, p.agentId)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-primary-blue text-white text-xs font-semibold hover:opacity-90"
                      >
                        <FiPlay size={11} />
                        Use
                      </button>
                      {onBattlePrompt && (
                        <button
                          type="button"
                          onClick={() => triggerBattle(p.name, p.prompt)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-primary-blue/25 bg-primary-blue/[0.08] text-primary-blue text-xs font-semibold hover:bg-primary-blue/[0.14]"
                        >
                          <FiZap size={11} />
                          Battle
                        </button>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`Copy ${p.name}`}
                        onClick={() => void handleCopy(p.agentId, p.prompt)}
                        className="p-1.5 rounded-lg text-secondary-text hover:text-primary-text hover:bg-secondary"
                      >
                        {copiedId === p.agentId ? (
                          <FiCheck size={13} className="text-emerald-600" />
                        ) : (
                          <FiCopy size={13} />
                        )}
                      </button>
                      <button
                        type="button"
                        aria-label={`Edit ${p.name}`}
                        onClick={() => {
                          setCreating(false)
                          setEditingPrompt(p)
                        }}
                        className="p-1.5 rounded-lg text-secondary-text hover:text-primary-text hover:bg-secondary"
                      >
                        <FiEdit2 size={13} />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${p.name}`}
                        onClick={() => void handleRemoveCustom(p.agentId)}
                        className="p-1.5 rounded-lg text-secondary-text hover:text-rose-600 hover:bg-rose-500/10"
                      >
                        <FiTrash2 size={13} />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      ) : filteredCurated.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-primary-border p-10 text-center space-y-2">
          <p className="text-sm font-semibold text-primary-text">
            {view === 'favorites' ? 'No favorite prompts yet' : 'No matching prompts'}
          </p>
          <p className="text-xs text-secondary-text">
            {view === 'favorites'
              ? 'Click the star on any prompt in Discover to pin it here.'
              : 'Try a different keyword or switch back to All.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredCurated.map(renderCuratedCard)}
        </div>
      )}

      <PromptFillModal
        open={Boolean(fillTarget)}
        title={fillTarget?.title ?? ''}
        template={fillTarget?.prompt ?? ''}
        recommendedMode={fillTarget?.recommendedMode}
        initialBotId={defaultBotId}
        onClose={() => setFillTarget(null)}
        onSendToChat={(botId, filled) => {
          if (onRunInChat) {
            onRunInChat(botId, filled)
          } else {
            insertPrompt({ botId, agentId: null })
          }
        }}
        onBattle={onBattlePrompt}
      />
    </div>
  )
}

const PromptLibrary = (props: PromptLibraryProps) => {
  return (
    <Suspense fallback={<BeatLoader size={10} className="mt-5" color="rgb(var(--primary-text))" />}>
      <PromptLibraryContent {...props} />
    </Suspense>
  )
}

export default PromptLibrary
