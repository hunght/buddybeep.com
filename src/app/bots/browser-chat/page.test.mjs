import { test } from 'node:test'
import assert from 'node:assert/strict'
import { providerAction } from './page.ts'

const chatPage = (...args) => providerAction(args)
const grokPage = (...args) => chatPage(...args, 'grok')

function fixture() {
  const editor = { innerText: '', focus() {} }
  const state = { editor, answers: [], sent: [], busy: false }
  globalThis.location = new URL('https://grok.com/')
  globalThis.document = {
    querySelectorAll: () => state.answers,
    querySelector(selector) {
      if (selector.includes('Message Grok')) return editor
      if (selector.includes('Stop')) return state.busy ? { click: () => { state.busy = false } } : null
      if (selector.includes('Send')) return { click: () => state.sent.push(editor.innerText) }
    },
    execCommand(command, _, text) {
      assert.equal(command, 'insertText')
      editor.innerText = text
      return true
    },
  }
  state.reply = (id, text) => state.answers.push({
    getAttribute: () => id,
    closest: () => null,
    querySelectorAll: () => [{ innerText: text }],
    querySelector: selector => selector.includes('Copy response'),
  })
  return state
}

test('compose and submit multiline text without overwriting a draft', () => {
  const state = fixture()
  const text = 'First line\nSecond line'
  assert.ok(grokPage('compose', text, '').ready)
  assert.ok(grokPage('compose', 'replacement', '').error)
  assert.ok(grokPage('send', 'replacement', '').error)
  assert.ok(grokPage('send', text, '').ready)
  assert.deepEqual(state.sent, [text])
})

test('follow-up ignores old answers and waits for a completed response', () => {
  const state = fixture()
  state.reply('one', 'old')
  assert.deepEqual(grokPage('read', '', 'one'), {})
  assert.ok(grokPage('compose', 'next', 'one').ready)
  state.reply('two', 'new')
  state.busy = true
  assert.equal(grokPage('read', '', 'one').done, false)
  state.busy = false
  assert.deepEqual(grokPage('read', '', 'one'), { id: 'two', text: 'new', done: true })
})

test('stop cancels generation and a different conversation cannot receive the next message', () => {
  const state = fixture()
  state.busy = true
  grokPage('stop', '', '')
  assert.equal(state.busy, false)
  state.reply('other', 'unrelated')
  assert.ok(grokPage('compose', 'next', 'one').error)
  assert.equal(state.editor.innerText, '')
})

test('Grok puts the completion toolbar beside the answer inside the response wrapper', () => {
  const state = fixture()
  state.reply('turn-heading-123', 'Complete reply')
  const answer = state.answers[0]
  answer.querySelector = () => null
  let ready = false
  const wrapper = { querySelector: selector => ready && selector === '[aria-label="Copy response"]' }
  answer.closest = selector => selector === '[id^="response-"]' ? wrapper : null
  assert.equal(grokPage('read', '', '').done, false)
  ready = true
  assert.equal(grokPage('read', '', '').done, true)
  assert.deepEqual(grokPage('read', '', 'turn-heading-123'), {})
})

function webFixture(provider) {
  const state = fixture()
  const claude = provider === 'claudeWeb'
  globalThis.location = new URL(claude ? 'https://claude.ai/new' : 'https://chatgpt.com/')
  const input = claude ? '[data-testid="chat-input"]' : '[data-composer-markdown]'
  const submit = claude ? '[data-testid="chat-input-send"]' : '[aria-label="Send"]'
  const stop = claude ? 'chat-input-stop' : 'stop-button'
  document.querySelector = selector => {
    if (selector.includes('notice-region-slot-shift')) return state.notice && { innerText: state.notice }
    if (selector.includes('login-button')) return state.loggedOut
    if (selector.includes(input)) return state.editor
    if (selector.includes(submit)) return { click() { state.sent.push(state.editor.innerText); state.editor.innerText = '' } }
    if (selector.includes(stop) && state.busy) return { click() { state.busy = false } }
    return null
  }
  document.querySelectorAll = selector => {
    if (claude && !selector.includes('assistant-message')) return []
    assert.ok(selector.includes(claude ? 'assistant-message' : 'data-chatgpt-assistant-response'))
    return state.answers
  }
  state.reply = (id, text) => {
    const turn = {
      getAttribute: name => ({
        'data-turn-key': id,
        'data-talvt-turn-state': state.streaming ? 'running' : 'complete',
      })[name],
    }
    state.answers.push({
      closest: selector => !claude && ['[data-turn-key]', '[data-talvt-turn-state]'].includes(selector) ? turn : null,
      getAttribute: name => claude && ({ 'data-turn-key': id, 'data-is-streaming': String(state.streaming) })[name],
      querySelectorAll: selector => selector === (claude ? '.standard-markdown' : '[data-markdown-text-style="assistant-message"]')
        ? [{ innerText: text }] : [],
    })
  }
  state.run = (action, prompt = '', previous = '') => chatPage(action, prompt, previous, provider)
  return state
}

