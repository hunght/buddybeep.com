import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildAzureOpenAIEndpoint, isAllowedApiHost, sanitizeHref } from './security.ts'

test('isAllowedApiHost accepts HTTPS and localhost HTTP without credentials', () => {
  assert.equal(isAllowedApiHost('https://api.openai.com'), true)
  assert.equal(isAllowedApiHost('https://proxy.example.com/custom'), true)
  assert.equal(isAllowedApiHost('http://localhost:11434'), true)
  assert.equal(isAllowedApiHost('http://127.0.0.1:8080'), true)
  assert.equal(isAllowedApiHost('http://[::1]:8080'), true)
})

test('isAllowedApiHost rejects remote HTTP, embedded credentials, and non-HTTP schemes', () => {
  assert.equal(isAllowedApiHost('http://remote.example'), false)
  assert.equal(isAllowedApiHost('https://user:pass@api.openai.com'), false)
  assert.equal(isAllowedApiHost('https://token@api.openai.com'), false)
  assert.equal(isAllowedApiHost('javascript:alert(1)'), false)
  assert.equal(isAllowedApiHost('ftp://api.openai.com'), false)
  assert.equal(isAllowedApiHost('not a url'), false)
})

test('buildAzureOpenAIEndpoint builds valid endpoint and rejects host/path injection', () => {
  assert.equal(
    buildAzureOpenAIEndpoint('my-instance', 'gpt-4_turbo.1'),
    'https://my-instance.openai.azure.com/openai/deployments/gpt-4_turbo.1/chat/completions?api-version=2023-03-15-preview',
  )
  assert.throws(() => buildAzureOpenAIEndpoint('evil.com#', 'gpt-4'), /Invalid Azure OpenAI/)
  assert.throws(() => buildAzureOpenAIEndpoint('a.b/c', 'gpt-4'), /Invalid Azure OpenAI/)
  assert.throws(() => buildAzureOpenAIEndpoint('-leading', 'gpt-4'), /Invalid Azure OpenAI/)
  assert.throws(() => buildAzureOpenAIEndpoint('my-instance', '../admin'), /Invalid Azure OpenAI/)
  assert.throws(() => buildAzureOpenAIEndpoint('my-instance', '..'), /Invalid Azure OpenAI/)
  assert.throws(() => buildAzureOpenAIEndpoint('my-instance', ''), /Invalid Azure OpenAI/)
})

test('sanitizeHref allows safe links and rejects dangerous or protocol-relative URLs', () => {
  assert.equal(sanitizeHref('https://example.com/path'), 'https://example.com/path')
  assert.equal(sanitizeHref('http://example.com'), 'http://example.com')
  assert.equal(sanitizeHref('mailto:test@example.com'), 'mailto:test@example.com')
  assert.equal(sanitizeHref('#section'), '#section')
  assert.equal(sanitizeHref('/docs/start'), '/docs/start')
  assert.equal(sanitizeHref('javascript:alert(1)'), undefined)
  assert.equal(sanitizeHref('data:text/html,<script>alert(1)</script>'), undefined)
  assert.equal(sanitizeHref('//evil.com/phish'), undefined)
  assert.equal(sanitizeHref(undefined), undefined)
})
