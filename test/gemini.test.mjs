import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  chatGemini,
  geminiContents,
  geminiTools,
  parseGeminiResponse,
} from '../bridge/gemini.mjs'

const tools = [
  {
    type: 'function',
    function: {
      name: 'lookup',
      description: 'Look something up.',
      parameters: {
        type: 'object',
        properties: { query: { type: 'string' } },
        required: ['query'],
      },
    },
  },
]

test('Gemini receives normalized declarations for the local agent tools', () => {
  assert.deepEqual(geminiTools(tools), [
    {
      functionDeclarations: [
        {
          name: 'lookup',
          description: 'Look something up.',
          parameters: {
            type: 'OBJECT',
            properties: { query: { type: 'STRING' } },
            required: ['query'],
          },
        },
      ],
    },
  ])
  assert.equal(geminiTools(null), undefined)
})

test('Gemini conversation history preserves function calls and results', () => {
  const contents = geminiContents([
    { role: 'system', content: 'Be concise.' },
    { role: 'user', content: 'Find the answer.' },
    {
      role: 'assistant',
      content: '',
      tool_calls: [
        {
          id: 'google-call-1',
          googleCallId: 'google-call-1',
          googleThoughtSignature: 'signed',
          function: { name: 'lookup', arguments: '{"query":"answer"}' },
        },
      ],
    },
    {
      role: 'tool',
      tool_name: 'lookup',
      googleCallId: 'google-call-1',
      content: 'Found it.',
    },
  ])

  assert.deepEqual(contents, [
    { role: 'user', parts: [{ text: 'Find the answer.' }] },
    {
      role: 'model',
      parts: [
        {
          functionCall: {
            name: 'lookup',
            args: { query: 'answer' },
            id: 'google-call-1',
          },
          thoughtSignature: 'signed',
        },
      ],
    },
    {
      role: 'user',
      parts: [
        {
          functionResponse: {
            name: 'lookup',
            response: { result: 'Found it.' },
            id: 'google-call-1',
          },
        },
      ],
    },
  ])
})

test('Gemini function calls return in the agent tool-loop format', () => {
  const reply = parseGeminiResponse({
    candidates: [
      {
        content: {
          parts: [
            { functionCall: { id: 'call-1', name: 'lookup', args: { query: 'x' } }, thoughtSignature: 'sig' },
          ],
        },
      },
    ],
  })

  assert.equal(reply.text, '')
  assert.equal(reply.toolCalls[0].function.name, 'lookup')
  assert.equal(reply.toolCalls[0].function.arguments, '{"query":"x"}')
  assert.equal(reply.toolCalls[0].googleThoughtSignature, 'sig')
})

test('Gemini adapter uses the server prompt, tools, abort signal and final text', async () => {
  const signal = new AbortController().signal
  let request
  const deltas = []
  const result = await chatGemini({
    client: {
      models: {
        generateContent: async (value) => {
          request = value
          return { candidates: [{ content: { parts: [{ text: 'Hello.' }] } }] }
        },
      },
    },
    model: 'gemini-test',
    messages: [
      { role: 'system', content: 'Be concise.' },
      { role: 'user', content: 'Say hello.' },
    ],
    signal,
    onDelta: (text) => deltas.push(text),
    tools,
  })

  assert.equal(request.model, 'gemini-test')
  assert.equal(request.config.systemInstruction, 'Be concise.')
  assert.equal(request.config.abortSignal, signal)
  assert.equal(request.config.tools[0].functionDeclarations[0].name, 'lookup')
  assert.deepEqual(deltas, ['Hello.'])
  assert.deepEqual(result, { text: 'Hello.', toolCalls: [] })
})

test('Gemini adapter surfaces API failures without hiding the upstream reason', async () => {
  await assert.rejects(
    chatGemini({
      client: {
        models: {
          generateContent: async () => {
            const error = new Error('API key not valid')
            error.status = 400
            throw error
          },
        },
      },
      model: 'gemini-test',
      messages: [{ role: 'user', content: 'hello' }],
      signal: new AbortController().signal,
      onDelta: () => {},
      tools: null,
    }),
    /Gemini request failed \(400\): API key not valid/,
  )
})

test('Gemini adapter rejects empty and malformed function-call responses', () => {
  assert.throws(
    () => parseGeminiResponse({ candidates: [{ content: { parts: [] } }] }),
    /Gemini returned an empty response/,
  )
  assert.throws(
    () =>
      parseGeminiResponse({
        candidates: [{ content: { parts: [{ functionCall: { args: {} } }] } }],
      }),
    /function call without a name/,
  )
})

test('Gemini adapter preserves abort errors rather than relabeling them', async () => {
  const controller = new AbortController()
  controller.abort()
  const aborted = new Error('request aborted')
  await assert.rejects(
    chatGemini({
      client: { models: { generateContent: async () => { throw aborted } } },
      model: 'gemini-test',
      messages: [{ role: 'user', content: 'hello' }],
      signal: controller.signal,
      onDelta: () => {},
      tools: null,
    }),
    (err) => err === aborted,
  )
})
