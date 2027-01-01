import { blank, clean, key, status } from './tickets.js'
const aliases = {
  number:
    'number|ticket number|incident number|ticket id|request number|task number',
  state: 'state|incident state|status|task state',
  summary: 'short description|summary|subject',
  group: 'assignment group|assigned group|resolver group',
  owner: 'assigned to|assignee|owner',
  priority: 'priority',
  work: 'work notes|work notes (internal)|internal notes|troubleshooting notes|actions taken',
  customer:
    'additional comments (customer visible)|additional comments|customer comments|customer updates|comments',
  code: 'resolution code|close code|closure code',
  resolution:
    'resolution notes|resolution description|close notes|closure notes|resolution',
  other:
    'caller|description|contact type|channel|activity|activities|category|subcategory|impact|urgency|service|service offering|configuration item|opened|opened by|updated|updated by|resolved|resolved by|closed|closed by|active|reassignment count|location|company|business duration|business service|hold reason|on hold reason|watch list|work notes list|related records|related links|requested for|sla|created|created by|child incidents|parent incident|knowledge|additional fields',
}
const names = Object.entries(aliases)
  .flatMap(([id, s]) => s.split('|').map((n) => [n, id]))
  .sort((a, b) => b[0].length - a[0].length)
const lookup = new Map(names.map(([name, id]) => [key(name), id]))
const pattern = names
  .map(([s]) => s.replace(/[()]/g, '\\$&').replaceAll(' ', '\\s+'))
  .join('|')
const label = new RegExp(
  '^(' + pattern + ')(?:\\s*[:：]\\s*|\\s+[-–]\\s+|\\s{2,}|$)(.*)$',
  'i',
)
const labelled = new RegExp('(?:^|\\s+)(' + pattern + ')\\s*[:：]', 'ig')
function splitLine(line) {
  const labels = [...line.matchAll(labelled)]
  if (labels.length < 2) return [line]
  return labels.map((m, i) => line.slice(i ? m.index : 0, labels[i + 1]?.index))
}
const idPattern =
  /\b(?:INC|RITM|REQ|SCTASK|TASK|CHG|PRB|CS|HRCASE|CTASK|SR|TKT|IN)[- ]?\d{3,}\b/gi
export const checks = [
  [
    'summary',
    'Issue summary',
    10,
    'Describe the symptom and what service is affected.',
  ],
  [
    'priority',
    'Priority',
    0,
    'Document the priority derived from impact and urgency.',
  ],
  ['group', 'Assignment group', 0, 'Route the ticket to an accountable queue.'],
  ['owner', 'Named owner', 0, 'Record the responsible assignee.'],
  ['work', 'Work notes', 24, 'Capture the investigation, actions and results.'],
  [
    'customer',
    'Customer update',
    16,
    'Record a customer-facing update and next step.',
  ],
  ['code', 'Resolution code', 0, 'Select the applicable closure code.'],
  [
    'resolution',
    'Resolution notes',
    24,
    'Describe the fix and how recovery was verified.',
  ],
]
const narrative = new Set(['summary', 'work', 'customer', 'resolution'])
export function review(name, text) {
  if (!text.trim())
    return {
      name,
      error: 'No readable text. Provide a text PDF or run OCR first.',
    }
  let values = {},
    field,
    ids = new Set()
  for (let line of text.split(/\r?\n/).flatMap(splitLine)) {
    line = line.trim()
    if (!line) continue
    let m = line.match(label)
    if (m) {
      field = lookup.get(key(m[1]))
      if (field === 'other') {
        field = null
        continue
      }
      if (!values[field]) values[field] = []
      values[field].push(m[2].trim())
    } else if (field && (narrative.has(field) || !values[field].at(-1))) {
      let list = values[field]
      list[list.length - 1] = clean(list.at(-1) + ' ' + line)
    } else field = null
  }
  for (let s of values.number ?? [])
    for (let n of s.match(idPattern) || []) ids.add(n.toUpperCase())
  if (!ids.size)
    for (let n of text.match(idPattern) || []) ids.add(n.toUpperCase())
  if (new Set((values.number || []).filter((v) => !blank(v)).map(key)).size > 1)
    return {
      name,
      error: 'Multiple labelled records. Export one ticket per file.',
    }
  if (ids.size > 1)
    return {
      name,
      error:
        'Several ticket numbers found. Review separately using one ticket per file.',
    }
  if (!ids.size && Object.keys(values).length < 3)
    return {
      name,
      error:
        'Ticket fields could not be identified. Check the text layout and labels.',
    }
  let id = [...ids][0] || values.number?.[0] || ''
  if (blank(id)) id = ''
  let state = values.state?.[0] || ''
  let open = status(state)
  let closed = open === false && !/cancel|withdrawn|reject/i.test(state)
  let results = checks.map(([k, title, min, advice]) => {
    let evidence = values[k]?.filter((v) => !blank(v)).join(' · ') || ''
    let outcome = 'Present'
    if (['code', 'resolution'].includes(k) && !closed)
      outcome = open === null ? 'Unknown' : 'N/A'
    else if (!values[k]) outcome = 'Unknown'
    else if (
      !evidence ||
      /^(?:tbd|nil|not provided|not available|\.{1,}|pending|test|na)$/i.test(
        evidence,
      )
    )
      outcome = 'Gap'
    else if (min && evidence.length < min) outcome = 'Brief'
    else if (
      k === 'priority' &&
      !/^(?:p?\s*[1-5]\b|critical|high|medium|moderate|low|planning)/i.test(
        evidence,
      )
    )
      outcome = 'Review'
    return { title, outcome, evidence, advice }
  })
  let rated = results.filter(
    (r) => !['Unknown', 'N/A'].includes(r.outcome),
  ).length
  if (!rated)
    return {
      name,
      error:
        'Insufficient labelled fields to assess. Review this PDF manually.',
    }
  let pass = results.filter((r) => r.outcome === 'Present').length
  let unknown = results.filter((r) => r.outcome === 'Unknown').length
  let verdict =
    pass < rated
      ? 'Needs review'
      : unknown || !id || open === null
        ? 'Incomplete'
        : 'Checks met'
  return { id, name, state, verdict, results, rated, pass, unknown }
}
export const examples = [
  [
    'INC004251.pdf',
    `Number: INC004251
State: Resolved
Short description: VPN connection fails after device replacement
Priority: 3 - Moderate
Assignment group: Workplace
Assigned to: Agent 01
Work notes: Reproduced the sign-in error and replaced the expired device certificate.
Additional comments: User confirmed access to the shared drive after reconnecting.
Resolution code: Solved permanently
Resolution notes: Replaced certificate and verified two successful VPN sessions.`,
  ],
  [
    'INC004252.pdf',
    `Number: INC004252
State: Closed
Short description: Cannot open the shared mailbox
Priority: 3 - Moderate
Assignment group: Service Desk
Assigned to: Agent 02
Work notes: Checked
Additional comments:
Resolution code: Solved
Resolution notes: Fixed`,
  ],
  [
    'INC004253.pdf',
    `Number: INC004253
State: In Progress
Short description: Video freezes during conference calls
Priority: 2 - High
Assignment group: Network
Assigned to: Agent 03
Work notes: Reviewed packet loss on the access point and requested a wired test.`,
  ],
  [
    'INC004254.pdf',
    `Number: INC004254
State: On Hold
Short description: Laptop display flickers on external power
Priority: 3 - Moderate
Assignment group: Workplace
Assigned to: Agent 04
Work notes: Tested a spare power adapter and requested a video of the issue.
Additional comments: Please confirm whether the issue repeats on battery power.`,
  ],
]
