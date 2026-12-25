import { test } from 'node:test'
import assert from 'node:assert/strict'
import { getYouTubeVideoId, parseCaptionXml } from './youtube-transcript.ts'

test('getYouTubeVideoId parses watch, shorts, and youtu.be URLs', () => {
  assert.equal(getYouTubeVideoId('https://www.youtube.com/watch?v=abc123XYZ'), 'abc123XYZ')
  assert.equal(getYouTubeVideoId('https://youtu.be/abc123XYZ?t=12'), 'abc123XYZ')
  assert.equal(getYouTubeVideoId('https://www.youtube.com/shorts/shortVid9'), 'shortVid9')
  assert.equal(getYouTubeVideoId('https://example.com/watch?v=abc123XYZ'), null)
  assert.equal(getYouTubeVideoId('not a url'), null)
})

test('parseCaptionXml extracts and decodes caption text cleanly', () => {
  const xml = `<?xml version="1.0" encoding="utf-8"?><transcript>
    <text start="0" dur="2">Hello &amp; welcome</text>
    <text start="2" dur="2">It&#39;s <b>great</b> here</text>
    <text start="4" dur="1">   </text>
  </transcript>`
  assert.equal(parseCaptionXml(xml), "Hello & welcome It's great here")
  assert.equal(parseCaptionXml('<transcript></transcript>'), '')
})
