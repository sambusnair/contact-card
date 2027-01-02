import { $, esc, fmt, pct, metric, select, pager, init } from '../tools.js'
import { clean, mapping, headerIndex, scales, outcomes, rated, classify, categories, summarise } from './model.js?v=2'

const example=[
  ['Ticket','Rating','Feedback statements','Category'],
  ['INC1001',5,'Quick fix, thank you!','Laptop'],
  ['INC1002',2,'No updates for two days. I had to chase the team.','Access'],
  ['INC1003',4,'Very polite and helpful engineer.','Printer'],
  ['INC1004',3,'It works now but I waited a day.','Email'],
  ['INC1005',1,'The ticket was closed without checking. Still broken.','Printer'],
  ['INC1006',5,'Fixed on the first call.','Laptop'],
  ['INC1007',2,'No one called back after the promised time.','Email'],
  ['INC1008',5,'Great guidance on VPN access.','Access'],
  ['INC1009',3,'Average','Printer'],
  ['INC1010',4,'Kept me informed throughout.','Laptop'],
  ['INC1011',5,'','Email'],
  ['INC1012',1,'No response after three calls.','Access'],
  ['INC1013',5,'My laptop is working again. Thanks!','Laptop'],
  ['INC1014',5,'Prompt and professional.','Access'],
  ['INC1015',4,'A friendly agent explained the next steps.','Email'],
  ['INC1016',5,'Resolved immediately.','Access'],
  ['INC1017','','Very slow. Nobody called me back.','Email'],
  ['INC1018','N/A','Waiting for approval.','Access']
]
const val=id=>$(id).value
const number=id=>Number(val(id))
const asPct=(n,d)=>d?n/d:null
const tag=v=>({CSAT:'accent',Neutral:'warn',DSAT:'bad',Unrated:'sub'})[v]
const toneName=v=>({CSAT:'Positive',DSAT:'Negative',Neutral:'Neutral',Unrated:'Unclear'})[v]
function sampleBook(){
  const wb=XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(example),'Surveys')
  XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(example.map(r=>[r[0],r[2]])),'Comments only')
  return XLSX.write(wb,{type:'array',bookType:'xlsx'})
}
function read(bytes,csv){
  let wb
  try{
    wb=XLSX.read(bytes,{type:'array',raw:true,cellHTML:false,cellFormula:false,sheetRows:100002,...(csv?{codepage:65001}:{})})
  }catch{throw Error('Could not open this file. Try an unprotected Excel workbook or a UTF-8 CSV.')}
  const sheets=wb.SheetNames.filter(name=>wb.Sheets[name]?.['!ref'])
  if(!sheets.length)throw Error('No data found. Include column headings and one row per response.')
  return {wb,sheets}
}
function unpack(sheet){
  const range=XLSX.utils.decode_range(sheet['!ref'])
  if(sheet['!fullref']||range.e.r>100000||range.e.c>=512||(range.e.r+1)*(range.e.c+1)>5000000)
    throw Error('Sheet too large. Keep up to 100,000 data rows, 512 columns and 5 million cells. Remove unused rows and columns.')
  return XLSX.utils.sheet_to_json(sheet,{header:1,raw:false,blankrows:true,range:{s:{r:0,c:0},e:range.e}})
}
function exportBook(rows,s,kind,settings){
  const label=v=>kind==='Text estimate'?toneName(v):v
  const wb=XLSX.utils.book_new()
  function append(name,data,widths,percentCols=[]){
    const ws=XLSX.utils.aoa_to_sheet(data)
    ws['!cols']=widths.map(wch=>({wch}))
    for(let r=1;r<data.length;r++)for(const c of percentCols){
      const cell=ws[XLSX.utils.encode_cell({r,c})]
      if(cell?.t==='n')cell.z='0.0%'
    }
    if(name!=='Overview')ws['!autofilter']={ref:ws['!ref']}
    XLSX.utils.book_append_sheet(wb,ws,name)
  }
  append('Overview',[
    [kind,'Responses','Share of valid','Share of positive + negative'],
    ...outcomes.map(k=>[label(k),s[k],k==='Unrated'?null:asPct(s[k],s.valid),['CSAT','DSAT'].includes(k)?asPct(s[k],s.CSAT+s.DSAT):null]),
    ['Valid',s.valid],['Total',s.total],[],...settings,
    ['Interpretation','One primary theme per response. Unrated rows are excluded from percentages.'],
    ['Review','English keywords are suggestions. Verify comments before reporting.']
  ],[36,50,24,27],[2,3])
  append('Issue categories',[
    ['Primary category','Rows',...outcomes.map(label),label('DSAT')+' within category','Share of '+label('DSAT')],
    ...s.groups.map(g=>[g.category,g.total,g.CSAT,g.Neutral,g.DSAT,g.Unrated,asPct(g.DSAT,g.total-g.Unrated),asPct(g.DSAT,s.DSAT)])
  ],[32,10,10,10,10,10,24,22],[6,7])
  append('Responses',[
    ['Source row','Ticket','Rating',kind,'Feedback','Primary category','Original category','Changed','Matched themes','Text estimate','Review note'],
    ...rows.map(r=>[r.i+1,r.id,r.rating,label(r.result),r.text,r.category,r.original,r.original!==r.category?'Yes':'No',r.matches,toneName(r.tone),r.note])
  ],[13,19,16,24,70,30,30,12,55,17,32])
  XLSX.writeFile(wb,'CSAT-feedback-report.xlsx',{compression:true})
}
function review(rows,estimated,settings){
  const kind=estimated?'Text estimate':'Survey ratings'
  const allCategories=[...new Set([...categories,...rows.map(r=>r.original)])].sort()
  const visibleLabel=v=>estimated?toneName(v):v
  const opts=outcomes.map(x=>[x,visibleLabel(x)])
  $('results').innerHTML=`<div id="summary"></div>
    <section class="panel" id="list"><h3>Review responses</h3>
    <p>Filter this table to investigate individual comments. The summary and Excel export include all rows in this sheet. Changes to categories apply until you remap columns, change sheets or clear the report.</p>
    <div class="row filters">${select('outcome','Result',[['','All results'],...opts])}
    <label>Primary category<select id="group"></select></label>
    ${select('flag','Review',[['','All rows'],['review','Check rating'],['changed','Edited categories']])}
    <label>Search<input id="search" type="search" placeholder="Ticket or feedback"></label></div>
    <div id="review"></div></section>`
  let summary
  function update(){
    const s=summary=summarise(rows), binary=s.CSAT+s.DSAT
    const leader=s.groups.find(g=>g.DSAT>0&&!['Other','No comment','Uncategorised'].includes(g.category))
    const neg=estimated?'negative comments':'DSAT responses'
    const group=val('group')
    $('group').replaceChildren(new Option('All categories',''),...s.groups.map(g=>new Option(g.category,g.category)))
    if(s.groups.some(g=>g.category===group))$('group').value=group
    $('summary').innerHTML=`<div class="summary">
      <h2>${kind} ${estimated?'· English keywords only':''}</h2>
      <p>${estimated?'Estimated sentiment only. These figures are not measured CSAT or DSAT. Mixed or unrecognised comments are excluded.':'CSAT and DSAT use all valid ratings, including neutral. Missing or unrecognised ratings are excluded. Comments never override a rating.'}</p>
      <div class="cards">
      ${metric(visibleLabel('CSAT'),pct(s.CSAT,s.valid),fmt(s.CSAT)+' of '+fmt(s.valid))}
      ${metric(visibleLabel('DSAT'),pct(s.DSAT,s.valid),fmt(s.DSAT)+' of '+fmt(s.valid),'bad')}
      ${metric('Neutral',pct(s.Neutral,s.valid),fmt(s.Neutral)+' of '+fmt(s.valid),'warn')}
      ${metric(visibleLabel('Unrated'),s.Unrated,fmt(s.total)+' rows in total')}</div>
      <div class="stack" aria-hidden="true">${['CSAT','Neutral','DSAT'].map(v=>`<i style="width:${s.valid?100*s[v]/s.valid:0}%"></i>`).join('')}</div>
      <p>${binary?`<b>${visibleLabel('CSAT')} vs ${visibleLabel('DSAT')}</b> · ${pct(s.CSAT,binary)} vs ${pct(s.DSAT,binary)} across ${fmt(binary)} non-neutral results.`:'No positive or negative results to compare.'}</p>
      ${s.valid?'':'<p class="warn">No usable results. Check the selected columns, header row and scale.</p>'}
      </div>
      <section class="panel" id="issues"><h3>Issue categories</h3>
      <p>${leader?`<b class="bad">${esc(leader.category)}</b> accounts for ${fmt(leader.DSAT)} of ${fmt(s.DSAT)} ${neg} (${pct(leader.DSAT,s.DSAT)}).`:s.DSAT?'Review the uncategorised comments for common issues.':'No negative results to investigate.'}</p>
      <small>One category per row, sorted by ${visibleLabel('DSAT')} count. Select a category to review its comments. The rate uses valid results in that category. The share uses all ${neg}.</small>
      <div class="scroll"><table><thead><tr><th>Category</th><th>Rows</th><th>${visibleLabel('CSAT')}</th><th>Neutral</th><th>${visibleLabel('DSAT')}</th><th>${visibleLabel('Unrated')}</th><th>${visibleLabel('DSAT')} rate</th><th>${visibleLabel('DSAT')} share</th></tr></thead>
      <tbody>${s.groups.map((g,i)=>`<tr><td><button class="link" data-group="${i}">${esc(g.category)}</button></td><td>${fmt(g.total)}</td><td>${fmt(g.CSAT)}</td><td>${fmt(g.Neutral)}</td><td class="bad">${fmt(g.DSAT)}</td><td>${fmt(g.Unrated)}</td><td>${pct(g.DSAT,g.total-g.Unrated)}</td><td>${pct(g.DSAT,s.DSAT)}<div class="track bad"><i style="width:${s.DSAT?100*g.DSAT/s.DSAT:0}%"></i></div></td></tr>`).join('')}</tbody></table></div>
      <details class="help"><summary>How comments are classified</summary>
      <p>English phrases such as “no response” suggest updates and callbacks. “Closed without” suggests premature closure. If several match, the first theme in this priority order wins. Review all matches below. A topic can be praised or criticised. It does not establish the root cause.</p>
      <p>${categories.slice(0,-2).join(' → ')}</p><p>For text estimates, words like “helpful” and “quick” suggest positive feedback. “Rude” and “unresolved” suggest negative feedback. Explicit neutral labels count as neutral. Mixed signals, missing comments and unknown wording stay unclear.</p></details></section>`
    $('issues').onclick=e=>{
      const i=e.target.dataset.group
      if(i==null)return
      $('group').value=s.groups[i].category
      for(const key of ['outcome','flag','search'])$(key).value=''
      draw()
      $('list').scrollIntoView()
    }
  }
  function draw(page=0){
    const search=val('search').toLowerCase(),group=val('group'),outcome=val('outcome'),flag=val('flag')
    const subset=rows.filter(r=>(!group||r.category===group)&&(!outcome||r.result===outcome)&&
      (!flag||(flag==='changed'?r.original!==r.category:!!r.note))&&(!search||(r.id+' '+r.text).toLowerCase().includes(search)))
    page=Math.max(0,Math.min(page,Math.ceil(subset.length/20)-1))
    const view=subset.slice(page*20,page*20+20)
    $('review').innerHTML=`<small role="status">${fmt(subset.length)} of ${fmt(rows.length)} responses</small><div class="scroll"><table>
      <thead><tr><th>Row / ID</th><th>Rating</th><th>Result</th><th>Feedback and matches</th><th>Primary category</th></tr></thead>
      <tbody>${view.map((r,j)=>`<tr><td>${r.i+1}<small>${esc(r.id)}</small></td><td>${esc(r.rating)||'—'}</td>
      <td><strong class="${tag(r.result)}">${visibleLabel(r.result)}</strong><small class="warn">${esc(r.note)}</small></td>
      <td>${esc(r.text)||'—'}<small>${esc(r.matches)}</small></td>
      <td><select data-row="${j}" aria-label="Category for row ${r.i+1}"></select><small>${r.original!==r.category?'Was '+esc(r.original):''}</small></td></tr>`).join('')}</tbody></table></div><div id="pager"></div>`
    for(const el of $('review').querySelectorAll('[data-row]')){
      const r=view[el.dataset.row]
      const options=allCategories.length<200?allCategories:[...new Set([...categories,r.original,r.category])]
      el.replaceChildren(...options.map(c=>new Option(c,c,false,c===r.category)))
      el.onchange=()=>{r.category=el.value;update();draw(page)}
    }
    pager(page,subset.length,draw)
  }
  update()
  draw()
  for(const k of ['group','outcome','flag','search'])$(k).oninput=()=>draw()
  $('download').disabled=false
  $('download').onclick=()=>{
    try{exportBook(rows,summary,kind,settings)}catch{$('warning').textContent='Could not export. Try a smaller worksheet.'}
  }
}