for (const provider of ['chatgptWeb', 'claudeWeb']) {
  test(provider + ' submits and recognizes a finished response before following up', () => {
    const s = webFixture(provider)
    assert.ok(s.run('compose', 'First').ready)
    assert.ok(s.run('send', 'First').ready)
    s.streaming = true
    s.reply('turn1', 'juniper')
    assert.equal(s.run('read').done, false)
    s.streaming = false
    assert.deepEqual(s.run('read'), { id: 'turn1', text: 'juniper', done: true })
    assert.ok(s.run('compose', 'More', 'turn1').ready)
    assert.ok(s.run('send', 'More', 'turn1').ready)
    assert.deepEqual(s.run('read', '', 'turn1'), {})
    s.reply('turn2', 'more text')
    assert.equal(s.run('read', '', 'turn1').text, 'more text')
    assert.deepEqual(s.sent, ['First', 'More'])
  })

  test(provider + ' protects drafts, stops generation and refuses a different site', () => {
    const s = webFixture(provider)
    s.editor.innerText = 'existing draft'
    assert.match(s.run('compose', 'new').error, /draft/)
    assert.ok(s.run('send', 'new').error)
    s.busy = true
    s.run('stop')
    assert.equal(s.busy, false)
    globalThis.location = new URL('https://grok.com/')
    assert.ok(s.run('send', 'existing draft').error)
    assert.deepEqual(s.sent, [])
  })
}

test('Claude identifies the quota notice before inserting a prompt', () => {
  const s = webFixture('claudeWeb')
  s.notice = 'You have no usage credits. Get more usage to keep going now, or wait until 1:10 PM when your plan usage resets.'
  assert.match(s.run('compose', 'test').error, /1:10 PM/)
  assert.equal(s.editor.innerText, '')
})

test('ChatGPT requests sign-in instead of starting a logged-out chat', () => {
  const s = webFixture('chatgptWeb')
  s.loggedOut = true
  assert.match(s.run('compose', 'test').error, /Sign in/)
  assert.equal(s.editor.innerText, '')
})

function geminiFixture(pathname = '/app') {
  const state = fixture()
  state.loggedOut = false
  state.thinking = false
  state.hasCopy = false
  globalThis.location = new URL('https://gemini.google.com' + pathname)
  document.querySelector = selector => {
    if (selector.includes('accounts.google.com/ServiceLogin')) return state.loggedOut ? {} : null
    if (selector.includes('ql-editor')) return state.loggedOut ? null : state.editor
    if (selector.includes('send-button') && selector.includes(':not(.stop)')) {
      return {
        click() {
          state.sent.push(state.editor.innerText)
          state.editor.innerText = ''
        },
      }
    }
    if (selector.includes('stop-button') && state.busy) return { click() { state.busy = false } }
    return null
  }
  document.querySelectorAll = selector => {
    assert.ok(selector.includes('model-response'))
    return state.answers
  }
  state.reply = (id, text, thoughts) => {
    const turn = {
      getAttribute: name => (name === 'id' ? id : null),
      querySelector: selector => {
        if (selector.includes('thinking-indicator')) return state.thinking ? {} : null
        if (selector.includes('copy-button')) return state.hasCopy ? {} : null
        return null
      },
    }
    state.answers.push({
      getAttribute: () => null,
      closest: selector => (selector.includes('.conversation-container') ? turn : null),
      querySelector: () => null,
      querySelectorAll: selector => {
        if (selector === 'message-content .markdown') return [{ innerText: text }]
        if (thoughts && selector === 'model-thoughts') return [{ innerText: thoughts }]
        return []
      },
    })
  }
  state.run = (action, prompt = '', previous = '') => chatPage(action, prompt, previous, 'gemini')
  return state
}

test('Gemini composes and sends multiline text on /app and /u/1/app', () => {
  for (const pathname of ['/app', '/u/1/app']) {
    const s = geminiFixture(pathname)
    const prompt = 'Line one\nLine two'
    assert.ok(s.run('compose', prompt).ready)
    assert.ok(s.run('send', prompt).ready)
    assert.deepEqual(s.sent, [prompt])
  }
})

