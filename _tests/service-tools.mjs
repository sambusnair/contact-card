// Run with node --test _tests/service-tools.mjs (Node 22.7+).
import test from 'node:test'
import assert from 'node:assert/strict'
import { readRows, analyse, days } from '../resources/tickets.js'
import { review, examples } from '../resources/review.js'

test('first row kept, missing fields unknown, explicit SLA only', () => {
  const data = readRows([
    ['Export'],
    ['Number', 'Incident state', 'Made SLA', 'Opened', 'Assigned to'],
    ['INC0001', 'Open', 'false', '2020-01-01', ''],
    ['INC0001', 'Closed'],
    ['INC0002', 'Custom', ''],
    ['INC0003', 'Closed', 'Yes'],
  ])
  assert.equal(data.duplicates, 1)
  analyse(data.records, 7, 3, 'dm')
  assert.deepEqual(
    data.records.map((t) => t.flags),
    [['breach', 'unowned', 'aged'], ['unknown'], []],
  )
  assert.deepEqual(
    data.records.map((t) => t.sla),
    [true, null, false],
  )
})
test('absent owner and SLA columns are not failures', () => {
  const data = readRows([
    ['Number', 'Active'],
    ['INC0001', true],
  ])
  analyse(data.records, 7, 3, 'dm')
  assert.deepEqual(data.records[0].flags, [])
  assert.equal(data.records[0].sla, null)
})
test('reject invalid and future dates', () => {
  const now = new Date(2026, 0, 10, 12).getTime()
  assert.equal(days('31/02/2025', 'dm', now), null)
  assert.equal(days('02/01/2026', 'dm', now), 8)
  assert.equal(days('02/01/2026', 'md', now), null)
})
test('multiword labels, unknown fields and closure checks', () => {
  const docs = examples.map((d) => review(...d))
  assert.deepEqual(
    docs.map((d) => d.verdict),
    ['Checks met', 'Needs review', 'Incomplete', 'Checks met'],
  )
  assert.equal(docs[0].pass, 8)
  assert.equal(docs[2].rated, 5)
  assert.equal(docs[2].unknown, 1)
  assert.equal(docs[3].rated, 6)
})
test('scans and multi-ticket files are unscored', () => {
  assert.ok(review('scan', '').error)
  assert.ok(review('batch', examples[0][1] + '\n' + examples[1][1]).error)
})
