import { requestHostPermission } from '~app/utils/permissions'
import { ChatError, ErrorCode } from '~utils/errors'
import { AbstractBot, OutputImage, SendMessageParams } from '../abstract-bot'
import { fetchImageDataUrls, providerAction } from './page'

async function fileToImagePayload(file: File): Promise<{ name: string; type: string; dataUrl: string }> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '')
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read image file.'))
    reader.readAsDataURL(file)
  })
  return {
    name: file.name || 'image.png',
    type: file.type || 'image/png',
    dataUrl,
  }
}

const sites = {
  grok: { url: 'https://grok.com/', name: 'Grok', code: ErrorCode.GROK_UNAVAILABLE },
  chatgptWeb: { url: 'https://chatgpt.com/', name: 'ChatGPT', code: ErrorCode.CHATGPT_TAB_UNAVAILABLE },
  claudeWeb: { url: 'https://claude.ai/new', name: 'Claude', code: ErrorCode.CLAUDE_TAB_UNAVAILABLE },
  gemini: { url: 'https://gemini.google.com/app', name: 'Gemini', code: ErrorCode.GEMINI_TAB_UNAVAILABLE },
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

  get supportsImageInput() {
    return true
  }

  resetConversation() {
    // Leave the user's tab intact. The next message starts in a fresh tab.
    this.tabId = undefined
    this.lastAnswer = ''
  }

  async doSendMessage({ prompt, signal, image, onEvent }: SendMessageParams) {
    const { name, url, code } = sites[this.provider]
    const { origin, hostname } = new URL(url)
    const effectivePrompt = prompt.trim() || (image ? 'Describe or transform this image.' : '')
    if (!effectivePrompt) throw new Error(`Enter a message for ${name}.`)
    this.progress?.('access')
    if (!(await requestHostPermission(origin + '/*'))) {
      throw new Error(`Allow BuddyBeep access to ${hostname} to send messages.`)
    }
    if (signal?.aborted) return onEvent({ type: 'DONE' })
    const imagePayload = image ? await fileToImagePayload(image) : undefined
    this.progress?.('tab')
    if (this.tabId === undefined) {
      this.tabId = (await chrome.tabs.create({ url, active: false })).id
    }
    const tabId = this.tabId
    if (tabId === undefined) throw new Error(`Could not open ${name}.`)
    this.progress?.('editor')
    const previous = this.lastAnswer
    const run = async (action: Parameters<typeof providerAction>[0][0]) => {
      const arg: Parameters<typeof providerAction>[0] =
        action === 'attach' && imagePayload
          ? [action, effectivePrompt, previous, this.provider, imagePayload]
          : [action, action === 'read' || action === 'stop' ? '' : effectivePrompt, previous, this.provider]
      const [frame] = await chrome.scripting.executeScript({
        target: { tabId },
        // chrome-types declares func as zero-argument even when args is supplied.
        func: providerAction as (...args: never[]) => void,
        args: [arg],
      })
      if (!frame?.result) throw new Error(`${name} tab unavailable.`)
      return frame.result as ReturnType<typeof providerAction>
    }

    let action: 'attach' | 'compose' | 'send' | 'read' = imagePayload ? 'attach' : 'compose'
    let deadline = Date.now() + 30000
    let lastText = ''
    let lastImagesSig = ''
    let lastImages: OutputImage[] = []
    try {
      while (!signal?.aborted && Date.now() < deadline) {
        // A new tab can still be on about:blank while navigation begins.
        const result = await run(action).catch((error) => {
          if ((action === 'compose' || action === 'attach') && !previous) return undefined
          throw error
        })
        if (signal?.aborted) {
          if (action === 'send' && result?.ready) action = 'read'
          break
        }
        if (result?.error) throw new ChatError(result.error, code)
        if (action === 'attach' && result?.ready) {
          action = 'compose'
          await new Promise((resolve) => setTimeout(resolve, 600))
          continue
        } else if (action === 'compose' && result?.ready) {
          action = 'send'
          this.progress?.('send')
        } else if (action === 'send' && result?.ready) {
          action = 'read'
          this.progress?.('reply')
          deadline = Date.now() + 180000
        } else if (action === 'read' && (result?.text || (result?.images && result.images.length > 0))) {
          if (!lastText && !lastImages.length) this.progress?.('complete')
          const nextText = result.text ?? ''
          const nextImages = Array.isArray(result.images) ? result.images : []
          const nextImagesSig = nextImages.map((img) => img.src).join('|')
          if (lastText !== nextText || lastImagesSig !== nextImagesSig) {
            lastText = nextText
            lastImages = nextImages
            lastImagesSig = nextImagesSig
            onEvent({
              type: 'UPDATE_ANSWER',
              data: {
                text: lastText,
                ...(lastImages.length ? { images: lastImages } : {}),
              },
            })
          }
          if (result.done) {
            if (lastImages.some((img) => !/^data:image\//i.test(img.src))) {
              try {
                const [inlinedFrame] = await chrome.scripting.executeScript({
                  target: { tabId },
                  func: fetchImageDataUrls as (...args: never[]) => void,
                  args: [lastImages.map((img) => img.src)],
                })
                const inlined = inlinedFrame?.result as string[] | undefined
                if (Array.isArray(inlined) && inlined.length === lastImages.length) {
                  lastImages = lastImages.map((img, idx) => ({ ...img, src: inlined[idx] || img.src }))
                  onEvent({
                    type: 'UPDATE_ANSWER',
                    data: { text: lastText, images: lastImages },
                  })
                }
              } catch {
                // Keep original URLs if inlining fails
              }
            }
            this.lastAnswer = result.id ?? ''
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
