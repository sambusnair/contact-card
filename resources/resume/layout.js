import {fields,sections} from './model.js'
export const themes={
  modern:{color:'#146257',font:'Arial',name:'Modern'},
  classic:{color:'#243d63',font:'Times New Roman',name:'Classic'},
  mono:{color:'#202124',font:'Arial',name:'Minimal'}
}
const enc=new Map([...('€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ')].map((c,i)=>[c,[128,130,131,132,133,134,135,136,137,138,139,140,142,145,146,147,148,149,150,151,152,153,154,155,156,158,159][i]]))
const code=c=>enc.get(c)??c.codePointAt(0)
const supported=s=>[...s].every(c=>enc.has(c)||(code(c)>=32&&code(c)<127)||(code(c)>=160&&code(c)<=255))
const hex=s=>[...s].map(c=>code(c).toString(16).padStart(2,'0')).join('')
export function layout(d,theme,compact,measure){
  let pages=[[]],y=46,unicode=false
  const left=46,right=549,bottom=796,ink='#202b35',muted='#435260'
  const size=compact?10:11,line=compact?13:15
  function fit(h){
    if(y+h>bottom){pages.push([]);y=46}
  }
  function rule(){
    pages.at(-1).push({rule:true,y,color:theme.color})
  }
  function put(text,x,sz,bold,color){
    if(!supported(text))unicode=true
    pages.at(-1).push({text,x,y:y+sz,sz,bold,color})
  }
  function paragraph(text,sz,bold,color,leading,after=0,keep=0){
    let bullet=/^[•▪]\s*/.test(text)
    const x=left+(bullet?13:0),max=right-x-6
    let rows=[],row=''
    for(let word of text.replace(/^[•▪]\s*/,'').split(/\s+/)){
      if(!word)continue
      let candidate=row?row+' '+word:word
      if(measure(candidate,sz,bold)<=max){row=candidate;continue}
      if(row)rows.push(row)
      row=''
      if(measure(word,sz,bold)>max){
        for(const c of word){
          if(measure(row+c,sz,bold)>max){rows.push(row);row=''}
          row+=c
        }
      }else row=word
    }
    if(row)rows.push(row)
    fit(leading*Math.min(rows.length,rows.length<=6?6:2)+keep)
    rows.forEach((t,i)=>{
      fit(leading)
      if(bullet&&!i)put('•',left,sz,true,theme.color)
      put(t,x,sz,bold,color)
      y+=leading
    })
    y+=after
  }
  if(d.name)paragraph(d.name,25,true,ink,29,3)
  if(d.role)paragraph(d.role,13.5,true,theme.color,17,4)
  if(d.contact)paragraph(d.contact.replace(/\n/g,'  |  '),9.5,false,muted,13,4)
  for(const k of sections){
    if(!d[k])continue
    const sectionLines=d[k].split('\n')
    const first=sectionLines[0]
    fit(34+line*(Math.min(5,Math.ceil(measure(first,size,true)/460))+1))
    if(y>46)y+=compact?6:10
    put(fields[k].toUpperCase(),left,10,true,theme.color)
    y+=15;rule();y+=6
    sectionLines.forEach((t,i)=>{
      if(!t.trim()){y+=compact?3:5;return}
      const title=['experience','projects','education'].includes(k)&&!t.startsWith('•')&&t.length<130&&
        (i===0||!sectionLines[i-1]||sectionLines[i+1]?.startsWith('•')||t.includes(' | '))
      paragraph(t,size,title,ink,line,compact?1.2:2,title&&sectionLines[i+1]?line:0)
    })
  }
  if(pages.length>1)pages.forEach((p,i)=>p.push({text:(i+1)+' / '+pages.length,x:508,y:819,sz:8,bold:false,color:muted}))
  return {pages,unicode,theme}
}
// Keep PDF text selectable. Encode only supported WinAnsi characters.
// Other scripts use the browser print path so installed fonts can be embedded.
export function pdf({pages,unicode,theme}){
  if(unicode)throw Error('Use Print for this writing system.')
  const serif=theme.font!=='Arial',regular=serif?'Times-Roman':'Helvetica',strong=serif?'Times-Bold':'Helvetica-Bold'
  const objects=['','<< /Type /Catalog /Pages 2 0 R >>','','<< /Type /Font /Subtype /Type1 /BaseFont /'+regular+' /Encoding /WinAnsiEncoding >>','<< /Type /Font /Subtype /Type1 /BaseFont /'+strong+' /Encoding /WinAnsiEncoding >>']
  const children=[]
  const num=n=>Number(n.toFixed(2))
  for(const page of pages){
    let stream=''
    for(const el of page){
      const color=el.color.slice(1).match(/../g).map(c=>(parseInt(c,16)/255).toFixed(3)).join(' ')
      const y=num(842-el.y)
      stream+=el.rule?color+' RG 0.65 w 46 '+y+' m 549 '+y+' l S\n':
        'BT /F'+(el.bold?2:1)+' '+el.sz+' Tf '+color+' rg '+el.x+' '+y+' Td <'+hex(el.text)+'> Tj ET\n'
    }
    let index=objects.length
    children.push(index+' 0 R')
    objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents '+(index+1)+' 0 R >>')
    objects.push('<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream')
  }
  objects[2]='<< /Type /Pages /Kids ['+children.join(' ')+'] /Count '+pages.length+' >>'
  let data='%PDF-1.4\n',offsets=[]
  for(let i=1;i<objects.length;i++){
    offsets.push(String(data.length).padStart(10,'0')+' 00000 n \n')
    data+=i+' 0 obj\n'+objects[i]+'\nendobj\n'
  }
  const start=data.length
  return data+'xref\n0 '+objects.length+'\n0000000000 65535 f \n'+offsets.join('')+'trailer\n<< /Size '+objects.length+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n'
}