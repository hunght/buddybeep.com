import { Popover, Transition } from '@headlessui/react'
import { FC, Fragment } from 'react'
import {
  FiAtSign,
  FiChevronDown,
  FiColumns,
  FiLink2,
  FiList,
  FiMaximize2,
  FiShare2,
  FiTool,
  FiZap,
} from 'react-icons/fi'
import { BotId } from '~app/bots'
import { CHATBOTS } from '~app/consts'
import { useEnabledBots } from '~app/hooks/use-enabled-bots'
import { ParticipantStreamState } from '~app/hooks/use-group-chat'
import {
  getRolePreset,
  GROUP_ROLE_PRESETS,
  GroupBotCount,
  GroupExecutionMode,
  GroupParticipant,
  GroupRolePresetId,
  GroupRoom,
  GroupViewMode,
} from '~utils/group-chat-engine'
import { DEFAULT_HOP_BUDGET, nextHopBudget } from '~utils/group-tools'
import { cx } from '~/utils'

interface GroupChatHeaderProps {
  room: GroupRoom
  layout: 'narrow' | 'wide'
  streaming: Record<string, ParticipantStreamState>
  generating: boolean
  onResize: (count: GroupBotCount) => void
  onChangeViewMode: (view: GroupViewMode) => void
  onChangeExecutionMode: (mode: GroupExecutionMode) => void
  onToggleSharedContext: (next: boolean) => void
  onToggleTools: (next: boolean) => void
  onChangeHopBudget: (next: number) => void
  mcpToolCount?: number
  onUpdateParticipant: (
    participantId: string,
    patch: Partial<Pick<GroupParticipant, 'botId' | 'role' | 'customRole'>>,
  ) => void
  onInsertMention: (handle: string) => void
  onOpenFullGroupChat?: () => void
}

