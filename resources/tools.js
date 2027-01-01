export const $ = (id) => document.getElementById(id)
export const esc = (value) =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
export const fmt = (n) => (n == null ? '—' : n.toLocaleString('en-US'))
export const pct = (n, d) => (d ? Math.round((n / d) * 1000) / 10 + '%' : '—')
export const metric = (title, n, hint, tone = '') =>
  `<div class="metric"><small>${esc(title)}</small><b class="${tone}">${esc(fmt(n))}</b><small>${esc(hint)}</small></div>`
export function bars(data, total) {
  return (
    data
      .map(
        ([key, n, tone = 'accent']) =>
          `<div class="stat"><span>${esc(key)}</span><b>${fmt(n)} <span class="sub">· ${pct(n, total)}</span></b></div><div class="track ${tone}"><i style="width:${total ? (n * 100) / total : 0}%"></i></div>`,
      )
      .join('') || '<p>No matching records.</p>'
  )
}
export function select(id, label, pairs) {
  return `<label>${esc(label)}<select id="${id}">${pairs.map(([key, value]) => `<option value="${esc(key)}">${esc(value)}</option>`).join('')}</select></label>`
}
export function pager(page, total, draw) {
  let n = Math.ceil(total / 20)
  if (n <= 1) return
  $('pager').innerHTML =
    `<div class="row between pager"><button id="prev" ${page ? '' : 'disabled'}>← Previous</button><small>Page ${page + 1} of ${n}</small><button id="next" ${page + 1 < n ? '' : 'disabled'}>Next →</button></div>`
  for (let [id, d] of [
    ['prev', -1],
    ['next', 1],
  ])
    $(id).onclick = () => {
      draw(page + d)
      $('list').scrollIntoView({ block: 'start' })
    }
}
export function save(name, rows) {
  const quote = (v) => {
    let s = String(v ?? '')
    if (/^\s*[=+\-@\t\r\n]/.test(s)) s = "'" + s
    return '"' + s.replaceAll('"', '""') + '"'
  }
  let csv = rows.map((r) => r.map(quote).join(',')).join('\r\n')
  let a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }),
  )
  a.download = name + '.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
export function init(run) {
  let busy = false
  function clear() {
    $('report').hidden = true
    for (const id of [
      'info',
      'name',
      'source',
      'results',
      'controls',
      'notice',
    ])
      $(id).replaceChildren()
    $('download').onclick = null
    $('file').value = ''
  }
  async function start(files) {
    if (busy) return
    busy = true
    clear()
    for (let id of ['pick', 'sample']) $(id).disabled = true
    $('notice').textContent = 'Preparing the report on this device…'
    try {
      await run(files)
      $('source').textContent = files
        ? 'Local files · This tab only'
        : 'Example · Fictional tickets'
      $('notice').textContent = ''
      $('report').hidden = false
      if (
        innerWidth < 760 ||
        $('report').getBoundingClientRect().top > innerHeight * 0.75
      )
        $('report').scrollIntoView({ block: 'start' })
    } catch (e) {
      clear()
      $('notice').textContent = e.message || 'Could not read this export.'
    } finally {
      busy = false
      for (let id of ['pick', 'sample']) $(id).disabled = false
    }
  }
  $('clear').onclick = () => {
    clear()
    $('pick').focus()
  }
  $('pick').onclick = () => $('file').click()
  $('file').onchange = (e) => {
    if (e.target.files.length) start([...e.target.files])
  }
  $('sample').onclick = () => start()
  $('drop').ondragover = (e) => {
    e.preventDefault()
    $('drop').classList.add('over')
  }
  $('drop').ondragleave = () => $('drop').classList.remove('over')
  $('drop').ondrop = (e) => {
    e.preventDefault()
    $('drop').classList.remove('over')
    if (e.dataTransfer.files.length) start([...e.dataTransfer.files])
  }
  window.addEventListener('pagehide', clear)
  if (location.hash === '#example') start()
}
