export const clean = (v) => String(v ?? '').trim()
export const key = (v) =>
  clean(v)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
export const blank = (v) =>
  /^(?:|-+|none|null|\(empty\)|empty|unassigned|not assigned|n\/a|-- none --)$/i.test(
    clean(v),
  )
function bool(v) {
  let s = clean(v).toLowerCase()
  if (['true', 'yes', '1', 'y'].includes(s)) return true
  if (['false', 'no', '0', 'n'].includes(s)) return false
  return null
}
export function status(state, active) {
  let s = key(state).replace(/^\d+/, '')
  if (
    /^(resolved|closed|cancelled|canceled|complete|completed|withdrawn|fulfilled|rejected|retired|done|inactive)/.test(
      s,
    )
  )
    return false
  if (
    /^(new|assigned|inprogress|workinprogress|pending|awaiting|open|reopen|onhold|active|working|draft|accepted|scheduled|inprocess)/.test(
      s,
    )
  )
    return true
  return bool(active)
}
const fields = {
  id: 'number|ticket number|ticket|incident number|incident|ticket id|task number|request number|task|reference|incident id|task id|task.number',
  state: 'state|incident state|status|ticket status|task state|ticket state',
  active: 'active',
  group: 'assignment group|assigned group|support group|resolver group',
  owner: 'assigned to|assignee|owner|assigned to.name',
  priority: 'priority|ticket priority',
  opened:
    'opened|opened at|created|created on|sys created on|opened date|created date',
  updated:
    'updated|updated at|last updated|last update|sys updated on|updated on',
  breached:
    'has breached|breached|sla breached|sla breach|breach|task sla.has breached',
  met: 'made sla|met sla|sla met|sla achieved',
  reopen: 'reopen count|reopened count|reopened|reopens|reopen counter',
  moves: 'reassignment count|reassignments|assignment count changes',
  category: 'category|service offering|business service|service',
}
export function readRows(rows) {
  let map, first
  for (let i = 0; i < Math.min(40, rows.length); i++) {
    let headers = rows[i].map(key)
    map = {}
    for (let [k, aliases] of Object.entries(fields)) {
      let j = aliases
        .split('|')
        .map((a) => headers.indexOf(key(a)))
        .find((j) => j >= 0)
      if (j != null) map[k] = j
    }
    if (map.id != null && (map.state != null || map.active != null)) {
      first = i
      break
    }
  }
  if (first == null) return null
  let records = [],
    seen = new Set(),
    duplicates = 0,
    missing = 0
  for (let row of rows.slice(first + 1)) {
    if (!row.some((v) => clean(v))) continue
    let t = Object.fromEntries(
      Object.entries(map).map(([k, i]) => [k, clean(row[i])]),
    )
    if (blank(t.id)) {
      missing++
      continue
    }
    let id = t.id.toUpperCase()
    if (seen.has(id)) {
      duplicates++
      continue
    }
    seen.add(id)
    t.open = status(t.state, t.active)
    if (t.open !== null && bool(t.active) !== null && t.open !== bool(t.active))
      t.open = null
    t.group =
      map.group == null ? 'Unknown' : blank(t.group) ? 'Unassigned' : t.group
    t.priority = t.priority || 'Unknown'
    t.state =
      t.state || { true: 'Active', false: 'Inactive' }[t.open] || 'Unknown'
    let met = bool(t.met),
      breached = bool(t.breached)
    if (key(t.breached) === 'breached') breached = true
    if (key(t.breached) === 'notbreached') breached = false
    t.sla =
      met !== null && breached === met
        ? null
        : (breached ?? (met === null ? null : !met))
    records.push(t)
  }
  return records.length ? { records, map, duplicates, missing } : null
}
// Numeric date strings are interpreted only with an explicit day/month convention.
export function days(s, order, now) {
  if (!s) return null
  let match = s.match(/^(\d{1,4})[.\/-](\d{1,2})[.\/-](\d{1,4})(.*)$/)
  let time
  if (match) {
    let [, a, b, c, tail] = match
    let [y, m, d] =
      a.length === 4 ? [a, b, c] : order === 'dm' ? [c, b, a] : [c, a, b]
    if (y.length !== 4) return null
    let date = new Date(+y, m - 1, +d)
    if (
      date.getFullYear() !== +y ||
      date.getMonth() !== m - 1 ||
      date.getDate() !== +d
    )
      return null
    let iso = [y, m.padStart(2, '0'), d.padStart(2, '0')].join('-')
    time = tail ? Date.parse(iso + tail) : date.getTime()
  } else if (/[a-z]{3}/i.test(s)) time = Date.parse(s)
  return Number.isFinite(time) && time <= now
    ? Math.floor((now - time) / 86400000)
    : null
}
export const rules = [
  [
    'breach',
    'SLA breached',
    'Review the SLA timeline, pauses and handoffs with the queue lead. Record the cause and a corrective action.',
  ],
  [
    'urgent',
    'Open P1 / P2',
    'Confirm the incident lead, escalation path and next customer update.',
  ],
  [
    'unowned',
    'No owner or group',
    'Assign an accountable owner and check queue routing at the next shift handover.',
  ],
  [
    'stale',
    'No recent update',
    'Ask each assignee for the blocker, next action and customer update. Check agreed hold periods first.',
  ],
  [
    'aged',
    'Aged backlog',
    'Review the oldest items with each group lead and agree target dates.',
  ],
  [
    'reopen',
    'Reopened',
    'Sample the resolution notes for missed validation or recurring faults.',
  ],
  [
    'moves',
    '3+ reassignments',
    'Trace the handoffs and clarify routing criteria with the receiving teams.',
  ],
  [
    'unknown',
    'Unknown status',
    'Check the exported state labels or include Active before reviewing backlog.',
  ],
]
export function analyse(records, age, stale, order) {
  let now = Date.now()
  for (let t of records) {
    t.age = days(t.opened, order, now)
    t.idle = days(t.updated, order, now)
    let tests = {
      breach: t.sla,
      urgent: t.open && /^(?:p?\s*[12]\b|critical\b|high\b)/i.test(t.priority),
      unowned:
        t.open &&
        (t.group === 'Unassigned' || (t.owner !== undefined && blank(t.owner))),
      stale: t.open && t.idle != null && t.idle >= stale,
      aged: t.open && t.age != null && t.age >= age,
      reopen: Number(t.reopen) > 0 || bool(t.reopen) === true,
      moves: Number(t.moves) >= 3,
      unknown: t.open === null,
    }
    t.flags = rules.filter(([k]) => tests[k]).map(([k]) => k)
  }
}
export function example() {
  const date = (n) => new Date(Date.now() - n * 86400000).toISOString()
  return readRows([
    [
      'Number',
      'State',
      'Priority',
      'Assignment group',
      'Assigned to',
      'Opened',
      'Updated',
      'Has breached',
      'Reopen count',
      'Reassignment count',
      'Category',
    ],
    ...Array.from({ length: 80 }, (_, i) => [
      'INC00' + (41000 + i),
      i % 5 === 0
        ? 'In Progress'
        : i % 7 === 0
          ? 'On Hold'
          : i % 9 === 0
            ? 'New'
            : i % 2
              ? 'Resolved'
              : 'Closed',
      i % 13 === 0 ? '2 - High' : i % 3 ? '3 - Moderate' : '4 - Low',
      ['Workplace', 'Service Desk', 'Access', 'Network'][i % 4],
      i % 10 === 0 ? '' : 'Agent ' + ((i % 7) + 1),
      date((i % 24) + 1),
      date(i % 6),
      i % 11 === 0 ? 'Yes' : 'No',
      i % 17 === 0 ? 1 : 0,
      i % 19 === 0 ? 4 : 1,
      ['VPN', 'Email', 'Device'][i % 3],
    ]),
  ])
}
