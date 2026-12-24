import { getUserConfig } from '~services/user-config'
import { requestHostPermission } from '~app/utils/permissions'
import { isAllowedApiHost } from '~utils/security'
import { parseSSEResponse } from '~utils/sse'
import { AbstractBot, SendMessageParams } from '../abstract-bot'

interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

const CONTEXT_SIZE = 10

export class OllamaBot extends AbstractBot {
  private messages: ChatMessage[] = []
  private modelName = 'local'

  get name() {
    return `Ollama (${this.modelName})`
  }

  resetConversation() {
    this.messages = []
  }

  async doSendMessage(params: SendMessageParams) {
    if (params.image) {
      throw new Error('Local Ollama chat supports text only in BuddyBeep.')
    }
    const { ollamaHost, ollamaModel } = await getUserConfig()
    const host = (ollamaHost || 'http://localhost:11434').replace(/\/$/, '')
    const model = (ollamaModel || 'llama3.2').trim()
    this.modelName = model

    if (!isAllowedApiHost(host)) {
      throw new Error('Invalid Ollama host. Use http://localhost, 127.0.0.1, [::1], or an HTTPS URL.')
    }

    const origin = new URL(host).origin + '/*'
    if (!(await requestHostPermission(origin))) {
      throw new Error(`Allow BuddyBeep access to ${new URL(host).host} to use Ollama.`)
    }

    const nextMessages: ChatMessage[] = [
      ...this.messages.slice(-CONTEXT_SIZE),
      { role: 'user', content: params.prompt },
    ]

    const resp = await fetch(`${host}/v1/chat/completions`, {
      method: 'POST',
      signal: params.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages: nextMessages,
        stream: true,
      }),
    }).catch(() => {
      throw new Error(
        `Cannot reach ${host}. Make sure Ollama is running and allows extension origin (OLLAMA_ORIGINS=chrome-extension://*).`,
      )
    })

    if (!resp.ok) {
      const text = await resp.text().catch(() => '')
      throw new Error(`Ollama error (${resp.status})${text ? `: ${text.slice(0, 200)}` : ''}`)
    }

    let answer = ''
    let finished = false
    const finish = () => {
      if (finished) return
      finished = true
      if (answer) {
        this.messages = [...nextMessages, { role: 'assistant', content: answer }]
      }
      params.onEvent({ type: 'DONE' })
    }

    await parseSSEResponse(resp, (message) => {
      if (message === '[DONE]') {
        finish()
        return
      }
      try {
        const data = JSON.parse(message)
        const delta = data?.choices?.[0]?.delta?.content
        if (delta) {
          answer += delta
          params.onEvent({ type: 'UPDATE_ANSWER', data: { text: answer } })
        }
      } catch {
        // Ignore malformed SSE keep-alive chunks
      }
    })

    finish()
  }
}
