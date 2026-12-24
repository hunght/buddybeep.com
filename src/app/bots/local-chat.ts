import { AbstractBot, SendMessageParams } from './abstract-bot'

export class LocalChatBot extends AbstractBot {
  private history: { user: string; assistant: string }[] = []

  constructor(private provider: 'chatgpt' | 'claudeCode') {
    super()
  }

  resetConversation() {
    this.history = []
  }

  async doSendMessage({ signal, prompt, onEvent, image }: SendMessageParams) {
    if (image) throw new Error('Local chat supports text only.')
    if (signal?.aborted) return onEvent({ type: 'DONE' })

    const port = chrome.runtime.connectNative('com.buddybeep.localchat')
    try {
      const text = await new Promise<string>((resolve, reject) => {
        const cancel = () => resolve('')
        signal?.addEventListener('abort', cancel, { once: true })
        port.onDisconnect.addListener(() => {
          signal?.removeEventListener('abort', cancel)
          const reason = chrome.runtime.lastError?.message || 'Connection closed'
          reject(new Error(reason + '. Run node native/install.mjs and reload BuddyBeep.'))
        })
        port.onMessage.addListener((reply) => {
          signal?.removeEventListener('abort', cancel)
          if (reply.error) reject(new Error(reply.error))
          else resolve(reply.text)
        })
        port.postMessage({ provider: this.provider, prompt, history: this.history })
      })
      if (!signal?.aborted) {
        this.history = [...this.history.slice(-4), { user: prompt, assistant: text }]
        onEvent({ type: 'UPDATE_ANSWER', data: { text } })
      }
      onEvent({ type: 'DONE' })
    } finally {
      port.disconnect()
    }
  }
}
