'use strict';
// Keep one record per report. No ticket text is evaluated as HTML or code.
const Ticket = (() => {
  const headings = {
    id:'ticket|ticket id|ticket number|number|incident|incident id|incident number|id|reference|issue key|key',
    title:'short description|summary|title|subject|issue|problem statement|incident summary|symptoms',
    description:'description|incident description|details|issue description|problem description',
    service:'business service|service|affected service|service offering|application|configuration item|cmdb ci|ci',
    priority:'priority|severity|incident priority',
    impact:'business impact|impact description|impact|user impact|customer impact|affected users|users affected|scope',
    group:'assignment group|resolver group|assigned group|support group|team',
    start:'outage start|impact start|started at|start time|incident start|start',
    opened:'opened at|opened|created|created at|sys created on|date opened|reported at|reported',
    detected:'detected at|detection time|detected',
    restored:'restored|restored at|restoration time|service restored|service restored at|impact end|outage end',
    resolved:'resolved|resolved at|resolution time|resolution date|resolved on',
    closed:'closed|closed at|closed on',
    timeline:'event log|timeline|chronology|incident timeline',
    notes:'comments and work notes|work notes|work log|worknotes|comments|additional comments|notes|activity|activities|investigation|investigation notes|troubleshooting',
    fix:'resolution|resolution notes|close notes|closure notes|resolution details|solution|fix|remediation|workaround|mitigation|recovery|resolution summary',
    cause:'root cause|root cause analysis|root cause description|cause|technical cause|probable cause|suspected cause|rca',
    factor:'contributing factor|contributing factors|trigger|factors',
    evidence:'evidence|supporting evidence|logs|findings|validation|verification|test results',
    corrective:'corrective action|corrective actions|permanent fix|corrective',
    preventive:'prevention|preventive action|preventive actions|preventative actions|preventive measures|preventative action',
    owner:'action owner|owner|responsible team',
    due:'due|due date|target date|action due date',
    why1:'why 1|why1',why2:'why 2|why2',why3:'why 3|why3',why4:'why 4|why4',why5:'why 5|why5'
  };
  const clean = s=>s.trim().toLowerCase().replace(/[_-]+/g,' ').replace(/\s+/g,' ');
  const keys = new Map();
  for(const [key,list] of Object.entries(headings)) for(const name of list.split('|')) keys.set(name,key);
  const usable = s => !/^(?:n\/?a|none|null|undefined|unknown|tbd|pending|not (?:known|available|provided|identified)|-+)[:. ]*$/i.test(s.trim());
  function parse(raw) {
    const data = Object.create(null), other=[];
    let active='', buffer=[],label='';
    function flush() {
      const val=buffer.join('\n').trim();
      if(!val || !usable(val)) return;
      if(!active) {other.push(val);return}
      const entry = active==='cause' && /suspect|probable/i.test(label) ? label+' — '+val : val;
      data[active] = data[active] ? data[active]+'\n'+entry : entry;
    }
    for(const line of raw.replace(/\r\n?/g,'\n').split('\n')){
      const m=line.trim().match(/^[-*#\s]*([\w][\w .\/_-]{0,48}?)\**(?:[:=]|\s[-–—]\s)\**\s*(.*)$/);
      const k=m && keys.get(clean(m[1]));
      if(k || (m && !/^\d/.test(m[1]) && !/^(?:https?|mailto)$/i.test(m[1]))){
        flush();active=k||'';label=m[1];buffer=[k?m[2]:line];
      } else buffer.push(line);
    }
    flush();
    const text=[data.description,data.notes,other.join('\n')].filter(Boolean).join('\n');
    const sentences=text.split(/[\r\n]+|(?<=[.!?])\s+/).map(s=>s.trim()).filter(Boolean);
    const find=re=>sentences.find(s=>re.test(s))||'';
    data.id ||= raw.match(/\b(?:INC|PRB|RITM|SCTASK|SR|TKT)[- ]?\d{3,}\b/i)?.[0];
    data.title ||= (data.description||data.notes||other.find(v=>!/^.{1,32}: /.test(v))||'').split('\n')[0].slice(0,240);
    data.impact ||= find(/\b(?:users?|employees|customers|sites?|offices?)\b.*\b(?:unable|cannot|could not|affected|blocked|lost|failed|impacted)\b|\b(?:affected|impacted)\s+\d+/i);
    data.fix ||= find(/\b(?:workaround|restored|rolled back|reverted|restarted|renewed|resolved by|fixed by|mitigated by)\b/i);
    data.lead = !data.cause && find(/\b(?:root cause|caused by|because|due to|attributed to|triggered by|suspect(?:ed)?|resulted from)\b/i);
    data.timeline ||= sentences.filter(s=>/^(?:\d{4}[-/]\d\d[-/]\d\d[ T])?\[?\d{1,2}:\d\d/.test(s)).join('\n');
    data.context=text;
    return data;
  }
  const plays=[
    [/certificate|\bcert\b|\btls\b|\bssl\b/i,'Compare the certificate chain, expiry and trust errors on affected endpoints with a working endpoint.','Check certificate deployment and renewal on every affected endpoint.','Monitor expiry and test renewal alerts with the certificate owner.','A test renewal succeeds and the expected alert reaches the on-call team.'],
    [/\bdns\b|name resolution|nxdomain/i,'Compare resolver responses, record changes and cache lifetimes during the incident.','Check the affected records and validate resolution from each impacted site.','Monitor lookups from multiple sites and test the DNS change rollback procedure.','All affected sites return the expected record after cache expiry.'],
    [/\bvpn\b|wi-?fi|network|connectivity|packet loss/i,'Compare client, gateway and authentication logs for the same failed session and a working session.','Reproduce the connection failure and validate the fix on an affected device.','Add an end-to-end connection check and a documented fallback for the affected site.','A previously affected device reconnects after a restart and monitoring stays healthy.'],
    [/login|sign[ -]?in|authenticat|password|\bmfa\b|account lock/i,'Correlate failed sign-ins with policy changes and identity provider logs.','Validate the affected sign-in path with a test account under the same policy.','Add a sign-in health check and a pre-release test for access policy changes.','The affected sign-in path works and access controls still apply.'],
    [/disk|storage|capacity|memory|space full/i,'Compare utilisation, growth and resource limits before and during the impact window.','Check resource consumption after recovery and correct the source of abnormal growth if confirmed.','Define capacity alerts and test their routing before the resource reaches its limit.','A representative load stays within the agreed capacity and alerts fire in a test.'],
    [/deploy|release|rollback|rolled back|change request|configuration change/i,'Compare the change record and release timestamps with the first failure and the recovery.','Reproduce the failure against both versions in a test environment before approving a fix.','Add the affected user journey to release checks and rehearse rollback.','The regression test fails on the faulty version and passes on the corrected version.'],
    [/./,'Compare time-stamped logs from the affected service with a working case. Check for recent changes and alternative explanations.','Confirm the failure mode and test a lasting fix with an affected user.','Add a detection check for the symptom and document the response and escalation steps.','Repeat the affected task and verify the result with a user and independent monitoring.']
  ];
  function duration(start,end) {
    const valid = /^\d{4}-\d\d-\d\d[ T]\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:?\d\d)?$/;
    const zone = /(?:Z|[+-]\d\d:?\d\d)$/;
    if(!valid.test(start)||!valid.test(end)||zone.test(start)!==zone.test(end))return '';
    const time=s=>Date.parse(s.replace(' ','T')+(zone.test(s)?'':'Z'));
    const minutes=(time(end)-time(start))/60000;
    if(!Number.isFinite(minutes)||minutes<0)return '';
    return (minutes<1 && minutes>0?'<1':String(Math.round(minutes)))+' min'+(!zone.test(start)?' (same time zone assumed)':'');
  }
  function report(raw) {
    const d=parse(raw);
    const missing='Not recorded';
    const [,probe,repair,prevent,verify]=plays.find(([re])=>re.test([d.title,d.service,d.cause,d.fix,d.description,d.notes].join(' ').trim()))||plays.at(-1);
    const events=[['start','Impact began'],['detected','Detected'],['opened','Ticket opened'],['restored','Service restored'],['resolved','Ticket resolved'],['closed','Ticket closed']]
      .filter(([k])=>d[k]).map(([k,t])=>t+' — '+d[k]);
    if(d.timeline)events.push('Additional entries from the ticket\n'+d.timeline);
    const outage=duration(d.start,d.restored),elapsed=duration(d.opened,d.resolved);
    if(outage)events.push('Reported impact duration — '+outage);
    if(elapsed)events.push('Ticket resolution time — '+elapsed);
    const findings=[];
    if(outage && elapsed) findings.push('User impact lasted '+outage+'. The ticket took '+elapsed+' from opening to resolution. These clocks measure different intervals.');
    const delay=duration(d.start,d.opened);
    if(delay && !delay.startsWith('0 min')) findings.push('The ticket was opened '+delay+' after impact began. Check how the fault was first detected.');
    if(d.fix&&!d.cause) findings.push('Recovery steps are recorded, but the underlying failure still needs evidence. Test whether the symptom returns after the workaround is removed in a safe test environment.');
    if(d.cause&&!d.evidence) findings.push('The cause statement has no separate evidence field. Identify the log entry, reproduction or change record that supports it.');
    if(d.cause&&d.evidence) findings.push('Compare the reported explanation with the evidence below. Verify the sequence of failure and recovery against an unaffected case.');
    if(/\b(recurr(?:ed|ing)|again|reopened|repeat incident)\b/i.test(raw))findings.push('The notes mention possible recurrence. Link earlier incidents and compare their symptoms and previous fixes.');
    if(/\b(?:temporary|workaround|reboot|restart(?:ed)?)\b/i.test(d.fix||''))findings.push('The recovery may be temporary. Check whether the underlying condition persists after service is restored.');
    if(!findings.length)findings.push('The record is too limited to establish a causal chain. Confirm the impact window and collect evidence from the affected service.');
    const gaps=[];
    if(!d.impact || /^\d(?:\s*[-–].*)?$/.test(d.impact))gaps.push('Identify the affected users, locations and business activity.');
    if(!d.start||!d.restored)gaps.push('Confirm when user impact began and ended. Ticket closure alone does not establish recovery.');
    else if(!outage)gaps.push('Verify the impact dates, order and time zones before calculating downtime.');
    if(!d.fix)gaps.push('Record the recovery steps and confirm the outcome with an affected user.');
    if(!d.cause)gaps.push('Establish the cause with the resolver team. Keep the analysis open until evidence supports it.');
    if(!d.evidence)gaps.push('Attach the relevant logs, change records or test results.');
    if(!d.owner||!d.due)gaps.push('Agree an owner and target date for each follow-up action.');
    const summary=[d.title||'Incident awaiting a description',d.service && 'Service — '+d.service,d.priority && 'Priority — '+d.priority,d.group && 'Resolver group — '+d.group].filter(Boolean).join('\n');
    const why=[
      d.cause?'Reported explanation — '+d.cause:d.lead?'Verify this lead — '+d.lead:'What failure produced the reported symptom?',
      d.factor?'Recorded factor to verify — '+d.factor:'What triggered the failure? '+probe,
      'Which safeguard should have stopped this, and what did it do?',
      'How did monitoring or user reports expose the problem? What delayed detection or recovery?',
      'Which change to the process or service would prevent recurrence? How will we prove it works?'
    ];
    const action=(item,suggestion)=>[item||'Proposed — '+suggestion,'Owner — '+(d.owner||'Unassigned'),'Due — '+(d.due||'To agree'),'Status — To verify'].join('\n');
    return [
      ['Incident overview',[
        ['Reference',d.id||missing],['Summary',summary],['Business impact',d.impact||missing],
        ['Timeline and elapsed time',events.join('\n')||missing],['Recovery or workaround',d.fix||missing]]],
      ['Root cause and evidence',[
        ['Assessment',findings.join('\n\n')],
        ['Reported root cause',d.cause?'From the ticket, pending review — '+d.cause:'Undetermined. No explicit root cause was supplied.'+(d.lead?'\nPossible lead from the notes — '+d.lead:'')],
        ['Contributing factors',d.factor||missing],['Supporting evidence',d.evidence||missing],
        ['Investigation notes',[d.description,d.notes].filter(Boolean).join('\n')||d.context||missing],
        ['Suggested evidence check',probe]]],
      ['Five whys',why.map((prompt,i)=>['Why '+(i+1),d['why'+(i+1)]||prompt])],
      ['Corrective and preventive actions',[
        ['Corrective action',action(d.corrective,repair)],['Preventive action',action(d.preventive,prevent)],
        ['Proposed effectiveness test',verify],['Before sign-off',gaps.concat('Review the causal chain and record the reviewer, decision and date.').map(x=>'• '+x).join('\n')]]]
    ];
  }
  function csv(text,ext) {
    const first=text.split(/\r?\n/,1)[0];
    const sep=ext==='tsv'?'\t':[',',';','\t'].sort((a,b)=>first.split(b).length-first.split(a).length)[0];
    let quote=false, cell='', row=[],rows=[];
    for(let i=0;i<text.length;i++) {
      const ch=text[i];
      if(ch==='"' && (quote||!cell)){
        if(quote && text[i+1]==='"'){cell+='"';i++}else quote=!quote;
      } else if(!quote && ch===sep){row.push(cell);cell=''}
      else if(!quote && (ch==='\n'||ch==='\r')){
        if(ch==='\r' && text[i+1]==='\n')i++;
        row.push(cell);rows.push(row);cell='';row=[];
      }else cell+=ch;
      if(row.length>500||rows.length>5000)throw Error('Use at most 500 columns and 5,000 rows.');
    }
    if(quote)throw Error('The CSV contains an unfinished quoted field.');
    row.push(cell);rows.push(row);
    return table(rows);
  }
  function table(rows){
    const [header,...records]=rows.filter(row=>row.some(c=>c?.trim()));
    if(!header||!records.length)throw Error('Include headings and at least one ticket row.');
    if(header.length===2 && [header,...records].every(r=>keys.has(clean(r[0]||''))))
      return [[header,...records].map(r=>r.join(': ')).join('\n')];
    const names=Array.from(header,h=>h?.trim()||'');
    if(!names.some(s=>keys.has(clean(s)))) throw Error('No ticket headings found. Include Number, Summary or Description, or paste the details.');
    return records.map(row=>{
      if(row.length>header.length)throw Error('More values than columns. Check your file or paste the ticket.');
      return row.map((c,i)=>c?.trim()?(names[i]||'Column '+(i+1))+': '+c.trim():'').filter(Boolean).join('\n');
    });
  }
  function json(text){
    let obj;
    try {obj=JSON.parse(text)} catch {throw Error('Invalid JSON. Export a ticket object or an array of tickets.')}
    const data=obj?.result??obj?.tickets??obj?.records??obj?.incidents??obj;
    const items=Array.isArray(data)?data:[data];
    if(!items.length || items.length>5000)throw Error('Import 1 to 5,000 records.');
    return items.map(item=>{
      if(!item||typeof item!=='object'||Array.isArray(item))throw Error('Each JSON record must be a ticket object.');
      return Object.entries(item.fields?{...item,...item.fields}:item).map(([key,val])=>{
        if(key==='fields'||val==null)return '';
        const value=val.display_value??val.value??val;
        return key+': '+(typeof value==='object'?JSON.stringify(value):value);
      }).filter(Boolean).join('\n');
    });
  }
  return {parse,report,csv,table,json};
})();
