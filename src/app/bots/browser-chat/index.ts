import { requestHostPermission } from '~app/utils/permissions'
import { ChatError, ErrorCode } from '~utils/errors'
import { AbstractBot, SendMessageParams } from '../abstract-bot'
import { chatPage } from './page'

const sites = {
  grok: { url: 'https://grok.com/', name: 'Grok', code: ErrorCode.GROK_UNAVAILABLE },
  chatgptWeb: { url: 'https://chatgpt.com/', name: 'ChatGPT', code: ErrorCode.CHATGPT_TAB_UNAVAILABLE },
  claudeWeb: { url: 'https://claude.ai/new', name: 'Claude', code: ErrorCode.CLAUDE_TAB_UNAVAILABLE },
}

export type WebProvider = keyof typeof sites
export type ChatProgress = 'access' | 'tab' | 'editor' | 'send' | 'reply' | 'complete'

export class BrowserChatBot extends AbstractBot {
  constructor(
    private provider: WebProvider,
    private progress?: (stage: ChatProgress) => void,
  ) {
    super()
  }

  private tabId?: number
  private lastAnswer = ''

  get name() {
    return sites[this.provider].name
  }

  resetConversation() {
    // Leave the user's tab intact. The next message starts in a fresh tab.
    this.tabId = undefined
    this.lastAnswer = ''
  }

  async doSendMessage({ prompt, signal, image, onEvent }: SendMessageParams) {
    const { name, url, code } = sites[this.provider]
    const { origin, hostname } = new URL(url)
    if (image) throw new Error(`${name} supports text only in BuddyBeep.`)
    if (!prompt.trim()) throw new Error(`Enter a message for ${name}.`)
    this.progress?.('access')
    if (!(await requestHostPermission(origin + '/*'))) {
      throw new Error(`Allow BuddyBeep access to ${hostname} to send messages.`)
    }
    if (signal?.aborted) return onEvent({ type: 'DONE' })
    this.progress?.('tab')
    if (this.tabId === undefined) {
      this.tabId = (await chrome.tabs.create({ url, active: false })).id
    }
    const tabId = this.tabId
    if (tabId === undefined) throw new Error(`Could not open ${name}.`)
    this.progress?.('editor')
    const previous = this.lastAnswer
    const run = async (action: Parameters<typeof chatPage>[0]) => {
      const [frame] = await chrome.scripting.executeScript({
        target: { tabId },
        // chrome-types declares func as zero-argument even when args is supplied.
        func: chatPage as (...args: any[]) => void,
        args: [action, action === 'read' || action === 'stop' ? '' : prompt, previous, this.provider] satisfies Parameters<typeof chatPage>,
      })
      if (!frame?.result) throw new Error(`${name} tab unavailable.`)
      return frame.result as ReturnType<typeof chatPage>
    }

    let action: 'compose' | 'send' | 'read' = 'compose'
    let deadline = Date.now() + 30000
    let lastText = ''
    try {
      while (!signal?.aborted && Date.now() < deadline) {
        // A new tab can still be on about:blank while navigation begins.
        const result = await run(action).catch((error) => {
          if (action === 'compose' && !previous) return undefined
          throw error
        })
        if (signal?.aborted) {
          if (action === 'send' && result?.ready) action = 'read'
          break
        }
        if (result?.error) throw new ChatError(result.error, code)
        if (action === 'compose' && result?.ready) {
          action = 'send'
          this.progress?.('send')
        } else if (action === 'send' && result?.ready) {
          action = 'read'
          this.progress?.('reply')
          deadline = Date.now() + 180000
        } else if (action === 'read' && result?.text) {
          if (!lastText) this.progress?.('complete')
          if (lastText !== result.text) {
            lastText = result.text
            onEvent({ type: 'UPDATE_ANSWER', data: { text: lastText } })
          }
          if (result.done) {
            this.lastAnswer = result.id
            return onEvent({ type: 'DONE' })
          }
        }
        await new Promise((resolve) => setTimeout(resolve, action === 'read' ? 500 : 250))
      }
      if (action === 'read') await run('stop').catch(() => {})
      if (!signal?.aborted) {
        throw new ChatError(`${name} timed out. Check the ${hostname} tab for sign-in or usage limits.`, code)
      }
    } catch (error) {
      if (!signal?.aborted) {
        if (error instanceof ChatError) throw error
        throw new ChatError(`${name} tab closed or unavailable. Start a new chat.`, code)
      }
    } finally {
      if (this.tabId === tabId && (signal?.aborted || this.lastAnswer === previous)) this.resetConversation()
    }
    onEvent({ type: 'DONE' })
  }
}
