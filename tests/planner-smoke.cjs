// Run with Node and Playwright. Uses only local fixtures and isolated browser profiles.
const {chromium}=require("playwright");
const http=require("node:http");
const fs=require("node:fs");
const path=require("node:path");
const {execFileSync}=require("node:child_process");
const assert=require("node:assert/strict");
const dir=path.join(__dirname,"../todo-calendar");
const types={html:"text/html",json:"application/json",js:"text/javascript",css:"text/css",png:"image/png",wav:"audio/wav",mp3:"audio/mpeg"};
const old=new Map();
const legacy=process.env.PLANNER_PREVIOUS;
if (legacy) {
  const previousFiles=execFileSync("git",["ls-tree","--full-tree","--name-only",legacy+":todo-calendar"],{cwd:dir,encoding:"utf8"}).split(/\r?\n/);
  for (const name of ["index.html","manifest.json","sw.js","meetings.js","meetings.css"].filter(n=>previousFiles.includes(n))) {
    old.set(name,execFileSync("git",["show",legacy+":todo-calendar/"+name],{cwd:dir,maxBuffer:3e6}));
  }
}
const server=http.createServer((req,res)=>{
  const name=path.basename(new URL(req.url,"http://localhost").pathname)||"index.html";
  const type=types[name.split(".").pop()];
  if (!type||!fs.existsSync(path.join(dir,name))) return res.writeHead(404).end();
  res.writeHead(200,{"Content-Type":type,"Cache-Control":"no-store"});
  res.end(old.get(name)||fs.readFileSync(path.join(dir,name)));
});
const sample=fs.readFileSync(path.join(__dirname,"fixtures/meeting.txt"),"utf8").trimEnd();
const backup7={app:"todo-calendar",version:7,tasks:[
  {id:"previous",text:"Existing task",date:"2026-12-22",prio:3,cat:"personal",created:1,
   files:[{id:"file1",name:"sample.txt",size:2,type:"text/plain"}]}
],files:{file1:{name:"sample.txt",type:"text/plain",size:2,data:"data:text/plain;base64,b2s="}},
diary:{entries:[{id:"journal",text:"Test diary",date:"2026-12-20",created:2,updated:2}]}};
const errors=[];
async function poll(page,fn){
  for(let i=0;i<80;i++){
    const value=await page.evaluate(fn);
    if(value) return value;
    await new Promise(r=>setTimeout(r,75));
  }
  throw new Error("Timed out waiting for "+fn);
}
const picture=async(p,name)=>{
  if(process.env.PLANNER_SHOTS)await p.screenshot({path:path.join(process.env.PLANNER_SHOTS,name+".png")});
};
const tasks=p=>p.evaluate(()=>JSON.parse(localStorage.getItem("todo-calendar-v1")||"[]"));
const meetings=p=>p.evaluate(()=>JSON.parse(localStorage.getItem("todo-calendar-meetings-v1")||"[]"));
const btn=(p,name)=>p.getByRole("button",{name,exact:true}).click();
const fill=(p,name,val)=>p.locator("#meetingPanel").getByLabel(name,{exact:true}).fill(val);
const restore=async(p,data)=>{
  await p.locator("#menuBtn").click();
  await p.locator("#importInput").setInputFiles({name:"backup.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(data))});
  await p.locator("#menuSheet.open").waitFor({state:"hidden"});
};
const backup=async p=>{
  await p.locator("#menuBtn").click();
  const [download]=await Promise.all([p.waitForEvent("download"),p.locator("#exportBtn").click()]);
  const data=JSON.parse(fs.readFileSync(await download.path()));
  await p.keyboard.press("Escape");
  return data;
};
const readForm=p=>p.locator("#meetingPanel input,#meetingPanel textarea,#meetingPanel select").evaluateAll(nodes=>nodes.map(n=>n.value));
async function run(browser){
  const url="http://127.0.0.1:"+server.address().port+"/";
  async function profile(width,height){
    const context=await browser.newContext({viewport:{width,height},isMobile:width<800,hasTouch:width<800});
    const p=await context.newPage();
    p.setDefaultTimeout(5500);
    p.on("pageerror",err=>{console.error("Page error",err.message);errors.push(err.message);});
    p.on("dialog",dialog=>dialog.accept());
    await p.goto(url);
    await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
    return p;
  }
  const p=await profile(390,844);
  await restore(p,backup7);
  await p.locator("#openShiftbook").click();
  await p.locator('[data-check] + .box').first().click();
  await p.keyboard.press("Escape");
  const before=await backup(p);
  const manifest=page=>page.evaluate(async()=>(await fetch("manifest.json")).json());
  const original=await manifest(p);
  assert.equal(before.diary.entries[0].text,"Test diary");
  assert.ok(before.files.file1.data);
  assert.ok(before.shiftbook);
  await p.evaluate(()=>localStorage.setItem("todo-calendar-alerts",JSON.stringify({enabled:true,time:"00:00"})));
  if (legacy) {
    assert.ok([7,8].includes(before.version));
    await p.reload();
    await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
    old.clear();
    await p.evaluate(async()=>{await (await navigator.serviceWorker.ready).update();});
    await p.waitForFunction(()=>document.getElementById("appVersion")?.textContent==="2.1.0");
  } else await p.reload();
  await poll(p,async()=> (await caches.keys()).includes("todo-calendar-v37"));
  await restore(p,before);
  const after=await backup(p);
  const updated=await manifest(p);
  for (const key of ["id","start_url","scope","icons"]) assert.deepEqual(updated[key],original[key]);
  assert.equal(updated.name,"Ballecer Planner");
  assert.equal(updated.short_name,updated.name);
  assert.deepEqual(after.tasks,before.tasks);
  assert.deepEqual(after.diary,before.diary);
  assert.deepEqual(after.files,before.files);
  assert.deepEqual(after.shiftbook,before.shiftbook);
  assert.equal(after.version,9);
  assert.equal(await p.title(),"Ballecer Planner");
  assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem("todo-calendar-alerts")).time),"00:00");
  console.log("PASS existing data, settings, backup, Shiftbook, diary and attachment");
  for(const width of [320,360,375,390,430,480,768,820,1280]){
    await p.setViewportSize({width,height:844});
    const fits=await p.evaluate(()=>{
      const title=document.querySelector("h1").getBoundingClientRect();
      const search=document.querySelector("#findBtn").getBoundingClientRect();
      return title.right<=search.left+1 && document.documentElement.scrollWidth<=window.innerWidth;
    });
    assert.ok(fits,"Header at "+width);
    if([320,390,1280].includes(width))await picture(p,"home"+width);
  }
  await p.setViewportSize({width:390,height:844});
  await p.locator("#openMeetings").click();
  await picture(p,"empty");
  await btn(p,"New meeting");
  const file=(content,name="meeting.txt")=>p.locator("#meetingPanel input[type=file]").setInputFiles({name,mimeType:"text/plain",buffer:Buffer.from(content)});
  for (const raw of ["",Buffer.from([0xff,0x80])]){
    await file(raw);
    await p.locator(".mt-error").waitFor();
    assert.equal((await meetings(p)).length,0);
  }
  await fill(p,"Transcript or meeting notes",sample);
  await btn(p,"Review notes");
  const pasted=await readForm(p);
  await picture(p,"review");
  await p.keyboard.press("Escape");
  await btn(p,"New meeting");
  assert.equal((await meetings(p)).length,0);
  await file(sample);
  await p.locator(".mt-hint").filter({hasText:"meeting.txt"}).waitFor();
  await btn(p,"Review notes");
  assert.deepEqual(await readForm(p),pasted);
  await btn(p,"Save meeting");
  assert.equal((await tasks(p)).length,1);
  const m=(await meetings(p))[0];
  assert.equal(m.actions.length,2);
  assert.equal(m.actions[0].owner,"Ana");
  assert.equal(m.actions[0].due,"");
  assert.equal(m.actions[0].dateNote,"Friday");
  assert.match(m.summary,/discussed/);
  console.log("PASS paste and file equivalence, invalid input, cancel, uncertain deadline and notes only");
  await btn(p,"Edit & add to Work");
  const card=p.locator(".mt-actions .mt-card");
  await card.first().locator("select").selectOption("follow");
  await card.last().locator("select").selectOption("work");
  await btn(p,"Save meeting");
  assert.match(await p.locator(".mt-error").textContent(),/Action 1/);
  await card.first().getByLabel("Due date").fill("2026-12-25");
  await fill(p,"My follow-up date","2025-01-01");
  await picture(p,"actions");
  await card.last().getByLabel("Calendar task").fill("x".repeat(201));
  await btn(p,"Save meeting");
  assert.match(await p.locator(".mt-error").textContent(),/Action 2/);
  await card.last().getByLabel("Calendar task").fill("Count inventory");
  await p.evaluate(()=>{
    const write=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key,value){
      if(key==="todo-calendar-v1"){Storage.prototype.setItem=write;throw new Error("Storage unavailable");}
      return write.call(this,key,value);
    };
  });
  await btn(p,"Save meeting");
  assert.match(await p.locator(".mt-error").textContent(),/storage/);
  assert.deepEqual((await meetings(p))[0],m);
  assert.equal((await tasks(p)).length,1);
  await btn(p,"Save meeting");
  await picture(p,"detail");
  await btn(p,"Edit & add to Work");
  assert.equal(await card.locator("select").count(),0);
  await btn(p,"Save meeting");
  assert.equal((await tasks(p)).length,3);
  const follow=(await tasks(p)).find(t=>t.meetingFollowUp);
  assert.equal(follow.prio,3);
  assert.equal(follow.cat,"work");
  assert.equal((await meetings(p))[0].actions[0].taskId,follow.id);
  assert.equal(await p.locator("#bellBadge").isVisible(),false);
  await p.goBack();
  await p.goBack();
  await p.context().grantPermissions([],{origin:url});
  await p.locator("#alertBtn").click();
  assert.equal(await p.evaluate(()=>Notification.permission),"denied");
  assert.match(await p.locator("#alertStatus").textContent(),/blocked/);
  assert.equal(await p.locator("#followList li").count(),1);
  await p.keyboard.press("Escape");
  const full=await backup(p);
  assert.equal(full.meetings.length,1);
  console.log("PASS validation, rollback, linked tasks, independent deadline, ordinary priority, no duplicate");

  const pc=await profile(1280,850);
  await restore(pc,full);
  await restore(pc,full);
  await restore(pc,backup7.tasks);
  assert.deepEqual(await meetings(pc),full.meetings);
  assert.equal((await tasks(pc)).length,3);
  // Intercept delivery inside this profile's worker so no OS notification is sent.
  const worker=pc.context().serviceWorkers()[0];
  await worker.evaluate(()=>{
    self.registration.showNotification=async(title,opts)=>{
      await (await caches.open("test-only")).put("/captured",new Response(JSON.stringify({title,...opts})));
    };
  });
  await pc.context().grantPermissions(["notifications"],{origin:url});
  await pc.locator("#alertBtn").click();
  await pc.locator("#alertTime").fill("00:00");
  await pc.locator("#alertToggle").check();
  const notice=await poll(pc,async()=> (await caches.match("/captured"))?.json());
  assert.equal(notice.tag,"critical-daily");
  assert.match(notice.body,/Follow up with Ana/);
  assert.ok(!notice.body.includes("Count inventory"));
  await pc.keyboard.press("Escape");
  console.log("PASS notification denied, granted, and sole overdue follow-up in actual worker");
  await pc.context().setOffline(true);
  await pc.reload();
  await pc.locator("#openMeetings").click();
  await picture(pc,"desktop");
  await pc.locator(".mt-row").click();
  await pc.locator(".mt-link").first().click();
  assert.equal(await pc.locator("#editText").inputValue(),follow.text);
  await pc.locator("#editChips .p1").click();
  await pc.locator("#editSave").click();
  await pc.locator("#alertBtn").click();
  assert.equal(await pc.locator("#critList li").count(),1);
  assert.equal(await pc.locator("#followList li").count(),0);
  await pc.keyboard.press("Escape");
  await pc.locator('.task[data-id="'+follow.id+'"] .check').click();
  assert.equal((await tasks(pc)).find(t=>t.id===follow.id).done,true);
  await poll(pc,async()=>!(await (await caches.match("/__alerts.json")).json()).tasks.length);
  assert.equal(await pc.locator("#bellBadge").isVisible(),false);
  await pc.locator("#openMeetings").click();
  await pc.locator(".mt-row").click();
  assert.equal(await pc.locator(".mt-status span").first().textContent(),"Open");
  await btn(pc,"Mark commitment done");
  assert.equal((await meetings(pc))[0].actions[0].done,true);
  await pc.locator(".mt-link").last().click();
  await pc.locator("#editDelete").click();
  await pc.locator("#openMeetings").click();
  await pc.locator(".mt-row").click();
  await pc.getByText(/Linked task removed/).waitFor();
  assert.equal((await meetings(pc))[0].source,sample);
  await btn(pc,"Delete meeting");
  assert.equal((await meetings(pc)).length,0);
  assert.equal((await tasks(pc)).length,2);
  await pc.emulateMedia({colorScheme:"dark"});
  await btn(pc,"New meeting");
  await fill(pc,"Transcript or meeting notes","Other notes\nAsk for a template");
  await btn(pc,"Review notes");
  await fill(pc,"Meeting title","Offline practice");
  await pc.locator(".mt-guide summary").click();
  await pc.getByLabel("Original notes",{exact:true}).evaluate(raw=>raw.setSelectionRange(12,15));
  await btn(pc,"Add from notes");
  assert.equal(await pc.getByLabel("Commitment",{exact:true}).inputValue(),"Ask");
  await pc.getByLabel("Commitment",{exact:true}).fill("Ask for a template");
  await picture(pc,"dark");
  await btn(pc,"Save meeting");
  await pc.reload();
  await pc.locator("#openMeetings").click();
  await pc.getByText("Offline practice").waitFor();
  await pc.keyboard.press("Escape");
  await pc.locator("#taskInput").fill("New offline task");
  await pc.locator("#taskInput").press("Enter");
  await poll(pc,()=>JSON.parse(localStorage.getItem("todo-calendar-v1")).some(t=>t.text==="New offline task"));
  // Use a test double here. No credentials or transcripts leave the local test.
  const phone=await profile(360,800);
  const source=fs.readFileSync(path.join(__dirname,"fixtures/taglish-meeting.txt"),"utf8").trim().replace(/\r\n/g,"\n");
  const result={
    title:"Weekly operations review",date:"2026-12-21",time:"9 AM",venue:"Conference Room A",
    attendees:["Liza Santos","Ana Cruz","Marco Reyes"],agenda:["Deliveries","Inventory"],
    discussion:"The delivery was delayed by two days. No additional meeting was scheduled.",
    decisions:["The team adopted a new template.","Ana Cruz to send the report by Friday"],
    nextMeeting:"January 4, 2027 at 9 AM",
    actions:[{task:"Send the report",owner:"Ana Cruz",deadline:"Friday"}]
  };
  let requests=0;
  const fakeKey="dummy-key-for-testing";
  await phone.route("https://openrouter.ai/**",async route=>{
    requests++;
    const request=route.request();
    assert.equal(request.postDataJSON().model,"openrouter/free");
    assert.equal(request.postDataJSON().messages[1].content,source);
    assert.equal(request.headers().authorization,"Bearer "+fakeKey);
    if(requests===1) return route.fulfill({status:429,body:"Limit reached"});
    if(requests===2) {
      await new Promise(r=>setTimeout(r,900));
      return route.abort().catch(()=>{});
    }
    await route.fulfill({json:{choices:[{finish_reason:"stop",message:{content:JSON.stringify(result)}}]}});
  });
  await phone.locator("#openMeetings").click();
  await btn(phone,"New meeting");
  await fill(phone,"Transcript or meeting notes",source);
  await phone.locator(".mom-engine select").selectOption("online");
  const key=phone.locator(".mom-engine input[type=password]");
  const consent=phone.locator(".mom-engine input[type=checkbox]");
  await picture(phone,"mom-phone");
  await key.fill(fakeKey);
  await btn(phone,"Generate minutes");
  assert.match(await phone.locator(".mt-error").textContent(),/permission/);
  assert.equal(requests,0);
  await consent.check();
  await btn(phone,"Generate minutes");
  await phone.locator(".mt-error").filter({hasText:"limit"}).waitFor();
  assert.equal(await key.inputValue(),"");
  assert.equal(await phone.locator("#meetingPanel textarea").inputValue(),source);
  await key.fill(fakeKey);await consent.check();
  await btn(phone,"Generate minutes");
  await btn(phone,"Cancel");
  await phone.locator(".mt-error").filter({hasText:"Stopped"}).waitFor();
  assert.equal((await meetings(phone)).length,0);
  await key.fill(fakeKey);await consent.check();
  await btn(phone,"Generate minutes");
  await phone.getByText("Review minutes",{exact:true}).waitFor();
  assert.equal(await phone.getByLabel("Decisions",{exact:true}).inputValue(),result.decisions[0]);
  assert.equal((await tasks(phone)).length,0);
  await fill(phone,"Venue","Meeting Hall");
  await fill(phone,"Prepared by","Anna M.");
  await phone.getByLabel("I reviewed these minutes.",{exact:false}).check();
  await phone.locator(".mt-actions select").selectOption("follow");
  await fill(phone,"My follow-up date","2026-12-24");
  await btn(phone,"Save minutes");
  await phone.getByText("Final minutes",{exact:true}).waitFor();
  await picture(phone,"mom-final");
  const [doc]=await Promise.all([phone.waitForEvent("download"),btn(phone,"Word (.docx)")]);
  const zip=fs.readFileSync(await doc.path());
  assert.ok(zip.includes(Buffer.from("Meeting Hall")));
  assert.ok(!zip.includes(Buffer.from("DRAFT")));
  assert.ok(!zip.includes(Buffer.from("Magandang")));
  await phone.keyboard.press("Escape");
  await phone.keyboard.press("Escape");
  const archive=await backup(phone);
  assert.ok(!JSON.stringify(archive).includes(fakeKey));
  assert.ok(!await phone.evaluate(k=>JSON.stringify(localStorage).includes(k),fakeKey));
  assert.equal(archive.meetings[0].actions[0].taskId,archive.tasks[0].id);
  assert.equal(archive.meetings[0].minutes.final,true);
  assert.equal(archive.meetings[0].source,source);
  const other=await profile(390,844);
  await restore(other,archive);
  await restore(other,archive);
  await other.context().setOffline(true);
  await other.clock.install();
  await other.reload();
  await other.locator("#alertBtn").click();
  await other.locator("#workScheduleBtn").click();
  await other.locator("#workTest").click();
  await other.locator("#workPlayback").filter({hasText:"Seven O’Clock Sharp playing."}).waitFor();
  await other.clock.fastForward(58000);
  assert.equal(await other.locator("#workStop").innerText(),"Stop alarm");
  await other.clock.fastForward(2100);
  await other.evaluate(()=>window.dispatchEvent(new Event("focus")));
  assert.equal(await other.locator("#workStop").innerText(),"Dismiss");
  assert.ok(await other.locator("#workPlay").isHidden());
  await other.locator("#workStop").click();
  await other.locator("#workTest").click();
  await other.locator("#workPlayback").filter({hasText:"Seven O’Clock Sharp playing."}).waitFor();
  await other.locator("#workStop").click();
  await other.locator("#workAlarm").waitFor({state:"hidden"});
  await other.keyboard.press("Escape");
  console.log("PASS offline MP3 playback, one-minute cutoff, focus, restart and early dismissal");
  await other.locator("#openMeetings").click();
  await other.getByLabel("Search meetings").fill("unrelated");
  assert.equal(await other.locator(".mt-row:visible").count(),0);
  await other.getByLabel("Search meetings").fill("Santos");
  await other.locator(".mt-row").click();
  await other.getByRole("paragraph").filter({hasText:"Meeting Hall"}).waitFor();
  assert.equal((await meetings(other)).length,1);
  assert.equal((await tasks(other)).length,1);
  console.log("PASS simulated online generation, consent, rate limit, cancel, revision, export, task link and offline archive");
  assert.deepEqual(errors,[]);
  console.log("PASS separate profile, repeated restore, legacy import, offline reload, calendar link, completion and deletion");
}

(async()=>{
  await new Promise(r=>server.listen(0,"127.0.0.1",r));
  let browser;
  try {
    browser=await chromium.launch({channel:process.env.PLANNER_BROWSER||"chrome",headless:true});
    await run(browser);
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