const GroupChatHeader: FC<GroupChatHeaderProps> = ({
  room,
  layout,
  streaming,
  generating,
  onResize,
  onChangeViewMode,
  onChangeExecutionMode,
  onToggleSharedContext,
  onToggleTools,
  onChangeHopBudget,
  mcpToolCount = 0,
  onUpdateParticipant,
  onInsertMention,
  onOpenFullGroupChat,
}) => {
  const isWide = layout === 'wide'
  const enabledBots = useEnabledBots()
  const count = room.participants.length as GroupBotCount

  return (
    <div className="flex flex-col gap-2 shrink-0">
      {/* Control Strip */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 flex-wrap">
          {/* 2 / 3 / 4 Bot Count Switcher */}
          <div
            role="group"
            aria-label="Number of bots"
            className="inline-flex items-center gap-0.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] p-0.5"
          >
            {([2, 3, 4] as GroupBotCount[]).map((n) => (
              <button
                key={n}
                type="button"
                aria-label={`${n} bots`}
                aria-pressed={count === n}
                disabled={generating}
                onClick={() => onResize(n)}
                className={cx(
                  'rounded-lg font-semibold transition-all tabular-nums whitespace-nowrap',
                  isWide ? 'px-2.5 py-1 text-xs' : 'px-2 py-1 text-[11px]',
                  count === n
                    ? 'bg-white dark:bg-white/15 text-primary-blue shadow-sm'
                    : 'text-secondary-text hover:text-primary-text disabled:opacity-40',
                )}
              >
                {n} bots
              </button>
            ))}
          </div>

          {/* Execution Mode */}
          <div
            role="group"
            aria-label="Execution mode"
            className="inline-flex items-center gap-0.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] p-0.5"
          >
            <button
              type="button"
              aria-pressed={room.executionMode === 'parallel'}
              disabled={generating}
              onClick={() => onChangeExecutionMode('parallel')}
              title="All targeted bots reply at the same time"
              className={cx(
                'inline-flex items-center gap-1 rounded-lg font-medium transition-all whitespace-nowrap',
                isWide ? 'px-2 py-1 text-xs' : 'px-1.5 py-1 text-[11px]',
                room.executionMode === 'parallel'
                  ? 'bg-white dark:bg-white/15 text-primary-text shadow-sm'
                  : 'text-secondary-text hover:text-primary-text disabled:opacity-40',
              )}
            >
              <FiZap size={11} className={cx(room.executionMode === 'parallel' && 'text-primary-blue')} />
              Parallel
            </button>
            <button
              type="button"
              aria-pressed={room.executionMode === 'relay'}
              disabled={generating}
              onClick={() => onChangeExecutionMode('relay')}
              title="Bots reply one after another so each builds on the previous answer"
              className={cx(
                'inline-flex items-center gap-1 rounded-lg font-medium transition-all whitespace-nowrap',
                isWide ? 'px-2 py-1 text-xs' : 'px-1.5 py-1 text-[11px]',
                room.executionMode === 'relay'
                  ? 'bg-white dark:bg-white/15 text-primary-text shadow-sm'
                  : 'text-secondary-text hover:text-primary-text disabled:opacity-40',
              )}
            >
              <FiLink2 size={11} className={cx(room.executionMode === 'relay' && 'text-primary-blue')} />
              Relay
            </button>
          </div>

          {/* Shared Context Toggle */}
          <button
            type="button"
            aria-pressed={room.sharedContext}
            onClick={() => onToggleSharedContext(!room.sharedContext)}
            title={
              room.sharedContext
                ? 'Bots see recent teammate messages in this room (delta shared context)'
                : 'Bots answer independently without seeing other bots'
            }
            className={cx(
              'inline-flex items-center gap-1 rounded-xl border font-medium transition-colors whitespace-nowrap',
              isWide ? 'px-2.5 py-1 text-xs' : 'px-2 py-1 text-[11px]',
              room.sharedContext
                ? 'border-emerald-500/30 bg-emerald-500/[0.08] text-emerald-800 dark:text-emerald-200'
                : 'border-primary-border bg-transparent text-secondary-text hover:text-primary-text',
            )}
          >
            <FiShare2 size={11} />
            {isWide ? (room.sharedContext ? 'Shared context' : 'Independent') : room.sharedContext ? 'Shared' : 'Solo'}
          </button>

          {/* Participant Tools Toggle */}
          <button
            type="button"
            aria-pressed={Boolean(room.toolsEnabled)}
            onClick={() => onToggleTools(!room.toolsEnabled)}
            title={
              room.toolsEnabled
                ? 'Tools ON: bots can ask/hand off to each other, use Scratchpad, or request approval for web/tab tools'
                : 'Enable Room Tools (ask_participant, handoff_to, Scratchpad, web_search, read_active_tab, capture_screenshot)'
            }
            className={cx(
              'inline-flex items-center gap-1 rounded-xl border font-medium transition-colors whitespace-nowrap',
              isWide ? 'px-2.5 py-1 text-xs' : 'px-2 py-1 text-[11px]',
              room.toolsEnabled
                ? 'border-primary-blue/35 bg-primary-blue/[0.1] text-primary-blue'
                : 'border-primary-border bg-transparent text-secondary-text hover:text-primary-text',
            )}
          >
            <FiTool size={11} />
            Tools{mcpToolCount > 0 ? ` · +${mcpToolCount} MCP` : ''}
          </button>

          {room.toolsEnabled && (
            <button
              type="button"
              onClick={() => onChangeHopBudget(nextHopBudget(room.hopBudget ?? DEFAULT_HOP_BUDGET))}
              title="Click to cycle max tool hops per turn (1 → 2 → 3 → 5)"
              className="px-2 py-1 rounded-xl border border-primary-border bg-white/80 dark:bg-white/[0.05] text-[11px] font-medium text-secondary-text hover:text-primary-text tabular-nums whitespace-nowrap"
            >
              {room.hopBudget ?? DEFAULT_HOP_BUDGET} {(room.hopBudget ?? DEFAULT_HOP_BUDGET) === 1 ? 'hop' : 'hops'}
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isWide ? (
            <div
              role="group"
              aria-label="View mode"
              className="inline-flex items-center gap-0.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] p-0.5"
            >
              <button
                type="button"
                aria-pressed={room.viewMode === 'thread'}
                onClick={() => onChangeViewMode('thread')}
                className={cx(
                  'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-all',
                  room.viewMode === 'thread'
                    ? 'bg-white dark:bg-white/15 text-primary-text shadow-sm'
                    : 'text-secondary-text hover:text-primary-text',
                )}
              >
                <FiList size={12} />
                Thread
              </button>
              <button
                type="button"
                aria-pressed={room.viewMode === 'grid'}
                onClick={() => onChangeViewMode('grid')}
                className={cx(
                  'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-all',
                  room.viewMode === 'grid'
                    ? 'bg-white dark:bg-white/15 text-primary-text shadow-sm'
                    : 'text-secondary-text hover:text-primary-text',
                )}
              >
                <FiColumns size={12} />
                Grid
              </button>
            </div>
          ) : (
            onOpenFullGroupChat && (
              <button
                type="button"
                onClick={onOpenFullGroupChat}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-primary-border text-[11px] font-medium text-secondary-text hover:text-primary-text hover:bg-secondary whitespace-nowrap"
                title="Open full-size Group Chat"
              >
                <FiMaximize2 size={11} />
                Full View
              </button>
            )
          )}
        </div>
      </div>

      {/* Participant Chips */}
      <div className="flex items-center gap-1.5 flex-wrap">
        {room.participants.map((p, idx) => {
          const bot = CHATBOTS[p.botId as BotId] ?? CHATBOTS.gemini
          const isBusy = Boolean(streaming[p.id]?.generating)
          const rolePreset = getRolePreset(p.role)
          return (
            <Popover key={p.id} className="relative">
              <Popover.Button
                type="button"
                className={cx(
                  'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border bg-white dark:bg-white/[0.05] text-xs font-medium shadow-sm transition-colors hover:border-primary-blue/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-blue',
                  isBusy ? 'border-primary-blue/60' : 'border-primary-border',
                )}
              >
                {room.executionMode === 'relay' && (
                  <span className="text-[10px] font-bold text-secondary-text tabular-nums">{idx + 1}</span>
                )}
                <img src={bot.avatar} alt="" className="w-3.5 h-3.5 rounded-sm object-contain shrink-0" />
                <span className="text-primary-text truncate max-w-[120px]">@{p.handle}</span>
                {p.role !== 'none' && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-secondary text-secondary-text font-medium">
                    {rolePreset.label}
                  </span>
                )}
                {isBusy && <span className="w-1.5 h-1.5 rounded-full bg-primary-blue animate-pulse shrink-0" />}
                <FiChevronDown size={11} className="opacity-55 shrink-0" />
              </Popover.Button>

              <Transition
                as={Fragment}
                enter="transition ease-out duration-100"
                enterFrom="opacity-0 scale-95"
                enterTo="opacity-100 scale-100"
                leave="transition ease-in duration-75"
                leaveFrom="opacity-100 scale-100"
                leaveTo="opacity-0 scale-95"
              >
                <Popover.Panel className="absolute left-0 z-30 mt-1.5 w-[240px] rounded-xl border border-primary-border bg-primary-background shadow-lg p-3 flex flex-col gap-2.5 text-xs">
                  {({ close }) => (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-primary-text">Participant {idx + 1}</span>
                        <button
                          type="button"
                          onClick={() => {
                            onInsertMention(p.handle)
                            close()
                          }}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-primary-blue/10 text-primary-blue font-medium hover:bg-primary-blue/20"
                        >
                          <FiAtSign size={10} />
                          Mention
                        </button>
                      </div>

                      <div className="flex flex-col gap-1">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-secondary-text">
                          Model (duplicates allowed)
                        </span>
                        <select
                          aria-label={`Model for participant ${idx + 1}`}
                          value={p.botId}
                          disabled={isBusy}
                          onChange={(e) => onUpdateParticipant(p.id, { botId: e.target.value })}
                          className="rounded-lg border border-primary-border bg-white dark:bg-white/[0.06] px-2 py-1.5 text-xs text-primary-text focus:outline-none focus:border-primary-blue"
                        >
                          {enabledBots.map(({ botId, bot: b }) => (
                            <option key={botId} value={botId}>
                              {b.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex flex-col gap-1">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-secondary-text">
                          Specialist role
                        </span>
                        <select
                          aria-label={`Role for participant ${idx + 1}`}
                          value={p.role}
                          onChange={(e) =>
                            onUpdateParticipant(p.id, { role: e.target.value as GroupRolePresetId })
                          }
                          className="rounded-lg border border-primary-border bg-white dark:bg-white/[0.06] px-2 py-1.5 text-xs text-primary-text focus:outline-none focus:border-primary-blue"
                        >
                          {GROUP_ROLE_PRESETS.map((preset) => (
                            <option key={preset.id} value={preset.id}>
                              {preset.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex flex-col gap-1">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-secondary-text">
                          Custom instruction (optional)
                        </span>
                        <textarea
                          rows={2}
                          placeholder={rolePreset.instruction || 'e.g. Answer in bullet points with code'}
                          value={p.customRole ?? ''}
                          onChange={(e) => onUpdateParticipant(p.id, { customRole: e.target.value })}
                          className="rounded-lg border border-primary-border bg-white dark:bg-white/[0.06] px-2 py-1.5 text-xs text-primary-text placeholder:text-secondary-text/70 focus:outline-none focus:border-primary-blue resize-none"
                        />
                      </div>
                    </>
                  )}
                </Popover.Panel>
              </Transition>
            </Popover>
          )
        })}
      </div>
    </div>
  )
}

export default GroupChatHeader
