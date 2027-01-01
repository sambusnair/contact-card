import {
  $,
  esc,
  fmt,
  pct,
  metric,
  bars,
  select,
  pager,
  save,
  init,
} from './tools.js'
import { readRows, analyse, rules, example } from './tickets.js'

async function workbook(files) {
  let [file] = files
  if (
    files.length !== 1 ||
    !/\.(xlsx|xls|csv)$/i.test(file.name) ||
    file.size > 25 * 1024 * 1024
  )
    throw Error('Choose one Excel or CSV export up to 25 MB.')
  if (!window.XLSX)
    throw Error(
      'Spreadsheet reader unavailable. Reload this page and try again.',
    )
  let wb
  try {
    wb = XLSX.read(await file.arrayBuffer(), {
      type: 'array',
      cellDates: true,
      cellHTML: false,
      raw: true,
      sheetRows: 100002,
    })
  } catch {
    throw Error(
      'Could not read this file. Export an unprotected workbook or CSV and retry.',
    )
  }
  let sheets = []
  for (const name of wb.SheetNames) {
    let sheet = wb.Sheets[name]
    if (!sheet?.['!ref']) continue
    let range = XLSX.utils.decode_range(sheet['!ref'])
    if (sheet['!fullref'] || range.e.r >= 100001 || range.e.c >= 512)
      throw Error(
        'Split the workbook into smaller exports of up to 100,000 rows and 512 columns.',
      )
    let rows = XLSX.utils.sheet_to_json(sheet, {
      header: 1,
      raw: true,
      blankrows: false,
    })
    for (let row of rows)
      row.forEach((v, i) => {
        if (v instanceof Date && Number.isFinite(+v)) row[i] = v.toISOString()
      })
    let data = readRows(rows)
    if (data) sheets.push({ ...data, name })
  }
  if (!sheets.length)
    throw Error(
      'No ticket rows found. Include Number and either State or Active in the first 40 rows, followed by ticket data.',
    )
  return sheets
}
function choices(records, key, label) {
  let options = [...new Set(records.map((t) => t[key]))].sort()
  return select(key, label, [['', 'All'], ...options.map((v) => [v, v])])
}
const count = (ts, fn) => ts.reduce((n, t) => n + Number(!!fn(t)), 0)
const flagName = (k) => rules.find((r) => r[0] === k)[1]
const sla = (t) =>
  t.sla === null ? 'Unknown' : t.sla ? 'Breached' : 'Not breached'
