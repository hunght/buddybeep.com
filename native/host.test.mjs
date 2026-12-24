import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { fileURLToPath } from 'node:url'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

const host = fileURLToPath(new URL('./host.mjs', import.meta.url))
const origin = 'chrome-extension://test/'
function start(cli, url = origin) {
  return spawn(process.execPath, [host, cli, cli, 'test', url])
}

async function request(child, provider) {
  const data = Buffer.from(JSON.stringify({ provider, history: [], prompt: 'Hello 🌍' }))
  const header = Buffer.alloc(4)
  header.writeUInt32LE(data.length)
  const chunks = []
  child.stdout.on('data', chunk => chunks.push(chunk))
  const closed = once(child, 'close')
  child.stdin.write(header)
  child.stdin.write(data)
  await closed
  const result = Buffer.concat(chunks)
  assert.equal(result.readUInt32LE(), result.length - 4)
  return JSON.parse(result.subarray(4))
}

test('rejects other extension origins', async () => {
  const child = start('/usr/bin/false', 'chrome-extension://other/')
  assert.equal((await once(child, 'close'))[0], 1)
})

test('rejects unknown provider before launching a CLI', async () => {
  const result = await request(start('/usr/bin/false'), 'other')
  assert.match(result.error, /Invalid/)
})

test('Claude Code receives text through stdin and has no built-in tools', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'buddy-test-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const cli = join(dir, 'claude')
  writeFileSync(cli, `#!/bin/sh
[ "$4" = "--tools" ] && [ "$5" = "" ] || exit 1
cat
`, { mode: 0o700 })
  const result = await request(start(cli), 'claudeCode')
  assert.match(result.text, /Hello 🌍$/)
})

test('closing the Chrome port stops a pending command', { timeout: 5000 }, async t => {
  const dir = mkdtempSync(join(tmpdir(), 'buddy-test-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const cli = join(dir, 'claude')
  writeFileSync(cli, '#!/bin/sh\necho $$ > "$0.pid"\nexec /bin/sleep 10\n', { mode: 0o700 })
  const child = start(cli)
  const closed = once(child, 'close')
  const body = Buffer.from(JSON.stringify({ provider: 'claudeCode', prompt: 'test', history: [] }))
  const header = Buffer.alloc(4)
  header.writeUInt32LE(body.length)
  child.stdin.write(Buffer.concat([header, body]))
  for (let i = 0; i < 100 && !existsSync(cli + '.pid'); i++) {
    await new Promise(resolve => setTimeout(resolve, 20))
  }
  child.stdin.end()
  await closed
  const pid = Number(readFileSync(cli + '.pid', 'utf8'))
  assert.throws(() => process.kill(pid, 0), { code: 'ESRCH' })
})

test('Claude usage limits show the reset time without requesting a new login', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'buddy-test-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const cli = join(dir, 'claude')
  writeFileSync(cli, `#!/bin/sh
echo "You've hit your 5-hour limit · resets 1:10pm (Asia/Saigon) · out of usage credits" >&2
exit 1
`, { mode: 0o700 })
  const result = await request(start(cli), 'claudeCode')
  assert.equal(result.error, 'Claude Code reached its 5-hour limit. Usage resets at 1:10pm (Asia/Saigon).')
})

test('rejects invalid history entries before launching a CLI', async () => {
  const child = start('/usr/bin/false')
  const data = Buffer.from(JSON.stringify({ provider: 'claudeCode', history: [{ user: 'hi', assistant: 123 }], prompt: 'Hello' }))
  const header = Buffer.alloc(4)
  header.writeUInt32LE(data.length)
  const chunks = []
  child.stdout.on('data', chunk => chunks.push(chunk))
  const closed = once(child, 'close')
  child.stdin.write(header)
  child.stdin.write(data)
  await closed
  const result = Buffer.concat(chunks)
  assert.equal(result.readUInt32LE(), result.length - 4)
  assert.equal(JSON.parse(result.subarray(4)).error, 'Invalid local chat request.')
})

test('caps CLI stdout to 1 MiB to prevent unbounded memory growth', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'buddy-test-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const cli = join(dir, 'claude')
  writeFileSync(cli, `#!/bin/sh
head -c 1100000 /dev/zero | tr '\\0' 'a'
`, { mode: 0o700 })
  const result = await request(start(cli), 'claudeCode')
  assert.equal(result.error, 'Reply too long. Ask for a shorter answer.')
})
