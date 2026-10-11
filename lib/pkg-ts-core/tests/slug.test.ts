import { test } from 'node:test'
import assert from 'node:assert/strict'
import { slugify, uniqueSlug } from '../src/index.ts'

test('slugify normalises case, diacritics and punctuation', () => {
  assert.equal(slugify('Hello, World!'), 'hello-world')
  assert.equal(slugify('  Crème Brûlée  '), 'creme-brulee')
  assert.equal(slugify('a___b---c'), 'a-b-c')
})

test('slugify falls back when nothing usable is left', () => {
  assert.equal(slugify('!!!'), 'untitled')
  assert.equal(slugify('日本語'), 'untitled')
  assert.equal(slugify('', { fallback: 'item' }), 'item')
})

test('slugify caps the length without leaving a trailing dash', () => {
  assert.equal(slugify('abc def ghi', { maxLength: 4 }), 'abc')
  assert.equal(slugify('x'.repeat(100)).length, 60)
})

test('uniqueSlug accepts a collection or a predicate', () => {
  assert.equal(uniqueSlug('a', []), 'a')
  assert.equal(uniqueSlug('a', ['a']), 'a-2')
  assert.equal(uniqueSlug('a', new Set(['a', 'a-2', 'a-3'])), 'a-4')
  assert.equal(uniqueSlug('a', s => s === 'a' || s === 'a-2'), 'a-3')
  assert.equal(uniqueSlug('b', s => s === 'a'), 'b')
})
