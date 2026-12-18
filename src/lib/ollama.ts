import { env } from '../config'
import type { AskHandlers, Msg } from './anthropic'

const OLLAMA_URL = env.ollamaUrl
const MODEL = env.ollamaModel

type OllamaMessage = { role: 'user' | 'assistant' | 'system'; content: string }

/** Flatten an Anthropic-style content value down to the plain text Ollama
 *  takes. Only text blocks carry over; tool blocks are meaningless locally. */
function toText(content: Msg['content']): string {
  if (typeof content === 'string') return content
  return content
    .map((block) => (block.type === 'text' ? block.text : ''))
    .filter(Boolean)
    .join('\n')
}

let active: AbortController | null = null
let cancelled = false

export async function ask(
  history: Msg[],
  handlers: AskHandlers,
): Promise<{ text: string; tools: string[] }> {
  let text = ''
  const usedTools: string[] = []
  cancelled = false

  const controller = new AbortController()
  active = controller

  const messages: OllamaMessage[] = history.map((m) => ({
    role: m.role,
    content: toText(m.content),
  }))

  try {
    const response = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: MODEL, messages, stream: true }),
      signal: controller.signal,
    })

    if (!response.ok) {
      const detail = await response.text().catch(() => '')
      throw new Error(
        `Ollama error ${response.status}${detail ? `: ${detail.trim()}` : ''}`,
      )
    }

    const reader = response.body?.getReader()
    if (!reader) throw new Error('Ollama returned no response body.')

    const decoder = new TextDecoder()
    let buffer = ''

    // Ollama streams newline-delimited JSON, and a chunk boundary can fall in
    // the middle of a line. Keep the tail buffered and parse only whole lines.
    const handle = (line: string) => {
      const trimmed = line.trim()
      if (!trimmed) return
      const event = JSON.parse(trimmed) as {
        message?: { content?: string }
        error?: string
      }
      if (event.error) throw new Error(`Ollama: ${event.error}`)
      const delta = event.message?.content
      if (delta) {
        text += delta
        handlers.onText(delta)
      }
    }

    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() ?? ''
      for (const line of lines) {
        try {
          handle(line)
        } catch (err) {
          if (err instanceof SyntaxError) continue
          throw err
        }
      }
    }

    buffer += decoder.decode()
    if (buffer.trim()) handle(buffer)
  } catch (err) {
    // A barge-in aborts the fetch on purpose. Hand back what he'd already said.
    if (cancelled) return { text: text.trim(), tools: usedTools }
    console.error('Ollama ask error:', err)
    if (err instanceof TypeError) {
      throw new Error(
        `Could not reach Ollama at ${OLLAMA_URL}. Is it running? Start it with "ollama serve".`,
      )
    }
    throw err
  } finally {
    active = null
  }

  return { text: text.trim(), tools: usedTools }
}

export function cancel(): void {
  cancelled = true
  active?.abort()
}

export function connectedLabels(): string[] {
  return ['Ollama Local']
}
