import type { BotId, BotInstance } from '~app/bots'
import { ChatMessageModel } from '~types'

export type OriginalChatState = {
  botId: BotId
  bot: BotInstance
  agentId: string | null
  messages: ChatMessageModel[]
  generatingMessageId: string
  abortController: AbortController | undefined
  conversationId: string
  isSetup: boolean
}
