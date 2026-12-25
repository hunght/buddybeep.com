import { FC, useState } from 'react'
import { FiX } from 'react-icons/fi'
import { useEnabledBots } from '~app/hooks/use-enabled-bots'
import {
  BOT_AVATAR_COLORS,
  BOT_AVATAR_SHAPES,
  BotAvatarColor,
  BotAvatarShape,
} from '~utils/bot-hub-engine'
import { cx } from '~/utils'
import BotMascotAvatar from './BotMascotAvatar'

interface CreateBotModalProps {
  open: boolean
  onClose: () => void
  onCreate: (input: {
    name: string
    modelBotId: string
    color: BotAvatarColor
    shape: BotAvatarShape
    about: string
    pinned: boolean
  }) => void
}

const CreateBotModal: FC<CreateBotModalProps> = ({ open, onClose, onCreate }) => {
  const enabledBots = useEnabledBots()
  const [name, setName] = useState('')
  const [modelBotId, setModelBotId] = useState<string>(enabledBots[0]?.botId ?? 'gemini')
  const [color, setColor] = useState<BotAvatarColor>('rose')
  const [shape, setShape] = useState<BotAvatarShape>('circle')
  const [about, setAbout] = useState('')
  const [pinned, setPinned] = useState(false)

  if (!open) return null

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    onCreate({ name: name.trim(), modelBotId, color, shape, about: about.trim(), pinned })
    setName('')
    setAbout('')
    setPinned(false)
    onClose()
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Create new bot"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#1c1c1f] shadow-2xl p-5 flex flex-col gap-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-primary-text">Create Specialist Bot</h2>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="p-1 rounded-lg text-secondary-text hover:text-primary-text"
          >
            <FiX size={16} />
          </button>
        </div>

        <div className="flex items-center gap-3">
          <BotMascotAvatar color={color} shape={shape} size="xl" />
          <div className="flex-1 flex flex-col gap-2">
            <input
              type="text"
              autoFocus
              aria-label="Bot name"
              placeholder="e.g. Security Auditor"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="rounded-xl border border-primary-border bg-transparent px-3 py-2 text-xs text-primary-text focus:outline-none focus:border-primary-blue"
            />
            <select
              aria-label="Bot model"
              value={modelBotId}
              onChange={(e) => setModelBotId(e.target.value)}
              className="rounded-xl border border-primary-border bg-white dark:bg-[#26262b] px-3 py-1.5 text-xs text-primary-text focus:outline-none"
            >
              {enabledBots.map(({ botId, bot }) => (
                <option key={botId} value={botId}>
                  {bot.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-medium text-secondary-text">Color</span>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(BOT_AVATAR_COLORS) as BotAvatarColor[]).map((c) => (
              <button
                key={c}
                type="button"
                aria-label={BOT_AVATAR_COLORS[c].label}
                onClick={() => setColor(c)}
                className={cx(
                  'w-6 h-6 rounded-full border-2 transition-transform',
                  color === c ? 'border-primary-blue scale-110' : 'border-transparent',
                )}
                style={{ backgroundColor: BOT_AVATAR_COLORS[c].fill }}
              />
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-medium text-secondary-text">Shape</span>
          <div className="flex items-center gap-2">
            {BOT_AVATAR_SHAPES.map((s) => (
              <button
                key={s}
                type="button"
                aria-label={s}
                onClick={() => setShape(s)}
                className={cx(
                  'p-1.5 rounded-xl border transition-colors',
                  shape === s ? 'border-primary-blue bg-primary-blue/10' : 'border-primary-border',
                )}
              >
                <BotMascotAvatar color={color} shape={s} size="sm" />
              </button>
            ))}
          </div>
        </div>

        <textarea
          rows={3}
          aria-label="Bot instructions"
          placeholder="About this bot (role, expertise, tone, output format)…"
          value={about}
          onChange={(e) => setAbout(e.target.value)}
          className="rounded-xl border border-primary-border bg-transparent px-3 py-2 text-xs text-primary-text focus:outline-none focus:border-primary-blue resize-none"
        />

        <div className="flex items-center justify-between">
          <label className="inline-flex items-center gap-1.5 text-xs text-secondary-text cursor-pointer">
            <input
              type="checkbox"
              checked={pinned}
              onChange={(e) => setPinned(e.target.checked)}
              className="rounded border-primary-border text-primary-blue"
            />
            Pin to top grid
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-xl text-xs text-secondary-text hover:bg-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!name.trim()}
              className="px-4 py-1.5 rounded-xl bg-primary-blue text-white text-xs font-semibold hover:opacity-90 disabled:opacity-40"
            >
              Create Bot
            </button>
          </div>
        </div>
      </form>
    </div>
  )
}

export default CreateBotModal
