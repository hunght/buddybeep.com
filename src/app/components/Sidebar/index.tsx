import { Link, useNavigate } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import {
  FiActivity,
  FiBookOpen,
  FiCpu,
  FiMessageSquare,
  FiSearch,
  FiSettings,
  FiSidebar,
  FiUsers,
  FiZap,
} from 'react-icons/fi'
import logo from '~/assets/logo-64.png'
import CommandPalette, { CommandItem } from '~app/components/CommandPalette'
import { useEnabledBots } from '~app/hooks/use-enabled-bots'

function Sidebar() {
  const enabledBots = useEnabledBots()
  const navigate = useNavigate()
  const [showPalette, setShowPalette] = useState(false)

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setShowPalette((prev) => !prev)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const paletteCommands: CommandItem[] = useMemo(
    () => [
      ...enabledBots.map(({ botId, bot }) => ({
        id: `bot-${botId}`,
        group: 'Model',
        label: bot.name,
        onSelect: () => navigate({ to: '/chat/$botId', params: { botId } }),
      })),
      { id: 'battle', group: 'View', label: 'AI Battle Arena', onSelect: () => navigate({ to: '/battle' }) },
      { id: 'bots', group: 'View', label: 'Bots Hub', onSelect: () => navigate({ to: '/bots' }) },
      { id: 'group', group: 'View', label: 'Group Chat (2–4 bots)', onSelect: () => navigate({ to: '/group' }) },
      { id: 'prompts', group: 'View', label: 'Prompt Library', onSelect: () => navigate({ to: '/prompts' }) },
      { id: 'settings', group: 'View', label: 'Settings', onSelect: () => navigate({ to: '/setting' }) },
      { id: 'diagnostics', group: 'View', label: 'Live Diagnostics', onSelect: () => navigate({ to: '/diagnostics' }) },
    ],
    [enabledBots, navigate],
  )

  const navClass =
    'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium text-secondary-text hover:text-primary-text hover:bg-black/5 dark:hover:bg-white/5 transition-colors'
  const activeClass = 'bg-white dark:bg-white/10 text-primary-text shadow-sm'

  return (
    <aside className="w-[228px] h-screen flex flex-col px-3 py-4 border-r border-black/5 dark:border-white/10 bg-[#efefe9] dark:bg-[#19191d]">
      <div className="flex items-center justify-between gap-2 px-1 mb-3">
        <button
          type="button"
          className="flex items-center gap-2 text-left"
          onClick={() => chrome.runtime.sendMessage({ action: 'openSidePanelOnly' })}
          title="Collapse to Side Panel"
        >
          <img src={logo} alt="" className="w-6 h-6 rounded-md" />
          <span className="font-semibold text-sm text-primary-text tracking-tight">BuddyBeep</span>
        </button>
        <button
          type="button"
          aria-label="Open Side Panel"
          title="Switch to Side Panel"
          onClick={() => chrome.runtime.sendMessage({ action: 'openSidePanelOnly' })}
          className="p-1.5 rounded-lg text-secondary-text hover:text-primary-text hover:bg-black/5 dark:hover:bg-white/5"
        >
          <FiSidebar size={15} />
        </button>
      </div>

      <button
        type="button"
        onClick={() => setShowPalette(true)}
        className="mb-3 flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-black/10 dark:border-white/10 bg-white/70 dark:bg-white/[0.04] text-xs text-secondary-text hover:text-primary-text"
      >
        <span className="inline-flex items-center gap-1.5">
          <FiSearch size={12} />
          Quick jump
        </span>
        <kbd className="text-[10px] opacity-70">⌘K</kbd>
      </button>

      {/* Primary rail with AI Battle Arena hero */}
      <nav aria-label="Primary navigation" className="flex flex-col gap-0.5 flex-1 min-h-0 overflow-y-auto">
        <Link
          to="/battle"
          className="mb-1.5 flex items-center justify-between gap-2 rounded-xl px-2.5 py-2.5 text-sm font-semibold border transition-colors"
          inactiveProps={{
            className: 'border-primary-blue/25 bg-primary-blue/[0.08] text-primary-blue hover:bg-primary-blue/[0.14]',
          }}
          activeProps={{
            className: 'border-primary-blue bg-primary-blue text-white shadow-sm',
          }}
        >
          <span className="inline-flex items-center gap-2 min-w-0">
            <FiZap size={15} className="shrink-0" />
            <span className="truncate">AI Battle Arena</span>
          </span>
          <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-black/10 shrink-0">
            Play
          </span>
        </Link>

        <Link
          to="/bots"
          className="mb-0.5 flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-sm font-medium text-secondary-text hover:text-primary-text hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
          activeProps={{ className: activeClass }}
        >
          <span className="inline-flex items-center gap-2.5 min-w-0">
            <FiCpu size={15} className="shrink-0" />
            <span className="truncate">Bots</span>
          </span>
          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-black/[0.06] dark:bg-white/10 text-secondary-text shrink-0">
            Hub
          </span>
        </Link>

        <Link
          to="/group"
          className="mb-3 flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-sm font-medium text-secondary-text hover:text-primary-text hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
          activeProps={{ className: activeClass }}
        >
          <span className="inline-flex items-center gap-2.5 min-w-0">
            <FiUsers size={15} className="shrink-0" />
            <span className="truncate">Group Chat</span>
          </span>
          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-black/[0.06] dark:bg-white/10 text-secondary-text tabular-nums shrink-0">
            2–4
          </span>
        </Link>

        <div className="px-2.5 pt-1 pb-1 text-[10px] font-semibold uppercase tracking-wider text-secondary-text flex items-center gap-1.5">
          <FiMessageSquare size={11} />
          Chat
        </div>
        <div className="flex flex-col gap-0.5 mb-3">
          {enabledBots.map(({ botId, bot }) => (
            <Link
              key={botId}
              to="/chat/$botId"
              params={{ botId }}
              className={navClass}
              activeProps={{ className: activeClass }}
            >
              <img src={bot.avatar} alt="" className="w-4 h-4 rounded-sm object-contain shrink-0" />
              <span className="truncate">{bot.name}</span>
            </Link>
          ))}
        </div>

        <Link to="/prompts" className={navClass} activeProps={{ className: activeClass }}>
          <FiBookOpen size={15} className="shrink-0" />
          Prompt Library
        </Link>

        <div className="mt-auto pt-3 border-t border-black/5 dark:border-white/10 flex flex-col gap-0.5">
          <Link to="/setting" className={navClass} activeProps={{ className: activeClass }}>
            <FiSettings size={15} className="shrink-0" />
            Settings
          </Link>
          <Link to="/diagnostics" className={navClass} activeProps={{ className: activeClass }}>
            <FiActivity size={15} className="shrink-0" />
            Diagnostics
          </Link>
        </div>
      </nav>

      <CommandPalette open={showPalette} onClose={() => setShowPalette(false)} commands={paletteCommands} />
    </aside>
  )
}

export default Sidebar
