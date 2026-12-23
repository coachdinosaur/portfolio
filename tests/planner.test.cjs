// node --test tests/planner.test.cjs
const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const {parseNotes,normalize,merge}=require("../todo-calendar/meetings.js");

test("review only extracts concrete fields from the action list",()=>{
  const draft=parseNotes("Meeting title: Team sync\r\nDate: 2025-02-29\r\nSummary:\r\nMaybe meet next week.\r\n**Decisions:** Approved.\r\n## Action items\r\n- Send the report by Friday.\r\n- Ana will check stock by 2026-12-24.");
  assert.equal(draft.actions.length,2);
  assert.equal(draft.date,"");
  assert.equal(draft.decisions,"Approved.");
  assert.equal(draft.actions[0].owner,"");
  assert.equal(draft.actions[0].dateNote,"Friday");
  assert.equal(draft.actions[0].due,"");
  assert.equal(draft.actions[1].owner,"Ana");
  assert.equal(draft.actions[1].due,"2026-12-24");
  assert.equal(parseNotes("No assignments. Maybe next week.").actions.length,0);
  const ideas=parseNotes("Action items:\nMaybe meet next week.\nConsider a different supplier.\nSend the report.");
  assert.deepEqual(ideas.actions.map(a=>a.text),["Send the report."]);
  assert.match(ideas.summary,/Maybe meet/);
});
test("table order, Markdown and uncertain fields",()=>{
  const draft=parseNotes("# Meeting\n## Suggested Tasks\n|Owner|Task|Deadline|\n|---|---|---|\n|**José**|Count crates|2026-06-01|\n|TBD|Write report|next Monday|");
  assert.equal(draft.title,"Meeting");
  assert.deepEqual(draft.actions.map(a=>[a.owner,a.text,a.due,a.dateNote]),[
    ["José","Count crates","2026-06-01",""],["","Write report","","next Monday"]]);
});
test("history is additive, validates action IDs and preserves linked tasks",()=>{
  const record={id:"meet",title:"Review",date:"2026-01-01",source:"notes",summary:"notes",decisions:"",
    actions:[{id:"a",owner:"Ana",due:"",text:"Report",dateNote:"",taskId:"calendar",follow:true,done:false}]};
  assert.deepEqual(merge([record],[{...record,title:"Replacement"}]),[record]);
  assert.deepEqual(merge([],[record,record]),[record]);
  assert.throws(()=>normalize({...record,actions:record.actions.concat(record.actions)}));
  assert.throws(()=>merge([record],[{date:"invalid"}]));
});

// Run the actual service worker handlers with an isolated clock, cache and notification sink.
function worker(){
  const listeners={}, sent=[], cache=new Map();
  const store={
    match:async key=>cache.get(key)?.clone(),
    put:async(key,val)=>cache.set(key,val)
  };
  const self={
    location:{href:"https://planner.test/sw.js"},
    addEventListener:(type,fn)=>listeners[type]=fn,
    registration:{showNotification:async(title,opts)=>sent.push({title,...opts})}
  };
  class LocalDate extends Date {constructor(){super(2026,11,22,9,0);}}
  vm.runInNewContext(fs.readFileSync(require.resolve("../todo-calendar/sw.js"),"utf8"),
    {self,caches:{open:async()=>store},URL,Response,Date:LocalDate});
  return {
    sent,
    notify(tasks,enabled=true,time="08:00"){
      cache.set("https://planner.test/__alerts.json",new Response(JSON.stringify({tasks,enabled,time})));
    },
    trigger(bg=false){
      let promise;
      listeners[bg?"periodicsync":"message"]({tag:"critical-check",data:"check-critical",waitUntil:p=>promise=p});
      return promise;
    }
  };
}
const follow={id:"follow",text:"Check with Ana",date:"2026-12-22",followUp:true};
test("follow-up alone, overlapping foreground and periodic triggers, once per day",async()=>{
  const w=worker();
  w.notify([follow]);
  await Promise.all([w.trigger(true),w.trigger(),w.trigger(true)]);
  w.notify([follow,{id:"late",text:"Later today",date:follow.date}]);
  await w.trigger();
  assert.equal(w.sent.length,1);
  assert.match(w.sent[0].body,/Check with Ana/);
});
test("disabled, early, future and empty reminders do not consume the daily check",async()=>{
  const w=worker();
  w.notify([follow],false);
  await w.trigger();
  w.notify([follow],true,"09:01");
  await w.trigger();
  w.notify([{...follow,date:"2026-12-23"}]);
  await w.trigger(true);
  w.notify([]);
  await w.trigger();
  assert.equal(w.sent.length,0);
  w.notify([follow,follow,{id:"old",text:"Urgent",date:"2026-12-21"}]);
  await w.trigger();
  assert.equal(w.sent.length,1);
  assert.equal(w.sent[0].body,"• Check with Ana\nOverdue: Urgent");
});
