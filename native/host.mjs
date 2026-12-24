import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const [, , claude, codex, id, origin] = process.argv
if (!id || origin !== `chrome-extension://${id}/`) process.exit(1)

let child, directory, finished = false
const timeout = setTimeout(() => finish({ error: 'Chat timed out. Try a shorter request.' }), 180000)
function finish(reply) {
  if (finished) return
  finished = true
  clearTimeout(timeout)
  if (child?.pid && child.exitCode === null) {
    try { process.kill(-child.pid, 'SIGKILL') } catch {}
  }
  if (directory) rmSync(directory, { recursive: true, force: true })
  process.stdin.destroy()
  if (!reply) return
  let body = Buffer.from(JSON.stringify(reply))
  if (body.length >= 1024 * 1024) body = Buffer.from('{"error":"Reply too long. Ask for a shorter answer."}')
  const header = Buffer.alloc(4)
  header.writeUInt32LE(body.length)
  process.stdout.write(Buffer.concat([header, body]))
}
process.stdin.on('end', () => finish())
process.on('SIGTERM', () => finish())
process.on('SIGHUP', () => finish())

const MAX_ANSWER_BYTES = 1024 * 1024

function run({ provider, prompt, history }) {
  if (!['claudeCode', 'chatgpt'].includes(provider) || typeof prompt !== 'string' ||
      !prompt.trim() || !Array.isArray(history) || history.length > 5 ||
      !history.every(item => item && typeof item === 'object' && typeof item.user === 'string' && typeof item.assistant === 'string')) {
    throw new Error()
  }
  directory = mkdtempSync(join(tmpdir(), 'buddybeep-'))
  const output = join(directory, 'answer.txt')
  const isClaude = provider === 'claudeCode'
  const args = isClaude
    ? ['-p', '--output-format', 'text', '--tools', '', '--strict-mcp-config', '--setting-sources', '',
       '--disable-slash-commands', '--no-session-persistence']
    : ['exec', '--ignore-user-config', '--skip-git-repo-check', '--ephemeral', '--sandbox', 'read-only',
       '--disable', 'shell_tool', '--disable', 'unified_exec', '--disable', 'apps', '--disable', 'plugins',
       '-c', 'web_search="disabled"', '-o', output, '-']
  child = spawn(isClaude ? claude : codex, args, { cwd: directory, detached: true })
  let answer = ''
  let answerBytes = 0
  child.stdout.setEncoding('utf8').on('data', chunk => {
    if (isClaude && !finished) {
      answerBytes += Buffer.byteLength(chunk, 'utf8')
      if (answerBytes >= MAX_ANSWER_BYTES) {
        finish({ error: 'Reply too long. Ask for a shorter answer.' })
        return
      }
      answer += chunk
    }
  })
  let diagnostic = ''
  child.stderr.setEncoding('utf8').on('data', chunk => {
    diagnostic = (diagnostic + chunk).slice(-4096)
  })
  child.stdin.on('error', () => {})
  child.on('error', () => finish({ error: 'Cannot start the CLI. Reinstall the BuddyBeep helper.' }))
  child.on('close', code => {
    if (finished) return
    if (!code && !isClaude) {
      try { answer = readFileSync(output, 'utf8') } catch {}
    }
    if (code || !answer.trim()) {
      const login = isClaude ? 'claude auth login' : 'codex login'
      const limit = isClaude && (answer + '\n' + diagnostic).match(
        /You've hit your (5-hour|weekly) limit\s*·\s*resets ([^·\r\n]{1,80})/i
      )
      if (limit) {
        return finish({ error: `Claude Code reached its ${limit[1]} limit. Usage resets at ${limit[2].trim()}.` })
      }
      if (/failed to authenticate|login reached its time limit|not logged in|unauthorized/i.test(answer + diagnostic)) {
        return finish({ error: `Sign-in required. Run ${login} in Terminal, then retry your message.` })
      }
      finish({ error: `Chat failed. Check your usage limit and sign in with ${login} in Terminal.` })
    } else finish({ text: answer.trim() })
  })
  child.stdin.end('Answer the current message as a text chat assistant. Do not use tools.\n' +
    (history.length ? 'Earlier turns (JSON): ' + JSON.stringify(history) + '\n' : '') +
    'Current message:\n' + prompt)
}

// Each Chrome port owns one process. Closing the port also cancels the CLI.
let frame = Buffer.alloc(0)
process.stdin.on('data', chunk => {
  if (finished || child) return
  frame = Buffer.concat([frame, chunk])
  if (frame.length < 4) return
  const size = frame.readUInt32LE(0)
  if (size > 2 * 1024 * 1024) return finish({ error: 'Please shorten this conversation or start a new chat.' })
  if (frame.length < size + 4) return
  try { run(JSON.parse(frame.subarray(4, size + 4))) }
  catch { finish({ error: 'Invalid local chat request.' }) }
})
