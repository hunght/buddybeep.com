import assert from 'node:assert/strict'
import test from 'node:test'
import {
  extractPromptVariables,
  fillPromptVariables,
  filterPromptCatalog,
  formatVariableLabel,
  PROMPT_CATEGORIES,
  TRENDING_PROMPTS,
} from './prompt-catalog.ts'

test('TRENDING_PROMPTS has unique IDs, covers all categories, has trending picks, and tags image prompts', () => {
  const ids = TRENDING_PROMPTS.map((p) => p.id)
  assert.equal(new Set(ids).size, ids.length, 'Expected unique prompt IDs')

  const trending = TRENDING_PROMPTS.filter((p) => p.trending)
  assert.ok(trending.length >= 6, 'Expected at least 6 trending prompts')

  const domainCategories = PROMPT_CATEGORIES.map((c) => c.id).filter((id) => id !== 'all' && id !== 'trending')
  for (const cat of domainCategories) {
    assert.ok(
      TRENDING_PROMPTS.some((p) => p.category === cat),
      `Expected prompts in category ${cat}`,
    )
  }

  for (const item of TRENDING_PROMPTS.filter((p) => p.category === 'image')) {
    assert.equal(item.recommendedMode, 'image', `Expected image prompt ${item.id} to recommend image mode`)
  }
})

test('extractPromptVariables deduplicates and trims placeholders', () => {
  assert.deepEqual(
    extractPromptVariables('Build {{app_idea}} with {{ stack }} and test {{app_idea}}.'),
    ['app_idea', 'stack'],
  )
  assert.deepEqual(extractPromptVariables('No variables here.'), [])
})

test('fillPromptVariables replaces provided values and preserves blank placeholders', () => {
  const tpl = 'Compare {{option_a}} vs {{option_b}} for {{option_a}} users.'
  assert.equal(
    fillPromptVariables(tpl, { option_a: 'SQLite', option_b: '' }),
    'Compare SQLite vs {{option_b}} for SQLite users.',
  )
  assert.equal(
    fillPromptVariables(tpl, { option_a: 'SQLite', option_b: 'Postgres' }),
    'Compare SQLite vs Postgres for SQLite users.',
  )
  assert.equal(formatVariableLabel('code_or_error'), 'Code Or Error')
})

test('filterPromptCatalog filters by category, trending, favorites, and search query', () => {
  const trending = filterPromptCatalog(TRENDING_PROMPTS, {
    category: 'trending',
    query: '',
    favoriteIds: [],
  })
  assert.ok(trending.length > 0 && trending.every((p) => p.trending))

  const favs = filterPromptCatalog(TRENDING_PROMPTS, {
    category: 'favorites',
    query: '',
    favoriteIds: ['code-root-cause-bug', 'img-nano-banana-studio'],
  })
  assert.equal(favs.length, 2)

  const byTag = filterPromptCatalog(TRENDING_PROMPTS, {
    category: 'all',
    query: 'nano-banana',
    favoriteIds: [],
  })
  assert.ok(byTag.some((p) => p.id === 'img-nano-banana-studio'))

  const byCategoryAndQuery = filterPromptCatalog(TRENDING_PROMPTS, {
    category: 'coding',
    query: 'sql',
    favoriteIds: [],
  })
  assert.equal(byCategoryAndQuery.length, 1)
  assert.equal(byCategoryAndQuery[0].id, 'code-sql-optimizer')
})
