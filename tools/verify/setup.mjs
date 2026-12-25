import { provision } from './live.mjs'
process.umask(0o077)
try {
  await provision(process.argv.at(-1))
} catch {
  console.error(
    'Setup failed. Use an interactive terminal, install Playwright Chromium and specify chatgptWeb, claudeWeb or grok.',
  )
  process.exitCode = 2
}
