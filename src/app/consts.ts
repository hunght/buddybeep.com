import claudeLogo from '~/assets/logos/claude.svg'
import chatgptLogo from '~/assets/logos/chatgpt.svg'
import geminiLogo from '~/assets/logos/gemini.svg'
import grokLogo from '~/assets/logos/grok.svg'
import { BotId } from './bots'

export const CHAT_STATE_STORAGE = 'CHAT_STATE_STORAGE'
export const CHAT_MESSAGE_STATE = 'CHAT_MESSAGE_STATE'

export const CHATBOTS: Record<BotId, { name: string; avatar: string }> = {
  gemini: {
    name: 'Gemini',
    avatar: geminiLogo,
  },
  chatgptWeb: { name: 'ChatGPT', avatar: chatgptLogo },
  claudeWeb: { name: 'Claude', avatar: claudeLogo },
  ...(import.meta.env.LOCAL_CHAT && {
    chatgpt: { name: 'ChatGPT (Codex)', avatar: chatgptLogo },
    claudeCode: { name: 'Claude Code', avatar: claudeLogo },
  }),
  grok: { name: 'Grok', avatar: grokLogo },
}

export const CHATGPT_API_MODELS = ['gpt-3.5-turbo', 'gpt-4', 'gpt-4-turbo'] as const
export const ALL_IN_ONE_PAGE_ID = 'all'

export const DEFAULT_CHATGPT_SYSTEM_MESSAGE =
  'You are ChatGPT, a large language model trained by OpenAI. Answer as concisely as possible. Knowledge cutoff: 2021-09-01. Current date: {current_date}'
