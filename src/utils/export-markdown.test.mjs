import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildExportFilename, formatChatAsMarkdown } from './export-markdown.ts'

const sampleDate = new Date('2026-12-24T08:00:00.000Z')

test('formatChatAsMarkdown includes Obsidian YAML frontmatter and skips empty/error messages', () => {
  const md = formatChatAsMarkdown({
    botName: 'Claude (Web)',
    date: sampleDate,
    includeFrontmatter: true,
    messages: [
      { author: 'user', text: 'Hello!' },
      { author: 'claudeWeb', text: '' },
      { author: 'claudeWeb', text: 'Should skip', error: { message: 'limit' } },
      { author: 'claudeWeb', text: 'Hi there.' },
    ],
  })
  assert.match(md, /^---\ntitle: "Claude \(Web\) chat"\nmodel: "Claude \(Web\)"\ndate: 2026-12-24T08:00:00\.000Z\nsource: buddybeep\n---/)
  assert.match(md, /### User\n\nHello!/)
  assert.match(md, /### Claude \(Web\)\n\nHi there\./)
  assert.doesNotMatch(md, /Should skip/)
})

test('formatChatAsMarkdown omits frontmatter when disabled', () => {
  const md = formatChatAsMarkdown({
    botName: 'Grok',
    includeFrontmatter: false,
    messages: [{ author: 'user', text: 'Ping' }],
  })
  assert.equal(md, '### User\n\nPing')
})

test('buildExportFilename creates clean slugged markdown filename', () => {
  assert.equal(buildExportFilename('ChatGPT (Web)', sampleDate), 'buddybeep-chatgpt-web-2026-12-24.md')
  assert.equal(buildExportFilename('!!!', sampleDate), 'buddybeep-chat-2026-12-24.md')
})
