import { FC, useMemo, useState } from 'react'
import { FiMessageSquare, FiPlus, FiSearch, FiTrash2, FiUsers, FiX } from 'react-icons/fi'
import { BotId } from '~app/bots'
import { CHATBOTS } from '~app/consts'
import { filterGroupRooms, GROUP_ROOM_TEMPLATES, GroupRoom, GroupRoomTemplate } from '~utils/group-chat-engine'
import { cx } from '~/utils'

interface GroupRoomsDrawerProps {
  open: boolean
  rooms: GroupRoom[]
  activeRoomId: string
  onSelectRoom: (roomId: string) => void
  onCreateTemplate: (templateId: GroupRoomTemplate['id']) => void
  onDeleteRoom: (roomId: string) => void
  onClose: () => void
}

const GroupRoomsDrawer: FC<GroupRoomsDrawerProps> = ({
  open,
  rooms,
  activeRoomId,
  onSelectRoom,
  onCreateTemplate,
  onDeleteRoom,
  onClose,
}) => {
  const [query, setQuery] = useState('')
  const filtered = useMemo(() => filterGroupRooms(rooms, query), [query, rooms])

  if (!open) return null

  return (
    <aside
      aria-label="Saved Rooms"
      className="w-[300px] shrink-0 h-full border-l border-primary-border bg-[#f7f7f3] dark:bg-[#19191d] flex flex-col overflow-hidden"
    >
      <div className="px-3.5 py-3 border-b border-primary-border flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FiUsers size={15} className="text-primary-blue" />
          <span className="text-sm font-semibold text-primary-text">Saved Rooms</span>
        </div>
        <button
          type="button"
          aria-label="Close Rooms"
          onClick={onClose}
          className="p-1 rounded-lg text-secondary-text hover:text-primary-text hover:bg-secondary"
        >
          <FiX size={15} />
        </button>
      </div>

      {/* Quick Create Templates */}
      <div className="px-3 pt-2.5 pb-2 border-b border-primary-border flex flex-col gap-2">
        <div className="grid grid-cols-2 gap-1">
          {GROUP_ROOM_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => onCreateTemplate(tpl.id)}
              className="inline-flex items-center justify-center gap-1 px-1.5 py-1.5 rounded-lg border border-primary-border bg-white/85 dark:bg-white/[0.05] text-[10px] font-semibold text-primary-text hover:border-primary-blue/50 truncate"
              title={tpl.tagline}
            >
              <FiPlus size={10} className="shrink-0" />
              <span className="truncate">{tpl.toolsEnabled ? 'Agent Squad' : `${tpl.count} Bots`}</span>
            </button>
          ))}
        </div>

        {rooms.length > 0 && (
          <div className="relative">
            <FiSearch
              size={12}
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-secondary-text"
            />
            <input
              type="search"
              aria-label="Search rooms"
              placeholder="Search rooms…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full rounded-lg border border-primary-border bg-white/90 dark:bg-white/[0.05] pl-7 pr-7 py-1 text-xs text-primary-text placeholder:text-secondary-text/75 focus:outline-none focus:border-primary-blue"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear room search"
                onClick={() => setQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-secondary-text hover:text-primary-text"
              >
                <FiX size={11} />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Room List */}
      <div className="flex-1 min-h-0 overflow-y-auto px-3 py-2 flex flex-col gap-2">
        {filtered.length === 0 ? (
          <div className="text-center py-8 text-xs text-secondary-text">
            {rooms.length
              ? 'No matching rooms found.'
              : 'Send a message to automatically save your first Group Chat room.'}
          </div>
        ) : (
          filtered.map((room) => {
            const isActive = room.id === activeRoomId
            return (
              <div
                key={room.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectRoom(room.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    onSelectRoom(room.id)
                  }
                }}
                className={cx(
                  'group rounded-xl border px-3 py-2.5 flex flex-col gap-1.5 cursor-pointer transition-colors',
                  isActive
                    ? 'border-primary-blue bg-primary-blue/[0.08]'
                    : 'border-primary-border bg-white/85 dark:bg-white/[0.04] hover:border-primary-blue/50',
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-primary-text truncate">{room.title}</p>
                  <button
                    type="button"
                    aria-label="Delete room"
                    title="Delete room"
                    onClick={(e) => {
                      e.stopPropagation()
                      onDeleteRoom(room.id)
                    }}
                    className="p-0.5 rounded text-secondary-text hover:text-rose-600 hover:bg-rose-500/10 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity shrink-0"
                  >
                    <FiTrash2 size={11} />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center -space-x-1">
                    {room.participants.map((p) => {
                      const bot = CHATBOTS[p.botId as BotId] ?? CHATBOTS.gemini
                      return (
                        <img
                          key={p.id}
                          src={bot.avatar}
                          alt={bot.name}
                          title={`@${p.handle}`}
                          className="w-4 h-4 rounded-full object-contain bg-white dark:bg-[#222] border border-primary-border p-0.5"
                        />
                      )
                    })}
                  </div>
                  <div className="flex items-center gap-2 text-[10px] text-secondary-text tabular-nums">
                    <span className="inline-flex items-center gap-0.5">
                      <FiMessageSquare size={9} />
                      {room.messages.length}
                    </span>
                    <span className="uppercase">{room.executionMode}</span>
                  </div>
                </div>
              </div>
            )
          })
        )}
      </div>

      <div className="px-3 py-2 border-t border-primary-border text-[11px] text-secondary-text">
        Saved locally in full
      </div>
    </aside>
  )
}

export default GroupRoomsDrawer
