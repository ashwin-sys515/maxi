import { GoogleGenAI } from '@google/genai'

export function createGeminiClient(apiKey) {
  return new GoogleGenAI({ apiKey })
}

function schemaForGemini(schema) {
  if (!schema || typeof schema !== 'object') return schema
  const result = { ...schema }
  if (typeof result.type === 'string') result.type = result.type.toUpperCase()
  if (result.properties) {
    result.properties = Object.fromEntries(
      Object.entries(result.properties).map(([name, value]) => [
        name,
        schemaForGemini(value),
      ]),
    )
  }
  if (result.items) result.items = schemaForGemini(result.items)
  return result
}

export function geminiTools(tools) {
  if (!tools?.length) return undefined
  return [
    {
      functionDeclarations: tools.map(({ function: tool }) => ({
        name: tool.name,
        description: tool.description,
        parameters: schemaForGemini(tool.parameters),
      })),
    },
  ]
}

export function geminiContents(messages) {
  const contents = []
  for (const message of messages) {
    if (message.role === 'system') continue

    if (message.role === 'tool') {
      let last = contents[contents.length - 1]
      if (!last || last.role !== 'user' || !last.parts?.some((part) => part.functionResponse)) {
        last = { role: 'user', parts: [] }
        contents.push(last)
      }
      const response = {
        name: message.tool_name,
        response: { result: String(message.content ?? '') },
      }
      if (message.googleCallId) response.id = message.googleCallId
      last.parts.push({ functionResponse: response })
      continue
    }

    const parts = []
    if (typeof message.content === 'string' && message.content) {
      parts.push({ text: message.content })
    }
    for (const call of message.tool_calls ?? []) {
      const fn = call.function ?? {}
      let args = fn.arguments ?? {}
      if (typeof args === 'string') {
        try {
          args = JSON.parse(args)
        } catch {
          args = {}
        }
      }
      const part = {
        functionCall: { name: fn.name, args },
      }
      if (call.googleCallId) part.functionCall.id = call.googleCallId
      if (call.googleThoughtSignature) {
        part.thoughtSignature = call.googleThoughtSignature
      }
      parts.push(part)
    }
    if (parts.length) {
      contents.push({ role: message.role === 'assistant' ? 'model' : 'user', parts })
    }
  }
  return contents
}

export function parseGeminiResponse(response) {
  const parts = response.candidates?.[0]?.content?.parts ?? []
  const text = parts
    .map((part) => part.text ?? '')
    .filter(Boolean)
    .join('')
  const toolCalls = parts.flatMap((part, index) => {
    const call = part.functionCall
    if (!call) return []
    if (!call.name) throw new Error('Gemini returned a function call without a name.')
    return [{
      id: call.id ?? `gemini_call_${index}`,
      googleCallId: call.id,
      googleThoughtSignature: part.thoughtSignature,
      type: 'function',
      function: {
        name: call.name,
        arguments: JSON.stringify(call.args ?? {}),
      },
    }]
  })

  if (!parts.length) {
    const reason = response.promptFeedback?.blockReason
    throw new Error(reason ? `Gemini blocked the request (${reason}).` : 'Gemini returned an empty response.')
  }
  return { text, toolCalls }
}

export async function chatGemini({
  client,
  model,
  messages,
  signal,
  onDelta,
  tools,
}) {
  let response
  try {
    response = await client.models.generateContent({
      model,
      contents: geminiContents(messages),
      config: {
        systemInstruction: messages.find((message) => message.role === 'system')?.content,
        temperature: 0.3,
        maxOutputTokens: 4096,
        abortSignal: signal,
        tools: geminiTools(tools),
      },
    })
  } catch (err) {
    if (signal?.aborted) throw err
    const status = err?.status ? ` (${err.status})` : ''
    const detail = String(err?.message ?? err).slice(0, 400)
    throw new Error(`Gemini request failed${status}: ${detail}`)
  }

  const result = parseGeminiResponse(response)
  if (result.text) onDelta(result.text)
  return result
}