test('Gemini streams until copy button appears, ignores model thoughts, and supports fallback turn IDs', () => {
  const s = geminiFixture('/app')
  assert.ok(s.run('compose', 'First').ready)
  assert.ok(s.run('send', 'First').ready)

  s.busy = true
  s.thinking = true
  s.hasCopy = false
  s.reply(null, '42', 'internal reasoning')
  const mid = s.run('read')
  assert.equal(mid.text, '42')
  assert.equal(mid.done, false)

  s.busy = false
  s.thinking = false
  s.hasCopy = true
  const finished = s.run('read')
  assert.deepEqual(finished, { id: 'gemini-turn-1', text: '42', done: true })

  assert.deepEqual(s.run('read', '', finished.id), {})
  assert.ok(s.run('compose', 'Next', finished.id).ready)
  assert.ok(s.run('send', 'Next', finished.id).ready)
  s.reply(null, '43')
  assert.deepEqual(s.run('read', '', finished.id), { id: 'gemini-turn-2', text: '43', done: true })
})

test('Gemini detects Google sign-in redirect or link, protects drafts, stops, and refuses wrong origin', () => {
  const s = geminiFixture('/app')
  s.loggedOut = true
  assert.match(s.run('compose', 'test').error, /Sign in/)

  globalThis.location = new URL('https://accounts.google.com/v3/signin')
  assert.match(s.run('compose', 'test').error, /Sign in/)

  const active = geminiFixture('/app')
  active.editor.innerText = 'existing draft'
  assert.match(active.run('compose', 'new').error, /draft/)
  assert.ok(active.run('send', 'new').error)
  active.busy = true
  active.run('stop')
  assert.equal(active.busy, false)

  globalThis.location = new URL('https://grok.com/')
  assert.match(active.run('send', 'existing draft').error, /moved/)
  assert.deepEqual(active.sent, [])
})

test('ChatGPT supports #composer-submit-button outside form, fallback turn IDs, section copy completion, and auth.openai.com redirect', () => {
  const state = fixture()
  state.hasCopy = false
  state.editor.closest = selector => (selector === 'form' ? { querySelector: () => null } : null)
  globalThis.location = new URL('https://chatgpt.com/')
  document.querySelector = selector => {
    if (selector.includes('prompt-textarea')) return state.editor
    if (selector.includes('#composer-submit-button')) {
      return { click() { state.sent.push(state.editor.innerText); state.editor.innerText = '' } }
    }
    return null
  }
  document.querySelectorAll = selector => (selector.includes('data-message-author-role="assistant"') ? state.answers : [])
  const addModernReply = (text) => {
    const section = {
      querySelector: selector => (state.hasCopy && selector.includes('aria-label="Copy"') ? {} : null),
    }
    state.answers.push({
      innerText: text,
      getAttribute: () => null,
      closest: selector => (selector.includes('conversation-turn-') ? section : null),
      querySelector: () => null,
      querySelectorAll: () => [],
    })
  }

  assert.ok(chatPage('compose', 'Hi', '', 'chatgptWeb').ready)
  assert.ok(chatPage('send', 'Hi', '', 'chatgptWeb').ready)
  addModernReply('Hello 1')
  assert.equal(chatPage('read', '', '', 'chatgptWeb').done, false)
  state.hasCopy = true
  assert.deepEqual(chatPage('read', '', '', 'chatgptWeb'), { id: 'chatgpt-turn-1', text: 'Hello 1', done: true })

  assert.ok(chatPage('compose', 'Follow up', 'chatgpt-turn-1', 'chatgptWeb').ready)
  assert.ok(chatPage('send', 'Follow up', 'chatgpt-turn-1', 'chatgptWeb').ready)
  addModernReply('Hello 2')
  assert.deepEqual(chatPage('read', '', 'chatgpt-turn-1', 'chatgptWeb'), { id: 'chatgpt-turn-2', text: 'Hello 2', done: true })

  globalThis.location = new URL('https://auth.openai.com/log-in')
  assert.match(chatPage('compose', 'test', '', 'chatgptWeb').error, /Sign in/)
})

test('Claude supports data-is-streaming fallback, .font-claude-response-body, / start path, /login check, and send outside form', () => {
  const state = fixture()
  state.streaming = 'true'
  state.editor.closest = selector => (selector === 'form' ? { querySelector: () => null } : null)
  globalThis.location = new URL('https://claude.ai/')
  document.querySelector = selector => {
    if (selector.includes('ProseMirror')) return state.editor
    if (selector.includes('aria-label="Send message"')) {
      return { click() { state.sent.push(state.editor.innerText); state.editor.innerText = '' } }
    }
    return null
  }
  document.querySelectorAll = selector => {
    if (selector === '[data-testid="assistant-message"]') return []
    if (selector === 'div[data-is-streaming]') return state.answers
    return []
  }

  assert.ok(chatPage('compose', 'Ping', '', 'claudeWeb').ready)
  assert.ok(chatPage('send', 'Ping', '', 'claudeWeb').ready)
  state.answers.push({
    getAttribute: name => (name === 'data-is-streaming' ? state.streaming : null),
    closest: () => null,
    querySelectorAll: selector => (selector === '.font-claude-response-body' ? [{ innerText: 'Pong' }] : []),
  })
  assert.deepEqual(chatPage('read', '', '', 'claudeWeb'), { id: 'claude-turn-1', text: 'Pong', done: false })
  state.streaming = 'false'
  assert.deepEqual(chatPage('read', '', '', 'claudeWeb'), { id: 'claude-turn-1', text: 'Pong', done: true })
  assert.deepEqual(state.sent, ['Ping'])

  globalThis.location = new URL('https://claude.ai/login')
  assert.match(chatPage('compose', 'test', '', 'claudeWeb').error, /Sign in/)
})

