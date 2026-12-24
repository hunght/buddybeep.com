import claudeLogo from '~/assets/logos/anthropic.png'
import chatgptLogo from '~/assets/logos/chatgpt.svg'
import geminiLogo from '~/assets/logos/gemini.png'
import grokLogo from '~/assets/logos/grok.png'
import { BotId } from './bots'

const ollamaLogo =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#18181b"/><circle cx="32" cy="34" r="15" fill="none" stroke="#fff" stroke-width="4"/><circle cx="27" cy="32" r="2.5" fill="#fff"/><circle cx="37" cy="32" r="2.5" fill="#fff"/><path d="M27 39c2 2.5 8 2.5 10 0" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/><path d="M22 22l3-8 5 6M42 22l-3-8-5 6" fill="none" stroke="#fff" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  )

export const CHAT_STATE_STORAGE = 'CHAT_STATE_STORAGE'
export const CHAT_MESSAGE_STATE = 'CHAT_MESSAGE_STATE'

export const CHATBOTS: Record<BotId, { name: string; avatar: string }> = {
  gemini: {
    name: 'Gemini',
    avatar: geminiLogo,
  },
  chatgptWeb: { name: 'ChatGPT (Web)', avatar: chatgptLogo },
  claudeWeb: { name: 'Claude (Web)', avatar: claudeLogo },
  ...(import.meta.env.LOCAL_CHAT && {
    chatgpt: { name: 'ChatGPT (Codex)', avatar: chatgptLogo },
    claudeCode: { name: 'Claude Code', avatar: claudeLogo },
  }),
  claude: {
    name: 'Claude (Configured)',
    avatar: claudeLogo,
  },
  grok: { name: 'Grok', avatar: grokLogo },
  ollama: { name: 'Ollama (Local)', avatar: ollamaLogo },
}

export const CHATGPT_API_MODELS = ['gpt-3.5-turbo', 'gpt-4', 'gpt-4-turbo'] as const
export const ALL_IN_ONE_PAGE_ID = 'all'

export const DEFAULT_CHATGPT_SYSTEM_MESSAGE =
  'You are ChatGPT, a large language model trained by OpenAI. Answer as concisely as possible. Knowledge cutoff: 2021-09-01. Current date: {current_date}'
