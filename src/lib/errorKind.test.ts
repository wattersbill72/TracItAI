import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ApiError } from './api'
import { classifyError } from './errorKind'

test('errors classify by what the user can do about them', () => {
  assert.equal(classifyError(new TypeError('Failed to fetch')), 'network')
  assert.equal(classifyError(new ApiError('nope', 404, 'NOT_FOUND')), 'not_found')
  assert.equal(classifyError(new ApiError('boom', 500, 'INTERNAL_ERROR')), 'server')
  assert.equal(classifyError(new ApiError('boom', 503, 'X')), 'server')
  assert.equal(classifyError(new ApiError('forbidden', 403, 'FORBIDDEN')), 'other')
})
