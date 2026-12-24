import { defaults } from 'lodash-es'
import Browser from 'webextension-polyfill'
import { BotId } from '~app/bots'
import { ALL_IN_ONE_PAGE_ID, CHATBOTS, CHATGPT_API_MODELS, DEFAULT_CHATGPT_SYSTEM_MESSAGE } from '~app/consts'
import logger from '~utils/logger'

export enum ChatGPTMode {
  API = 'api',
  Azure = 'azure',
  OpenRouter = 'openrouter',
}

export enum ClaudeMode {
  Webapp = 'webapp',
  API = 'api',
  OpenRouter = 'openrouter',
}

export enum ClaudeAPIModel {
  'claude-2' = 'claude-2.1',
  'claude-instant-1' = 'claude-instant-1.2',
  'claude-3-sonnet' = 'claude-3-sonnet-20240229',
  'claude-3-opus' = 'claude-3-opus-20240229',
  'claude-3-haiku' = 'claude-3-haiku-20240307',
}

export enum OpenRouterClaudeModel {
  'claude-2' = 'claude-2',
  'claude-instant-v1' = 'claude-instant-v1',
}

const userConfigWithDefaultValue = {
  openaiApiKey: '',
  openaiApiHost: 'https://api.openai.com',
  chatgptApiModel: CHATGPT_API_MODELS[0] as (typeof CHATGPT_API_MODELS)[number],
  chatgptApiTemperature: 1,
  chatgptApiSystemMessage: DEFAULT_CHATGPT_SYSTEM_MESSAGE,
  chatgptMode: ChatGPTMode.API,
  startupPage: ALL_IN_ONE_PAGE_ID,
  azureOpenAIApiKey: '',
  azureOpenAIApiInstanceName: '',
  azureOpenAIApiDeploymentName: '',
  enabledBots: Object.keys(CHATBOTS).slice(0, 8) as BotId[],
  claudeApiKey: '',
  claudeMode: ClaudeMode.Webapp,
  claudeApiModel: ClaudeAPIModel['claude-3-sonnet'],
  chatgptWebAccess: false,
  claudeWebAccess: false,
  openrouterOpenAIModel: CHATGPT_API_MODELS[0] as (typeof CHATGPT_API_MODELS)[number],
  openrouterClaudeModel: OpenRouterClaudeModel['claude-2'],
  openrouterApiKey: '',
  geminiApiKey: '',
  ollamaHost: 'http://localhost:11434',
  ollamaModel: 'llama3.2',
}

export type UserConfig = typeof userConfigWithDefaultValue

export async function getUserConfig(): Promise<UserConfig> {
  const result = await Browser.storage.sync.get(Object.keys(userConfigWithDefaultValue))
  if (result.chatgptApiModel === 'gpt-3.5-turbo-16k') {
    result.chatgptApiModel = 'gpt-3.5-turbo'
  } else if (result.chatgptApiModel === 'gpt-4-32k') {
    result.chatgptApiModel = 'gpt-4'
  }
  if (result.chatgptMode === 'webapp' || result.chatgptMode === 'poe') {
    result.chatgptMode = ChatGPTMode.API
  }
  if (result.claudeMode === 'poe') {
    result.claudeMode = ClaudeMode.Webapp
  }
  if (
    result.claudeApiModel !== ClaudeAPIModel['claude-2'] &&
    result.claudeApiModel !== ClaudeAPIModel['claude-instant-1']
  ) {
    result.claudeApiModel = ClaudeAPIModel['claude-3-sonnet']
  }
  return defaults(result, userConfigWithDefaultValue)
}

export async function updateUserConfig(updates: Partial<UserConfig>) {
  logger.debug('update configs ===', updates.enabledBots)
  await Browser.storage.sync.set(updates)
  for (const [key, value] of Object.entries(updates)) {
    if (value === undefined) {
      await Browser.storage.sync.remove(key)
    }
  }
}
