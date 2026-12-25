import { FC, useState } from 'react'
import { FiBookmark, FiClock, FiPlay, FiPlus, FiStar, FiTrash2 } from 'react-icons/fi'
import { useEnabledBots } from '~app/hooks/use-enabled-bots'
import {
  BotRoutine,
  CustomBot,
  formatRoutineSchedule,
  RoutineScheduleKind,
} from '~utils/bot-hub-engine'
import { cx } from '~/utils'
import BotMascotAvatar from './BotMascotAvatar'

interface BotInspectorPanelProps {
  open: boolean
  bot: CustomBot
  onUpdateBot: (patch: Partial<Pick<CustomBot, 'about' | 'modelBotId' | 'pinned'>>) => void
  onSetPrimary: () => void
  onDeleteBot: () => void
  onToggleRoutine: (routineId: string, enabled: boolean) => void
  onAddRoutine: (input: Omit<BotRoutine, 'id' | 'enabled'> & { enabled?: boolean }) => void
  onRunRoutineNow: (routineId: string) => void
  onDeleteRoutine: (routineId: string) => void
  onAddLibraryItem: (title: string, content: string) => void
  onDeleteLibraryItem: (itemId: string) => void
}

const BotInspectorPanel: FC<BotInspectorPanelProps> = ({
  open,
  bot,
  onUpdateBot,
  onSetPrimary,
  onDeleteBot,
  onToggleRoutine,
  onAddRoutine,
  onRunRoutineNow,
  onDeleteRoutine,
  onAddLibraryItem,
  onDeleteLibraryItem,
}) => {
  const enabledBots = useEnabledBots()
  const [tab, setTab] = useState<'activity' | 'library'>('activity')
  const [addingRoutine, setAddingRoutine] = useState(false)
  const [rtTitle, setRtTitle] = useState('')
  const [rtPrompt, setRtPrompt] = useState('')
  const [rtKind, setRtKind] = useState<RoutineScheduleKind>('weekdays')
  const [rtHours, setRtHours] = useState(3)
  const [rtHour, setRtHour] = useState(8)
  const [addingLib, setAddingLib] = useState(false)
  const [libTitle, setLibTitle] = useState('')
  const [libContent, setLibContent] = useState('')

  if (!open) return null

  const submitRoutine = (e: React.FormEvent) => {
    e.preventDefault()
    if (!rtTitle.trim() || !rtPrompt.trim()) return
    onAddRoutine({
      title: rtTitle.trim(),
      prompt: rtPrompt.trim(),
      mode: 'auto',
      scheduleKind: rtKind,
      ...(rtKind === 'daily' ? { hour: rtHour, minute: 0 } : { intervalHours: rtHours }),
      enabled: true,
    })
    setRtTitle('')
    setRtPrompt('')
    setAddingRoutine(false)
  }

  const submitLibrary = (e: React.FormEvent) => {
    e.preventDefault()
    if (!libTitle.trim() || !libContent.trim()) return
    onAddLibraryItem(libTitle.trim(), libContent.trim())
    setLibTitle('')
    setLibContent('')
    setAddingLib(false)
  }

  return (
    <aside
      aria-label="Bot inspector"
      className="w-[300px] shrink-0 h-full border-l border-black/10 dark:border-white/[0.08] bg-[#f4f4f1] dark:bg-[#161618] flex flex-col overflow-hidden"
    >
      {/* Top Mascot Header */}
      <div className="px-4 pt-5 pb-3 flex flex-col items-center gap-2 shrink-0">
        <BotMascotAvatar color={bot.color} shape={bot.shape} size="xl" isPrimary={bot.isPrimary} />
        <h2 className="text-sm font-semibold text-primary-text truncate max-w-full">{bot.name}</h2>

        <div className="flex items-center gap-1.5 flex-wrap justify-center">
          <select
            aria-label="Backing AI model"
            value={bot.modelBotId}
            onChange={(e) => onUpdateBot({ modelBotId: e.target.value })}
            className="rounded-full border border-black/10 dark:border-white/10 bg-white dark:bg-white/[0.08] px-2.5 py-0.5 text-[11px] font-medium text-primary-text focus:outline-none"
          >
            {enabledBots.map(({ botId, bot: b }) => (
              <option key={botId} value={botId}>
                {b.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onSetPrimary}
            title={bot.isPrimary ? 'Primary Bot' : 'Set as Primary Bot'}
            className={cx(
              'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border transition-colors',
              bot.isPrimary
                ? 'border-amber-500/40 bg-amber-400/20 text-amber-700 dark:text-amber-300'
                : 'border-black/10 dark:border-white/10 text-secondary-text hover:text-primary-text',
            )}
          >
            <FiStar size={10} />
            {bot.isPrimary ? 'Primary' : 'Make Primary'}
          </button>
        </div>

        {/* Segmented Activity | Library */}
        <div role="tablist" aria-label="Inspector tabs" className="mt-2 inline-flex rounded-full bg-black/[0.06] dark:bg-white/[0.08] p-0.5 text-xs">
          {([
            ['activity', 'Activity'],
            ['library', 'Library'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={cx(
                'px-3.5 py-1 rounded-full font-medium transition-colors',
                tab === key
                  ? 'bg-white dark:bg-[#2a2a2f] text-primary-text shadow-sm'
                  : 'text-secondary-text hover:text-primary-text',
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Inspector Body */}
      <div className="flex-1 min-h-0 overflow-y-auto px-3.5 pb-4 flex flex-col gap-4">
        {tab === 'activity' ? (
          <>
            {/* About */}
            <section className="flex flex-col gap-1.5">
              <span className="text-[11px] font-medium text-secondary-text px-1">About</span>
              <textarea
                aria-label="About this bot"
                rows={5}
                value={bot.about}
                onChange={(e) => onUpdateBot({ about: e.target.value })}
                className="w-full rounded-2xl border border-black/5 dark:border-white/[0.06] bg-white dark:bg-[#202024] p-3 text-xs leading-relaxed text-primary-text focus:outline-none focus:border-primary-blue resize-none"
                placeholder="Describe this bot’s role and instructions…"
              />
            </section>

            {/* Routines */}
            <section className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between px-1">
                <span className="text-[11px] font-medium text-secondary-text">Routines</span>
                <button
                  type="button"
                  onClick={() => setAddingRoutine((v) => !v)}
                  className="inline-flex items-center gap-0.5 text-[11px] font-medium text-primary-blue hover:opacity-80"
                >
                  <FiPlus size={11} /> Add
                </button>
              </div>

              {addingRoutine && (
                <form
                  onSubmit={submitRoutine}
                  className="rounded-2xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#202024] p-3 flex flex-col gap-2 text-xs"
                >
                  <input
                    type="text"
                    placeholder="Routine title"
                    value={rtTitle}
                    onChange={(e) => setRtTitle(e.target.value)}
                    className="rounded-lg border border-primary-border bg-transparent px-2 py-1 text-xs focus:outline-none focus:border-primary-blue"
                  />
                  <textarea
                    rows={2}
                    placeholder="Prompt to run on schedule…"
                    value={rtPrompt}
                    onChange={(e) => setRtPrompt(e.target.value)}
                    className="rounded-lg border border-primary-border bg-transparent px-2 py-1 text-xs focus:outline-none focus:border-primary-blue resize-none"
                  />
                  <div className="flex items-center gap-1.5">
                    <select
                      value={rtKind}
                      onChange={(e) => setRtKind(e.target.value as RoutineScheduleKind)}
                      className="flex-1 rounded-lg border border-primary-border bg-white dark:bg-[#28282d] px-2 py-1 text-[11px]"
                    >
                      <option value="weekdays">Weekdays</option>
                      <option value="interval_hours">Every N hours</option>
                      <option value="daily">Daily</option>
                    </select>
                    {rtKind === 'daily' ? (
                      <input
                        type="number"
                        min={0}
                        max={23}
                        value={rtHour}
                        onChange={(e) => setRtHour(Number(e.target.value))}
                        className="w-14 rounded-lg border border-primary-border bg-transparent px-2 py-1 text-[11px]"
                        title="Hour (0–23)"
                      />
                    ) : (
                      <input
                        type="number"
                        min={1}
                        max={24}
                        value={rtHours}
                        onChange={(e) => setRtHours(Number(e.target.value))}
                        className="w-14 rounded-lg border border-primary-border bg-transparent px-2 py-1 text-[11px]"
                        title="Interval hours"
                      />
                    )}
                  </div>
                  <div className="flex justify-end gap-1.5">
                    <button type="button" onClick={() => setAddingRoutine(false)} className="px-2 py-1 text-[11px] text-secondary-text">
                      Cancel
                    </button>
                    <button type="submit" className="px-2.5 py-1 rounded-lg bg-primary-blue text-white text-[11px] font-medium">
                      Save
                    </button>
                  </div>
                </form>
              )}

              <div className="rounded-2xl border border-black/5 dark:border-white/[0.06] bg-white dark:bg-[#202024] divide-y divide-black/5 dark:divide-white/[0.06]">
                {bot.routines.length === 0 ? (
                  <p className="p-3 text-[11px] text-secondary-text">
                    No routines yet. Runs via <code className="font-mono">chrome.alarms</code> while Chrome is open (10/day cap).
                  </p>
                ) : (
                  bot.routines.map((rt) => (
                    <div key={rt.id} className="group p-2.5 flex items-center justify-between gap-2">
                      <div className="flex items-start gap-2 min-w-0">
                        <FiClock size={13} className="text-secondary-text mt-0.5 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-primary-text truncate">{rt.title}</p>
                          <p className={cx('text-[10px] truncate', rt.missedRun ? 'text-amber-600 dark:text-amber-300' : 'text-secondary-text')}>
                            {rt.missedRun ? 'Missed · ' : ''}
                            {formatRoutineSchedule(rt)}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          aria-label={`Run ${rt.title} now`}
                          title="Run now"
                          onClick={() => onRunRoutineNow(rt.id)}
                          className="p-1 rounded-md text-secondary-text hover:text-primary-blue hover:bg-black/5 dark:hover:bg-white/10"
                        >
                          <FiPlay size={11} />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${rt.title}`}
                          onClick={() => onDeleteRoutine(rt.id)}
                          className="hidden group-hover:inline-flex p-1 rounded-md text-secondary-text hover:text-rose-500"
                        >
                          <FiTrash2 size={11} />
                        </button>
                        {/* iOS-style switch */}
                        <button
                          type="button"
                          role="switch"
                          aria-checked={rt.enabled}
                          aria-label={`Toggle ${rt.title}`}
                          onClick={() => onToggleRoutine(rt.id, !rt.enabled)}
                          className={cx(
                            'relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors',
                            rt.enabled ? 'bg-blue-500' : 'bg-zinc-300 dark:bg-zinc-700',
                          )}
                        >
                          <span
                            className={cx(
                              'inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform mt-0.5',
                              rt.enabled ? 'translate-x-4 ml-0.5' : 'translate-x-0.5',
                            )}
                          />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
              <p className="px-1 text-[10px] text-secondary-text/80">
                Runs while Chrome is open · 10 auto-runs/day max
              </p>
            </section>
          </>
        ) : (
          <section className="flex flex-col gap-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-[11px] font-medium text-secondary-text">
                Saved Library ({bot.library.length})
              </span>
              <button
                type="button"
                onClick={() => setAddingLib((v) => !v)}
                className="inline-flex items-center gap-0.5 text-[11px] font-medium text-primary-blue"
              >
                <FiPlus size={11} /> Add note
              </button>
            </div>

            {addingLib && (
              <form
                onSubmit={submitLibrary}
                className="rounded-2xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#202024] p-3 flex flex-col gap-2 text-xs"
              >
                <input
                  type="text"
                  placeholder="Title"
                  value={libTitle}
                  onChange={(e) => setLibTitle(e.target.value)}
                  className="rounded-lg border border-primary-border bg-transparent px-2 py-1 text-xs focus:outline-none focus:border-primary-blue"
                />
                <textarea
                  rows={3}
                  placeholder="Saved output or reference…"
                  value={libContent}
                  onChange={(e) => setLibContent(e.target.value)}
                  className="rounded-lg border border-primary-border bg-transparent px-2 py-1 text-xs focus:outline-none focus:border-primary-blue resize-none"
                />
                <div className="flex justify-end gap-1.5">
                  <button type="button" onClick={() => setAddingLib(false)} className="px-2 py-1 text-[11px] text-secondary-text">
                    Cancel
                  </button>
                  <button type="submit" className="px-2.5 py-1 rounded-lg bg-primary-blue text-white text-[11px] font-medium">
                    Save
                  </button>
                </div>
              </form>
            )}

            {bot.library.length === 0 ? (
              <div className="rounded-2xl border border-black/5 dark:border-white/[0.06] bg-white dark:bg-[#202024] p-4 text-center text-xs text-secondary-text flex flex-col items-center gap-1.5">
                <FiBookmark size={16} className="opacity-50" />
                <span>Hover any reply and click Save to keep artifacts here.</span>
              </div>
            ) : (
              bot.library.map((item) => (
                <div
                  key={item.id}
                  className="group rounded-2xl border border-black/5 dark:border-white/[0.06] bg-white dark:bg-[#202024] p-3 flex flex-col gap-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-primary-text truncate">{item.title}</span>
                    <button
                      type="button"
                      aria-label={`Delete ${item.title}`}
                      onClick={() => onDeleteLibraryItem(item.id)}
                      className="opacity-0 group-hover:opacity-100 text-secondary-text hover:text-rose-500"
                    >
                      <FiTrash2 size={11} />
                    </button>
                  </div>
                  <p className="text-[11px] text-secondary-text line-clamp-4 whitespace-pre-wrap break-words">
                    {item.content}
                  </p>
                </div>
              ))
            )}
          </section>
        )}

        <div className="mt-auto pt-3 border-t border-black/5 dark:border-white/[0.06] flex items-center justify-between gap-2 text-[11px]">
          <label className="inline-flex items-center gap-1.5 text-secondary-text cursor-pointer">
            <input
              type="checkbox"
              checked={bot.pinned}
              onChange={(e) => onUpdateBot({ pinned: e.target.checked })}
              className="rounded border-primary-border text-primary-blue"
            />
            Pinned
          </label>
          <button
            type="button"
            onClick={onDeleteBot}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-secondary-text hover:text-rose-500 hover:bg-rose-500/10"
          >
            <FiTrash2 size={11} />
            Delete bot
          </button>
        </div>
      </div>
    </aside>
  )
}

export default BotInspectorPanel
