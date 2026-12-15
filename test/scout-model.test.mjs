import test from 'node:test'
import assert from 'node:assert/strict'
import {buildSnapshot,decodeLearningMark} from '../site/scout-model.mjs'

const headings=['Name','Number','Role','Unit','Team','Start Date','Status','Email','Days','Safety','Safety Expiry','Safety Expiry Days','DBS Status','Future field']
const source = [
 headings,
 ['Sam Example',' 007 ','Team Member','13th Example','Cubs','05/01/2025','Full','sam@example.org','365','✅','10/08/2027','470','Displayed status A','source A'],
 ['Sam Example','007','Trustee','13th Example','Board','05/01/2025','Provisional','sam@example.org','364','✔️','10/08/2027','471','Displayed status B','source B'],
 ['Sam Example','7','Team Member','13th Example','Cubs','29/02/2025','Full','sam@example.org','12','⚡','','','','source C'],
 ['Unlinked Example','','Team Member','13th Example','Cubs','29/02/2024','','','','','','','','source D'],
]

test('MODEL-1 only the trimmed opaque number groups people', ()=>{
 const snap=buildSnapshot(source)
 assert.deepEqual([...snap.people.keys()],['007','7'])
 assert.deepEqual(snap.people.get('007').roleRows,[1,2])
 assert.deepEqual(snap.unlinked,[4])
 assert.equal(snap.source.rows[0][1],' 007 ')
 assert.equal(snap.source.rows[3][13],'source D')
 assert.deepEqual(snap.people.get('7').roleRows,[3])
 assert.ok(snap.issues.some(i=>i.code==='missing-number' && i.rows.includes(4)))
})

test('MODEL-2 duplicate-looking roles and different statuses are preserved', ()=>{
 const copy=[...source,[...source[1]]]
 copy.at(-1)[6]='Provisional'
 const snap=buildSnapshot(copy)
 assert.equal(snap.roles.length,5)
 assert.equal(snap.roles[0].startDate.iso,'2025-01-05')
 assert.equal(snap.roles[1].startDate.iso,'2025-01-05')
 assert.equal(snap.roles[0].status,'Full')
 assert.equal(snap.roles[4].status,'Provisional')
 assert.ok(snap.issues.some(i=>i.code==='repeated-role-key' && i.rows.join() === '1,5'))
 assert.equal(snap.roles[2].startDate.state,'invalid')
 assert.equal(snap.roles[3].startDate.iso,'2024-02-29')
})

test('MODEL-3 learning evidence records pass and role applicability separately', ()=>{
 const snap=buildSnapshot(source)
 const safety=snap.people.get('007').evidence.get('Safety')
 assert.deepEqual(safety.map(x=>[x.rowId,x.mark.raw,x.mark.result,x.mark.applicability]),[
  [1,'✅','passed','required'],[2,'✔️','passed','not-required'],
 ])
 assert.deepEqual(safety.map(x=>x.expiry.iso),['2027-08-10','2027-08-10'])
 assert.deepEqual(safety.map(x=>x.expiryDays.value),[470,471])
 assert.equal(snap.people.get('7').evidence.get('Safety')[0].mark.result,'unknown')
 assert.equal(decodeLearningMark('undefined').state,'blank')
 assert.equal(decodeLearningMark(undefined).state,'absent')
 assert.equal(decodeLearningMark('?').applicability,'unknown')
 const dbs=snap.people.get('007').evidence.get('DBS')
 assert.deepEqual(dbs.map(x=>x.status.raw),['Displayed status A','Displayed status B'])
 assert.equal(dbs[0].mark.state,'absent')
 assert.ok(snap.issues.some(i=>i.code==='conflicting-evidence' && i.field==='DBS Status'))
})

test('MODEL-4 report conflicting identity without deduplicating on name or email', ()=>{
 const copy=[...source.slice(0,2),[...source[2]]]
 copy[2][7]='other@example.org'
 const snap=buildSnapshot(copy)
 assert.deepEqual(snap.people.get('007').email,['sam@example.org','other@example.org'])
 assert.ok(snap.issues.some(i=>i.code==='competing-identity' && i.field==='Email'))
})

test('MODEL-3 preserve overdue and expiring-soon source marks without inventing dates or passes', ()=>{
 const copy=[source[0], [...source[1]], [...source[2]]]
 copy[1][9]='❌'
 copy[2][9]='⚡️'
 const [red, yellow]=buildSnapshot(copy).people.get('007').evidence.get('Safety')
 assert.deepEqual(red.mark,{state:'present',raw:'❌',result:'not-met',applicability:'required',timing:'overdue'})
 assert.deepEqual(yellow.mark,{state:'present',raw:'⚡️',result:'unknown',applicability:'unknown',timing:'expiring-soon'})
 assert.equal(red.expiry.iso,'2027-08-10')
 assert.equal(yellow.expiry.iso,'2027-08-10')
 assert.equal(decodeLearningMark('✅').timing,'unknown')
 assert.equal(decodeLearningMark('?').timing,'unknown')
})
