import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseBingRss, webSearch } from '../bridge/search.mjs'

test('parses Bing RSS titles, links, encoded snippets and CDATA', () => {
  const rss = `<?xml version="1.0"?>
    <rss><channel>
      <item>
        <title>Gemini &amp; API docs</title>
        <link>https://ai.google.dev/gemini-api/docs</link>
        <description><![CDATA[Read <b>official</b> docs &amp; examples.]]></description>
      </item>
    </channel></rss>`

  assert.equal(
    parseBingRss(rss),
    '1. Gemini & API docs\nhttps://ai.google.dev/gemini-api/docs\nRead official docs & examples.',
  )
})

test('skips invalid and duplicate result URLs and caps result count', () => {
  const rss = `<rss><channel>
    <item><title>Unsafe</title><link>javascript:alert(1)</link></item>
    <item><title>First</title><link>https://example.com/</link></item>
    <item><title>Duplicate</title><link>https://example.com/</link></item>
    <item><title>Second</title><link>https://example.org/</link></item>
  </channel></rss>`

  assert.equal(
    parseBingRss(rss, 1),
    '1. First\nhttps://example.com/',
  )
})

test('webSearch sends an encoded query to Bing RSS and returns parsed results', async () => {
  let request
  const result = await webSearch('  Gemini API docs  ', async (url, options) => {
    request = { url: new URL(url), options }
    return {
      text: '<rss><channel><item><title>Gemini API</title><link>https://ai.google.dev/</link></item></channel></rss>',
    }
  })

  assert.equal(request.url.hostname, 'www.bing.com')
  assert.equal(request.url.pathname, '/search')
  assert.equal(request.url.searchParams.get('format'), 'rss')
  assert.equal(request.url.searchParams.get('q'), 'Gemini API docs')
  assert.equal(request.options.timeoutMs, 25_000)
  assert.match(result, /Gemini API\nhttps:\/\/ai\.google\.dev\//)
})

test('webSearch reports upstream HTTP failures clearly', async () => {
  await assert.rejects(
    webSearch('a query', async () => {
      throw Object.assign(new Error('upstream said 202'), { status: 502 })
    }),
    /Web search provider failed: upstream said 202/,
  )
})

test('webSearch validates empty and overlong queries before requesting', async () => {
  let requested = false
  const fetchPage = async () => {
    requested = true
    return { text: '' }
  }

  await assert.rejects(webSearch('  ', fetchPage), /A search query is required/)
  await assert.rejects(webSearch('x'.repeat(501), fetchPage), /500 characters or fewer/)
  assert.equal(requested, false)
})
