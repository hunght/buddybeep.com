import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chatPage } from './page.ts'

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
