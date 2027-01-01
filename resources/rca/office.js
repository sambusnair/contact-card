'use strict';
const Office = (() => {
  const utf8 = new TextEncoder(), decoder=new TextDecoder('utf-8',{fatal:true});
  const invalid=()=>{throw Error('Unable to read this Office file. Use an unencrypted XLSX or DOCX, or paste the ticket.')};
  // Only decompress selected XML entries. Bound both declared and actual output.
  function archive(bytes) {
    const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    const u16=i=>v.getUint16(i,true), u32=i=>v.getUint32(i,true);
    let p=bytes.length-22;
    while(p>=0 && p>=bytes.length-65557 && u32(p)!==0x06054b50)p--;
    if(p<0||p<bytes.length-65557)invalid();
    const entries=new Map(), count=u16(p+10);
    if(count>1500)invalid();
    let pos=u32(p+16), allowance=8000000;
    for(let i=0;i<count;i++){
      if(u32(pos)!==0x02014b50)invalid();
      const len=u16(pos+28), name=decoder.decode(bytes.subarray(pos+46,pos+46+len));
      entries.set(name,pos);
      pos+=46+len+u16(pos+30)+u16(pos+32);
    }
    return async name=>{
      const i=entries.get(name);
      if(i==null)return null;
      const method=u16(i+10), size=u32(i+24), j=u32(i+42);
      if(u16(i+8)&1||u32(j)!==0x04034b50||![0,8].includes(method))invalid();
      if(size>allowance)throw Error('Office file expands beyond 8 MB. Export fewer tickets or use CSV.');
      const offset=j+30+u16(j+26)+u16(j+28);
      let data=bytes.subarray(offset,offset+u32(i+20));
      if(method===8){
        const reader=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
        let n=0; data=new Uint8Array(size);
        for(;;){
          const {done,value}=await reader.read();
          if(done)break;
          if(n+value.length>size){await reader.cancel();invalid()}
          data.set(value,n);n+=value.length;
        }
        if(n!==size)invalid();
      }
      if(data.length!==size||crc(data)!==u32(i+16))invalid();
      allowance-=size;
      const xml=decoder.decode(data);
      if(/<!DOCTYPE|<!ENTITY/i.test(xml))invalid();
      const doc=new DOMParser().parseFromString(xml,'application/xml');
      if(doc.querySelector('parsererror'))invalid();
      return doc;
    };
  }
  const all=(el,tag)=>Array.from(el?.getElementsByTagNameNS('*',tag)||[]);
  const texts=(el,tag)=>all(el,tag).map(x=>x.textContent).join('');
  async function read(bytes,ext){
    const xml=archive(bytes);
    if(ext==='docx'){
      const doc=await xml('word/document.xml');
      if(!doc)invalid();
      const lines=[];
      for(const el of all(doc,'body')[0].children){
        if(el.localName==='p')lines.push(texts(el,'t'));
        if(el.localName==='tbl')for(const tr of all(el,'tr'))lines.push(all(tr,'tc').map(c=>texts(c,'t')).join(': '));
      }
      return [lines.join('\n')];
    }
    const book=await xml('xl/workbook.xml'),rel=await xml('xl/_rels/workbook.xml.rels');
    const sheet=all(book,'sheet')[0];
    const id=sheet?.getAttribute('r:id');
    const target=all(rel,'Relationship').find(r=>r.getAttribute('Id')===id)?.getAttribute('Target');
    if(!target||!/^\/?(?:xl\/)?worksheets\/[\w.-]+\.xml$/.test(target))invalid();
    const doc=await xml('xl/'+target.replace(/^\/?(xl\/)?/,''));
    if(!doc)invalid();
    const strings=all(await xml('xl/sharedStrings.xml'),'si').map(s=>texts(s,'t'));
    const styles=all(all(await xml('xl/styles.xml'),'cellXfs')[0],'xf');
    const date1904=['1','true'].includes(all(book,'workbookPr')[0]?.getAttribute('date1904'));
    const rows=all(doc,'row');
    if(rows.length>5001)throw Error('Export up to 5,000 tickets at a time.');
    const labels=[];
    let left=6000000;
    return Ticket.table(rows.map(row=>{
      const values=[];
      for(const cell of all(row,'c')){
        const ref=cell.getAttribute('r')?.match(/^[A-Z]+/)?.[0];
        const col=ref?[...ref].reduce((n,c)=>26*n+c.charCodeAt(0)-64,0)-1:values.length;
        if(col>499)throw Error('Export up to 500 columns at a time.');
        const t=cell.getAttribute('t');
        let val=texts(cell,'v');
        if(all(cell,'f').length)val='';
        else if(t==='inlineStr')val=texts(cell,'t');
        else if(t==='s')val=strings[Number(val)]||'';
        else if(val && (!t||t==='n')){
          const style=Number(styles[Number(cell.getAttribute('s'))]?.getAttribute('numFmtId'));
          const name=allDateNames.has((labels[col]||'').toLowerCase().replace(/_/g,' '));
          if((name || (style>=14 && style<=17)||style===22) && +val>10000 && +val<100000)
            val=new Date(Math.round((+val-(date1904?24107:25569))*86400)*1000).toISOString().slice(0,19).replace('T',' ');
        }
        left-=val.length;
        if(left<0)invalid();
        values[col]=val;
      }
      if(!labels.length && values.some(Boolean))labels.push(...values);
      return values;
    }));
  }
  const allDateNames=new Set(['opened','opened at','resolved','resolved at','closed','closed at','created','start time','restored at','due date','sys created on']);
  const polynomial=Array.from({length:256},(_,x)=>{
    for(let k=0;k<8;k++)x=(x>>>1)^((x&1)?0xedb88320:0);
    return x;
  });
  function crc(bytes) {
    let c=0xffffffff;
    for(const b of bytes)c=(c>>>8)^polynomial[(c^b)&255];
    return (c^0xffffffff)>>>0;
  }
  // Write a minimal, macro-free Word package with uncompressed UTF-8 parts.
  function zip(files){
    const local=[],central=[];
    let offset=0,centralSize=0;
    const u16=n=>Uint8Array.of(n,n>>>8),u32=n=>Uint8Array.of(n,n>>>8,n>>>16,n>>>24);
    for(const [name,text] of Object.entries(files)){
      const path=utf8.encode(name),bytes=utf8.encode(text);
      const fields=[u16(20),u16(0),u16(0),u16(0),u16(33),u32(crc(bytes)),u32(bytes.length),u32(bytes.length),u16(path.length),u16(0)];
      local.push(u32(0x04034b50),...fields,path,bytes);
      central.push(u32(0x02014b50),u16(20),...fields,u16(0),u16(0),u16(0),u32(0),u32(offset),path);
      offset+=30+path.length+bytes.length;
      centralSize+=46+path.length;
    }
    const count=Object.keys(files).length;
    return new Blob([...local,...central,u32(0x06054b50),u32(0),u16(count),u16(count),u32(centralSize),u32(offset),u16(0)],
      {type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
  }
  function word(lines) {
    const escape=s=>s.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
    const body=lines.map(([tag,text])=>{
      const size={h1:40,h2:30,h3:23,p:21}[tag],heading=tag!=='p';
      return '<w:p><w:pPr>'+(heading?'<w:keepNext/>':'')+'<w:spacing w:before="'+(tag==='h2'?300:70)+'" w:after="65"/></w:pPr><w:r><w:rPr>'+
        (heading?'<w:b/>':'')+'<w:color w:val="'+(tag==='h2'?'41650E':'19201A')+'"/><w:sz w:val="'+size+'"/></w:rPr><w:t xml:space="preserve">'+
        escape(text).split('\n').join('</w:t><w:br/><w:t xml:space="preserve">')+'</w:t></w:r></w:p>';
    }).join('');
    return zip({
      '[Content_Types].xml':'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
      '_rels/.rels':'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
      'word/document.xml':'<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+body+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1080" w:right="1080" w:bottom="1080" w:left="1080"/></w:sectPr></w:body></w:document>'
    });
  }
  return {read,word};
})();
