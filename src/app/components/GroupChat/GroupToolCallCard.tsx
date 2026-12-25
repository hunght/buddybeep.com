import { FC, useState } from 'react'
import {
  FiBookOpen,
  FiCamera,
  FiCheck,
  FiChevronDown,
  FiChevronRight,
  FiFileText,
  FiGlobe,
  FiMessageSquare,
  FiSend,
  FiShield,
  FiTool,
  FiX,
} from 'react-icons/fi'
import { summarizeToolArgs, ToolCallRecord } from '~utils/group-tools'
import { cx } from '~/utils'

interface GroupToolCallCardProps {
  call: ToolCallRecord
  onApprove?: (callId: string, trustForSession?: boolean) => void
  onDeny?: (callId: string) => void
}

const TOOL_ICONS: Record<string, FC<{ size?: number; className?: string }>> = {
  ask_participant: FiMessageSquare,
  handoff_to: FiSend,
  write_note: FiBookOpen,
  read_notes: FiBookOpen,
  web_search: FiGlobe,
  read_active_tab: FiFileText,
  capture_screenshot: FiCamera,
}

const STATUS_META: Record<ToolCallRecord['status'], { label: string; className: string }> = {
  pending_approval: {
    label: 'Approval needed',
    className: 'bg-amber-500/15 text-amber-800 dark:text-amber-200 border-amber-500/30',
  },
  running: {
    label: 'Running…',
    className: 'bg-primary-blue/10 text-primary-blue border-primary-blue/25',
  },
  completed: {
    label: 'Done',
    className: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
  },
  denied: {
    label: 'Skipped',
    className: 'bg-black/[0.06] dark:bg-white/10 text-secondary-text border-primary-border',
  },
  error: {
    label: 'Error',
    className: 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/25',
  },
}

const GroupToolCallCard: FC<GroupToolCallCardProps> = ({ call, onApprove, onDeny }) => {
  const [expanded, setExpanded] = useState(false)
  const Icon = TOOL_ICONS[call.tool] ?? FiTool
  const status = STATUS_META[call.status]
  const summary = summarizeToolArgs(call.tool, call.args)
  const hasDetails = Boolean(call.result || call.error)

  return (
    <div className="rounded-xl border border-primary-border bg-black/[0.02] dark:bg-white/[0.03] px-3 py-2 flex flex-col gap-1.5 text-xs">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 min-w-0">
          <Icon size={12} className="text-primary-blue shrink-0" />
          <span className="font-mono font-semibold text-[11px] text-primary-text truncate">
            {call.tool}
          </span>
          {summary && (
            <span className="text-[11px] text-secondary-text truncate max-w-[260px]">
              {summary}
            </span>
          )}
        </div>

        <span
          className={cx(
            'inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-semibold shrink-0',
            status.className,
          )}
        >
          {call.status === 'running' && <span className="w-1.5 h-1.5 rounded-full bg-primary-blue animate-pulse" />}
          {status.label}
        </span>
      </div>

      {call.status === 'pending_approval' && onApprove && onDeny && (
        <div className="flex items-center justify-between gap-2 flex-wrap pt-1 border-t border-black/5 dark:border-white/5">
          <span className="inline-flex items-center gap-1 text-[10px] text-secondary-text">
            <FiShield size={10} />
            External tool requires approval
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onApprove(call.id, false)}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-primary-blue text-white text-[11px] font-medium hover:opacity-90"
            >
              <FiCheck size={11} />
              Approve
            </button>
            <button
              type="button"
              onClick={() => onApprove(call.id, true)}
              className="px-2 py-0.5 rounded-lg border border-primary-border bg-white/80 dark:bg-white/10 text-primary-text text-[11px] font-medium hover:bg-secondary"
            >
              Trust in room
            </button>
            <button
              type="button"
              onClick={() => onDeny(call.id)}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border border-primary-border text-secondary-text text-[11px] font-medium hover:text-primary-text hover:bg-secondary"
            >
              <FiX size={11} />
              Skip
            </button>
          </div>
        </div>
      )}

      {hasDetails && (
        <div>
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1 text-[10px] font-medium text-secondary-text hover:text-primary-text"
          >
            {expanded ? <FiChevronDown size={11} /> : <FiChevronRight size={11} />}
            {call.error ? 'Details' : 'Result'}
          </button>
          {expanded && (
            <pre
              className={cx(
                'mt-1 p-2 rounded-lg text-[11px] leading-relaxed whitespace-pre-wrap break-words max-h-[160px] overflow-y-auto border',
                call.error
                  ? 'border-rose-500/20 bg-rose-500/[0.06] text-rose-800 dark:text-rose-200'
                  : 'border-primary-border bg-white/80 dark:bg-black/25 text-primary-text',
              )}
            >
              {call.error || call.result}
            </pre>
          )}
        </div>
      )}
    </div>
  )
}

export default GroupToolCallCard
