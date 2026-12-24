import { BrowserChatBot } from './browser-chat'
import { ChatGPTBot } from './chatgpt'
import { ClaudeBot } from './claude'
import { GeminiBot } from './gemini'
import { GeminiProBot } from './gemini-api'
import { LocalChatBot } from './local-chat'
import { OllamaBot } from './ollama'

export type BotId =
  | 'chatgpt'
  | 'claudeCode'
  | 'claudeWeb'
  | 'chatgptWeb'
  | 'gemini'
  | 'geminiPro'
  | 'claude'
  | 'grok'
  | 'ollama'

export function createBotInstance(botId: BotId) {
  switch (botId) {
    case 'chatgpt':
      return import.meta.env.LOCAL_CHAT ? new LocalChatBot('chatgpt') : new ChatGPTBot()
    case 'claudeCode':
      return new LocalChatBot('claudeCode')
    case 'gemini':
      return new GeminiBot()
    case 'claude':
      return new ClaudeBot()
    case 'grok':
    case 'claudeWeb':
    case 'chatgptWeb':
      return new BrowserChatBot(botId)
    case 'geminiPro':
      return new GeminiProBot()
    case 'ollama':
      return new OllamaBot()
  }
}

export type BotInstance = ReturnType<typeof createBotInstance>
