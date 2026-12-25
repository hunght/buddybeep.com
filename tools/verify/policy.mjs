import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export const providers = ['gemini', 'chatgptWeb', 'claudeWeb', 'grok']

export function affected(files) {
  // A shared change can affect all three adapters. Documentation and QA-only edits cannot.
  return files.some(
    (file) =>
      !/\.(test\.mjs|md)$/.test(file) &&
      /^(src\/(app\/(bots\/(browser-chat\/|abstract-bot|index)|hooks\/use-chat|components\/(Chat\/|Sidebar\/)|pages\/(SidePanelPage|SingleBotChatPanel|DiagnosticsPage)|router|consts)|services\/user-config)|manifest\.config|vite\.config|app\.html|sidepanel\.html)/.test(
        file,
      ),
  )
    ? providers
    : []
}

export function reservePair(root, provider, date = new Date()) {
  if (!providers.includes(provider)) throw Error('Unknown provider')
  const day = [date.getFullYear(), date.getMonth() + 1, date.getDate()].join('-')
  const directory = join(root, 'budget', day, provider)
  mkdirSync(directory, { recursive: true, mode: 0o700 })
  // Exclusive creation also protects concurrent invocations and crashed processes.
  for (let i = 0; i < 5; i++) {
    try {
      writeFileSync(join(directory, String(i)), '2\n', { flag: 'wx', mode: 0o600 })
      return true
    } catch (err) {
      if (err.code !== 'EEXIST') throw err
    }
  }
  return false
}

export function verdict(rows) {
  const required = rows.filter((row) => row.required)
  if (required.some((row) => row.status === 'FAIL')) return 'FAIL'
  if (!required.length || required.some((row) => row.status !== 'PASS')) return 'BLOCKED'
  return 'PASS'
}