function ranked(ts, key) {
  let counts = new Map()
  for (let t of ts) counts.set(t[key], (counts.get(t[key]) || 0) + 1)
  return [...counts].sort((a, b) => b[1] - a[1]).slice(0, 5)
}
function table(ts, idx = 0) {
  $('list').innerHTML =
    `<h3>Ticket review · ${fmt(ts.length)}</h3><div class="scroll"><table><thead><tr><th>Number</th><th>Priority</th><th>State</th><th>Group</th><th>Owner</th><th>Open days</th><th>SLA</th><th>Findings</th></tr></thead><tbody>${ts
      .slice(idx * 20, idx * 20 + 20)
      .map(
        (t) =>
          `<tr>${[t.id, t.priority, t.state, t.group, t.owner === undefined ? 'Unknown' : t.owner || 'Unassigned', t.open ? fmt(t.age) : '—', sla(t)].map((v) => `<td>${esc(v)}</td>`).join('')}<td class="${t.flags.length ? 'warn' : ''}">${t.flags.map(flagName).join(' · ') || '—'}</td></tr>`,
      )
      .join('')}</tbody></table></div><div id="pager"></div>`
  pager(idx, ts.length, (p) => table(ts, p))
}
function display({ map, records, duplicates, missing }) {
  let skipped = []
  if (map.breached == null && map.met == null) skipped.push('SLA')
  for (let [k, label] of Object.entries({
    opened: 'age',
    updated: 'inactivity',
    owner: 'assignee',
    group: 'group',
    reopen: 'reopens',
    moves: 'handoffs',
    priority: 'priority',
  }))
    if (map[k] == null) skipped.push(label)
  $('info').textContent = [
    fmt(records.length) + ' unique tickets',
    duplicates
      ? duplicates +
        ' duplicate ' +
        (duplicates === 1 ? 'row' : 'rows') +
        ' excluded (first row kept)'
      : '',
    missing ? missing + ' rows without a number excluded' : '',
    skipped.length ? 'Fields unavailable for ' + skipped.join(', ') : '',
  ]
    .filter(Boolean)
    .join(' · ')
  $('filters').innerHTML =
    choices(records, 'group', 'Group') +
    choices(records, 'priority', 'Priority') +
    select('finding', 'Show', [
      ['', 'All tickets'],
      ['open', 'Open tickets'],
      ['flagged', 'Any finding'],
      ...rules.map(([k, label]) => [k, label]),
    ]) +
    `<label>Age ≥ days<input type="number" min="1" max="3650" id="age" value="7"></label><label>Idle ≥ days<input type="number" min="1" max="3650" id="idle" value="3"></label>` +
    select('order', 'Text dates', [
      ['dm', 'Day first'],
      ['md', 'Month first'],
    ]) +
    '<button id="reset">Reset</button>'
  $('reset').onclick = () => display({ map, records, duplicates, missing })
  let dirty = true
  $('filters').onchange = (e) => {
    if (['age', 'idle', 'order'].includes(e.target.id)) dirty = true
    draw()
  }
  function draw() {
    if (dirty) {
      for (let id of ['age', 'idle'])
        if (!$(id).value || !$(id).checkValidity())
          $(id).value = id === 'age' ? 7 : 3
      analyse(records, +$('age').value, +$('idle').value, $('order').value)
      dirty = false
    }
    let f = $('finding').value
    let ts = records.filter(
      (t) =>
        (!$('group').value || t.group === $('group').value) &&
        (!$('priority').value || t.priority === $('priority').value) &&
        (!f ||
          (f === 'open'
            ? t.open
            : f === 'flagged'
              ? t.flags.length
              : t.flags.includes(f))),
    )
    ts.sort(
      (a, b) =>
        Number(b.sla === true) - Number(a.sla === true) ||
        b.flags.length - a.flags.length ||
        (b.age ?? -1) - (a.age ?? -1),
    )
    $('download').disabled = !ts.length
    $('download').onclick = () =>
      save('ticket-governance', [
        [
          'Number',
          'State',
          'Priority',
          'Group',
          'Assigned to',
          'Open days',
          'Days since update',
          'SLA',
          'Findings',
          'Suggested follow-up',
        ],
        ...ts.map((t) => [
          t.id,
          t.state,
          t.priority,
          t.group,
          t.owner,
          t.open ? t.age : '',
          t.open ? t.idle : '',
          sla(t),
          t.flags.map(flagName).join(' | '),
          rules
            .filter(([k]) => t.flags.includes(k))
            .map((r) => r[2])
            .join(' '),
        ]),
      ])
    if (!ts.length) {
      $('results').innerHTML =
        '<p>No tickets match. Change a filter or reset the view.</p>'
      return
    }
    let open = ts.filter((t) => t.open),
      known = count(ts, (t) => t.sla !== null),
      breach = count(ts, (t) => t.sla),
      unknown = count(ts, (t) => t.open === null),
      aged = count(ts, (t) => t.flags.includes('aged'))
    let ageKnown = count(open, (t) => t.age !== null),
      idleKnown = count(open, (t) => t.idle !== null)
    let buckets = [
      ['Under 3 days', 0, 3, 'good'],
      ['3–6 days', 3, 7, 'accent'],
      ['7–13 days', 7, 14, 'warn'],
      ['14+ days', 14, Infinity, 'bad'],
    ].map(([label, min, max, color]) => [
      label,
      count(open, (t) => t.age !== null && t.age >= min && t.age < max),
      color,
    ])
    if (ageKnown < open.length)
      buckets.push(['Unknown age', open.length - ageKnown, 'sub'])
    let actions = rules
      .map(([k, label, advice]) => {
        let n = count(ts, (t) => t.flags.includes(k))
        return n
          ? `<div class="note"><div class="row between"><strong>${label}</strong><button data-flag="${k}">${fmt(n)} ticket${n === 1 ? '' : 's'} →</button></div><p>${advice}</p></div>`
          : ''
      })
      .join('')
    $('results').innerHTML = `<div class="cards">
${metric('Tickets in view', ts.length, fmt(count(ts, (t) => t.flags.length)) + ' flagged')}
${metric('Open backlog', unknown === ts.length ? null : open.length, unknown ? fmt(unknown) + ' with unknown status' : fmt(ts.length - open.length) + ' inactive')}
${metric('Aged backlog', ageKnown ? aged : open.length || unknown ? null : 0, fmt(ageKnown) + ' open with dates', 'warn')}
${metric('SLA breaches', known ? breach : null, known ? pct(breach, known) + ' of ' + fmt(known) + ' known' : 'No SLA evidence', 'bad')}</div>
<div class="split">
<section class="panel"><h3>Backlog by age</h3>${open.length ? bars(buckets, open.length) : '<p>No confirmed open tickets.</p>'}<small>${fmt(idleKnown)} of ${fmt(open.length)} open tickets have a usable update date. Age and inactivity use elapsed 24-hour days.</small></section>
<section class="panel"><h3>Top groups by backlog</h3>${map.group == null ? '<p>Include Assignment group in the export.</p>' : bars(ranked(open, 'group'), open.length)}
${
  map.category != null
    ? `<small>Most common category in view · ${esc(
        ranked(
          ts.filter((t) => t.category),
          'category',
        )[0]?.join(' · ') || 'Unknown',
      )}</small>`
    : ''
}</section></div>
<section class="panel"><h3>Governance actions</h3>${actions || '<p>No issues detected in the available fields for this view.</p>'}<small>These are review prompts. Only explicit SLA indicators count as breaches. Age alone does not establish a breach.</small></section><section class="panel" id="list"></section>`
    table(ts)
    for (let b of $('results').querySelectorAll('[data-flag]'))
      b.onclick = () => {
        $('finding').value = b.dataset.flag
        draw()
        $('list').scrollIntoView()
      }
  }
  draw()
}
init(async (files) => {
  let sheets = files
    ? await workbook(files)
    : [{ name: 'Example', ...example() }]
  $('name').textContent = files ? files[0].name : 'Service desk overview'
  if (files && sheets.length === 1 && sheets[0].name !== 'Sheet1')
    $('name').textContent += ' · ' + sheets[0].name
  $('controls').innerHTML =
    (sheets.length > 1
      ? select(
          'sheet',
          'Worksheet',
          sheets.map((s, i) => [i, s.name]),
        )
      : '') +
    '<div class="row" id="filters" style="align-items:end;max-width:100%"></div>'
  if ($('sheet')) $('sheet').onchange = () => display(sheets[$('sheet').value])
  display(sheets[0])
})
