import { FC, useState } from 'react'
import { FiBookOpen, FiChevronDown, FiChevronRight, FiPlus, FiTrash2 } from 'react-icons/fi'
import { RoomNote } from '~utils/group-tools'

interface GroupScratchpadBarProps {
  notes: RoomNote[]
  onAddNote: (title: string, content: string) => void
  onDeleteNote: (noteId: string) => void
}

const GroupScratchpadBar: FC<GroupScratchpadBarProps> = ({ notes, onAddNote, onDeleteNote }) => {
  const [open, setOpen] = useState(false)
  const [adding, setAdding] = useState(false)
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !content.trim()) return
    onAddNote(title.trim(), content.trim())
    setTitle('')
    setContent('')
    setAdding(false)
    setOpen(true)
  }

  return (
    <div className="rounded-xl border border-primary-border bg-white/75 dark:bg-white/[0.03] px-3 py-1.5 shrink-0">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-primary-text min-w-0"
        >
          {open ? <FiChevronDown size={13} className="text-secondary-text" /> : <FiChevronRight size={13} className="text-secondary-text" />}
          <FiBookOpen size={12} className="text-primary-blue shrink-0" />
          <span className="truncate">Room Scratchpad</span>
          <span className="px-1.5 py-0.5 rounded-full bg-secondary text-[10px] font-semibold text-secondary-text tabular-nums">
            {notes.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setOpen(true)
            setAdding((prev) => !prev)
          }}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium text-secondary-text hover:text-primary-text hover:bg-secondary shrink-0"
        >
          <FiPlus size={11} />
          Add note
        </button>
      </div>

      {open && (
        <div className="mt-2 pt-2 border-t border-black/5 dark:border-white/5 flex flex-col gap-2 max-h-[180px] overflow-y-auto">
          {adding && (
            <form onSubmit={handleSave} className="flex flex-col gap-1.5 p-2 rounded-lg border border-primary-border bg-black/[0.02] dark:bg-white/[0.03]">
              <input
                type="text"
                placeholder="Note title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="rounded-md border border-primary-border bg-white dark:bg-white/[0.06] px-2 py-1 text-xs text-primary-text focus:outline-none focus:border-primary-blue"
              />
              <textarea
                rows={2}
                placeholder="Shared context or artifact visible to all bots…"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className="rounded-md border border-primary-border bg-white dark:bg-white/[0.06] px-2 py-1 text-xs text-primary-text focus:outline-none focus:border-primary-blue resize-none"
              />
              <div className="flex justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setAdding(false)}
                  className="px-2 py-0.5 rounded-md text-[11px] text-secondary-text hover:bg-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-2.5 py-0.5 rounded-md bg-primary-blue text-white text-[11px] font-medium"
                >
                  Save note
                </button>
              </div>
            </form>
          )}

          {notes.length === 0 ? (
            <p className="text-[11px] text-secondary-text py-1">
              No shared notes yet. Bots can call <code className="font-mono">write_note</code> / <code className="font-mono">read_notes</code> here.
            </p>
          ) : (
            notes.map((note) => (
              <div
                key={note.id}
                className="group rounded-lg border border-black/5 dark:border-white/10 bg-black/[0.015] dark:bg-white/[0.02] px-2.5 py-1.5 flex items-start justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px]">
                    <span className="font-semibold text-primary-text truncate">{note.title}</span>
                    <span className="text-[10px] text-secondary-text shrink-0">@{note.authorHandle}</span>
                  </div>
                  <p className="text-[11px] text-secondary-text whitespace-pre-wrap break-words mt-0.5">
                    {note.content}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={`Delete note ${note.title}`}
                  onClick={() => onDeleteNote(note.id)}
                  className="p-1 rounded text-secondary-text hover:text-rose-600 hover:bg-rose-500/10 opacity-0 group-hover:opacity-100 focus:opacity-100 shrink-0"
                >
                  <FiTrash2 size={11} />
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}

export default GroupScratchpadBar
