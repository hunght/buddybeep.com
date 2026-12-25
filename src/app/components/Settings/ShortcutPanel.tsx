import { useEffect, useState } from 'react'
import Browser from 'webextension-polyfill'
import Button from '~app/components/Button'
import KDB from '~app/components/Settings/KDB'

function ShortcutPanel() {
  const [shortcuts, setShortcuts] = useState<string[]>([])

  useEffect(() => {
    Browser.commands?.getAll().then((commands) => {
      for (const c of commands) {
        if ((c.name === 'open-side-panel' || c.name === 'open-app') && c.shortcut) {
          setShortcuts([c.shortcut])
          break
        }
      }
    }).catch(() => {})
  }, [])

  return (
    <div className="flex flex-col gap-2">
      <p className="font-semibold text-sm text-primary-text">Toggle Side Panel shortcut</p>
      <div className="flex flex-row gap-2 items-center flex-wrap">
        {shortcuts.length > 0 ? (
          shortcuts.map((s) => <KDB key={s} text={s} />)
        ) : (
          <>
            <KDB text="Alt+B" />
            <span className="text-xs text-secondary-text">macOS: ⌘⇧Y</span>
          </>
        )}
        <Button
          text="Change shortcut"
          size="small"
          onClick={() => Browser.tabs.create({ url: 'chrome://extensions/shortcuts' })}
        />
      </div>
      <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-secondary-text">
        <span><code>/</code> — Inline slash prompts</span>
        <span><code>@</code> — Attach active tab context</span>
        <span><code>⌘/Ctrl + K</code> — Command palette</span>
        <span><code>⌘/Ctrl + ⇧ + O</code> — New chat</span>
        <span><code>⌘/Ctrl + ⇧ + H</code> — Continue in next model</span>
      </div>
    </div>
  )
}

export default ShortcutPanel
