import { useAtom } from 'jotai'
import { FC, useEffect } from 'react'
import { useChat } from '~app/hooks/use-chat'
import { pendingHandoffAtom } from '~app/state/handoffAtom'
import { BotId } from '../bots'
import ConversationPanel from '../components/Chat/ConversationPanel'

interface Props {
  botId: BotId
  agentId: string | null
}

const SingleBotChatPanel: FC<Props> = ({ botId, agentId }) => {
  const chat = useChat(botId, agentId)
  const [pendingHandoff, setPendingHandoff] = useAtom(pendingHandoffAtom)

  useEffect(() => {
    if (pendingHandoff && pendingHandoff.targetBotId === botId && !chat.generating) {
      const prompt = pendingHandoff.prompt
      setPendingHandoff(null)
      chat.sendMessage(prompt)
    }
  }, [botId, chat, pendingHandoff, setPendingHandoff])

  return (
    <div className="overflow-hidden h-full">
      <ConversationPanel
        agentId={agentId}
        botId={botId}
        bot={chat.bot}
        messages={chat.messages}
        onUserSendMessage={chat.sendMessage}
        generating={chat.generating}
        stopGenerating={chat.stopGenerating}
        resetConversation={chat.resetConversation}
      />
    </div>
  )
}

export default SingleBotChatPanel
