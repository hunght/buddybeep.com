import { useNavigate } from '@tanstack/react-router'
import { useSetAtom } from 'jotai'
import { FiBookOpen } from 'react-icons/fi'
import { BotId } from '~app/bots'
import PromptLibrary from '~app/components/PromptLibrary/Library'
import { pendingBattleAtom, pendingHandoffAtom } from '~app/state/handoffAtom'
import { BattleModeId } from '~utils/battle-engine'

export default function PromptsPage() {
  const navigate = useNavigate()
  const setPendingHandoff = useSetAtom(pendingHandoffAtom)
  const setPendingBattle = useSetAtom(pendingBattleAtom)

  const insertPrompt = ({ botId, agentId }: { botId: BotId; agentId: string | null }) => {
    if (agentId) {
      navigate({ to: '/chat-agent/$agentId/$botId', params: { agentId, botId } })
    } else {
      navigate({ to: '/chat/$botId', params: { botId } })
    }
  }

  const handleRunInChat = (botId: BotId, prompt: string) => {
    setPendingHandoff({ targetBotId: botId, prompt })
    navigate({ to: '/chat/$botId', params: { botId } })
  }

  const handleBattlePrompt = (prompt: string, mode?: BattleModeId) => {
    setPendingBattle({ prompt, mode })
    navigate({ to: '/battle' })
  }

  return (
    <div className="flex flex-col overflow-hidden bg-primary-background dark:text-primary-text rounded-2xl h-full border border-black/5 dark:border-white/5 shadow-sm">
      <header className="px-4 py-2.5 border-b border-primary-border flex items-center justify-between gap-3 shrink-0 bg-white/80 dark:bg-black/20">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-xl bg-primary-blue/10 text-primary-blue flex items-center justify-center shrink-0">
            <FiBookOpen size={16} />
          </span>
          <div className="min-w-0">
            <h1 className="text-sm font-semibold text-primary-text tracking-tight truncate">
              Prompt Library
            </h1>
            <p className="text-[11px] text-secondary-text truncate">
              2026 trending templates · fill variables, run in chat, or pit 2 models head-to-head
            </p>
          </div>
        </div>
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto">
        <PromptLibrary
          insertPrompt={insertPrompt}
          onRunInChat={handleRunInChat}
          onBattlePrompt={handleBattlePrompt}
        />
      </div>
    </div>
  )
}
