import { fetchText } from './net.mjs'

const MAX_RESULTS = 8
const MAX_QUERY_LENGTH = 500

function decodeXml(value) {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, '$1')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const point = Number.parseInt(hex, 16)
      return point <= 0x10ffff ? String.fromCodePoint(point) : ''
    })
    .replace(/&#(\d+);/g, (_, decimal) => {
      const point = Number.parseInt(decimal, 10)
      return point <= 0x10ffff ? String.fromCodePoint(point) : ''
    })
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&apos;|&#39;/gi, "'")
}

function textContent(value) {
  return decodeXml(value)
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function tagValue(xml, name) {
  const match = new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)<\\/${name}\\s*>`, 'i').exec(xml)
  return match?.[1] ?? ''
}

export function parseBingRss(xml, limit = MAX_RESULTS) {
  const seen = new Set()
  const results = []
  const items = xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item\s*>/gi)

  for (const [, item] of items) {
    const title = textContent(tagValue(item, 'title'))
    const rawUrl = textContent(tagValue(item, 'link'))
    const snippet = textContent(tagValue(item, 'description'))
    if (!title || !rawUrl) continue

    let url
    try {
      url = new URL(rawUrl)
    } catch {
      continue
    }
    if (!['http:', 'https:'].includes(url.protocol) || seen.has(url.href)) continue
    seen.add(url.href)
    results.push(`${results.length + 1}. ${title}\n${url.href}${snippet ? `\n${snippet}` : ''}`)
    if (results.length >= limit) break
  }

  return results.join('\n\n')
}

export async function webSearch(query, fetchPage = fetchText) {
  const term = typeof query === 'string' ? query.trim() : ''
  if (!term) throw new Error('A search query is required.')
  if (term.length > MAX_QUERY_LENGTH) {
    throw new Error(`Search query must be ${MAX_QUERY_LENGTH} characters or fewer.`)
  }

  const url = new URL('https://www.bing.com/search')
  url.searchParams.set('format', 'rss')
  url.searchParams.set('q', term)

  let page
  try {
    page = await fetchPage(url.href, {
      maxBytes: 1_500_000,
      timeoutMs: 25_000,
      accept: 'application/rss+xml,application/xml,text/xml,*/*;q=0.8',
    })
  } catch (err) {
    throw new Error(`Web search provider failed: ${err?.message ?? err}`)
  }

  const results = parseBingRss(page.text)
  return results || 'Search returned no results. Try a different query.'
}
