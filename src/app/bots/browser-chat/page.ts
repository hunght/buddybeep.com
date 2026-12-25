export interface ProviderActionResult {
  error?: string
  ready?: boolean
  id?: string
  text?: string
  images?: Array<{ src: string; alt?: string }>
  done?: boolean
}

// Chrome serializes this function into an isolated world. Keep all runtime dependencies inside it.
export function providerAction([action, prompt, previous, provider, image]: [
  action: 'attach' | 'compose' | 'send' | 'read' | 'stop',
  prompt: string,
  previous: string,
  provider: 'grok' | 'chatgptWeb' | 'claudeWeb' | 'gemini',
  image?: { name: string; type: string; dataUrl: string },
]): ProviderActionResult {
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
      editor: '[contenteditable="true"][data-composer-markdown],#prompt-textarea[contenteditable="true"],div.ProseMirror#prompt-textarea,div[contenteditable="true"][aria-label*="ChatGPT" i]',
      answer: '[data-chatgpt-assistant-response][data-final-response],[data-message-author-role="assistant"]',
      send: 'button[data-testid="send-button"],button#composer-submit-button:not([data-testid="stop-button"]):not([aria-label*="Stop" i]),button[aria-label="Send"],button[aria-label="Send prompt"],button[aria-label="Send message"]',
      stop: 'button[data-testid="stop-button"],button[aria-label="Stop"],button[aria-label="Stop streaming"],button[aria-label="Stop generating"]',
    },
    claudeWeb: {
      origin: 'https://claude.ai', start: '/new', name: 'Claude',
      editor: '[contenteditable="true"][data-testid="chat-input"],[contenteditable="true"].ProseMirror[role="textbox"],div.ProseMirror[contenteditable="true"],fieldset div[contenteditable="true"]',
      answer: '[data-testid="assistant-message"]',
      send: 'button[data-testid="chat-input-send"],button[aria-label="Send message"],button[aria-label="Send Message"]',
      stop: 'button[data-testid="chat-input-stop"],button[aria-label="Stop response"],button[aria-label="Stop generating"],button[aria-label="Stop"]',
    },
    gemini: {
      origin: 'https://gemini.google.com', start: '/app', name: 'Gemini',
      editor: 'rich-textarea .ql-editor[contenteditable="true"],div.ql-editor[contenteditable="true"],rich-textarea [contenteditable="true"][role="textbox"],div[contenteditable="true"][aria-label*="Gemini" i],div[contenteditable="true"][role="textbox"]',
      answer: 'model-response,div[data-message-author-role="model"]',
      send: 'button.send-button:not(.stop):not(:has(mat-icon[fonticon="stop"])),button[aria-label="Send message"],button[aria-label="Send prompt"],button[data-test-id="send-button"]',
      stop: 'button.send-button.stop,button.stop-button,button[aria-label="Stop response"],button[aria-label="Stop generating"],button[aria-label="Stop"],button:has(mat-icon[fonticon="stop"])',
    },
  }[provider]
  if (provider === 'gemini' && location.origin === 'https://accounts.google.com') {
    return { error: 'Sign in to Gemini in Chrome and try again.' }
  }
  if (provider === 'chatgptWeb' && (location.origin === 'https://auth.openai.com' || /^\/auth\//.test(location.pathname))) {
    return { error: 'Sign in to ChatGPT in Chrome and try again.' }
  }
  if (provider === 'claudeWeb' && /^\/login\b/.test(location.pathname)) {
    return { error: 'Sign in to Claude in Chrome and try again.' }
  }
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
  if (provider === 'chatgptWeb' && document.querySelector('[data-testid="login-button"],[data-testid="welcome-login-button"]')) {
    return { error: 'Sign in to ChatGPT in Chrome and try again.' }
  }

  let answers = Array.from(document.querySelectorAll<HTMLElement>(site.answer))
  if (provider === 'claudeWeb' && !answers.length) {
    answers = Array.from(document.querySelectorAll<HTMLElement>('div[data-is-streaming]'))
    if (!answers.length) {
      answers = Array.from(document.querySelectorAll<HTMLElement>('.font-claude-response, .font-claude-message'))
        .filter((el) => !el.parentElement?.closest?.('.font-claude-response, .font-claude-message'))
    }
  }
  const answer = answers[answers.length - 1]
  let id = ''
  if (answer) {
    if (provider === 'chatgptWeb') {
      id = answer.closest('[data-turn-key]')?.getAttribute('data-turn-key')
        || answer.getAttribute('data-message-id')
        || answer.querySelector('[data-response-body]')?.getAttribute('data-response-body')
        || `chatgpt-turn-${answers.length}`
    } else if (provider === 'claudeWeb') {
      id = answer.getAttribute('data-turn-key')
        || answer.closest('[data-testid="transcript-row"]')?.getAttribute('data-index')
        || answer.closest('[data-test-render-count]')?.getAttribute('data-test-render-count')
        || `claude-turn-${answers.length}`
    } else if (provider === 'gemini') {
      id = answer.closest('.conversation-container,[id^="model-response"]')?.getAttribute('id')
        || answer.querySelector('message-content,[id^="model-response-message-content"]')?.getAttribute('id')
        || answer.getAttribute('id')
        || `gemini-turn-${answers.length}`
    } else {
      id = answer.getAttribute('aria-labelledby') || answer.closest('[id^="response-"]')?.id || ''
    }
  }

  if (action === 'read') {
    if (!id || id === previous) return {}
    const blocks = (selector: string) => Array.from(answer.querySelectorAll<HTMLElement>(selector))
      .map(node => node.innerText.trim()).filter(Boolean).join('\n\n')
    const extractImages = (root: Element) => {
      const nodes = Array.from(root.querySelectorAll?.<HTMLImageElement>('img') ?? [])
      const seen = new Set<string>()
      const results: Array<{ src: string; alt?: string }> = []
      for (const img of nodes) {
        if (results.length >= 4) break
        const rawSrc = (img.currentSrc || img.src || img.getAttribute?.('src') || '').trim()
        if (!rawSrc || seen.has(rawSrc)) continue
        if (!/^data:image\//i.test(rawSrc) && !/^https:\/\//i.test(rawSrc) && !/^blob:/i.test(rawSrc)) continue
        const alt = (img.alt || img.getAttribute?.('alt') || '').trim()
        const cls = typeof img.className === 'string' ? img.className : ''
        if (/avatar|icon|logo|profile|emoji/i.test(`${alt} ${cls}`)) continue
        const hasGenAttr = img.getAttribute?.('data-generated-image') != null
        const bigEnough = (img.naturalWidth || 0) >= 120 || (img.width || 0) >= 120
        if (!hasGenAttr && !bigEnough) continue
        let finalSrc = rawSrc
        if (!/^data:image\//i.test(rawSrc) && typeof document.createElement === 'function' && img.complete && (img.naturalWidth || 0) > 0) {
          try {
            const maxDim = 1280
            const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight || 1))
            const canvas = document.createElement('canvas')
            canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
            canvas.height = Math.max(1, Math.round((img.naturalHeight || img.naturalWidth) * scale))
            const ctx = canvas.getContext('2d')
            if (ctx) {
              ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
              finalSrc = canvas.toDataURL('image/png')
            }
          } catch {
            finalSrc = rawSrc
          }
        }
        seen.add(rawSrc)
        results.push(alt ? { src: finalSrc, alt } : { src: finalSrc })
      }
      return results
    }
    if (provider === 'chatgptWeb') {
      const text = blocks('[data-markdown-text-style="assistant-message"]')
        || blocks('[data-dil-response]')
        || blocks('.markdown')
        || blocks('.prose')
        || answer.innerText?.trim()
        || ''
      const turn = answer.closest('[data-talvt-turn-state]')
      const container = answer.closest('article,[data-turn-key],section[data-testid^="conversation-turn-"]') ?? answer.parentElement ?? answer
      const images = extractImages(container)
      const complete = turn
        ? turn.getAttribute('data-talvt-turn-state') === 'complete'
        : !!container.querySelector('[data-testid="copy-turn-action-button"],[data-testid="good-response-turn-action-button"],button[aria-label="Copy"],button[aria-label="Copy response"]')
      return {
        id,
        text,
        ...(images.length ? { images } : {}),
        done: (!!text || images.length > 0) && !stop && complete,
      }
    }
    if (provider === 'claudeWeb') {
      const text = blocks('.standard-markdown')
        || blocks('.progressive-markdown')
        || blocks('.font-claude-response-body')
        || blocks('.font-claude-message')
        || answer.innerText?.trim()
        || ''
      const streamEl = answer.getAttribute('data-is-streaming') !== null ? answer : answer.closest('[data-is-streaming]')
      const streaming = streamEl?.getAttribute('data-is-streaming')
      const row = answer.closest('[data-testid="transcript-row"],[data-test-render-count]') ?? answer.parentElement ?? answer
      const images = extractImages(row)
      const complete = streaming === 'false' || (streaming !== 'true' &&
        !!row.querySelector('[data-testid="message-actions"],[data-testid="action-bar-copy"],button[aria-label="Copy"],button[aria-label="Copy message"],button[aria-label="Copy response"]'))
      return {
        id,
        text,
        ...(images.length ? { images } : {}),
        done: (!!text || images.length > 0) && !stop && complete,
      }
    }
    if (provider === 'gemini') {
      const text = blocks('message-content .markdown')
        || blocks('message-content .model-response-text')
        || blocks('message-content')
        || blocks('.model-response-text, .markdown')
      const turn = answer.closest('.conversation-container, response-container') ?? answer
      const images = extractImages(turn)
      const busy = !!stop
        || answer.getAttribute('aria-busy') === 'true'
        || !!turn.querySelector('[aria-busy="true"], mat-progress-spinner, .thinking-indicator')
      const complete = !!turn.querySelector('copy-button, button[data-test-id="copy-button"], button[aria-label="Copy"], button[aria-label="Copy response"], message-actions button, .response-container-footer button')
      return {
        id,
        text,
        ...(images.length ? { images } : {}),
        done: (!!text || images.length > 0) && !busy && complete,
      }
    }
    const text = blocks('[data-response-markdown]')
    const busy = stop || answer.closest('[role="log"]')?.getAttribute('aria-busy') === 'true'
    const turn = answer.closest('[id^="response-"]') ?? answer
    const images = extractImages(turn)
    return {
      id,
      text,
      ...(images.length ? { images } : {}),
      done: (!!text || images.length > 0) && !busy && !!turn.querySelector('[aria-label="Copy response"]'),
    }
  }

  const editor = document.querySelector<HTMLElement>(site.editor)
  if (!editor) {
    if (provider === 'gemini' && document.querySelector('a[href*="accounts.google.com/ServiceLogin"]')) {
      return { error: 'Sign in to Gemini in Chrome and try again.' }
    }
    return {}
  }
  const isStartPage = provider === 'gemini'
    ? /^(\/u\/\d+)?(\/app)?\/?$/.test(location.pathname)
    : provider === 'claudeWeb'
      ? /^\/(new)?\/?$/.test(location.pathname)
      : location.pathname === site.start
  if (stop || id !== previous || (!previous && (answers.length || !isStartPage))) {
    return { error: `The ${site.name} conversation changed. Start a new chat in BuddyBeep.` }
  }
  const current = editor.innerText.trim()
  if (action === 'attach') {
    if (!image?.dataUrl) return { error: `No image data provided for ${site.name}.` }
    try {
      const commaIdx = image.dataUrl.indexOf(',')
      const base64 = commaIdx >= 0 ? image.dataUrl.slice(commaIdx + 1) : image.dataUrl
      const binary = atob(base64)
      const bytes = new Uint8Array(binary.length)
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
      const file = new File([bytes], image.name || 'image.png', { type: image.type || 'image/png' })
      const dt = new DataTransfer()
      dt.items.add(file)

      const fileInput = document.querySelector<HTMLInputElement>(
        'input[type="file"][accept*="image"], input[type="file"]:not([accept*="audio"])',
      )
      const tryPaste = () => {
        if (typeof ClipboardEvent !== 'function') return false
        editor.focus()
        const evt = new ClipboardEvent('paste', {
          clipboardData: dt,
          bubbles: true,
          cancelable: true,
        })
        editor.dispatchEvent?.(evt)
        return true
      }

      if (provider === 'gemini' || !fileInput) {
        if (tryPaste()) return { ready: true }
        if (!fileInput) return { error: `Could not attach image in ${site.name}.` }
      }

      fileInput.files = dt.files
      if (typeof Event === 'function') {
        fileInput.dispatchEvent?.(new Event('change', { bubbles: true }))
        fileInput.dispatchEvent?.(new Event('input', { bubbles: true }))
      }
      return { ready: true }
    } catch {
      return { error: `Could not attach image in ${site.name}.` }
    }
  }
  if (action === 'compose') {
    if (current) return { error: `There is a draft in the ${site.name} tab. Clear it before retrying.` }
    editor.focus()
    // Use the editor's input handling so ProseMirror updates its internal document too.
    if (!document.execCommand('insertText', false, prompt)) return { error: `Could not enter text in ${site.name}.` }
    if (typeof Event === 'function') editor.dispatchEvent?.(new Event('input', { bubbles: true }))
    return { ready: true }
  }
  const normalize = (value: string) => value.trim().replace(/\s+/g, ' ')
  if (normalize(current) !== normalize(prompt)) return { error: `${site.name} draft changed. Message was not sent.` }
  const send = editor.closest?.('form')?.querySelector<HTMLButtonElement>(site.send)
    ?? document.querySelector<HTMLButtonElement>(site.send)
  if (!send || send.disabled || send.getAttribute?.('aria-disabled') === 'true' || send.getAttribute?.('aria-hidden') === 'true') return {}
  send.click()
  return { ready: true }
}

// Standalone serialized helper executed inside the provider tab to inline session-gated images.
export async function fetchImageDataUrls(urls: string[]): Promise<string[]> {
  const MAX_BYTES = 6 * 1024 * 1024
  const out: string[] = []
  for (const url of urls) {
    if (!url || /^data:image\//i.test(url)) {
      out.push(url)
      continue
    }
    try {
      if (!/^https:\/\//i.test(url) && !/^blob:/i.test(url)) {
        out.push(url)
        continue
      }
      const resp = await fetch(url, { credentials: 'include' })
      if (!resp.ok) {
        out.push(url)
        continue
      }
      const blob = await resp.blob()
      if (blob.size > MAX_BYTES || !blob.type.startsWith('image/')) {
        out.push(url)
        continue
      }
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : url)
        reader.onerror = () => reject(reader.error)
        reader.readAsDataURL(blob)
      })
      out.push(dataUrl)
    } catch {
      out.push(url)
    }
  }
  return out
}
