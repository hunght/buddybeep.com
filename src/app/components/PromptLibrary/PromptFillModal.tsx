import { FC, useEffect, useMemo, useState } from 'react'
import { FiCheck, FiCopy, FiPlay, FiX, FiZap } from 'react-icons/fi'
import { BotId } from '~app/bots'
import { useEnabledBots } from '~app/hooks/use-enabled-bots'
import { BattleModeId } from '~utils/battle-engine'
import {
  extractPromptVariables,
  fillPromptVariables,
  formatVariableLabel,
} from '~utils/prompt-catalog'

interface PromptFillModalProps {
  open: boolean
  title: string
  template: string
  recommendedMode?: BattleModeId
  initialBotId?: BotId
  onClose: () => void
  onSendToChat: (botId: BotId, filledPrompt: string) => void
  onBattle?: (filledPrompt: string, mode?: BattleModeId) => void
}

const PromptFillModal: FC<PromptFillModalProps> = ({
  open,
  title,
  template,
  recommendedMode,
  initialBotId,
  onClose,
  onSendToChat,
  onBattle,
}) => {
  const enabledBots = useEnabledBots()
  const variables = useMemo(() => extractPromptVariables(template), [template])
  const [values, setValues] = useState<Record<string, string>>({})
  const [botId, setBotId] = useState<BotId>(initialBotId ?? enabledBots[0]?.botId ?? 'gemini')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!open) return
    setValues({})
    setCopied(false)
    if (initialBotId && enabledBots.some((b) => b.botId === initialBotId)) {
      setBotId(initialBotId)
    } else if (enabledBots.length && !enabledBots.some((b) => b.botId === botId)) {
      setBotId(enabledBots[0].botId)
    }
  }, [botId, enabledBots, initialBotId, open, template])

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 1400)
    return () => window.clearTimeout(timer)
  }, [copied])

  if (!open) return null

  const filled = fillPromptVariables(template, values)
  const selectedBot = enabledBots.find((b) => b.botId === botId)?.bot
  const battleLabel =
    recommendedMode === 'image'
      ? 'Battle in Image Arena'
      : recommendedMode === 'debate'
        ? 'Battle in Debate Ring'
        : recommendedMode === 'judge'
          ? 'Battle with AI Judge'
          : 'Battle 2 Models'

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(filled)
      setCopied(true)
    } catch {
      // Ignore clipboard failures
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Fill variables for ${title}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] rounded-2xl border border-primary-border bg-primary-background text-primary-text shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="px-5 py-3.5 border-b border-primary-border flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold truncate">{title}</h2>
            <p className="text-[11px] text-secondary-text">
              {variables.length
                ? `Fill ${variables.length} ${variables.length === 1 ? 'input' : 'inputs'} or send as-is`
                : 'Preview and launch this prompt'}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close prompt modal"
            onClick={onClose}
            className="p-1.5 rounded-lg text-secondary-text hover:text-primary-text hover:bg-secondary"
          >
            <FiX size={16} />
          </button>
        </header>

        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 flex flex-col gap-4">
          {variables.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {variables.map((name, idx) => (
                <label key={name} className="flex flex-col gap-1">
                  <span className="text-xs font-medium text-primary-text">
                    {formatVariableLabel(name)}
                  </span>
                  <input
                    type="text"
                    autoFocus={idx === 0}
                    value={values[name] ?? ''}
                    placeholder={`Enter ${formatVariableLabel(name).toLowerCase()}…`}
                    onChange={(e) =>
                      setValues((prev) => ({ ...prev, [name]: e.target.value }))
                    }
                    className="w-full rounded-xl border border-primary-border bg-white/90 dark:bg-white/[0.05] px-3 py-2 text-xs text-primary-text placeholder:text-secondary-text/70 focus:outline-none focus:border-primary-blue focus:ring-2 focus:ring-primary-blue/15"
                  />
                </label>
              ))}
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-secondary-text">
                Live Preview
              </span>
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium text-secondary-text hover:text-primary-text hover:bg-secondary"
              >
                {copied ? <FiCheck size={11} className="text-emerald-600" /> : <FiCopy size={11} />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <pre className="whitespace-pre-wrap break-words font-sans text-xs leading-relaxed rounded-xl border border-primary-border bg-black/[0.025] dark:bg-white/[0.04] p-3.5 text-primary-text max-h-[240px] overflow-y-auto">
              {filled}
            </pre>
          </div>
        </div>

        <footer className="px-5 py-3.5 border-t border-primary-border flex items-center justify-between gap-2 flex-wrap bg-white/50 dark:bg-black/20">
          <label className="inline-flex items-center gap-2 text-xs text-secondary-text">
            <span>Model:</span>
            <select
              aria-label="Target model"
              value={botId}
              onChange={(e) => setBotId(e.target.value as BotId)}
              className="rounded-lg border border-primary-border bg-white dark:bg-[#232329] px-2.5 py-1.5 text-xs font-medium text-primary-text focus:outline-none focus:border-primary-blue"
            >
              {enabledBots.map(({ botId: id, bot }) => (
                <option key={id} value={id}>
                  {bot.name}
                </option>
              ))}
            </select>
          </label>

          <div className="flex items-center gap-2 flex-wrap">
            {onBattle && (
              <button
                type="button"
                onClick={() => {
                  onBattle(filled, recommendedMode)
                  onClose()
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-primary-blue/30 bg-primary-blue/10 text-primary-blue hover:bg-primary-blue/15 text-xs font-semibold transition-colors"
              >
                <FiZap size={12} />
                {battleLabel}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onSendToChat(botId, filled)
                onClose()
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-primary-blue text-white hover:opacity-90 text-xs font-semibold transition-opacity"
            >
              <FiPlay size={12} />
              Send to {selectedBot?.name ?? 'Chat'}
            </button>
          </div>
        </footer>
      </div>
    </div>
  )
}

export default PromptFillModal
