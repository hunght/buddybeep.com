import { BrowserChatBot } from './browser-chat'
import { ChatGPTBot } from './chatgpt'
import { GeminiProBot } from './gemini-api'
import { LocalChatBot } from './local-chat'

export type BotId =
  | 'chatgpt'
  | 'claudeCode'
  | 'claudeWeb'
  | 'chatgptWeb'
  | 'gemini'
  | 'geminiPro'
  | 'grok'

export function createBotInstance(botId: BotId) {
  switch (botId) {
    case 'chatgpt':
      return import.meta.env.LOCAL_CHAT ? new LocalChatBot('chatgpt') : new ChatGPTBot()
    case 'claudeCode':
      return new LocalChatBot('claudeCode')
    case 'gemini':
    case 'grok':
    case 'claudeWeb':
    case 'chatgptWeb':
      return new BrowserChatBot(botId)
    case 'geminiPro':
      return new GeminiProBot()
    default:
      return new BrowserChatBot('gemini')
  }
}

export type BotInstance = ReturnType<typeof createBotInstance>
