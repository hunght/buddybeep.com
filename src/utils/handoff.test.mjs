import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildHandoffPrompt } from './handoff.ts'

test('buildHandoffPrompt formats recent valid turns and skips errors/empty messages', () => {
  const prompt = buildHandoffPrompt(
    'Claude (Web)',
    [
      { author: 'user', text: 'First question' },
      { author: 'claudeWeb', text: 'First answer' },
      { author: 'claudeWeb', text: '   ' },
      { author: 'user', text: 'Second question' },
      { author: 'claudeWeb', text: 'Failed', error: { message: 'usage limit' } },
    ],
    1,
  )
  assert.match(prompt, /originally started with Claude \(Web\)/)
  assert.doesNotMatch(prompt, /First question/)
  assert.match(prompt, /Claude \(Web\): First answer/)
  assert.match(prompt, /User: Second question/)
  assert.doesNotMatch(prompt, /Failed/)
})

test('buildHandoffPrompt returns empty string when there are no usable messages', () => {
  assert.equal(buildHandoffPrompt('Grok', []), '')
  assert.equal(
    buildHandoffPrompt('Grok', [{ author: 'grok', text: 'err', error: { message: 'x' } }]),
    '',
  )
})
