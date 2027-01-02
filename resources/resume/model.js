export const fields = {
  name:'Full name', role:'Professional headline', contact:'Contact details',
  summary:'Professional summary', experience:'Experience', skills:'Skills',
  projects:'Projects', education:'Education', certifications:'Certifications', extra:'Additional information'
}
export const sections=Object.keys(fields).slice(3)
export const sample={
  name:'Maya Joseph',role:'Service Delivery Lead',
  contact:'Bengaluru, India | maya@example.com | +91 00000 00000',
  summary:'Service delivery lead with experience in workplace support, incident management and vendor governance. Turns recurring ticket trends into practical improvements for users and support teams.',
  experience:'Service Delivery Lead | Harbour Systems | Apr 2023 – Present\n• Lead a team of 14 analysts supporting 3,200 employees across four offices.\n• Reduced the backlog of tickets older than seven days from 86 to 29 by introducing a weekly ownership review.\n• Run service reviews with two vendors and track corrective actions through closure.\n\nSupport Analyst | Cedar Works | Jun 2019 – Mar 2023\n• Resolved access, connectivity and device issues for employees in India and Singapore.\n• Wrote 24 knowledge articles for recurring sign-in and printing issues.\n• Coordinated incident updates between technical teams and site managers.',
  skills:'ServiceNow, Incident management, SLA reporting, Vendor governance, Excel, Power BI',
  projects:'Self-service knowledge base\n• Worked with the service desk to test search terms and retire duplicate articles.',
  education:'BSc in Computer Science | Example University | 2019',
  certifications:'ITIL 4 Foundation | 2022',extra:'Languages: English, Malayalam and Kannada'
}
const aliases={
  name:'name|full name',role:'role|headline|professional headline|job title|title|target role',
  contact:'contact details|contact information|contact|personal details',
  summary:'professional summary|profile summary|summary|profile|about me|about|professional profile|career summary|executive summary|objective|career objective|overview',
  experience:'experience|employment|employment history|work history|work experience|professional experience|professional history|career history|career experience|relevant experience|employment details|internships',
  skills:'skills|technical skills|core skills|key skills|technical proficiencies|core competencies|competencies|expertise|skills and tools|areas of expertise|technical expertise|technical skills and tools|skills and expertise',
  projects:'projects|project experience|selected projects|key projects|personal projects|academic projects',
  education:'education|education details|academic details|qualifications|academic qualifications|educational qualifications|academic background|educational background|academics',
  certifications:'certifications|certification|licenses and certifications|professional certifications|training and certifications|certificates|credentials',
  extra:'additional information|additional details|other information|other|extra'
}
const keys=new Map(Object.entries(aliases).flatMap(([k,s])=>s.split('|').map(a=>[a,k])))
const key=s=>keys.get(s.toLowerCase().replace(/&/g,'and').trim())
export const empty=()=>Object.fromEntries(Object.keys(fields).map(k=>[k,'']))
export function tidy(s){
  return s.normalize('NFC').replace(/\r\n?/g,'\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g,'')
    .replace(/[\u00a0\t ]+/g,' ').split('\n').map(x=>x.trim().replace(/^[●○▪■◦►➢➤•\uf0b7]\s*|^[-*–]\s+/,'• ')).join('\n').replace(/\n{3,}/g,'\n\n').trim()
}
const email=/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i
const phone=/(?:\+?\d[\d .()\-]{6,}\d)/
export function parse(source){
  const d=empty()
  let current='',top=true
  function append(k,line){d[k]+=(d[k]?'\n':'')+line}
  for(const raw of tidy(source).split('\n')){
    const line=raw.replace(/^#{1,5}\s*/,'').replace(/\*\*/g,'')
    if(!line){if(current)append(current,'');continue}
    const [head,...tail]=line.split(':')
    const match=key(head)
    if(match){
      current=match;top=false
      if(tail.join(':').trim())append(match,tail.join(':').trim())
      continue
    }
    if(/^(languages|awards|achievements|interests|volunteering|publications|hobbies|references|declaration|personal information|volunteer experience|leadership|professional achievements|accomplishments)(?:$|:)/i.test(line)){
      current='extra';top=false
    }
    if(top){
      if(/^(resume|résumé|cv|curriculum vitae)$/i.test(line))continue
      if(email.test(line)||phone.test(line)||/linkedin\.com|github\.com|https?:\/\/|^www\./i.test(line)){append('contact',line);continue}
      if(!d.name&&line.length<=90&&!line.startsWith('•')){d.name=line;continue}
      if(!d.role&&line.length<86&&!/[.!?]$/.test(line)&&!line.startsWith('•')){d.role=line;continue}
      current='summary';top=false
    }
    append(current,line)
  }
  for(const k in d)d[k]=d[k].trim()
  return d
}
function add(d,k,v,separator='\n'){
  if(!v.trim())return
  if(!d[k].split(/\n|,\s*/).some(x=>x.toLowerCase()===v.trim().toLowerCase()))
    d[k]=[d[k].trim(),v.trim()].filter(Boolean).join(separator)
}
const skills=s=>s.split(/,|\s+and\s+|;/i).map(x=>x.trim()).filter(Boolean)
export function revise(original,input){
  const d={...original}, missed=[], applied=[]
  const edits=tidy(input).replace(/ and (?=(?:I |manage |lead |handle |support |add |remove |update |change |reduce[d]? |improved |increased |built |earned ))/gi,'\n').split(/\n|;\s+|[.!?]\s+(?=(?:please |i |i'm |i’ve |my |add |set |change |update |replace |remove |include |make |new |target |now |also |joined |led |managed |reduced |improved |built |increased ))/i)
  for(let raw of edits){
    let s=raw.trim().replace(/^(?:please |can you |could you |also |and |kindly )+/i,'').replace(/^(?:•\s*)/,'').replace(/[.!?]$/,'').replace(/’/g,"'").replace(/^i'm /i,'I am ').replace(/^i've /i,'I have ')
    if(!s)continue
    s=s.replace(/^i have been working (?:at|for) (.+?) as (.+?) since (.+)$/i,'I joined $1 as $2 since $3')
      .replace(/^i have been working as (.+?) (?:at|for|with) (.+?) since (.+)$/i,'I joined $2 as $1 since $3')
      .replace(/^i (?:have )?moved to /i,'My location is ')
      .replace(/^i (?:am )?based in /i,'My location is ')
      .replace(/^i (?:now )?work (?:for|at|with) (.+?) as (.+)$/i,'I joined $1 as $2')
    let m,k
    const before=JSON.stringify(d)
    if((m=s.match(/^(?:change|replace)\s+["“]?(.+?)["”]?\s+(?:with|to)\s+["“]?(.+?)["”]?$/i))&&!key(m[1].replace(/^my /i,''))&&!/^(?:my )?(?:email|phone|number|mobile|location|email address|phone number|city)$/i.test(m[1])){
      for(k in d)d[k]=d[k].replaceAll(m[1],m[2])
    }else if((m=s.match(/^(?:(?:set|update|change|make|add|replace)\s+)?(?:my |the )?(email(?: address)?|phone(?: number)?|mobile(?: number)?|number|location|city|linkedin(?: url)?)\s*(?::| is now | is | to | with | = )\s*(.+)$/i))){
      const re=/email/i.test(m[1])?email:/phone|number|mobile/i.test(m[1])?phone:/linkedin/i.test(m[1])?/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/\S+/i:null
      if(re&&re.test(d.contact))d.contact=d.contact.replace(re,()=>m[2])
      else if(!re){
        const pieces=d.contact.split(/\s*[|•\n]\s*/)
        let idx=pieces.findIndex(x=>!email.test(x)&&!phone.test(x)&&!/http|linkedin|github|www\./i.test(x))
        if(idx>=0)pieces[idx]=m[2];else pieces.unshift(m[2])
        d.contact=pieces.join(' | ')
      }else add(d,'contact',m[2],' | ')
    }else if((m=s.match(/^(?:i (?:have )?(?:joined|started (?:working )?at)|joined) (.+?) as (?:an? )?(.+?)(?: (?:in|from|since|on) ((?:[a-z]+ )?\d{4}))?$/i))||
        (m=s.match(/^(?:i (?:(?:am )?(?:now |currently )?(?:working |work )(?:as )?|am (?:now |currently )?)(?:an? )?)(.+?) at (.+?)(?: (?:in|from|since) ((?:[a-z]+ )?\d{4}))?$/i))&&([m[1],m[2]]=[m[2],m[1]])){
      const job=[m[2],m[1],m[3]?m[3]+' – Present':''].filter(Boolean).join(' | ')
      if(!d.experience.startsWith(job))d.experience=[job,d.experience].filter(Boolean).join('\n\n')
      d.role=m[2]
    }else if((m=s.match(/^(?:target(?:ing)?(?: role)?|i am applying for|im applying for|i want to apply for|i want to be|i was promoted to|promoted to|i am now|im now)\s*:?\s+(?:an? )?(.+?)(?: role| position)?$/i))){
      d.role=m[1]
    }else if((m=s.match(/^(?:remove|delete|drop)\s+(.+?)(?: from (?:my )?skills)?$/i))){
      k=key(m[1].replace(/^my /i,''))
      if(k)d[k]=''
      else {
        const drop=skills(m[1]).map(v=>v.toLowerCase())
        const list=d.skills.split(/,|;|\n/).map(v=>v.trim())
        if(list.some(x=>drop.includes(x.toLowerCase())))d.skills=list.filter(x=>!drop.includes(x.toLowerCase())).join(', ')
      }
    }else if((m=s.match(/^(?:add|include|append)\s+(.+?)\s+(?:to|under|in)\s+(?:my |the )?(.+?)$/i))&&key(m[2])){
      k=key(m[2]);if(k==='skills')skills(m[1]).forEach(x=>add(d,k,x,', '));else add(d,k,m[1])
    }else if((m=s.match(/^(?:(set|update|change|replace|add|include|new|make)\s+)?(?:my )?(.{2,29}?)(?:\s*:\s*|\s+(?:to|with|is now|is|are now|are)\s+)(.+)$/i))&&key(m[2])){
      k=key(m[2])
      if(/add|include|new/i.test(m[1]||'')){
        if(k==='skills')skills(m[3]).forEach(x=>add(d,k,x,', '))
        else add(d,k,m[3])
      }else d[k]=m[3]
    }else if((m=s.match(/^(?:i (?:have |recently )?(?:earned|obtained)|i (?:have |recently )?completed(?= .*(?:certification|certificate|course))|add (?:a )?certification|i am certified in|im certified in)\s+(.+?)(?: certification)?$/i))){
      add(d,'certifications',m[1])
    }else if((m=s.match(/^(?:add (?:the )?(?:skills? )?|include |i (?:also )?(?:know|use|learned|learnt|have experience (?:in|with)) )(.+?)(?: as (?:a )?(?:new )?skills?)?$/i))&&m[1].length<100&&!/^(?:a |an |my |more |new |this |work |job |experience |project |bullet )/i.test(m[1])){
      skills(m[1]).forEach(x=>add(d,'skills',x,', '))
    }else if((m=s.match(/^(?:i(?:m|ve)? (?:am |have )?(?:now |currently |also )?)?((?:led|lead|leading|managed?|managing|reduced?|improved?|increased?|built|created?|saved|delivered?|designed?|coordinated?|supported?|oversaw|oversee|implemented?|automated?|handled?|supervised?|resolved?|trained?|mentored?|achieved|grew|maintained?|worked on|was responsible for|am responsible for|responsible for)\b.+)$/i))){
      const line=m[1].replace(/^leading /i,'Lead ').replace(/^managing /i,'Manage ').replace(/^was responsible for /i,'Responsible for ')
      const point='• '+line[0].toUpperCase()+line.slice(1)+'.'
      if(!d.experience.includes(point)){
        const [latest,...older]=d.experience.split(/\n\n+/)
        const lines=latest?latest.split('\n'):[]
        let stop=lines.findIndex((x,i)=>i>0&&!x.startsWith('•')&&/\b(?:19|20)\d\d\b/.test(x))
        lines.splice(stop<0?lines.length:stop,0,point)
        d.experience=[lines.join('\n'),...older].join('\n\n')
      }
    }
    if(before===JSON.stringify(d))missed.push(raw.trim())
    else applied.push(raw.trim())
  }
  return {d,missed,applied}
}
export function checks(d){
  const a=[]
  if(!d.name)a.push('Add your name at the top.')
  if(!email.test(d.contact))a.push('Check the contact line for a working email address.')
  if(!d.role)a.push('Add a headline that describes the role you want.')
  if(!d.summary)a.push('Write a short summary of your work and strongest skills.')
  if(!d.experience&&!d.projects)a.push('Include experience, an internship or a project.')
  if(d.experience&&!/\b(?:19|20)\d{2}\b/.test(d.experience))a.push('Include dates for each role.')
  if((d.experience.match(/\b(?:present|current|ongoing)\b/ig)||[]).length>1)a.push('Check overlapping current roles. Add end dates where needed.')
  if(d.experience&&!/\d/.test(d.experience.replace(/\b(?:19|20)\d{2}\b/g,'')))a.push('Where you have evidence, show scale or results with numbers.')
  if(d.summary.split(/\s+/).length>85)a.push('Consider trimming the summary to a few sentences.')
  if(!d.skills)a.push('List relevant skills or tools you actually use.')
  if(!d.education)a.push('Check whether you want to include education.')
  if(Object.values(d).some(t=>/\[(?:insert|add|your|date|company|name|year|tbd)[^\]]*\]/i.test(t)))a.push('Replace any remaining placeholders.')
  return a
}
