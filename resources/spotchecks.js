import { init, $, esc, metric, pct, bars, select, save } from './tools.js'
import { review, checks, examples } from './review.js'

async function extract(file, pdf) {
  let task
  try {
    task = pdf.getDocument({
      data: new Uint8Array(await file.arrayBuffer()),
      isEvalSupported: false,
      useSystemFonts: true,
      disableFontFace: true,
      stopAtErrors: true,
    })
    let doc = await task.promise
    if (doc.numPages > 60)
      return {
        name: file.name,
        error: 'More than 60 pages. Extract a single ticket first.',
      }
    let text = ''
    for (let i = 1; i <= doc.numPages; i++) {
      let page = await doc.getPage(i)
      let { items } = await page.getTextContent()
      let line = '',
        lastY,
        end
      for (let item of items) {
        if (!item.str?.trim()) continue
        let x = item.transform[4],
          y = item.transform[5]
        if (
          line &&
          (Math.abs(y - lastY) > Math.max(2, item.height * 0.35) || x < end - 5)
        ) {
          text += line + '\n'
          line = ''
        }
        let gap = x - end
        if (line && gap > Math.max(6, item.height * 0.75)) line += '  '
        else if (line && gap > 1) line += ' '
        line += item.str
        end = x + item.width
        lastY = y
      }
      text += line + '\n'
      page.cleanup()
      if (text.length > 1000000)
        return {
          name: file.name,
          error: 'Too much text. Extract one ticket at a time.',
        }
    }
    return review(file.name, text)
  } catch (e) {
    return {
      name: file.name,
      error:
        e.name === 'PasswordException'
          ? 'Password protected. Use an unlocked export.'
          : 'Cannot read this PDF. Check for damage or export it again.',
    }
  } finally {
    await task?.destroy().catch(() => {})
  }
}
async function analyse(files) {
  if (
    files.length > 50 ||
    files.some((f) => !f.name.toLowerCase().endsWith('.pdf')) ||
    files.reduce((n, f) => n + f.size, 0) > 50 * 1024 * 1024
  )
    throw Error('Select up to 50 PDF files, 50 MB total.')
  const pdf = await import('./lib/pdf.min.js')
  pdf.GlobalWorkerOptions.workerSrc = new URL(
    './lib/pdf.worker.min.js',
    import.meta.url,
  ).href
  let rows = []
  for (let file of files) {
    $('notice').textContent =
      `Reading PDF ${rows.length + 1} of ${files.length}…`
    rows.push(await extract(file, pdf))
  }

  return rows
}
const needs = (r) => ['Gap', 'Brief', 'Review'].includes(r.outcome)
const tone = (t) =>
  ['Present', 'Checks met'].includes(t)
    ? 'good'
    : ['Needs review', 'Gap', 'Brief', 'Review'].includes(t)
      ? 'warn'
      : 'sub'
