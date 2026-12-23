// A shared, deliberately limited document view. Do not export raw transcripts,
// AI configuration or personal follow-up notes with the formal record.
(function(){
  "use strict";
  function sections(m,isDone){
    const info=m.minutes;
    const date=d=>new Date(d+"T12:00:00").toLocaleDateString("en-US",{month:"long",day:"numeric",year:"numeric"});
    const value=text=>text.trim()||"Not recorded";
    const lines=text=>value(text).split("\n").map(s=>s.trim()).filter(Boolean);
    const actions=m.actions.map(a=>[
      a.text,a.owner||"Unassigned",a.due?date(a.due):a.dateNote?a.dateNote+" (confirm)":"Not set",isDone(a)?"Done":"Open"
    ]);
    return [
      ["kicker",(info.final?"":"DRAFT  /  ")+"MINUTES OF THE MEETING"],
      ["title",m.title],
      ["meta",[["Date",date(m.date)],["Time",value(info.time)],["Venue",value(info.venue)],["Attendees",value(info.attendees)]]],
      ["heading","Agenda"],...lines(info.agenda).map(t=>["body",t]),
      ["heading","Discussion highlights"],...lines(m.summary).map(t=>["body",t]),
      ["heading","Decisions and agreements"],...lines(m.decisions).map(t=>["body",t]),
      ["heading","Action items"],
      actions.length?["table",[["Action","Owner","Deadline","Status"],...actions]]:["body","No action items recorded."],
      ["heading","Next meeting"],["body",info.nextMeeting.trim()||"No schedule recorded."],
      ["meta",[["Prepared by",info.preparedBy.trim()||"__________________"],["Reviewed and approved by",info.approvedBy.trim()||"__________________"]]]
    ];
  }
  function render(m,isDone) {
    const article=document.createElement("article");
    article.className="mom-paper";
    for (const [kind,content] of sections(m,isDone)){
      if (kind==="table" || kind==="meta"){
        const table=document.createElement("table");
        table.className="mom-"+kind;
        content.forEach((cells,i)=>{
          const row=table.insertRow();
          cells.forEach((text,j)=>{
            const cell=document.createElement((kind==="table"?i:j)===0?"th":"td");
            cell.textContent=text;
            row.append(cell);
          });
        });
        article.append(table);
      }else{
        const el=document.createElement(kind==="heading"?"h3":kind==="title"?"h2":"p");
        el.className="mom-"+kind; el.textContent=content; article.append(el);
      }
    }
    return article;
  }

  // Three UTF-8 Open XML parts in a ZIP with stored (uncompressed) entries.
  // Keeping the small package self-contained also permits offline export.
  function zip(files){
    const chunks=[],directory=[];
    const encode=text=>new TextEncoder().encode(text);
    const word=x=>new Uint8Array([x,x>>>8]);
    const long=x=>new Uint8Array([x,x>>>8,x>>>16,x>>>24]);
    let offset=0;
    for(const [path,xml] of Object.entries(files)){
      const name=encode(path),data=encode(xml);
      let crc=-1;
      for(const byte of data){
        crc^=byte;
        for(let i=0;i<8;i++) crc=(crc>>>1)^(crc&1?0xedb88320:0);
      }
      const fields=[word(20),word(0x800),word(0),word(0),word(33),long(~crc),
        long(data.length),long(data.length),word(name.length),word(0)];
      chunks.push(long(0x04034b50),...fields,name,data);
      directory.push(long(0x02014b50),word(20),...fields,word(0),word(0),word(0),long(0),long(offset),name);
      offset+=30+name.length+data.length;
    }
    const length=directory.reduce((n,b)=>n+b.length,0);
    const count=Object.keys(files).length;
    return new Blob([...chunks,...directory,long(0x06054b50),word(0),word(0),word(count),word(count),
      long(length),long(offset),word(0)],{type:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"});
  }
  function wordFile(m,isDone){
    const escape=text=>text.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g,"")
      .replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll("\n","</w:t><w:br/><w:t>");
    const ns="http://schemas.openxmlformats.org/";
    function paragraph(text,kind="body"){
      const [size,color,bold]=({kicker:[19,"00705E",true],title:[36,"102F40",true],heading:[25,"006859",true],
        header:[20,"FFFFFF",true],label:[20,"185B50",true],cell:[20,"142C3F"]})[kind]||[22,"142C3F"];
      return '<w:p><w:pPr>'+(bold?'<w:keepNext/>':'')+'<w:spacing w:before="'+(kind==="heading"?160:40)+'" w:after="80"/></w:pPr>'+
        '<w:r><w:rPr>'+(bold?'<w:b/>':'')+'<w:color w:val="'+color+'"/><w:sz w:val="'+size+'"/></w:rPr><w:t xml:space="preserve">'+escape(text)+'</w:t></w:r></w:p>';
    }
    function table(rows,meta){
      const widths=meta?[2900,6300]:[4300,1700,2100,1100];
      const grid=widths.map(w=>'<w:gridCol w:w="'+w+'"/>').join("");
      const body=rows.map((cells,i)=>{
        const head=!meta && !i;
        return '<w:tr><w:trPr><w:cantSplit/>'+(head?'<w:tblHeader/>':'')+'</w:trPr>'+cells.map((text,j)=>{
          const fill=head?"16463F":i%2?"F3F7F7":"E7F2EF";
          const style=head?"header":meta && !j?"label":"cell";
          return '<w:tc><w:tcPr><w:tcW w:type="dxa" w:w="'+widths[j]+'"/><w:shd w:fill="'+fill+'"/></w:tcPr>'+
            paragraph(text,style)+'</w:tc>';
        }).join("")+'</w:tr>';
      }).join("");
      return '<w:tbl><w:tblPr><w:tblW w:w="9200" w:type="dxa"/></w:tblPr><w:tblGrid>'+grid+'</w:tblGrid>'+body+'</w:tbl>';
    }
    const body=sections(m,isDone).map(([kind,data])=>Array.isArray(data)?table(data,kind==="meta"):paragraph(data,kind)).join("");
    return zip({
      "[Content_Types].xml":'<Types xmlns="'+ns+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
      "_rels/.rels":'<Relationships xmlns="'+ns+'package/2006/relationships"><Relationship Id="rId1" Type="'+ns+'officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
      "word/document.xml":'<w:document xmlns:w="'+ns+'wordprocessingml/2006/main"><w:body>'+body+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1200" w:bottom="1200" w:left="1350" w:right="1350" w:header="540" w:footer="540" w:gutter="0"/></w:sectPr></w:body></w:document>'
    });
  }
  function download(m,isDone){
    const link=document.createElement("a");
    link.download="Minutes-"+m.date+"-"+m.title.replace(/[^\p{L}\p{N}]+/gu,"-").slice(0,55)+".docx";
    link.href=URL.createObjectURL(wordFile(m,isDone));
    document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  }
  const api={render,download,wordFile,sections};
  if(typeof module!=="undefined" && module.exports) module.exports=api;
  else window.MinuteDocuments=api;
})();