function reset(message=''){
  $('results').replaceChildren()
  $('download').disabled=true
  $('download').onclick=null
  $('warning').textContent=message
}
init(async files=>{
  reset()
  if(!window.XLSX)throw Error('Spreadsheet reader unavailable. Please reload this page.')
  const file=files?.[0]
  if(files&&(files.length!==1||!/\.(xlsx|xls|csv)$/i.test(file.name)||file.size>25*1024*1024))
    throw Error('Choose one XLSX, XLS or CSV file up to 25 MB.')
  const {wb,sheets}=read(file?await file.arrayBuffer():sampleBook(),file&&/\.csv$/i.test(file.name))
  $('name').textContent=file?file.name:'Service desk survey · 18 example responses'
  $('info').textContent='Check the worksheet, header and rating scale before reporting. Each non-empty data row counts once, including repeated ticket IDs. Changing a setting resets manual category edits.'
  $('controls').innerHTML=select('sheet','Worksheet',sheets.map((s,i)=>[i,s]))+'<div class="row" id="mapping" style="align-items:end;max-width:100%"></div>'
  const reportBook=['Overview','Issue categories','Responses'].every(name=>sheets.includes(name)) &&
    wb.Sheets.Responses.A1?.v==='Source row' && wb.Sheets.Responses.E1?.v==='Feedback'
  if(reportBook)$('sheet').value=sheets.indexOf('Responses')
  function changeSheet(){
    reset()
    const sheetName=sheets[number('sheet')]
    $('mapping').replaceChildren()
    if(reportBook && sheetName!=='Responses'){
      reset('This sheet contains summary totals. Select Responses to analyse individual surveys.')
      return
    }
    let grid
    try{grid=unpack(wb.Sheets[sheetName])}catch(e){reset(e.message);return}
    if(grid.length<2){reset('Choose a worksheet with headings and data rows.');return}
    $('mapping').innerHTML=`<label>Header row<input type="number" min="1" max="${grid.length-1}" id="header" value="${headerIndex(grid)+1}"></label><div id="fields" class="row" style="align-items:end;max-width:100%"></div>`
    function mapFields(){
      reset()
      $('fields').replaceChildren()
      const h=number('header')-1
      if(!Number.isInteger(h)||h<0||h>=grid.length-1){reset('Select a header row above the responses.');return}
      const width=XLSX.utils.decode_range(wb.Sheets[sheetName]['!ref']).e.c+1
      const cols=Array.from({length:width},(_,i)=>[i,XLSX.utils.encode_col(i)+' · '+(clean(grid[h][i])||'Untitled').slice(0,100)])
      const ids=['rating','comment','ref','existing']
      const guessed=mapping(grid[h])
      // Prefer feedback themes over the ticket's service or product classification.
      if(guessed[1]>=0)guessed[3]=-1
      $('fields').innerHTML=ids.map((id,i)=>select(id,['Rating','Feedback statements','Ticket ID','Issue categories'][i],[[-1,['Estimate from comments','No comment column','Use row number','Detect from comments'][i]],...cols])).join('')+select('scale','Rating scale',Object.entries(scales))
      ids.forEach((id,i)=>$(id).value=guessed[i])
      if(reportBook && h===0){
        const saved=unpack(wb.Sheets.Overview).find(r=>r[0]==='Scale')?.[1]
        $('scale').value=Object.keys(scales).find(k=>scales[k]===saved)||'five'
        if(saved==='Text estimate')$('rating').value=-1
        if(grid[h][5]==='Primary category')$('existing').value=5
      }
      function analyse(){
        reset()
        const [rating,comment,ref,existing]=ids.map(number)
        const estimated=rating<0,scale=val('scale')
        $('scale').disabled=estimated
        const used=ids.map(number).filter(n=>n>=0)
        if(estimated&&comment<0){reset('Choose a rating or feedback column above.');return}
        if(used.length!==new Set(used).size){reset('Use different columns for rating, feedback, ID and category.');return}
        const rows=[]
        let outside=0
        for(let i=h+1;i<grid.length;i++){
          const line=grid[i]
          if(!line.some(clean))continue
          const raw=clean(line[rating]),text=clean(line[comment])
          const {theme,tone,matches}=classify(text)
          const original=existing>=0?(clean(line[existing])||'Uncategorised'):theme
          const result=estimated?tone:rated(raw,scale)
          if(!estimated&&result==='Unrated'&&raw)outside++
          const note=result==='Unrated'?(estimated?'Check wording':raw?'Check value or scale':'Missing rating'):
            ([result,tone].includes('CSAT')&&[result,tone].includes('DSAT'))?'Comment may conflict':''
          rows.push({i,id:clean(line[ref]),rating:raw,text,result,tone,category:original,original,matches,note})
        }
        if(!rows.length){reset('No responses under this header. Check the sheet and row.');return}
        if(outside)$('warning').textContent=fmt(outside)+(outside===1?' unrecognised rating was':' unrecognised ratings were')+' excluded. Check the scale and filter by “Check rating” below.'
        const settings=[['File',$('name').textContent],['Sheet',sheetName],['Header row',h+1],['Scale',estimated?'Text estimate':scales[scale]],...ids.map(id=>[$(id).parentElement.firstChild.textContent,$(id).selectedOptions[0].textContent])]
        review(rows,estimated,settings)
      }
      for(const id of [...ids,'scale'])$(id).onchange=analyse
      analyse()
    }
    $('header').onchange=mapFields
    mapFields()
  }
  $('sheet').onchange=changeSheet
  changeSheet()
})
