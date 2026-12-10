import assert from 'node:assert/strict'
import { test } from 'node:test'
import { groupCatalog, type CatalogRow } from './catalogMath'

const row = (o: Partial<CatalogRow> & { id: string; createdBy: string }): CatalogRow => ({
  name: 'Meadow Springs', city: 'Richland', state: 'WA', totalHoles: 18, teeCount: 2, createdAt: new Date('2026-01-01'), ...o,
})

test('groups the same course across users and counts holders', () => {
  const out = groupCatalog([row({ id: 'a', createdBy: 'u1' }), row({ id: 'b', createdBy: 'u2', name: ' meadow  springs ', city: 'RICHLAND' })], 'me')
  assert.equal(out.length, 1)
  assert.equal(out[0].holders, 2)
  assert.equal(out[0].inLibrary, false)
})

test('prefers another user, then most tees, then newest', () => {
  const out = groupCatalog(
    [
      row({ id: 'mine', createdBy: 'me', teeCount: 5 }),
      row({ id: 'few', createdBy: 'u1', teeCount: 1 }),
      row({ id: 'many-old', createdBy: 'u2', teeCount: 3, createdAt: new Date('2025-01-01') }),
      row({ id: 'many-new', createdBy: 'u3', teeCount: 3, createdAt: new Date('2026-06-01') }),
    ],
    'me',
  )
  assert.equal(out[0].courseId, 'many-new')
  assert.equal(out[0].inLibrary, true)
  assert.equal(out[0].holders, 4)
})

test('own-only course is returned and flagged in library; most held sorts first', () => {
  const out = groupCatalog([row({ id: 'x', createdBy: 'me', name: 'Zed' }), row({ id: 'a', createdBy: 'u1' }), row({ id: 'b', createdBy: 'u2' })], 'me')
  assert.deepEqual(out.map((e) => e.name), ['Meadow Springs', 'Zed'])
  assert.equal(out[1].courseId, 'x')
})
