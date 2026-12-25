import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import BotHubLeftRail from '~app/components/BotHub/BotHubLeftRail'
import BotInspectorPanel from '~app/components/BotHub/BotInspectorPanel'
import BotThreadStage from '~app/components/BotHub/BotThreadStage'
import CreateBotModal from '~app/components/BotHub/CreateBotModal'
import { useBotHub } from '~app/hooks/use-bot-hub'

export default function BotsPage() {
  const navigate = useNavigate()
  const hub = useBotHub()
  const [inspectorOpen, setInspectorOpen] = useState(true)
  const [createOpen, setCreateOpen] = useState(false)

  const { activeBot } = hub
  if (!activeBot) return null

  return (
    <div className="flex h-full w-full overflow-hidden rounded-2xl border border-black/10 dark:border-white/[0.08] shadow-sm bg-white dark:bg-[#111113]">
      <BotHubLeftRail
        bots={hub.store.bots}
        activeBotId={activeBot.id}
        streamingByBotId={hub.streamingByBotId}
        onSelectBot={hub.selectBot}
        onOpenCreate={() => setCreateOpen(true)}
        onOpenGroupRooms={() => navigate({ to: '/group' })}
      />

      <BotThreadStage
        bot={activeBot}
        allBots={hub.store.bots}
        modelNames={hub.modelNames}
        streaming={hub.streamingByBotId[activeBot.id]}
        inspectorOpen={inspectorOpen}
        onToggleInspector={() => setInspectorOpen((v) => !v)}
        onSelectBot={hub.selectBot}
        onSend={(text, opts) => void hub.sendMessage(activeBot.id, text, opts)}
        onStop={() => hub.stopGenerating(activeBot.id)}
        onSaveToLibrary={(title, content, sourceBotName) =>
          hub.saveToLibrary(activeBot.id, { title, content, sourceBotName })
        }
        onRunRoutineNow={(routineId) => void hub.runRoutineNow(activeBot.id, routineId)}
      />

      <BotInspectorPanel
        open={inspectorOpen}
        bot={activeBot}
        onUpdateBot={(patch) => hub.updateBot(activeBot.id, patch)}
        onSetPrimary={() => hub.setPrimary(activeBot.id)}
        onDeleteBot={() => hub.removeBot(activeBot.id)}
        onToggleRoutine={(routineId, enabled) => hub.toggleRoutine(activeBot.id, routineId, enabled)}
        onAddRoutine={(input) => hub.addRoutine(activeBot.id, input)}
        onRunRoutineNow={(routineId) => void hub.runRoutineNow(activeBot.id, routineId)}
        onDeleteRoutine={(routineId) => hub.removeRoutine(activeBot.id, routineId)}
        onAddLibraryItem={(title, content) => hub.saveToLibrary(activeBot.id, { title, content })}
        onDeleteLibraryItem={(itemId) => hub.removeLibraryItem(activeBot.id, itemId)}
      />

      <CreateBotModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreate={(input) => hub.createBot(input)}
      />
    </div>
  )
}
