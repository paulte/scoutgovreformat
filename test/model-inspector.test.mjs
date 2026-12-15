import test from 'node:test'
import assert from 'node:assert/strict'
import {buildSnapshot} from '../site/scout-model.mjs'
import {describeRow} from '../site/model-inspector.mjs'

const snapshot = buildSnapshot([
  ['Number','Name','Role','Start Date','Safety','Disclosure','DBS Status','Extra'],
  ['007','Example','Leader','31/02/2025','?','✔','Current','<b>literal</b>'],
  ['007','Other','Trustee','','✅','','Expired',''],
  ['7','Other','Member','','','','',''],
  ['','Other','Member','','','','','']
])

test('VIEW-1 traverse only roles belonging to the same person',()=>{
  assert.equal(describeRow(snapshot,1).nextRole,2)
  assert.equal(describeRow(snapshot,2).nextRole,1)
  assert.equal(describeRow(snapshot,3).nextRole,null)
  assert.equal(describeRow(snapshot,4).nextRole,null)
  assert.throws(()=>describeRow(snapshot,0))
})

test('VIEW-2 show literal fields, missing states and separate disclosure evidence',()=>{
  const {groups} = describeRow(snapshot,1)
  assert.deepEqual(groups['Unmapped columns'],[['Extra','<b>literal</b>']])
  assert.deepEqual(groups.Checklist,[['Disclosure','✔']])
  const text = JSON.stringify(groups)
  for (const value of ['31/02/2025 (invalid)','Not supplied','?','unknown','Current']) assert.ok(text.includes(value))
  assert.ok(JSON.stringify(describeRow(snapshot,2).groups).includes('Blank'))
})

test('VIEW-3 show conflict provenance, invalid dates and unlinked observations',()=>{
  const {issues,nextIssue} = describeRow(snapshot,1)
  assert.match(issues.join(' '),/Conflicting evidence.*DBS Status.*1, 2/)
  assert.match(issues.join(' '),/Invalid date/)
  assert.equal(nextIssue,2)
  assert.equal(describeRow(snapshot,2).nextIssue,4)
  assert.match(describeRow(snapshot,4).issues.join(' '),/Missing number/)
})
