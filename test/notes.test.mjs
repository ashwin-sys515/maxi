import { test } from 'node:test'
import assert from 'node:assert/strict'
import { compositionPrompt, compositionRequest } from '../bridge/notes.mjs'

test('extracts the writing task and handles personal Notepad phrasing', () => {
  assert.equal(
    compositionRequest('Write a poem for me in my Notepad.'),
    'a poem',
  )
  assert.equal(
    compositionRequest('Please write a short poem about the ocean in Notepad'),
    'a short poem about the ocean',
  )
  assert.equal(
    compositionRequest('Can you compose a haiku about friendship on the notepad?'),
    'a haiku about friendship',
  )
})

test('asks the model to create the piece rather than echo the command', () => {
  assert.equal(
    compositionPrompt('a poem'),
    'Create the requested writing now.\n\n' +
      'Return only the finished piece, not the instruction, a paraphrase, a title, or an explanation.\n\n' +
      'Writing request: a poem',
  )
})
