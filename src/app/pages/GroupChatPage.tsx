import { useNavigate } from '@tanstack/react-router'
import { useSetAtom } from 'jotai'
import { useState } from 'react'
import { FiDownload, FiPlusSquare, FiSidebar, FiUsers } from 'react-icons/fi'
import { BotId } from '~app/bots'
import GroupChatPanel from '~app/components/GroupChat/GroupChatPanel'
import GroupRoomsDrawer from '~app/components/GroupChat/GroupRoomsDrawer'
import { useGroupChat } from '~app/hooks/use-group-chat'
import { pendingHandoffAtom } from '~app/state/handoffAtom'
import { buildGroupExportFilename, formatGroupRoomAsMarkdown } from '~utils/group-chat-engine'
import { cx } from '~/utils'

function downloadMarkdown(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export default function GroupChatPage() {
  const navigate = useNavigate()
  const setPendingHandoff = useSetAtom(pendingHandoffAtom)
  const groupChat = useGroupChat()
  const [drawerOpen, setDrawerOpen] = useState(false)

  const { activeRoom, store, botNames } = groupChat

  return (
    <div className="flex flex-col overflow-hidden bg-primary-background dark:text-primary-text rounded-2xl h-full border border-black/5 dark:border-white/5 shadow-sm">
      <header className="px-4 py-2.5 border-b border-primary-border flex items-center justify-between gap-3 shrink-0 bg-white/80 dark:bg-black/20">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-xl bg-primary-blue/10 text-primary-blue flex items-center justify-center shrink-0">
            <FiUsers size={16} />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-semibold text-primary-text tracking-tight truncate">
                Group Chat
              </h1>
              <span className="px-2 py-0.5 rounded-full bg-secondary text-[10px] font-semibold text-secondary-text tabular-nums shrink-0">
                {store.rooms.length} {store.rooms.length === 1 ? 'room' : 'rooms'}
              </span>
            </div>
            <p className="text-[11px] text-secondary-text truncate">
              {activeRoom.title === 'New Room'
                ? 'Collaborate with 2, 3, or 4 models in one shared room'
                : activeRoom.title}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => groupChat.createNewRoom()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-primary-border text-xs font-medium text-secondary-text hover:text-primary-text hover:bg-secondary"
          >
            <FiPlusSquare size={13} />
            New Room
          </button>
          {activeRoom.messages.length > 0 && (
            <button
              type="button"
              onClick={() => {
                const md = formatGroupRoomAsMarkdown(activeRoom, botNames)
                downloadMarkdown(buildGroupExportFilename(activeRoom), md)
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-primary-border text-xs font-medium text-primary-text hover:bg-secondary"
            >
              <FiDownload size={13} />
              Export
            </button>
          )}
          <button
            type="button"
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen((prev) => !prev)}
            className={cx(
              'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors',
              drawerOpen
                ? 'bg-primary-blue text-white'
                : 'border border-primary-border text-primary-text hover:bg-secondary',
            )}
          >
            <FiSidebar size={13} />
            Rooms
          </button>
        </div>
      </header>

      <div className="flex flex-1 min-h-0 overflow-hidden">
        <GroupChatPanel
          layout="wide"
          groupChat={groupChat}
          onContinueInSingleChat={(botId: BotId, prompt: string) => {
            setPendingHandoff({ targetBotId: botId, prompt })
            navigate({ to: '/chat/$botId', params: { botId } })
          }}
        />
        <GroupRoomsDrawer
          open={drawerOpen}
          rooms={store.rooms}
          activeRoomId={activeRoom.id}
          onSelectRoom={(id) => groupChat.selectRoom(id)}
          onCreateTemplate={(tplId) => groupChat.createNewRoom({ templateId: tplId })}
          onDeleteRoom={(id) => groupChat.deleteRoom(id)}
          onClose={() => setDrawerOpen(false)}
        />
      </div>
    </div>
  )
}
