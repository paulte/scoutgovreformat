import test from 'node:test'
import assert from 'node:assert/strict'
import { buildSnapshot } from '../site/scout-model.mjs'
import { decideRoleLearning } from '../site/role-learning.mjs'

test('LEARN-1 only an applicable recorded pass is met', () => {
  const cases = [
    [' ✅️ ', 'met'],
    ['✔︎', 'not-applicable'],
    ['❌', 'overdue'],
    ['⚡', 'expiring-soon'],
    ['', 'unknown'],
    [' undefined ', 'unknown'],
    ['?', 'unknown'],
  ]
  for (const [mark, decision] of cases) {
    const snapshot = buildSnapshot([
      ['Number', 'Safety'],
      ['01', mark],
    ])
    const actual = decideRoleLearning(snapshot, 1, 'Safety')
    assert.equal(actual.decision, decision, JSON.stringify(mark))
    assert.equal(actual.evidence.mark.raw, mark)
    assert.equal(
      actual.evidence.mark.timing,
      mark === '❌' ? 'overdue' : mark === '⚡' ? 'expiring-soon' : 'unknown',
    )
  }
  const absent = buildSnapshot([
    ['Number', 'Safety Expiry'],
    ['01', '01/02/2027'],
  ])
  assert.equal(decideRoleLearning(absent, 1, 'Safety').decision, 'unknown')
  assert.equal(
    decideRoleLearning(absent, 1, 'Safety').evidence.mark.state,
    'absent',
  )
})

test('LEARN-2 no pass crosses a role, a person, or the learning legend', () => {
  const data = [
    ['Number', 'Role', 'Safety', 'Safeguarding', 'DBS', 'Disclosure'],
    ['01', 'Team Member', '✅', '', '✅', '✅'],
    ['01', 'Trustee', '', '⚡', '✅', '✅'],
    ['02', 'Team Member', '❌', '✅', '✅', '✅'],
  ]
  const snapshot = buildSnapshot(data)
  assert.equal(decideRoleLearning(snapshot, 1, 'Safety').decision, 'met')
  assert.equal(decideRoleLearning(snapshot, 2, 'Safety').decision, 'unknown')
  assert.equal(decideRoleLearning(snapshot, 3, 'Safety').decision, 'overdue')
  assert.equal(
    decideRoleLearning(snapshot, 2, 'Safeguarding').decision,
    'expiring-soon',
  )
  for (const topic of ['DBS', 'Disclosure', 'Never recorded']) {
    const result = decideRoleLearning(snapshot, 1, topic)
    assert.equal(result.decision, 'unknown')
    assert.equal(result.evidence, null)
  }
  assert.equal(decideRoleLearning(snapshot, 4, 'Safety').decision, 'unknown')
})

test('LEARN-3 conflicting evidence is preserved for review, not promoted to pass', () => {
  const data = [
    [
      'Number',
      'Role',
      'Safety',
      'Safety Expiry',
      'Safety Expiry Days',
      'Safeguarding',
    ],
    ['01', 'Team Member', '✅', '01/02/2027', '40', '✅'],
    ['01', 'Trustee', '✅', ' 02/02/2027 ', '+41', '✔'],
    ['02', 'Chair', '✅', '', '', ''],
    ['02', 'Chair', '❌', '', '', ''],
    ['', 'Trustee', '✅', '', '', ''],
  ]
  const snapshot = buildSnapshot(data)
  const before = structuredClone(snapshot)
  const decision = decideRoleLearning(snapshot, 2, 'Safety')
  assert.equal(decision.decision, 'review-needed')
  assert.equal(decision.evidence.mark.raw, '✅')
  assert.equal(decision.evidence.expiry.raw, ' 02/02/2027 ')
  assert.equal(decision.evidence.expiry.iso, '2027-02-02')
  assert.equal(decision.evidence.expiryDays.raw, '+41')
  assert.deepEqual(
    decision.issues.map(({ field, rows }) => [field, rows]),
    [
      ['Safety Expiry', [1, 2]],
      ['Safety Expiry Days', [1, 2]],
    ],
  )
  assert.equal(
    decideRoleLearning(snapshot, 1, 'Safety').decision,
    'review-needed',
  )
  assert.equal(decideRoleLearning(snapshot, 1, 'Safeguarding').decision, 'met')
  assert.equal(
    decideRoleLearning(snapshot, 2, 'Safeguarding').decision,
    'not-applicable',
  )
  assert.equal(
    decideRoleLearning(snapshot, 3, 'Safety').decision,
    'review-needed',
  )
  assert.equal(
    decideRoleLearning(snapshot, 4, 'Safety').decision,
    'review-needed',
  )
  assert.equal(
    decideRoleLearning(snapshot, 5, 'Safety').decision,
    'review-needed',
  )
  assert.deepEqual(snapshot, before)
})

test('LEARN-3 competing identity cannot yield a learning pass', () => {
  const snapshot = buildSnapshot([
    ['Number', 'Name', 'Role', 'Safety'],
    ['01', 'Ari Example', 'Chair', '✅'],
    ['01', 'Ari Alternate', 'Trustee', '✅'],
  ])
  assert.equal(
    decideRoleLearning(snapshot, 1, 'Safety').decision,
    'review-needed',
  )
  assert.equal(
    decideRoleLearning(snapshot, 2, 'Safety').decision,
    'review-needed',
  )
})

test('LEARN-3 malformed expiry data is not resolved in favour of a pass', () => {
  const snapshot = buildSnapshot([
    ['Number', 'Safety', 'Safety Expiry', 'Safety Expiry Days'],
    ['01', '✅', '31/02/2027', '10'],
    ['02', '✅', '01/02/2027', 'ten'],
  ])
  assert.equal(
    decideRoleLearning(snapshot, 1, 'Safety').decision,
    'review-needed',
  )
  assert.equal(
    decideRoleLearning(snapshot, 2, 'Safety').decision,
    'review-needed',
  )
})
