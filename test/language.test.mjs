// MAXI should answer in the language the user speaks, Telugu included.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const read = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8')

test('the MAXI prompts ask for replies in the user language', () => {
  const local = read('../bridge/local-agent.mjs')
  const server = read('../bridge/server.mjs')
  const config = read('../src/config.ts')
  for (const source of [local, server, config]) {
    assert.ok(
      source.includes('You are multilingual'),
      'every MAXI prompt should ask for multilingual replies',
    )
  }
})

test('the multilingual instruction covers Telugu replies', () => {
  const local = read('../bridge/local-agent.mjs')
  const server = read('../bridge/server.mjs')
  const config = read('../src/config.ts')
  for (const source of [local, server, config]) {
    assert.ok(source.includes('Telugu'), 'the multilingual instruction should name Telugu')
  }
  assert.ok(local.includes('Reply in the language they use'))
  assert.ok(server.includes('Answer in the language they are using'))
  assert.ok(config.includes('Answer in the language they are using'))
})
