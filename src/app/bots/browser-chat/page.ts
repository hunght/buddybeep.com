// Chrome serializes this function into an isolated world. Keep all runtime dependencies inside it.
export function chatPage(
  action: 'compose' | 'send' | 'read' | 'stop',
  prompt: string,
  previous: string,
  provider: 'grok' | 'chatgptWeb' | 'claudeWeb',
) {
  const site = {
    grok: {
      origin: 'https://grok.com', start: '/', name: 'Grok',
      editor: '[contenteditable="true"][aria-label="Message Grok"]',
      answer: '[data-testid="assistant-message"]',
      send: 'button[data-composer-action="send"],button[aria-label="Send"]',
      stop: 'button[aria-label="Stop"],button[data-composer-action="stop"]',
    },
    chatgptWeb: {
      origin: 'https://chatgpt.com', start: '/', name: 'ChatGPT',
      editor: '[contenteditable="true"][data-composer-markdown],#prompt-textarea[contenteditable="true"]',
      answer: '[data-chatgpt-assistant-response][data-final-response],[data-message-author-role="assistant"]',
      send: 'button[data-testid="send-button"],button[aria-label="Send"],button[aria-label="Send prompt"]',
      stop: 'button[data-testid="stop-button"],button[aria-label="Stop"],button[aria-label="Stop streaming"]',
    },
    claudeWeb: {
      origin: 'https://claude.ai', start: '/new', name: 'Claude',
      editor: '[contenteditable="true"][data-testid="chat-input"],[contenteditable="true"].ProseMirror[role="textbox"]',
      answer: '[data-testid="assistant-message"]',
      send: 'button[data-testid="chat-input-send"],button[aria-label="Send message"]',
      stop: 'button[data-testid="chat-input-stop"],button[aria-label="Stop response"],button[aria-label="Stop generating"]',
    },
  }[provider]
  if (location.origin !== site.origin) return { error: `The ${site.name} tab has moved.` }
  const stop = document.querySelector<HTMLButtonElement>(site.stop)
  if (action === 'stop') {
    stop?.click()
    return {}
  }

  if (provider === 'claudeWeb') {
    const notice = document.querySelector<HTMLElement>('[data-testid="notice-region-slot-shift"], #dock [role="alert"]')
    const limit = notice?.innerText.match(/You have no usage credits[^\n]*|You.ve hit your [^\n]*limit[^\n]*/i)
    if (limit) return { error: limit[0].slice(0, 220) }
  }
  if (provider === 'chatgptWeb' && document.querySelector('[data-testid="login-button"]')) {
    return { error: 'Sign in to ChatGPT in Chrome and try again.' }
  }

  const answers = document.querySelectorAll<HTMLElement>(site.answer)
  const answer = answers[answers.length - 1]
  let id = ''
  if (answer) {
    if (provider === 'chatgptWeb') {
      id = answer.closest('[data-turn-key]')?.getAttribute('data-turn-key')
        || answer.getAttribute('data-message-id') || answer.querySelector('[data-response-body]')?.getAttribute('data-response-body') || ''
    } else if (provider === 'claudeWeb') {
      id = answer.getAttribute('data-turn-key') || answer.closest('[data-testid="transcript-row"]')?.getAttribute('data-index') || ''
    } else {
      id = answer.getAttribute('aria-labelledby') || answer.closest('[id^="response-"]')?.id || ''
    }
  }

  if (action === 'read') {
    if (!id || id === previous) return {}
    const blocks = (selector: string) => Array.from(answer.querySelectorAll<HTMLElement>(selector))
      .map(node => node.innerText.trim()).filter(Boolean).join('\n\n')
    if (provider === 'chatgptWeb') {
      const text = blocks('[data-markdown-text-style="assistant-message"]') || blocks('[data-dil-response]') || blocks('.markdown')
      const turn = answer.closest('[data-talvt-turn-state]')
      const complete = turn
        ? turn.getAttribute('data-talvt-turn-state') === 'complete'
        : !!answer.closest('article,[data-turn-key]')?.querySelector('[data-testid="copy-turn-action-button"],button[aria-label="Copy"]')
      return { id, text, done: !!text && !stop && complete }
    }
    if (provider === 'claudeWeb') {
      const text = blocks('.standard-markdown') || blocks('.progressive-markdown')
      const streaming = answer.getAttribute('data-is-streaming')
      const complete = streaming === 'false' || (!streaming &&
        !!answer.closest('[data-testid="transcript-row"]')?.querySelector('[data-testid="message-actions"]'))
      return { id, text, done: !!text && !stop && complete }
    }
    const text = blocks('[data-response-markdown]')
    const busy = stop || answer.closest('[role="log"]')?.getAttribute('aria-busy') === 'true'
    const turn = answer.closest('[id^="response-"]') ?? answer
    return { id, text, done: !!text && !busy && !!turn.querySelector('[aria-label="Copy response"]') }
  }

  const editor = document.querySelector<HTMLElement>(site.editor)
  if (!editor) return {}
  if (stop || id !== previous || (!previous && (answers.length || location.pathname !== site.start))) {
    return { error: `The ${site.name} conversation changed. Start a new chat in BuddyBeep.` }
  }
  const current = editor.innerText.trim()
  if (action === 'compose') {
    if (current) return { error: `There is a draft in the ${site.name} tab. Clear it before retrying.` }
    editor.focus()
    // Use the editor's input handling so ProseMirror updates its internal document too.
    if (!document.execCommand('insertText', false, prompt)) return { error: `Could not enter text in ${site.name}.` }
    return { ready: true }
  }
  const normalize = (value: string) => value.trim().replace(/\s+/g, ' ')
  if (normalize(current) !== normalize(prompt)) return { error: `${site.name} draft changed. Message was not sent.` }
  const send = (editor.closest?.('form') ?? document).querySelector<HTMLButtonElement>(site.send)
  if (!send || send.disabled || send.getAttribute?.('aria-disabled') === 'true') return {}
  send.click()
  return { ready: true }
}