function record(t) {
  if (t.error)
    return `<div class="note"><b>${esc(t.name)}</b><p class="warn">Unscored · ${esc(t.error)}</p></div>`
  return `<details class="record"><summary>${esc(t.id || 'Number unavailable')} · <span class="${tone(t.verdict)}">${t.verdict}</span>
<small>${esc(t.name)} · ${esc(t.state || 'State unavailable')} · ${t.pass}/${t.rated} checks met · ${t.unknown} unknown</small></summary>
${t.results
  .map(
    (
      r,
    ) => `<div class="note"><div class="row between"><b>${r.title}</b><b class="${tone(r.outcome)}">${r.outcome}</b></div>
<p>${r.outcome === 'N/A' ? 'Closure check does not apply.' : r.outcome === 'Unknown' ? 'Check the source ticket or export the missing fields.' : esc(r.evidence.slice(0, 400) + (r.evidence.length > 400 ? '…' : '') || 'Empty or unassigned field.')}</p>
${needs(r) ? `<p class="warn">${r.advice}</p>` : ''}</div>`,
  )
  .join('')}</details>`
}
function show(rows) {
  let good = rows.filter((t) => !t.error)
  let all = good.flatMap((t) => t.results)
  let pass = all.filter((r) => r.outcome === 'Present').length
  let known = all.filter(
    (r) => r.outcome !== 'Unknown' && r.outcome !== 'N/A',
  ).length
  let unknown = all.filter((r) => r.outcome === 'Unknown').length
  let gaps = checks
    .map(([, title, , advice]) => [
      title,
      all.filter((r) => r.title === title && needs(r)).length,
      'warn',
      advice,
    ])
    .filter((a) => a[1])
    .sort((a, b) => b[1] - a[1])
  let statuses = ['Needs review', 'Incomplete', 'Checks met', 'Unscored']
  let counts = statuses.map((v, i) => [
    v,
    rows.filter((t) => (t.verdict || 'Unscored') === v).length,
    ['warn', 'accent', 'good', 'sub'][i],
  ])
  $('info').textContent =
    'One result per PDF. Expand a ticket to compare the extracted evidence with the checks. Confirm findings in ServiceNow before using them for coaching.'
  $('results').innerHTML = `<div class="cards">
${metric('Files reviewed', good.length, rows.length + ' selected · ' + (rows.length - good.length) + ' unscored')}
${metric('Checks met', pct(pass, known), pass + ' of ' + known + ' assessed', 'good')}
${metric('Needs review', counts[0][1], 'Files with findings', 'warn')}
${metric('Unknown checks', unknown, 'Excluded from score')}</div>
<div class="split">
<section class="panel"><h3>Results by file</h3>${bars(counts, rows.length)}</section>
<section class="panel"><h3>Checks needing attention</h3>${gaps.length ? bars(gaps, good.length) : '<p>No gaps identified in assessable fields.</p>'}<small>Share of scored PDFs with a finding. A file can have several findings.</small></section></div>
${
  gaps.length
    ? `<section class="panel"><h3>Coaching priorities</h3>${gaps
        .slice(0, 3)
        .map(
          ([title, n, , advice]) =>
            `<p><strong>${title} (${n})</strong> · ${advice}</p>`,
        )
        .join('')}</section>`
    : ''
}
<section class="panel"><details><summary>How the score works</summary><p>Each present check earns one point. Empty or placeholder entries, very short notes and unrecognised priorities need review. Minimum lengths are 10 characters for the summary, 24 for work and resolution notes, and 16 for customer updates.</p>
<p>Closure checks apply to completed tickets. Unrecognised or absent labels count as unknown. Unknown and inapplicable checks are excluded. A missing identifier or unclear state prevents a full pass. The score measures documentation coverage. It cannot verify factual accuracy or compliance with your organisation’s SOP.</p></details></section>
<section class="panel"><div class="row between"><h3>Ticket evidence</h3>${select('filter', 'Result', [['', 'All files'], ...statuses.map((s) => [s, s])])}</div><div id="evidence"></div></section>`
  function filter() {
    let items = rows.filter(
      (t) =>
        !$('filter').value || (t.verdict || 'Unscored') === $('filter').value,
    )
    $('evidence').innerHTML =
      items.map(record).join('') || '<p>No results in this category.</p>'
    $('download').disabled = !items.length
    $('download').onclick = () =>
      save('ticket-spot-checks', [
        [
          'File',
          'Number',
          'State',
          'Result',
          'Checks met',
          'Rated',
          'Check',
          'Finding',
          'Follow-up',
        ],
        ...items.flatMap((t) =>
          t.error
            ? [[t.name, '', '', 'Unscored', '', '', '', '', t.error]]
            : t.results.map((r) => [
                t.name,
                t.id,
                t.state,
                t.verdict,
                t.pass,
                t.rated,
                r.title,
                r.outcome,
                needs(r)
                  ? r.advice
                  : r.outcome === 'Unknown'
                    ? 'Verify source fields'
                    : '',
              ]),
        ),
      ])
  }
  $('filter').onchange = filter
  filter()
}
init(async (files) => {
  let rows = files
    ? await analyse(files)
    : examples.map(([name, text]) => review(name, text))
  $('name').textContent = 'Spot-check results'
  show(rows)
})
