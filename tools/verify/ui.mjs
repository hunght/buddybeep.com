import { adapterFixtures } from './adapter-fixtures.mjs'
import { chromium } from 'playwright'
import { PNG } from 'pngjs'
import pixelmatch from 'pixelmatch'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'

// Offline browser fixture. No extension is installed and no profile or network is shared.
function fixture() {
  localStorage.clear()
  const event = { addListener() {}, removeListener() {}, hasListener: () => false }
  const respond =
    (value) =>
    (...args) =>
      typeof args.at(-1) === 'function' ? args.at(-1)(value) : Promise.resolve(value)
  const data = {}
  const area = {
    onChanged: event,
    get: respond(data),
    set: (v, cb) => {
      Object.assign(data, v)
      return respond()(cb)
    },
    remove: respond(),
  }
  const chats = []
  Object.assign((window.chrome ??= {}), {
    runtime: {
      id: 'offline-test',
      getManifest: () => ({ version: 'test' }),
      getURL: (p) => location.origin + '/' + p,
      onMessage: event,
      sendMessage: respond({}),
    },
    commands: { getAll: respond([]) },
    alarms: { create: respond(), clear: respond(), getAll: respond([]), onAlarm: event },
    storage: { sync: area, local: area, session: area, onChanged: event },
    permissions: {
      contains: respond(true),
      request: respond(true),
      getAll: respond({ origins: ['https://chatgpt.com/*', 'https://grok.com/*'] }),
      remove: respond(true),
    },
    i18n: { getUILanguage: () => 'en', getMessage: (k) => k },
    tabs: { query: respond([]), create: async ({ url }) => ({ id: chats.push({ url, turn: 0 }) }) },
    scripting: {
      executeScript: async ({ target, args: [[action, text, , provider]] }) => {
        const chat = chats[target.tabId - 1]
        const domain = { gemini: 'gemini.google.com', chatgptWeb: 'chatgpt.com', claudeWeb: 'claude.ai', grok: 'grok.com' }[provider]
        if (new URL(chat.url).hostname !== domain) throw Error('Provider mismatch')
        if (action === 'attach') return [{ result: { ready: true } }]
        if (action === 'send') {
          chat.turn++
          if (chat.turn === 1) {
            chat.number = Number(text.match(/number (\d+)/)?.[1])
            chat.isImage = /generate an image/i.test(text)
          }
          chat.toolReply = undefined
          if (provider === 'gemini') {
            if (text.includes('<buddy_tool_result tool="ask_participant">')) {
              chat.toolReply = 'Synthesized with Claude: composite index verified.'
            } else if (text.includes('tool-ask-fixture')) {
              chat.toolReply =
                'Asking Claude now.\n<buddy_tool>{"tool":"ask_participant","args":{"handle":"Claude","question":"Verify the SQL index"}}</buddy_tool>'
            } else if (text.includes('tool-approval-fixture')) {
              chat.toolReply =
                '<buddy_tool>{"tool":"read_active_tab","args":{}}</buddy_tool>'
            }
          }
        }
        const reply = chat.toolReply ?? (chat.number ? String(chat.number + chat.turn - 1) : domain + ' reply ' + chat.turn)
        const color = provider === 'chatgptWeb' ? '%2310b981' : '%238b5cf6'
        const imgSrc = `data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240"><rect width="320" height="240" fill="${color}"/><text x="20" y="128" fill="white" font-size="22">${domain}</text></svg>`
        const images = chat.isImage ? [{ src: imgSrc, alt: 'Generated image' }] : undefined
        return [
          {
            result:
              action === 'read'
                ? { id: String(chat.turn), text: reply, ...(images ? { images } : {}), done: true }
                : { ready: true },
          },
        ]
      },
    },
  })
}

