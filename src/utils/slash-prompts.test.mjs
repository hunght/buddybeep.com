import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  applyPromptTemplate,
  BUILT_IN_SLASH_PROMPTS,
  filterSlashPrompts,
  needsPageContext,
  toSlashCommand,
} from './slash-prompts.ts'

test('filterSlashPrompts matches command and display name', () => {
  assert.equal(filterSlashPrompts('/', BUILT_IN_SLASH_PROMPTS).length, 3)
  assert.deepEqual(
    filterSlashPrompts('/tl', BUILT_IN_SLASH_PROMPTS).map((p) => p.command),
    ['tldr'],
  )
  assert.deepEqual(
    filterSlashPrompts('/xyzzy', BUILT_IN_SLASH_PROMPTS).map((p) => p.command),
    [],
  )
  assert.deepEqual(
    filterSlashPrompts('/example', BUILT_IN_SLASH_PROMPTS).map((p) => p.command),
    ['explain'],
  )
})

test('applyPromptTemplate substitutes {{page}} or removes blank placeholder', () => {
  assert.equal(needsPageContext('Hi {{page}}'), true)
  assert.equal(needsPageContext('No placeholder'), false)
  assert.equal(applyPromptTemplate('Summarize:\n{{page}}', 'Article body'), 'Summarize:\nArticle body')
  assert.equal(applyPromptTemplate('Summarize:\n\n{{page}}', ''), 'Summarize:')
  assert.equal(applyPromptTemplate('Plain text', 'Ignored'), 'Plain text')
})

test('toSlashCommand slugifies names', () => {
  assert.equal(toSlashCommand('Code Review Helper!'), 'code-review-helper')
  assert.equal(toSlashCommand('***'), 'prompt')
})
