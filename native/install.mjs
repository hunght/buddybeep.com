import { generateKeyPairSync, createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'

const root = fileURLToPath(new URL('../', import.meta.url))
process.chdir(root)
const keyFile = 'native/key.local'
if (!existsSync(keyFile)) {
  const { publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
  writeFileSync(keyFile, publicKey.export({ format: 'der', type: 'spki' }).toString('base64'), { mode: 0o600 })
}
const key = readFileSync(keyFile, 'utf8').trim()
const id = createHash('sha256').update(Buffer.from(key, 'base64')).digest('hex').slice(0, 32)
  .replace(/./g, digit => String.fromCharCode(97 + parseInt(digit, 16)))
const find = name => execFileSync('/usr/bin/which', [name], { encoding: 'utf8' }).trim()
const claude = find('claude')
const codex = find('codex')
execFileSync('node_modules/.bin/vite', ['build', '--outDir', 'build/local-chat'], {
  stdio: 'inherit', env: { ...process.env, BUDDY_LOCAL_KEY: key },
})
const dir = join(homedir(), 'Library/Application Support/Google/Chrome/NativeMessagingHosts')
mkdirSync(dir, { recursive: true })
const path = join(root, 'native/launch.local')
const quote = value => "'" + value.replaceAll("'", "'\\''") + "'"
const args = [process.execPath, join(root, 'native/host.mjs'), claude, codex, id]
writeFileSync(path, `#!/bin/sh
export PATH=${quote(dirname(process.execPath))}:/usr/bin:/bin:/opt/homebrew/bin
exec ${args.map(quote).join(' ')} "$@"
`, { mode: 0o700 })
const name = 'com.buddybeep.localchat'
writeFileSync(join(dir, name + '.json'), JSON.stringify({
  name, path, description: 'BuddyBeep local chat', type: 'stdio', allowed_origins: [`chrome-extension://${id}/`],
}, null, 2), { mode: 0o600 })
console.log('Load unpacked:', join(root, 'build/local-chat'), id)
