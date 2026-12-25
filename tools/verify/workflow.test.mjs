import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { affected, reservePair, verdict, providers } from './policy.mjs'
import { testProvider } from './live.mjs'
import { compare } from './static.mjs'
import { saveReport } from './report.mjs'

function scratch(t) {
  const dir = mkdtempSync(join(tmpdir(), 'buddy-verify-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

test('no live quota for docs, harness or unit-test changes', () => {
  assert.deepEqual(
    affected(['docs/verification.md', 'tools/verify/run.mjs', 'src/app/bots/browser-chat/page.test.mjs']),
    [],
  )
  assert.deepEqual(affected(['src/app/bots/browser-chat/page.ts']), providers)
})
test('daily ledger is per provider and fails closed after five pairs', (t) => {
  const root = scratch(t),
    day = new Date(2026, 0, 1)
  for (let i = 0; i < 5; i++) assert.equal(reservePair(root, 'grok', day), true)
  assert.equal(reservePair(root, 'grok', day), false)
  assert.equal(reservePair(root, 'chatgptWeb', day), true)
  assert.equal(reservePair(root, 'grok', new Date(2026, 0, 2)), true)
  assert.throws(() => reservePair(root, '../bad'))
})
test('one fix cannot hide a new static error or a duplicated error', () => {
  assert.deepEqual(
    compare(
      [
        { id: 'x', location: 'A' },
        { id: 'x', location: 'B' },
      ],
      ['x', 'y'],
    ),
    { added: ['B'], existing: 1, resolved: 1 },
  )
})
test('only required checks contribute to a scoped pass', () => {
  const pass = { required: true, status: 'PASS' }
  for (const status of ['NOT RUN', 'BLOCKED', 'FAIL']) {
    assert.notEqual(verdict([pass, { required: true, status }]), 'PASS')
    assert.equal(verdict([pass, { required: false, status }]), 'PASS')
  }
  assert.notEqual(verdict([]), 'PASS')
})
test('reports escape markup and expose a blocked verdict', (t) => {
  const dir = scratch(t)
  saveReport(dir, { mode: 'live', version: 'demo', revision: 'test', started: 'today' }, [
    { level: 'L4', name: 'grok', status: 'BLOCKED', required: true, detail: '<script>' },
  ])
  assert.equal(JSON.parse(readFileSync(join(dir, 'report.json'))).status, 'BLOCKED')
  assert.match(readFileSync(join(dir, 'report.html'), 'utf8'), /&lt;script&gt;/)
})

test('adapter test reserves once, verifies two distinct turns and handles limits', async () => {
  let n,
    turn = 0,
    claims = 0
  const page = {
    evaluate: async (func, [action, prompt, prev, provider]) => {
      assert.equal(provider, 'claudeWeb')
      if (action === 'compose') n = n === undefined ? Number(prompt.match(/\d+/)[0]) : n + 1
      if (action === 'send') turn++
      if (action === 'read') {
        assert.equal(prev, turn === 1 ? '' : '1')
        return { done: true, id: String(turn), text: String(n) }
      }
      return { ready: true }
    },
  }
  assert.equal((await testProvider(page, 'claudeWeb', () => ++claims === 1))[0], 'PASS')
  assert.equal(turn, 2)
  assert.equal(claims, 1)
  assert.equal((await testProvider(page, 'claudeWeb', () => false))[0], 'BLOCKED')
  assert.equal(turn, 2)
  const quota = { evaluate: async () => ({ error: 'You have no usage credits.' }) }
  assert.equal((await testProvider(quota, 'claudeWeb', () => true))[0], 'BLOCKED')
})
