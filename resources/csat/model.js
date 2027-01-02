export const clean = value => String(value ?? '').trim()
const norm = v => clean(v).toLowerCase().replace(/[’']/g,'').replace(/[^a-z0-9]+/g,' ').trim()
const headers = [
  /^(?:overall )?(?:c ?sat(?: rating| score| result| response| value| survey)?|c ?sat d ?sat|csat status|satisfaction survey|satisfaction value|customer satisfaction score|customer satisfaction rating|survey result|rating value|response value|response|survey response|satisfaction response|satisfaction score|customer rating|(?:customer |user |overall )?satisfaction(?: level| rating| score| response)?|(?:survey |service |customer |feedback |overall )?(?:score|rating)|stars|sentiment|result|satisfied)$|how satisfied|rate your (?:experience|satisfaction)/,
  /feedback|comments?|remarks?|verbatim|suggestions?|improve|reason|free text|additional information|tell us|description/,
  /^(?:number|ticket|task|incident|case|request|reference|ref|id|ticket number|incident number|task number|(?:ticket|incident|case|survey|response|request) id)$/,
  /^(?:primary |issue |ticket |service |feedback )?(?:category|sub category|subcategory|theme|topic)$/
]
export function mapping(row) {
  const names = Array.from(row,norm)
  const result = headers.map(re=>names.findIndex(v=>re.test(v)))
  const rating = names.findIndex(v=>/^(?:(?:overall |customer )?satisfaction(?: rating| score)?|c ?sat(?: d ?sat| rating| score)?|rating)$/.test(v))
  if(rating>=0)result[0]=rating
  const explicit = names.findIndex(v=>/^(?:feedback(?: statements?| text| comments?)?|comments?|verbatim|customer (?:comments?|feedback)|remarks?)$/.test(v))
  if(explicit>=0)result[1]=explicit
  if(result[1]===result[0]||result[1]===result[3])result[1]=names.findIndex((v,i)=>i!==result[0]&&i!==result[3]&&headers[1].test(v))
  return result
}
export function headerIndex(rows){
  let best=-1,index=0
  rows.slice(0,40).forEach((row,i)=>{
    if(!row.some(v=>clean(v)))return
    const [r,t,id,cat]=mapping(row)
    const weight=4*(r>=0)+3*(t>=0)+(id>=0)+(cat>=0)+.25*(row.filter(clean).length>1)
    if(weight>best){best=weight; index=i}
  })
  return index
}
export const scales = {
  five:'1–5 · 4–5 satisfied, 1–2 dissatisfied',
  reverse:'5–1 · 1–2 satisfied, 4–5 dissatisfied',
  ten:'1–10 · 8–10 satisfied, 1–5 dissatisfied',
  zero:'0–10 · 8–10 satisfied, 0–5 dissatisfied',
  binary:'0–1 · 1 satisfied, 0 dissatisfied',
  labels:'Text labels only'
}
export const outcomes=['CSAT','Neutral','DSAT','Unrated']
const [C,N,D,U]=outcomes
const labels=new Map()
for(const [value,list] of [
  [C,'csat|c sat|satisfied|somewhat satisfied|very satisfied|completely satisfied|extremely satisfied|highly satisfied|positive|good|very good|excellent|happy|very happy|yes|great|delighted|true|thumbs up'],
  [N,'neutral|neither satisfied nor dissatisfied|average|ok|okay|fair|neither|neither good nor bad'],
  [D,'dsat|d sat|dissatisfied|very dissatisfied|somewhat dissatisfied|extremely dissatisfied|completely dissatisfied|unsatisfied|not satisfied|not happy|unhappy|very unhappy|negative|poor|very poor|bad|very bad|no|terrible|false|thumbs down']
])for(const key of list.split('|'))labels.set(key,value)
export function rated(raw,scale){
  const s=clean(raw)
  if(!s)return U
  if(labels.has(norm(s)))return labels.get(norm(s))
  if(scale==='labels')return U
  const max={binary:1,five:5,reverse:5,zero:10,ten:10}[scale]
  const match=s.match(/^(\d{1,2})(?:\.0+)?(?:\s*(?:\/|out of)\s*(\d+))?(?:\s*[-–:)]\s*([a-z ]+))?$/i)
  if(!match||(match[2]&&Number(match[2])!==max))return U
  const x=Number(match[1])
  if(x>max||x<(scale==='zero'||scale==='binary'?0:1))return U
  const grade=max===1?(x?C:D):max===10?(x>=8?C:x<=5?D:N):x===3?N:(x>=4)!==(scale==='reverse')?C:D
  return match[3]&&labels.get(norm(match[3]))!==grade?U:grade
}
const themes=[
  ['Premature closure',/\b(closed (?:the )?(?:ticket |case )?(?:too early|prematurely|without|before|even though)|closed my ticket|closed but|premature closure|marked (?:as )?resolved|auto closed)\b/],
  ['Unresolved or recurring',/\b(not (?:yet )?(?:resolved|fixed|working|solved)|never (?:resolved|fixed|solved)|unresolved|unsolved|still (?:broken|open|not|waiting for a fix|doesnt|cannot|cant|failing|fails)|reopened|keeps (?:failing|happening)|recurring|came back|issue persists|didnt (?:work|resolve|fix)|no (?:fix|solution|resolution))\b/],
  ['Updates and callbacks',/\b(no (?:reply|updates?|response|follow up|call ?back|communication)|(?:never|nobody) (?:called|replied|responded|heard|updated)|didnt (?:call|respond|reply)|kept (?:me |us )?(?:informed|updated)|communication|call ?back|updates?|follow up|called back|chase|chasing|radio silence|no one (?:called|responded|replied))\b/],
  ['Ownership and transfers',/\b(transfers?|transferred|bounced|passed (?:around|between)|handoffs?|handed off|ownership|reassigned|reassignments?|multiple teams|repeat myself|different teams|escalat(?:ed|ion))\b/],
  ['Agent conduct',/\b(rude|unprofessional|impolite|dismissive|attitude|courteous|friendly|patient|polite|kind|empathy|behaviou?r|arrogant|helpful|unhelpful|listened|abrupt|disrespectful)\b/],
  ['Speed and waiting',/\b(delays?|delayed|slow|late|wait(?:ing|ed)?|long time|too long|took (?:days|hours|forever|\d+)|quick(?:ly)?|fast|prompt(?:ly)?|timely|response time|sla|on hold|immediate(?:ly)?)\b/],
  ['Technical knowledge',/\b(knowledge|knowledgeable|expertise|wrong (?:advice|information|solution)|training|skills?|incompetent|didnt know|instructions?|guidance|explained)\b/],
  ['Access and accounts',/\b(vpn|locked out|password|log ?in|sign ?in|mfa|access|permissions?|account|authentication)\b/],
  ['Devices and software',/\b(laptop|printer|monitor|hardware|computer|device|outlook|software|application|network|wi ?fi|internet|installation)\b/],
  ['Process and approvals',/\b(approval|approvals|policy|policies|process|portal|form|paperwork|catalogue|catalog)\b/],
  ['Resolution experience',/\b(resolved|fixed|solved|resolution|first call|first contact|working again)\b/]
]
export const categories=[...themes.map(t=>t[0]),'Other','No comment']
function sentiment(s){
  if(!s)return U
  if(labels.has(s))return labels.get(s)
  if(/^(neutral|average|ok|okay|fair|neither satisfied nor dissatisfied)$/.test(s))return N
  if(/\b(?:not bad|not poor|no issues?|no problems?|no delays?|not too long|no complaints?)\b/.test(s))return U
  const negative=/\b(not (?:very |at all )?(?:good|happy|satisfied|helpful|great|quick|solved|resolved|working|fixed)|unhappy|dissatisfied|unsatisfied|poor|terrible|frustrat(?:ed|ing)|disappointed|bad|awful|useless|worst|unhelpful|rude|slow|delay(?:ed|s)?|unresolved|too long|(?:never|nobody|no one) (?:called|resolved|replied|responded)|no (?:help|response|updates?|call ?back|reply|resolution)|still (?:broken|waiting|not)|closed without|waste of time|didnt (?:work|help)|pathetic)\b/
  const positive=/\b(kept (?:me |us )?(?:informed|updated)|great|helpful|quick|quickly|excellent|very good|good|happy|satisfied|amazing|friendly|thank you|thanks|fast|prompt|perfect|fantastic|awesome|fixed|resolved|solved|polite|smooth|brilliant)\b/
  const neg=negative.test(s)
  const pos=positive.test(s.replace(new RegExp(negative,'g'),' '))
  return neg===pos?U:neg?D:C
}
export function classify(text){
  const s=norm(text)
  const hits=[]
  for(const [category,re] of themes){
    const match=re.exec(s)
    if(match)hits.push([category,match[0]])
  }
  return {tone:sentiment(s),theme:hits[0]?.[0]||(clean(text)?'Other':'No comment'),matches:hits.map(([key,v])=>key+' ('+v+')').join(' · ')}
}
export function summarise(rows){
  const counts=()=>({CSAT:0,Neutral:0,DSAT:0,Unrated:0,total:0})
  const overall=counts(), map=new Map()
  for(const row of rows){
    if(!map.has(row.category))map.set(row.category,{...counts(),category:row.category})
    for(const group of [overall,map.get(row.category)]){group[row.result]++;group.total++}
  }
  return {...overall,valid:overall.total-overall.Unrated,groups:[...map.values()].sort((a,b)=>b.DSAT-a.DSAT||b.total-a.total||a.category.localeCompare(b.category))}
}
