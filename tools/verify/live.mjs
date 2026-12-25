import { chromium } from 'playwright'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { existsSync, lstatSync, mkdirSync, realpathSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline/promises'
import { randomInt } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'
import { providerAction } from '../../src/app/bots/browser-chat/page.ts'
import { providers, reservePair } from './policy.mjs'

const home = join(homedir(), '.buddybeep-qa')
const sites = {
  gemini: [
    'https://gemini.google.com/app',
    '[aria-label*="Google Account" i],a[href*="SignOutOptions"],button[aria-label*="Google Account" i]',
  ],
  chatgptWeb: [
    'https://chatgpt.com/',
    '[data-testid="accounts-profile-button"],button[aria-label*="profile" i],a[href^="/c/"]',
  ],
  claudeWeb: [
    'https://claude.ai/new',
    'a[href^="/chat/"],button[aria-label*="usage limits" i],[data-testid="user-menu-button"]',
  ],
  grok: ['https://grok.com/', 'button[aria-label^="Account menu for"]'],
}

// Only public provider pages in explicitly provisioned QA profiles. Never attach to Chrome.
async function withSession(id, setup, fn) {
  if (!providers.includes(id)) throw Error('Unknown provider')
  const profile = join(home, id)
  const marker = join(profile, 'dedicated.local')
  if (!setup && !existsSync(marker)) return ['BLOCKED', 'Dedicated test account not provisioned']
  mkdirSync(profile, { mode: 0o700, recursive: true })
  if (realpathSync(profile) !== profile || lstatSync(profile).mode & 0o077) return ['BLOCKED', 'Unsafe QA directory']
  const context = await chromium.launchPersistentContext(profile, {
    headless: !setup,
    locale: 'en-US',
    channel: 'chromium',
  })
  try {
    const [url, indicator] = sites[id]
    const page = await context.newPage()
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 })
    if (setup) {
      const input = createInterface({ input: process.stdin, output: process.stdout })
      try {
        const answer = await input.question(
          'Sign in with a dedicated test account only. Type DEDICATED to approve automated tests on this account: ',
        )
        if (answer !== 'DEDICATED') return ['BLOCKED', 'Setup cancelled']
      } finally {
        input.close()
      }
      await page.goto(url, { waitUntil: 'domcontentloaded' })
    }
    try {
      await page.locator(indicator).first().waitFor({ state: 'attached', timeout: 15000 })
      if (new URL(page.url()).origin !== new URL(url).origin) throw Error()
    } catch {
      return ['BLOCKED', 'Sign-in or account indicator unavailable']
    }
    if (setup) {
      writeFileSync(marker, 'dedicated\n', { mode: 0o600 })
      return ['PASS', 'Dedicated account provisioned']
    }
    return await fn(page)
  } finally {
    await context.close()
  }
}

export async function provision(id) {
  if (!process.stdin.isTTY || !providers.includes(id))
    throw Error('Choose chatgptWeb, claudeWeb or grok in an interactive terminal')
  const [status, detail] = await withSession(id, true)
  console.log(status, detail)
  if (status !== 'PASS') process.exitCode = 2
}

// Exercise only the public-site adapter. The installed extension and browser internals are out of scope.
export async function testProvider(page, id, claim) {
  const n = randomInt(100, 900)
  let previous = ''
  const day = new Date().toDateString()
  let reserved = false
  const invoke = (action, prompt = '') => page.evaluate(providerAction, [action, prompt, previous, id])
  const prompts = [
    `Reply with only the number ${n}. Use digits only.`,
    'Add one to your previous answer. Reply with digits only.',
  ]
  for (const [i, prompt] of prompts.entries()) {
    for (const action of ['compose', 'send', 'read']) {
      const end = Date.now() + (action === 'read' ? 180000 : 20000)
      let result
      do {
        if (new Date().toDateString() !== day) return ['BLOCKED', 'Day changed during test']
        if (!reserved) {
          if (!claim()) return ['BLOCKED', 'Daily budget exhausted']
          reserved = true
        }
        result = await invoke(action, action === 'read' ? '' : prompt)
        if (result.error)
          return [
            /usage credits|limit|sign in/i.test(result.error) ? 'BLOCKED' : 'FAIL',
            `Turn ${i + 1} · ${action} rejected`,
          ]
        if (result.ready || result.done) break
        await delay(500)
      } while (Date.now() < end)
      if (action === 'read' && result.done) {
        if (result.text.trim() !== String(n + i) || result.id === previous)
          return ['FAIL', `Turn ${i + 1} · reply mismatch`]
        previous = result.id
      } else if (!result.ready) return ['FAIL', `Turn ${i + 1} · ${action} timed out`]
    }
  }
  return ['PASS', 'Two matching replies in a dedicated provider conversation']
}

export async function liveCheck(id) {
  try {
    return await withSession(id, false, (page) => testProvider(page, id, () => reservePair(home, id)))
  } catch (error) {
    return ['BLOCKED', error.name === 'TimeoutError' ? 'Provider navigation timeout' : 'QA session unavailable']
  }
}
