import { isLearningTopic } from './scout-model.mjs'

export function decideRoleLearning(snapshot, rowId, topic) {
  const row =
    Number.isSafeInteger(rowId) && rowId > 0 ? snapshot.roles[rowId - 1] : null
  if (!row || row.rowId !== rowId || !isLearningTopic(topic)) {
    return { decision: 'unknown', rowId, topic, evidence: null, issues: [] }
  }

  const evidence = row.evidence.get(topic) ?? null
  const issues = snapshot.issues.filter(
    (issue) =>
      issue.rows.includes(rowId) &&
      (['missing-number', 'repeated-role-key', 'competing-identity'].includes(
        issue.code,
      ) ||
        (issue.code === 'conflicting-evidence' &&
          [topic + ' Expiry', topic + ' Expiry Days'].includes(issue.field)) ||
        (issue.code === 'invalid-date' && issue.field === topic + ' Expiry') ||
        (issue.code === 'invalid-day-count' &&
          issue.field === topic + ' Expiry Days')),
  )
  let decision = 'unknown'
  const mark = evidence?.mark
  if (issues.length) decision = 'review-needed'
  else if (mark?.result === 'passed' && mark.applicability === 'required')
    decision = 'met'
  else if (mark?.result === 'passed' && mark.applicability === 'not-required')
    decision = 'not-applicable'
  else if (
    mark?.result === 'not-met' &&
    mark.applicability === 'required' &&
    mark.timing === 'overdue'
  )
    decision = 'overdue'
  else if (mark?.timing === 'expiring-soon') decision = 'expiring-soon'

  return { decision, rowId, topic, evidence, issues }
}
