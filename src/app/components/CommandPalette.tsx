import { FC, useEffect, useMemo, useRef, useState } from 'react'
import { FiSearch } from 'react-icons/fi'
import { cx } from '~/utils'

export interface CommandItem {
  id: string
  group: string
  label: string
  hint?: string
  onSelect: () => void
}

interface Props {
  open: boolean
  onClose: () => void
  commands: CommandItem[]
}

const CommandPalette: FC<Props> = ({ open, onClose, commands }) => {
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return commands
    return commands.filter(
      (item) => item.label.toLowerCase().includes(q) || item.group.toLowerCase().includes(q),
    )
  }, [commands, query])

  useEffect(() => {
    if (!open) return
    setQuery('')
    setActiveIndex(0)
    const timer = setTimeout(() => inputRef.current?.focus(), 20)
    return () => clearTimeout(timer)
  }, [open])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 bg-black/35 flex items-start justify-center pt-[12vh] px-3"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <div
        className="w-full max-w-md rounded-2xl border border-primary-border bg-primary-background shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 px-3.5 py-2.5 border-b border-primary-border">
          <FiSearch size={15} className="text-secondary-text shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setActiveIndex(0)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault()
                onClose()
              } else if (e.key === 'ArrowDown' && filtered.length) {
                e.preventDefault()
                setActiveIndex((i) => (i + 1) % filtered.length)
              } else if (e.key === 'ArrowUp' && filtered.length) {
                e.preventDefault()
                setActiveIndex((i) => (i - 1 + filtered.length) % filtered.length)
              } else if (e.key === 'Enter' && filtered[activeIndex]) {
                e.preventDefault()
                filtered[activeIndex].onSelect()
                onClose()
              }
            }}
            placeholder="Switch model, run action, or open view…"
            className="w-full bg-transparent text-sm text-primary-text outline-none"
          />
          <kbd className="text-[10px] px-1.5 py-0.5 rounded bg-secondary text-secondary-text shrink-0">ESC</kbd>
        </div>
        <div className="max-h-[300px] overflow-y-auto py-1.5">
          {filtered.length ? (
            filtered.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  item.onSelect()
                  onClose()
                }}
                className={cx(
                  'w-full px-3.5 py-2 text-left flex items-center justify-between gap-2 text-sm',
                  idx === activeIndex ? 'bg-secondary text-primary-text' : 'text-primary-text hover:bg-secondary/60',
                )}
              >
                <span className="min-w-0 truncate">
                  <span className="text-[10px] uppercase tracking-wide text-secondary-text mr-2">{item.group}</span>
                  <span>{item.label}</span>
                </span>
                {item.hint && <span className="text-[11px] text-secondary-text shrink-0">{item.hint}</span>}
              </button>
            ))
          ) : (
            <p className="px-3.5 py-4 text-xs text-secondary-text text-center">No matching commands</p>
          )}
        </div>
      </div>
    </div>
  )
}

export default CommandPalette
