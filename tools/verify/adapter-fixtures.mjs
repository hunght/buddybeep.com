import { testProvider } from './live.mjs'

// The browser resolves these three requests entirely in memory. Never pass a live session here.
const fixtures = {
  gemini: [
    'https://gemini.google.com/app',
    'class="ql-editor" role="textbox"',
    'Send message',
    '<div class="conversation-container" id="turn-@"><model-response><message-content><div class="markdown">#</div></message-content><copy-button></copy-button></model-response></div>',
  ],
  chatgptWeb: [
    'https://chatgpt.com/',
    'data-composer-markdown',
    'Send',
    '<div data-turn-key="t@"><div data-talvt-turn-state="complete"><div data-chatgpt-assistant-response data-final-response><div data-markdown-text-style="assistant-message">#</div></div></div></div>',
  ],
  claudeWeb: [
    'https://claude.ai/new',
    'data-testid="chat-input"',
    'Send message',
    '<div data-testid="assistant-message" data-is-streaming="false" data-turn-key="t@"><div class="standard-markdown">#</div></div>',
  ],
  grok: [
    'https://grok.com/',
    'aria-label="Message Grok"',
    'Send',
    '<div id="response-@"><div data-testid="assistant-message"><div data-response-markdown>#</div></div><button aria-label="Copy response"></button></div>',
  ],
}

export async function adapterFixtures(browser, record) {
  const context = await browser.newContext({ serviceWorkers: 'block', offline: true })
  try {
    await context.route('**/*', (route) => route.abort())
    for (const [provider, [url, editor, label, bubble]] of Object.entries(fixtures)) {
      const page = await context.newPage()
      try {
        await page.route(url, (route) =>
          route.fulfill({
            contentType: 'text/html',
            body: `<div contenteditable="true" ${editor}></div><button aria-label="${label}">Send</button>`,
          }),
        )
        await page.goto(url)
        await page.evaluate((template) => {
          let turn = 0
          let value = 0
          const input = document.querySelector('div')
          document.querySelector('button').onclick = () => {
            const text = input.innerText
            input.innerText = ''
            if (!turn) value = Number(text.match(/number (\d+)/)?.[1])
            else if (text.includes('previous answer')) value++
            document.body.insertAdjacentHTML(
              'beforeend',
              template.replace('@', String(++turn)).replace('#', String(value)),
            )
          }
        }, bubble)
        const [status, reason] = await testProvider(page, provider, () => true)
        record(
          'L3',
          provider + ' adapter fixture',
          status === 'PASS' ? 'PASS' : 'FAIL',
          status === 'PASS' ? 'Two synthetic turns' : reason,
        )
      } catch (e) {
        record('L3', provider + ' adapter fixture', 'FAIL', e.name)
      } finally {
        await page.close()
      }
    }
  } finally {
    await context.close()
  }
}