test('attach uses file input for chatgptWeb and paste ClipboardEvent fallback when no file input exists', () => {
  const prevDT = globalThis.DataTransfer
  const prevCE = globalThis.ClipboardEvent
  const prevEvent = globalThis.Event
  class MockDataTransfer {
    constructor() { this.list = []; this.files = this.list; this.items = { add: f => this.list.push(f) } }
  }
  class MockClipboardEvent {
    constructor(type, init) { this.type = type; this.clipboardData = init.clipboardData }
  }
  class MockEvent {
    constructor(type) { this.type = type }
  }
  globalThis.DataTransfer = MockDataTransfer
  globalThis.ClipboardEvent = MockClipboardEvent
  globalThis.Event = MockEvent

  try {
    const fileEvents = []
    const fileInput = { files: null, dispatchEvent: e => fileEvents.push(e.type) }
    const s = webFixture('chatgptWeb')
    const baseQS = document.querySelector
    document.querySelector = sel => sel.includes('input[type="file"]') ? fileInput : baseQS(sel)
    const sampleImg = { name: 'ref.png', type: 'image/png', dataUrl: 'data:image/png;base64,iVBORw0KGgo=' }
    assert.ok(chatPage('attach', 'edit this', '', 'chatgptWeb', sampleImg).ready)
    assert.equal(fileInput.files.length, 1)
    assert.equal(fileInput.files[0].name, 'ref.png')
    assert.ok(fileEvents.includes('change'))

    const pasted = []
    const g = geminiFixture('/app')
    g.editor.dispatchEvent = e => pasted.push(e.type)
    assert.ok(chatPage('attach', 'remix', '', 'gemini', sampleImg).ready)
    assert.deepEqual(pasted, ['paste'])
  } finally {
    globalThis.DataTransfer = prevDT
    globalThis.ClipboardEvent = prevCE
    globalThis.Event = prevEvent
  }
})

test('read extracts generated images, skips tiny icons and avatars, and finishes image-only replies', () => {
  const imgs = [
    { src: 'https://cdn.example.com/avatar.png', alt: 'User avatar', className: '', naturalWidth: 256, width: 256, getAttribute: () => null },
    { src: 'https://cdn.example.com/icon.png', alt: 'sparkle', className: 'icon-sm', naturalWidth: 24, width: 24, getAttribute: () => null },
    { src: 'data:image/png;base64,AAA111', alt: 'Cyberpunk ramen', className: 'gen-img', naturalWidth: 1024, width: 512, getAttribute: () => null },
    { src: 'data:image/png;base64,AAA111', alt: 'Cyberpunk ramen dup', className: '', naturalWidth: 1024, width: 512, getAttribute: () => null },
  ]
  const g = geminiFixture('/app')
  g.hasCopy = true
  g.answers.push({
    getAttribute: () => null,
    closest: sel => sel.includes('.conversation-container')
      ? {
          getAttribute: name => (name === 'id' ? 'img-turn-1' : null),
          querySelector: s => (s.includes('copy-button') ? {} : null),
          querySelectorAll: s => (s === 'img' ? imgs : []),
        }
      : null,
    querySelector: () => null,
    querySelectorAll: () => [],
  })
  const res = g.run('read')
  assert.equal(res.done, true)
  assert.equal(res.text, '')
  assert.deepEqual(res.images, [{ src: 'data:image/png;base64,AAA111', alt: 'Cyberpunk ramen' }])

  const grokState = fixture()
  grokState.answers.push({
    getAttribute: () => 'grok-img-1',
    closest: sel => sel.includes('response-')
      ? {
          querySelector: s => s.includes('Copy response'),
          querySelectorAll: s => (s === 'img' ? [imgs[2]] : []),
        }
      : null,
    querySelectorAll: () => [],
    querySelector: () => null,
  })
  const grokRes = grokPage('read', '', '')
  assert.equal(grokRes.done, true)
  assert.deepEqual(grokRes.images, [{ src: 'data:image/png;base64,AAA111', alt: 'Cyberpunk ramen' }])
})
