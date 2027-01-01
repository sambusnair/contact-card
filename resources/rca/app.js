'use strict';
(() => {
  const byId=id=>document.getElementById(id);
  const source=byId('source'),file=byId('file'),drop=byId('drop'),record=byId('record');
  const review=byId('review'),fields=byId('fields'),feedback=byId('feedback');
  const sample = [
    'Number: INC004271',
    'Short description: Remote staff unable to connect to the VPN',
    'Service: Remote access',
    'Priority: P2',
    'Impact: 42 remote staff could not reach internal applications.',
    'Impact start: 2027-01-01 09:05',
    'Opened at: 2027-01-01 09:09',
    'Work notes: 09:12 — Analysts reproduced the failure on two devices.',
    '09:18 — The gateway log showed a certificate expiry error.',
    '09:30 — A replacement certificate was installed.',
    'Restored at: 2027-01-01 09:35',
    'Resolved at: 2027-01-01 09:46',
    'Resolution notes: The network team installed the renewed certificate. Two users confirmed access.',
    'Root cause: The VPN gateway continued to present an expired certificate.',
    'Contributing factor: The renewal job excluded the secondary gateway.',
    'Evidence: Gateway TLS logs recorded certificate expiry. The job history listed only the primary gateway.',
    'Corrective action: Add the secondary gateway to the renewal job and test both nodes.',
    'Action owner: Network operations',
    'Due date: 2027-01-05'
  ].join('\n');
  let tickets=[],previous='',edits=false,sequence=0,controls=[];
  function node(tag,content){
    const el=document.createElement(tag);el.textContent=content;return el;
  }
  function status(text,error=false){
    byId('status').textContent=text;
    byId('status').classList.toggle('error',error);
  }
  function resetPicker(){
    tickets=[];record.replaceChildren();byId('pick').hidden=true;file.value='';
  }
  function showReport(value){
    byId('intro').hidden=byId('intake').hidden=value;
    review.hidden=!value;
    if(value){
      feedback.textContent='';
      byId('reporttitle').focus({preventScroll:true});
    }
    window.scrollTo(0,0);
  }
  function clearDraft(){
    controls=[];fields.replaceChildren();byId('shortcuts').replaceChildren();previous='';edits=false;
    byId('original').textContent='';byId('paper').replaceChildren();
    byId('message').textContent='';feedback.textContent='';byId('evidence').open=false;
  }
  function canReplace(){
    return !edits || confirm('Replace the current edited report? Download a copy first if you need it.');
  }
  function clear(){
    if((edits||source.value||tickets.length)&&!confirm('Clear the ticket and report from this tab?'))return;
    sequence++;busy(false);resetPicker();source.value='';clearDraft();showReport(false);status('');
    source.focus({preventScroll:true});
  }
  function generate(){
    const raw=source.value.trim();
    if(raw===previous && controls.length){showReport(true);return}
    if(!raw || raw.length>80000 || !/[\p{L}\p{N}]/u.test(raw)){
      status('Enter the ticket details, up to 80,000 characters.',true);return;
    }
    if(!canReplace())return;
    const data=Ticket.parse(raw);
    if(!data.title && !data.notes && !data.cause && !data.fix && !data.impact && !data.evidence){
      status('Add a description, user impact, findings or resolution notes for this incident.',true);return;
    }
    const sections=Ticket.report(raw);
    clearDraft();previous=raw;
    byId('original').textContent=raw;
    byId('message').textContent=data.cause?
      'The ticket includes a cause statement. Verify it against the evidence before sign-off.':
      'Root cause is undetermined. Check the suggested investigation steps before drawing a conclusion.';
    let id=0;
    for(const [title,items] of sections){
      const heading=node('h3',title);
      heading.id='section-'+controls.length;
      fields.append(heading);
      const jump=node('a',['Overview','Cause and evidence','Five whys','Actions'][controls.length]);
      jump.href='#'+heading.id;
      byId('shortcuts').append(jump);
      const list=[];
      for(const [label,text] of items){
        const area=document.createElement('textarea'),caption=node('label',label);
        area.id='part-'+(++id);caption.htmlFor=area.id;
        area.rows=Math.min(12,Math.max(2,text.split('\n').reduce((n,line)=>n+Math.max(1,Math.ceil(line.length/72)),0)+1));
        area.autocomplete='off';area.spellcheck=false;area.value=text;
        list.push([label,area]);fields.append(caption,area);
      }
      controls.push([title,list]);
    }
    const exportJump=node('a','Export ↓');
    exportJump.href='#word';byId('shortcuts').append(exportJump);
    status('Your report is ready. Reopen it to keep edits, or change the source to regenerate.');
    showReport(true);
  }
  function lines(){
    const out=[['h1','Root cause analysis'],['p','Draft for review · '+new Date().toISOString().slice(0,10)]];
    for(const [heading,items] of controls){
      out.push(['h2',heading]);
      for(const [label,area] of items)out.push(['h3',label],['p',area.value.trim()||'Not recorded']);
    }
    return out;
  }
  function render(){
    byId('paper').replaceChildren(...lines().map(([tag,text])=>node(tag,text)));
  }
  function busy(value){
    for(const id of ['sample','create','drop','source','record'])byId(id).disabled=value;
  }
  async function load(f){
    if(!f||drop.disabled)return;
    const token=++sequence;
    busy(true);status('Reading on this device…');
    try{
      if(f.size>2097152)throw Error('The file exceeds 2 MB. Export fewer tickets or paste the relevant details.');
      const ext=f.name.split('.').pop().toLowerCase();
      if(!['txt','md','csv','tsv','xlsx','json','docx'].includes(ext))throw Error('Unsupported file. Paste the text or upload a supported format.');
      const bytes=new Uint8Array(await f.arrayBuffer());
      let records;
      if(ext==='xlsx'||ext==='docx')records=await Office.read(bytes,ext);
      else {
        const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes).trim();
        if(text.includes('\0'))throw Error('Use UTF-8 text or paste the ticket details.');
        if(ext==='csv'||ext==='tsv')records=Ticket.csv(text,ext);
        else if(ext==='json')records=Ticket.json(text);
        else records=[text];
      }
      if(token!==sequence)return;
      records=records.map(r=>r.trim()).filter(Boolean);
      if(!records.length)throw Error('This file contains no readable ticket details.');
      if(records.some(r=>r.length>80000))throw Error('One ticket exceeds 80,000 characters. Export a smaller record or paste the relevant notes.');
      if(!canReplace()) {status('Report kept.');return}
      resetPicker();clearDraft();tickets=records;
      if(records.length===1){
        source.value=records[0];generate();
      }else{
        source.value='';
        record.add(new Option('Choose a ticket…',''));
        records.forEach((r,i)=>{
          const d=Ticket.parse(r.slice(0,1500));
          record.add(new Option([i+1,d.id,d.title?.slice(0,90)].filter(Boolean).join(' · '),String(i)));
        });
        byId('pick').hidden=false;
        status(records.length+' records found. Choose one to create its report.');
      }
    }catch(e){
      if(token===sequence)status(e.constructor===Error?e.message:'Could not read this file. Try a UTF-8 CSV or paste the details.',true);
    }finally{
      if(token===sequence){busy(false);file.value=''}
    }
  }
  drop.onclick=()=>file.click();
  file.onchange=()=>load(file.files[0]);
  for(const ev of ['dragover','drop'])window.addEventListener(ev,e=>e.preventDefault());
  drop.ondragover=e=>{e.preventDefault();drop.classList.add('over')};
  drop.ondragleave=()=>drop.classList.remove('over');
  drop.ondrop=e=>{
    e.preventDefault();drop.classList.remove('over');
    if(e.dataTransfer.files.length!==1){status('Drop one file at a time.',true);return}
    load(e.dataTransfer.files[0]);
  };
  record.onchange=()=>{
    if(record.value===''){source.value='';return}
    source.value=tickets[Number(record.value)];status('Check this ticket, then select Create RCA.');
  };
  fields.oninput=()=>{edits=true;feedback.textContent=''};
  byId('sample').onclick=()=>{
    if((source.value||tickets.length||edits)&&!confirm('Replace the ticket and draft with the example?'))return;
    resetPicker();clearDraft();source.value=sample;generate();
  };
  byId('clear').onclick=byId('discard').onclick=clear;
  byId('create').onclick=generate;
  source.oninput=()=>status('');
  byId('back').onclick=()=>showReport(false);
  byId('copy').onclick=async()=>{
    try{
      await navigator.clipboard.writeText(lines().map(([tag,text])=>(tag==='p'?'':'\n')+text).join('\n'));
      feedback.textContent='Report copied.';
    }catch{feedback.textContent='Clipboard unavailable. Use Download Word or Print instead.'}
  };
  byId('print').onclick=()=>{render();window.print()};
  window.addEventListener('beforeprint',()=>{if(!review.hidden)render()});
  byId('word').onclick=()=>{
    const url=URL.createObjectURL(Office.word(lines()));
    const a=document.createElement('a');a.download='RCA-report.docx';a.href=url;
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
    feedback.textContent='Word report prepared. Check your downloads.';
  };
  if(location.hash==='#example')byId('sample').click();
})();
