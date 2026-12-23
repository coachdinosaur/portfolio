const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {generate,split,toMeeting}=require("../todo-calendar/minutes.js");
const {normalize,merge}=require("../todo-calendar/meetings.js");
const {sections,wordFile}=require("../todo-calendar/minute-documents.js");
const text=fs.readFileSync(path.join(__dirname,"fixtures/taglish-meeting.txt"),"utf8");
const data={
  title:"Operations & Inventory",date:"2026-12-21",time:"9 AM",venue:"Conference Room A",
  attendees:["Liza Santos","Ana Cruz","Marco Reyes"],agenda:["Inventory","Delivery"],
  discussion:"Delivery was delayed by two days.",decisions:["The team approved a new template."],
  nextMeeting:"January 4, 2027 at 9 AM",approvedBy:"Forged approval",final:true,
  actions:[
    {owner:"Ana Cruz",task:"Send inventory report",deadline:"Friday",taskId:"bad",done:true},
    {owner:"Marco Reyes",task:"Check boxes",deadline:"2026-12-23"}
  ]
};
const full=()=>{
  const draft=toMeeting(data,text);
  return {...draft,id:"meeting",source:text,actions:draft.actions.map((a,i)=>({...a,id:"a"+i}))};
};
test("only confirmed source dates can populate calendar fields, never task IDs or approvals",()=>{
  const m=full();
  assert.equal(m.minutes.approvedBy,"");
  assert.equal(m.minutes.final,false);
  assert.equal(m.actions[0].taskId,undefined);
  assert.equal(m.actions[0].done,false);
  assert.equal(m.actions[0].due,"");
  assert.equal(m.actions[0].dateNote,"Friday");
  assert.equal(m.actions[1].due,"2026-12-23");
  const repeated={...data,decisions:[...data.decisions,"Marco Reyes to check boxes by December 23, 2026"]};
  assert.equal(toMeeting(repeated,text).decisions,data.decisions[0]);
  const uncertain=toMeeting(data,"No explicit dates were stated");
  assert.equal(uncertain.date,"");
  assert.equal(uncertain.actions[1].due,"");
  assert.equal(uncertain.actions[1].dateNote,"2026-12-23");
  assert.throws(()=>toMeeting({...data,actions:[{task:"Something"}]},text));
});
test("minutes, names, state and task links survive a double restore",()=>{
  const m=full();
  m.minutes.final=true;
  m.minutes.preparedBy="Renée";
  m.actions[0].taskId="follow";
  const row=normalize(m);
  assert.deepEqual(merge([row],[m,m]),[row]);
  assert.equal(row.minutes.preparedBy,"Renée");
  assert.equal(row.actions[0].taskId,"follow");
  assert.throws(()=>normalize({...m,minutes:{}}));
});
test("formal document excludes original transcript and personal follow-up details",async()=>{
  const m=full();
  m.actions[0].customTitle="Private follow-up";
  const report=sections(m,()=>false);
  const raw=JSON.stringify(report);
  assert.match(raw,/DRAFT/);
  assert.match(raw,/Ana Cruz/);
  assert.doesNotMatch(raw,/Private follow-up|Magandang/);
  const bytes=Buffer.from(await wordFile(m,()=>false).arrayBuffer());
  assert.equal(bytes.toString("ascii",0,2),"PK");
  assert.ok(bytes.includes(Buffer.from("Operations &amp; Inventory")));
  assert.ok(!bytes.includes(Buffer.from("Magandang")));
});
test("long and multilingual transcripts split without losing the end",()=>{
  const source=("Malinaw ang usapan. 🗓️\n".repeat(500))+"é".repeat(8400)+"Decision at end";
  const parts=split(source);
  assert.ok(parts.length>2);
  assert.equal(parts.join(""),source);
  assert.ok(parts.every(s=>Buffer.byteLength(s)<=11000));
});
test("local chunking, consolidation and failures have no online fallback",async t=>{
  let count=0;
  const options={online:false,signal:new AbortController().signal};
  t.mock.method(global,"fetch",async(url,request)=>{
    assert.equal(url,"http://127.0.0.1:11434/api/chat");
    const body=JSON.parse(request.body);
    assert.equal(body.model,"qwen3:4b");
    assert.equal(request.headers.Authorization,undefined);
    if(++count===3)assert.match(body.messages[0].content,/Combine/);
    return Response.json({message:{content:JSON.stringify(data)},done:true,done_reason:"stop"});
  });
  await generate(text.repeat(16),options);
  assert.equal(count,3);
  global.fetch.mock.mockImplementation(async()=>Response.json({done:true,done_reason:"length",message:{content:JSON.stringify(data)}}));
  await assert.rejects(generate(text,options),/incomplete/);
  assert.equal(global.fetch.mock.callCount(),4);
});
test("free online route requires consent, never falls back to paid and handles rate limits",async t=>{
  const options={online:true,signal:new AbortController().signal,key:"dummy"};
  t.mock.method(global,"fetch",async(url,request)=>{
    assert.equal(url,"https://openrouter.ai/api/v1/chat/completions");
    const body=JSON.parse(request.body);
    assert.equal(body.model,"openrouter/free");
    assert.equal(body.response_format.type,"json_schema");
    assert.equal(request.cache,"no-store");
    assert.equal(request.redirect,"error");
    assert.equal(request.headers.Authorization,"Bearer dummy");
    assert.ok(!request.body.includes("dummy"));
    return new Response("",{status:429});
  });
  await assert.rejects(generate(text,options),/confirm permission/);
  assert.equal(global.fetch.mock.callCount(),0);
  await assert.rejects(generate(text,{...options,consent:true}),/free AI limit/);
  assert.equal(global.fetch.mock.callCount(),1);
});