export function compareImage(name, bytes, dir, record) {
  const file = name + '.png'
  const reference = join('tools/verify/images', file)
  writeFileSync(join(dir, file), bytes)
  if (!existsSync(reference)) return record('L5', name, 'BLOCKED', 'Missing reference image', file)
  const a = PNG.sync.read(bytes)
  const b = PNG.sync.read(readFileSync(reference))
  if (a.width !== b.width || a.height !== b.height) return record('L5', name, 'FAIL', 'Viewport changed', file)
  const diff = new PNG({ width: a.width, height: a.height })
  const pixels = pixelmatch(a.data, b.data, diff.data, a.width, a.height, { threshold: 0.12 })
  const failed = pixels > a.width * a.height * 0.001
  if (failed) writeFileSync(join(dir, name + '-diff.png'), PNG.sync.write(diff))
  record('L5', name, failed ? 'FAIL' : 'PASS', pixels + ' changed pixels', file)
}

export async function browserChecks({ build, dir, ui, visual, record }) {
  const browser = await chromium.launch({ headless: true })
  try {
    if (ui) await adapterFixtures(browser, record)
    const ctx = await browser.newContext({
      offline: true,
      locale: 'en-US',
      timezoneId: 'UTC',
      colorScheme: 'light',
      serviceWorkers: 'block',
    })
    await ctx.route('**/*', (route) => {
      const u = new URL(route.request().url())
      if (u.origin === 'http://127.0.0.1:8787' && u.pathname === '/mcp') {
        let reqBody = {}
        try {
          reqBody = JSON.parse(route.request().postData() || '{}')
        } catch {}
        if (reqBody.method === 'initialize') {
          return route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({ jsonrpc: '2.0', id: reqBody.id, result: {} }),
          })
        }
        if (reqBody.method === 'tools/list') {
          return route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              jsonrpc: '2.0',
              id: reqBody.id,
              result: {
                tools: [
                  {
                    name: 'ping_agent',
                    description: 'Ping an external agent',
                    inputSchema: { type: 'object', properties: { msg: { type: 'string' } } },
                  },
                ],
              },
            }),
          })
        }
        if (reqBody.method === 'tools/call') {
          return route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              jsonrpc: '2.0',
              id: reqBody.id,
              result: { content: [{ type: 'text', text: 'pong from mcp' }] },
            }),
          })
        }
      }
      if (u.origin !== 'https://buddy.test' || !/^\/[\w./-]+$/.test(u.pathname)) return route.abort()
      const path = join(build, u.pathname)
      return existsSync(path) ? route.fulfill({ path }) : route.fulfill({ status: 404 })
    })
    await ctx.addInitScript(fixture)
    for (const [name, width, height, path] of [
      ['full-app', 1280, 820, 'app.html#/chat/gemini'],
      ['battle-arena', 1280, 820, 'app.html#/battle'],
      ['bots-hub', 1280, 820, 'app.html#/bots'],
      ['group-chat', 1280, 820, 'app.html#/group'],
      ['prompts', 1280, 820, 'app.html#/prompts'],
      ['side-panel', 400, 780, 'sidepanel.html'],
      ['settings', 1280, 820, 'app.html#/setting'],
      ['diagnostics', 1280, 820, 'app.html#/diagnostics'],
    ]) {
      const page = await ctx.newPage()
      page.setDefaultTimeout(6000)
      const errors = []
      page.on('pageerror', (e) => errors.push(e.name))
      const button = (label) => page.getByRole('button', { name: label, exact: true })
      let step = 'load'
      let captured = false
      try {
        await page.setViewportSize({ width, height })
        await page.goto('https://buddy.test/' + path)
        if (name === 'settings') await page.getByText('Chatbots', { exact: true }).waitFor()
        else if (name === 'diagnostics') {
          await button('Run test for Gemini').waitFor()
          await button('Run test for ChatGPT').waitFor()
        } else if (name === 'battle-arena') {
          await page.getByRole('heading', { name: 'AI Battle Arena' }).waitFor()
          await button('Battle').waitFor()
        } else if (name === 'bots-hub') {
          await page.getByText('Buddy Chief').first().waitFor()
          await page.getByText('Routines').waitFor()
        } else if (name === 'group-chat') {
          await page.getByRole('heading', { name: 'Group Chat' }).waitFor()
          await button('Send').waitFor()
        } else if (name === 'prompts') {
          await page.getByRole('heading', { name: 'Prompt Library' }).waitFor()
          await page.getByPlaceholder(/Search prompts/i).waitFor()
        } else await button('Send').waitFor()
        await page.evaluate(() => document.fonts.ready.then(() => true))
        await page.mouse.move(width - 2, height - 2)
        await page.addStyleTag({
          content: '* { animation:none!important; transition:none!important; caret-color:transparent!important }',
        })
        if (visual) {
          step = 'capture'
          const bytes = await page.screenshot({ animations: 'disabled', caret: 'hide' })
          compareImage(name, bytes, dir, record)
          captured = true
        }
        if (ui) {
          const send = async (prompt, expected) => {
            step = 'submit and read ' + expected
            await page.locator('textarea[name=input]').fill(prompt)
            await button('Send').click()
            await button('Stop').waitFor()
            await page.getByText(expected, { exact: true }).last().waitFor()
            await button('Send').waitFor()
          }
          if (name === 'full-app') {
            step = 'send to gemini'
            await send('fixture', 'gemini.google.com reply 1')
            for (const [id, host, turn] of [
              ['chatgptWeb', 'chatgpt.com', 1],
              ['claudeWeb', 'claude.ai', 1],
              ['grok', 'grok.com', 1],
              ['chatgptWeb', 'chatgpt.com', 2],
            ]) {
              step = 'navigate to ' + id
              await page.locator('a[href="/chat/' + id + '"]').click()
              await page.waitForURL('**/app.html#/chat/' + id)
              await send('fixture', host + ' reply ' + turn)
            }
          } else if (name === 'battle-arena') {
            step = 'surprise me prompt fill'
            await button('Surprise Me').click()
            await page.waitForFunction(
              () => (document.querySelector('textarea[name=input]')?.value?.length ?? 0) > 10,
            )

            step = 'select web contenders'
            await button('Gemini').click()
            await page.getByRole('menuitem', { name: 'ChatGPT', exact: true }).click()
            await button('ChatGPT').waitFor()

            step = 'blind arena duel and reveal'
            await page.getByRole('tab', { name: 'Blind Arena' }).click()
            await page.locator('textarea[name=input]').fill('Blind fixture challenge')
            await button('Battle').click()
            await page.getByText('Contender A').first().waitFor()
            await page.getByText('Contender B').first().waitFor()
            await page.getByText('chatgpt.com reply 1', { exact: true }).waitFor()
            await page.getByText('claude.ai reply 1', { exact: true }).waitFor()
            await button('Vote Contender A').click()
            await page.getByText(/Elo/).first().waitFor()

            step = 'leaderboard drawer'
            await button('Leaderboard').click()
            await page.getByText('Local Leaderboard').waitFor()
            await page.getByRole('button', { name: 'Close Leaderboard' }).click()

            step = 'history button and replay saved battle'
            await button('History').click()
            await page.getByText('Battle History').waitFor()
            await page.getByPlaceholder(/Search history/i).fill('Blind')
            await page.getByRole('button', { name: /Blind fixture challenge/ }).click()
            await page.getByText('Viewing saved battle').waitFor()
            await page.getByText('chatgpt.com reply 1', { exact: true }).waitFor()
            await page.getByText('claude.ai reply 1', { exact: true }).waitFor()
            await button('Back to Live').click()
            await page.getByRole('button', { name: 'Close Leaderboard' }).click()

            step = 'ai judge mode'
            await page.getByRole('tab', { name: 'AI Judge' }).click()
            await page.locator('textarea[name=input]').fill('Judge fixture prompt')
            await button('Battle').click()
            await page.getByText('chatgpt.com reply 1', { exact: true }).waitFor()
            await page.getByText('claude.ai reply 1', { exact: true }).waitFor()
            await button('Summon AI Judge').click()
            await page.getByText('grok.com reply 1', { exact: true }).waitFor()

            step = 'debate mode rebuttal'
            await page.getByRole('tab', { name: 'Debate Ring' }).click()
            await page.locator('textarea[name=input]').fill('Debate motion fixture')
            await button('Battle').click()
            await page.getByText('chatgpt.com reply 1', { exact: true }).waitFor()
            await page.getByText('claude.ai reply 1', { exact: true }).waitFor()
            await button('Next Round: Rebuttal').click()
            await page.getByText('chatgpt.com reply 2', { exact: true }).waitFor()
            await page.getByText('claude.ai reply 2', { exact: true }).waitFor()

            step = 'gauntlet mode streak and next challenger'
            await page.getByRole('tab', { name: 'Gauntlet' }).click()
            await page.locator('textarea[name=input]').fill('Gauntlet fixture prompt')
            await button('Battle').click()
            await page.getByText('chatgpt.com reply 1', { exact: true }).waitFor()
            await page.getByText('claude.ai reply 1', { exact: true }).waitFor()
            await button('Vote ChatGPT').click()
            await page.getByText('Streak 1').waitFor()
            await button('Next Challenger').click()

            step = 'image arena generated output and split slider'
            await page.getByRole('tab', { name: 'Image Arena' }).click()
            await button('Attach image').waitFor()
            await page.locator('textarea[name=input]').fill('Generate an image of a neon ramen shop')
            await button('Battle').click()
            await page.waitForFunction(
              () => document.querySelectorAll('img[alt="Generated image"]').length === 2,
            )
            await button('Compare Slider').click()
            await page.locator('input[aria-label="Compare slider"]').waitFor()
            await page.getByRole('button', { name: 'Close image compare' }).click()
            await button('Tie').click()

            step = 'unvoted battle persists across route switch and restores on stage'
            await page.getByRole('tab', { name: 'Classic Duel' }).click()
            await page.locator('textarea[name=input]').fill('Unvoted persistence fixture')
            await button('Battle').click()
            await page.getByText('Unvoted persistence fixture').waitFor()
            await page.getByRole('button', { name: 'Vote ChatGPT' }).waitFor().catch(async () => {
              await page.getByRole('button', { name: 'Tie', exact: true }).waitFor()
            })
            await page.locator('a[href="/prompts"]').click()
            await page.getByRole('heading', { name: 'Prompt Library' }).waitFor()
            await page.locator('a[href="/battle"]').click()
            await page.getByRole('heading', { name: 'AI Battle Arena' }).waitFor()
            await page.getByText('Unvoted persistence fixture').waitFor()
            await button('History').click()
            await page.getByPlaceholder(/Search history/i).fill('Unvoted persistence fixture')
            await page.getByText('Unvoted', { exact: true }).first().waitFor()
            await page.getByRole('button', { name: 'Close Leaderboard' }).click()
          } else if (name === 'bots-hub') {
            step = 'starter bots and inspector visible'
            await page.getByText('Idea Researcher').first().waitFor()
            await page.getByText('Code Architect').first().waitFor()
            await page.getByText('Launch Marketer').first().waitFor()

            step = 'floating @ mention picker and delegation report'
            await page.locator('textarea[name=bot-input]').fill('@')
            await page.getByRole('option', { name: /Code Architect/ }).waitFor()
            await page.getByRole('option', { name: /Code Architect/ }).click()
            await page.locator('textarea[name=bot-input]').fill('@Code Architect review auth')
            await page.getByRole('button', { name: 'Send message' }).click()
            await page.locator('section').getByText('claude.ai reply 1', { exact: true }).first().waitFor()

            step = 'toggle routine switch and run now'
            const sw = page.getByRole('switch', { name: 'Toggle Research bots progress check' })
            await sw.click()
            assert.equal(await sw.getAttribute('aria-checked'), 'true')
            await page.getByRole('button', { name: 'Run Research bots progress check now' }).click()
            await page.locator('section').getByText('gemini.google.com reply 1', { exact: true }).first().waitFor()

            step = 'save note to bot library'
            const inspector = page.locator('aside[aria-label="Bot inspector"]')
            await inspector.getByRole('tab', { name: 'Library' }).click()
            await inspector.getByRole('button', { name: /Add note/ }).click()
            await inspector.getByPlaceholder('Title').fill('Sprint Spec')
            await inspector.getByPlaceholder(/Saved output/).fill('Ship Bots Hub')
            await inspector.getByRole('button', { name: 'Save', exact: true }).click()
            await inspector.getByText('Sprint Spec').waitFor()

            step = 'create custom specialist bot'
            await page.getByRole('button', { name: 'Create new bot' }).click()
            await page.getByLabel('Bot name').fill('Security Auditor')
            await page.getByRole('button', { name: 'Create Bot' }).click()
            await page.getByText('Security Auditor').first().waitFor()
          } else if (name === 'group-chat') {
            step = 'resize to 4 bots'
            await button('3 bots').click()
            await page.getByText('@Claude').first().waitFor()
            await button('4 bots').click()
            await page.getByText('@Grok').first().waitFor()

            step = 'broadcast to all 4 bots simultaneously'
            await page.locator('textarea[name=input]').fill('Group 4-bot fixture')
            await button('Send').click()
            await page.getByText('gemini.google.com reply 1', { exact: true }).waitFor()
            await page.getByText('chatgpt.com reply 1', { exact: true }).waitFor()
            await page.getByText('claude.ai reply 1', { exact: true }).waitFor()
            await page.getByText('grok.com reply 1', { exact: true }).waitFor()

            step = 'switch to grid view and back to thread'
            await button('Grid').click()
            await page.getByText('gemini.google.com reply 1', { exact: true }).waitFor()
            await page.getByText('grok.com reply 1', { exact: true }).waitFor()
            await button('Thread').click()

            step = 'targeted @mention routes only to Claude'
            await page.locator('textarea[name=input]').fill('@Claude summarize the team view')
            await button('Send').click()
            await page.getByText('claude.ai reply 2', { exact: true }).waitFor()

            step = 'relay mode discuss round'
            await button('Relay').click()
            await button('Discuss Round').click()
            await page.getByText('gemini.google.com reply 2', { exact: true }).waitFor()
            await page.getByText('grok.com reply 2', { exact: true }).waitFor()

            step = 'room persists across route switch'
            await page.locator('a[href="/prompts"]').click()
            await page.getByRole('heading', { name: 'Prompt Library' }).waitFor()
            await page.locator('a[href="/group"]').click()
            await page.getByRole('heading', { name: 'Group Chat' }).waitFor()
            await page.getByText('Group 4-bot fixture').first().waitFor()
            await button('Rooms').click()
            await page.getByText('Saved Rooms').waitFor()
            await page.getByRole('button', { name: 'Close Rooms' }).click()

            step = 'tools ask_participant auto-run and external tool approval skip'
            await button('Tools').click()
            await page.getByText('Room Scratchpad').waitFor()
            await page.locator('textarea[name=input]').fill('@Gemini tool-ask-fixture')
            await button('Send').click()
            await page.getByText('ask_participant', { exact: true }).waitFor()
            await page.getByText('Synthesized with Claude: composite index verified.').waitFor()
            await page.locator('textarea[name=input]').fill('@Gemini tool-approval-fixture')
            await button('Send').click()
            await page.getByText('Approval needed').waitFor()
            await button('Skip').click()
            await page.getByText('Skipped').waitFor()
          } else if (name === 'prompts') {
            step = 'trending prompts visible'
            await page.getByText('Interview Me First (Anti-Fluff)').waitFor()
            await page.getByText('Vibe-Code Full-Stack Blueprint').waitFor()

            step = 'filter image gen category'
            await page.getByRole('button', { name: /Image Gen/ }).click()
            await page.getByText('Photoreal Studio Product Shot').waitFor()

            step = 'search prompts'
            await page.getByRole('button', { name: /^All\b/ }).click()
            await page.getByPlaceholder(/Search prompts/i).fill('Bug')
            await page.getByText('Root-Cause Bug Hunter').waitFor()
            await page.getByPlaceholder(/Search prompts/i).fill('')

            step = 'favorite prompt and view tab'
            await page.getByRole('button', { name: 'Favorite Root-Cause Bug Hunter' }).click()
            await page.getByRole('tab', { name: /Favorites \(1\)/ }).click()
            await page.getByText('Root-Cause Bug Hunter').waitFor()

            step = 'create custom prompt'
            await page.getByRole('tab', { name: /My Prompts/ }).click()
            await page.getByRole('button', { name: 'New Prompt' }).click()
            await page.locator('input[name="title"]').fill('Release Checklist')
            await page.locator('textarea[name="prompt"]').fill('Verify tests, audit, and changelog.')
            await page.getByRole('button', { name: /Save/i }).click()
            await page.getByText('Release Checklist').waitFor()

            step = 'fill modal battle handoff'
            await page.getByRole('tab', { name: 'Discover' }).click()
            await page.getByRole('button', { name: /Image Gen/ }).click()
            const shotCard = page.locator('article').filter({ hasText: 'Photoreal Studio Product Shot' })
            await shotCard.getByRole('button', { name: 'Battle' }).click()
            await page.getByRole('dialog', { name: /Fill variables for Photoreal Studio Product Shot/ }).waitFor()
            await page.getByPlaceholder(/Enter product/i).fill('matte espresso tumbler')
            await page.getByRole('button', { name: 'Battle in Image Arena' }).click()
            await page.waitForURL('**/app.html#/battle')
            await page.waitForFunction(
              () => (document.querySelector('textarea[name=input]')?.value ?? '').includes('matte espresso tumbler'),
            )
          } else if (name === 'side-panel') {
            step = 'narrow 360px overflow check'
            await page.setViewportSize({ width: 360, height: 780 })
            const overflow360 = await page.evaluate(
              () => document.documentElement.scrollWidth > window.innerWidth,
            )
            assert.equal(overflow360, false)
            await page.setViewportSize({ width, height })
            step = 'slash prompt popover'
            await page.locator('textarea[name=input]').fill('/tl')
            await page.getByRole('option', { name: /\/tldr/ }).waitFor()
            await page.locator('textarea[name=input]').fill('')
            step = 'switch provider'
            await button('Gemini').click()
            await page.getByRole('menuitem', { name: 'Claude', exact: true }).click()
            await button('Claude').waitFor()
            await send('side panel fixture', 'claude.ai reply 1')
            step = 'side panel battle 360px overflow check'
            await button('Claude').click()
            await page.getByRole('menuitem', { name: 'AI Battle Arena…' }).click()
            await page.setViewportSize({ width: 360, height: 780 })
            await button('Compare').waitFor()
            const battleOverflow360 = await page.evaluate(
              () => document.documentElement.scrollWidth > window.innerWidth,
            )
            assert.equal(battleOverflow360, false)
            step = 'side panel group chat 360px overflow check'
            await page.locator('header').getByRole('button', { name: 'Claude', exact: true }).click()
            await page.getByRole('menuitem', { name: 'Group Chat (2–4 bots)…' }).click()
            await button('4 bots').waitFor()
            const groupOverflow360 = await page.evaluate(
              () => document.documentElement.scrollWidth > window.innerWidth,
            )
            assert.equal(groupOverflow360, false)
            await page.setViewportSize({ width, height })
          } else if (name === 'settings') {
            step = 'toggle provider'
            const box = page.locator('#bot-checkbox-grok')
            await box.uncheck()
            assert.equal(await box.isChecked(), false)
            await box.check()
            step = 'mcp servers tab add sync and remove'
            await page.getByRole('tab', { name: 'MCP Servers' }).click()
            await page.getByLabel('MCP server name').fill('Demo')
            await page.getByLabel('MCP server URL').fill('http://127.0.0.1:8787/mcp')
            await button('Add & Sync Tools').click()
            await page.getByText('mcp_demo_ping_agent').waitFor()
            await page.getByRole('button', { name: 'Remove Demo' }).click()
            await page.getByText('No MCP servers configured yet.').waitFor()
            step = 'privacy tab permission audit'
            await page.getByRole('tab', { name: 'Privacy & Data' }).click()
            await page.getByText('Inspect & Revoke Site Permissions').waitFor()
          } else {
            step = 'diagnostic follow-up'
            await button('Run test for ChatGPT').click()
            await page.getByText(/Both answers matched/).waitFor()
          }
        }
        step = 'uncaught page error'
        assert.equal(errors.length, 0)
        if (ui) record('L3', name, 'PASS', 'Offline UI fixture')
      } catch (err) {
        const why = step + ' · ' + err.name + (errors.length ? ' · ' + errors[0] : '')
        if (ui) {
          const file = name + '-failure.png'
          await page.screenshot({ path: join(dir, file), timeout: 3000 }).catch(() => {})
          record('L3', name, 'FAIL', why, existsSync(join(dir, file)) ? file : undefined)
        }
        if (visual && !captured) record('L5', name, 'FAIL', why)
      } finally {
        await page.close()
      }
    }
  } finally {
    await browser.close()
  }
}
