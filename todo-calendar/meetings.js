// Import prepared notes or generate editable English minutes from a transcript.
(function () {
  "use strict";
  const KEY = "todo-calendar-meetings-v1";
  const minutes=typeof module!=="undefined" && module.exports ? require("./minutes.js") : window.PlannerMinutes;
  const iso = value => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
  const clean = s => s.replace(/^\s*(?:[-*•–]|\d+[.)])\s+/, "").replace(/^\[[ xX]\]\s*/, "")
    .replace(/\*\*|__|^\s*#+\s*/g, "").trim();
  const unknown = /^(?:[-–—]|n\/a|none|unknown|tbd|unassigned|not (?:specified|stated|assigned|set|provided))\.?$/i;
  const field = s => !s || unknown.test(s.trim()) ? "" : s.trim();
  const instruction = [
    "Summarize this Taglish meeting in professional English. Preserve names and deadlines. Distinguish decisions from tentative suggestions. Use plain text with these headings:",
    "Title: short meeting title", "Date: YYYY-MM-DD if known", "Summary:", "Decisions:", "Action items:",
    "Under Action items, put each confirmed commitment on its own line as Task | Owner | Due date. Use YYYY-MM-DD only when certain. Keep relative dates as stated if uncertain. Leave missing fields blank. Never invent owners, deadlines or commitments."
  ].join("\n");

  // Parse only explicit sections. Ordinary prose remains editable as notes.
  function parseNotes(raw) {
    const result = {title:"", date:"", summary:"", decisions:"", actions:[]};
    const sections = {summary:[], decisions:[]};
    let section = "summary", columns = null;
    const append = line => sections[section === "decisions" ? "decisions" : "summary"].push(line);
    const labels = /^(?:(?:meeting |executive )?summary|overview|key points|(?:key )?decisions(?: made)?|(?:suggested )?(?:action items?|tasks?|next steps|follow[- ]?ups))$/i;
    for (const original of raw.replace(/\r\n?/g,"\n").split("\n")) {
      let line = clean(original);
      if (!line) continue;
      const meta = line.match(/^(?:meeting\s+)?(title|date)\s*:\s*(.*)$/i);
      if (meta) {
        const key = meta[1].toLowerCase();
        if (!result[key] && (key === "title" || iso(meta[2]))) result[key] = meta[2];
        else append(line);
        continue;
      }
      const colon = line.indexOf(":");
      const heading = (colon < 0 ? line : line.slice(0,colon)).trim();
      if (labels.test(heading)) {
        section = /decision/i.test(heading) ? "decisions" :
          /action|tasks?|steps|follow/i.test(heading) ? "actions" : "summary";
        columns = null;
        line = colon < 0 ? "" : line.slice(colon+1).trim();
        if (!line) continue;
      }
      if (section !== "actions") {
        if (!result.title && /^#\s/.test(original)) result.title = line;
        else append(line);
        continue;
      }
      if (/^[\s|:-]+$/.test(line) || /^(?:none|no action items)\.?$/i.test(line)) continue;
      if (/^(?:maybe|perhaps|tentative|suggestion|idea|consider|possible|we could|we might)\b/i.test(line)) {
        append(line);
        continue;
      }
      let text = line, owner = "", due = "";
      if (line.includes("|")) {
        const cells = (line.startsWith("|") ? line.slice(1).replace(/\|$/, "") : line).split("|").map(s=>s.trim());
        const taskIndex = cells.findIndex(s=>/^(?:action(?: item)?|task|description)$/i.test(s));
        if (taskIndex !== -1 && cells.some(s=>/^(?:owner|due(?: date)?|deadline|assignee|assigned to)$/i.test(s))) {
          columns = [taskIndex,cells.findIndex(s=>/^(?:owner|assignee|assigned to)$/i.test(s)),cells.findIndex(s=>/^(?:due(?: date)?|deadline)$/i.test(s))];
          continue;
        }
        const [ti,oi,di] = columns || [0,1,2];
        text = cells[ti] || line;
        owner = field(cells[oi]?.replace(/^(owner|assigned to):\s*/i,""));
        due = field(cells[di]?.replace(/^(due(?: date)?|deadline):\s*/i,""));
      } else {
        const suffix = line.match(/(?:\s*[,;–—]\s*|\s+)(?:owner|assigned to):\s*([^;,(]+?)(?:[;,]\s*(?:due(?: date)?|deadline):?\s*(.+))?$/i);
        if (suffix) {
          owner = field(suffix[1]);
          due = field(suffix[2]);
          text = line.slice(0,suffix.index).trim() || line;
        }
        const responsible = text.match(/^(.+?[.!])\s+(.+?) is responsible\.?$/i);
        if (responsible) {text = responsible[1]; owner = responsible[2];}
        const who = text.match(/^([\p{L}.' -]{1,55})(?:\s+will\s+|:\s+)(.+)$/u);
        if (who && !owner && !/^(?:due|deadline|owner|task|action|assigned to|note|priority)$/i.test(who[1])) {
          owner = field(who[1]);
          text = who[2].charAt(0).toUpperCase()+who[2].slice(1);
        }
        const when = text.match(/(?:\s+by\s+|\s*[(,;–—]?\s*due(?: date)?[: ]+\s*)(\d{4}-\d{2}-\d{2}|(?:next )?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)|today|tomorrow|[a-z]+ \d{1,2},? \d{4})[.)]*$/i);
        if (when && !due) due = when[1];
      }
      result.actions.push({text,owner,due:iso(due)?due:"",dateNote:iso(due)?"":due,done:false});
    }
    for (const key of Object.keys(sections)) result[key]=sections[key].join("\n");
    return result;
  }

  function normalize(m) {
    const str = s => typeof s === "string";
    if (!m || !str(m.id) || !m.id || !iso(m.date) || !str(m.title) || !m.title.trim() ||
        !str(m.summary) || !str(m.decisions) || !str(m.source) || !Array.isArray(m.actions)) throw Error("Invalid meeting data.");
    const ids = new Set();
    const actions = m.actions.map(a=>{
      if (!a || !str(a.id) || !a.id || ids.has(a.id) || !str(a.text) || !a.text.trim() ||
          !str(a.owner) || !str(a.dateNote) || !(a.due === "" || iso(a.due)) ||
          (a.taskId && !str(a.taskId))) throw Error("Invalid meeting action.");
      ids.add(a.id);
      return {id:a.id,text:a.text,owner:a.owner,due:a.due,dateNote:a.dateNote,done:a.done === true,
        taskId:a.taskId||"",follow:a.follow===true};
    });
    const meeting={id:m.id,title:m.title,date:m.date,source:m.source,summary:m.summary,decisions:m.decisions,actions};
    if (m.minutes!==undefined) meeting.minutes=minutes.normalize(m.minutes);
    return meeting;
  }

  function read() {
    const raw = localStorage.getItem(KEY);
    const list = raw === null ? [] : JSON.parse(raw);
    if (!Array.isArray(list)) throw Error("Meeting history is unavailable.");
    return list.map(normalize);
  }
  function merge(current, incoming) {
    if (!Array.isArray(incoming)) throw Error("Invalid meeting backup.");
    const ids = new Set(current.map(m=>m.id));
    const combined = current.slice();
    for (const row of incoming) {
      const m = normalize(row);
      if (!ids.has(m.id)) { ids.add(m.id); combined.push(m); }
    }
    return combined;
  }

  function create(app) {
    const dialog = document.getElementById("meetingPanel");
    const content = dialog.querySelector(".mt-content");
    const error = dialog.querySelector(".mt-error");
    const footer = dialog.querySelector("footer");
    const back = dialog.querySelector(".mt-back");
    const trigger = document.getElementById("openMeetings");
    let screen, selected, draft, original, dirty, sourceText, running, readToken = 0;
    const labelDate = d => app.dateOf(d).toLocaleDateString(undefined, {month:"short",day:"numeric",year:"numeric"});
    const getTask = a => a.taskId && app.tasks().find(t=>t.id === a.taskId);
    const node = (tag,cls="",value="") => {
      const el = document.createElement(tag);
      if (cls) el.className=cls;
      if (value) el.textContent=value;
      return el;
    };
    function icon(name) {
      const paths = {
        plus:"M12 5v14M5 12h14", arrow:"M9 6l6 6-6 6", check:"M5 12l4 4 10-10",
        file:"M14 3H5v18h14V8l-5-5v5h5M8 12h8m-8 4h6",
        bin:"M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7",
        edit:"M4 16l13-13 4 4-13 13-5 1zM14 6l4 4",
        calendar:"M4 5h16v16H4zM8 3v4m8-4v4M4 10h16m-11 5 2 2 4-4",
        notes:"M5 3h14v18H5zM9 8h6m-6 4h6m-6 4h3M3 7h3m-3 5h3m-3 5h3"
      };
      const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
      svg.setAttribute("viewBox","0 0 24 24"); svg.setAttribute("aria-hidden","true");
      const path=document.createElementNS(svg.namespaceURI,"path");
      path.setAttribute("d",paths[name]); svg.append(path);
      return svg;
    }
    function button(text,fn,cls="",symbol) {
      const b=node("button",cls,text); b.type="button"; b.onclick=fn;
      if (symbol) b.prepend(icon(symbol));
      return b;
    }
    function input(label,kind,value,update,placeholder="") {
      const wrap=node("label","mt-field",label);
      const el=node(kind==="textarea"?"textarea":"input");
      if (kind!=="textarea") el.type=kind;
      el.value=value; el.placeholder=placeholder;
      el.oninput=()=>{dirty=true; update(el.value);};
      wrap.append(el);
      return wrap;
    }
    function message(s) {
      error.textContent=s; error.hidden=!s;
    }
    content.addEventListener("input",()=>message(""));
    function page(type,title) {
      readToken++;
      screen=type;
      dialog.querySelector("h2").textContent=title;
      back.setAttribute("aria-label",type==="list"?"Close meetings":"Back");
      content.replaceChildren(); footer.replaceChildren();
      content.scrollTop=0;
      message("");
      if (dialog.open) dialog.querySelector("h2").focus({preventScroll:true});
    }
    function refreshCount() {
      const count=document.getElementById("meetingCount");
      try {
        const n=read().length;
        count.hidden=!n;
        count.textContent=String(n);
      } catch { count.hidden=true; }
    }
    function showList() {
      selected=null; draft=null; dirty=false; sourceText="";
      page("list","Meetings");
      footer.append(button("New meeting",start,"mt-main","plus"));
      let entries;
      try {entries=read().sort((a,b)=>b.date.localeCompare(a.date));}
      catch {message("Could not read your meeting history. Check browser storage before making changes.");footer.replaceChildren();return;}
      if (!entries.length) {
        const empty=node("section","mt-empty");
        empty.append(icon("notes"),node("h3","","Your meeting history"),
          node("p","","Turn a Taglish transcript into English minutes. Review decisions, export a Word document and choose what goes on your Work calendar."),
          button("New meeting",start,"mt-main","plus"));
        content.append(empty);
        footer.replaceChildren();
      } else {
        content.append(node("h3","mt-heading","Meeting history · "+entries.length));
        const search=node("input");
        search.type="search"; search.className="mom-search";search.placeholder="Search minutes, decisions and people";
        search.setAttribute("aria-label","Search meetings");
        const rows=node("div");
        const empty=node("p","mt-hint","No matching meetings.");empty.hidden=true;
        const terms=entries.map(m=>[m.date,m.title,m.summary,m.decisions,...Object.values(m.minutes||{}),
          ...m.actions.flatMap(a=>[a.text,a.owner])].join(" ").toLowerCase());
        search.oninput=()=>{
          const q=search.value.trim().toLowerCase();
          let found=0;
          Array.from(rows.children).forEach((row,i)=>{
            row.hidden=!terms[i].includes(q);
            if(!row.hidden) found++;
          });
          empty.hidden=!!found;
        };
        content.append(search,rows,empty);
        for (const m of entries) {
          const row=button("",()=>details(m.id),"mt-card mt-row");
          const date=app.dateOf(m.date);
          const tile=node("span","mt-tile");
          tile.append(node("small","",date.toLocaleDateString(undefined,{month:"short"})),node("strong","",String(date.getDate())));
          const info=node("span","mt-info");
          const open=m.actions.filter(a=>!isDone(a)).length;
          const kind=m.minutes?(m.minutes.final?"Final":"Draft"):"Notes";
          info.append(node("strong","",m.title),node("small","",date.getFullYear()+" · "+kind+(m.actions.length?" · "+open+" of "+m.actions.length+" actions open":"")));
          row.append(tile,info,icon("arrow"));
          rows.append(row);
        }
      }
      const guide=node("details","mt-guide");
      guide.append(node("summary","","Recording and AI summary guide"),
        node("p","","For a transcript, choose New meeting, paste the text or open a .txt file, then tap Generate minutes. Review names, dates and assignments against the original. Sign-off fields are for you to fill in."),
        node("p","","Explain how you will use the audio and get everyone’s agreement. Record on your phone and keep the original until you choose to delete it."),
        node("p","","Online · If everyone agrees to uploading and your workplace allows it, import the saved audio into Gemini Notebook."),
        node("p","","Offline · Transfer the recording by USB to your PC. Use Meetily with a downloaded multilingual Whisper model and a local English summary model. Keep cloud processing off."),
        node("p","","If you already have an AI summary, use Review notes instead. For this route, ask your AI tool for the following format."),
        node("pre","",instruction));
      guide.append(button("Copy instructions",async e=>{
        const b=e.currentTarget;
        try {await navigator.clipboard.writeText(instruction); b.textContent="Copied";}
        catch {message("Select the instructions above and copy them manually.");}
      }));
      content.append(guide,node("p","mt-hint","Saved meetings include the original text. Keep this device and your plain-text backups private."));
    }
    function start() {
      selected=null; draft=null; original=null; dirty=false; sourceText="";
      showImport();
    }
    function showImport() {
      page("import","New meeting");
      const file=node("input"); file.type="file"; file.accept=".txt,text/plain"; file.hidden=true;
      const pick=button("Open .txt file",()=>file.click(),"mt-file","file");
      const notes=input("Transcript or meeting notes","textarea",sourceText,s=>{sourceText=s;readToken++;pick.disabled=false;consent.checked=false;filename.textContent="";message("");},"Paste a Taglish or English transcript here…");
      const area=notes.querySelector("textarea");
      area.rows=5;
      const filename=node("span","mt-hint");
      file.onchange=async()=>{
        const f=file.files[0]; file.value="";
        if (!f) return;
        const token=++readToken;
        if (!/\.txt$/i.test(f.name)) return message("Choose a plain text (.txt) file.");
        if (f.size>1024*1024) return message("Choose a text file under 1 MB.");
        if (sourceText.trim() && !confirm("Replace the current draft text with this file?")) return;
        pick.disabled=true;
        try {
          const raw=new TextDecoder("utf-8",{fatal:true}).decode(await f.arrayBuffer());
          if (token!==readToken) return;
          if (!raw.trim() || raw.includes("\0")) throw Error();
          sourceText=area.value=raw;
          consent.checked=false;
          filename.textContent=f.name;
          dirty=true; message("");
        } catch {if (token===readToken) message("This file is empty or unreadable. Choose a UTF-8 text file.");}
        finally {pick.disabled=false;}
      };
      function valid(){
        if (!sourceText.trim() || sourceText.includes("\0")) {
          message("Paste a transcript or meeting notes first.");
          area.focus();
          return false;
        }
        if (pick.disabled) {message("Wait for your text file to finish opening.");return false;}
        return true;
      }
      function openReview(parsed){
        draft={...parsed,id:app.uid(),date:parsed.minutes?parsed.date:parsed.date||app.today(),
          source:sourceText,actions:parsed.actions.map(a=>({...a,id:app.uid()}))};
        dirty=true;
        review();
      }
      const panel=node("section","mt-card mom-engine");
      const local=["localhost","127.0.0.1"].includes(location.hostname);
      const provider=node("select");
      provider.append(new Option("On this PC · Ollama","local"),new Option("Online · OpenRouter Free","online"));
      provider.value=local?"local":"online";
      const choice=node("label","mt-field","Generate English minutes with");
      choice.append(provider);
      const pc=node("p","mt-hint",local?
        "Private processing with Qwen3 4B on this PC. After setup, no internet or API key is needed.":
        "For offline use, open Start Planner.cmd on the PC with Ollama and Qwen3 4B. The PC and phone have separate histories.");
      const cloud=node("div");
      const key=node("input");key.type="password";key.autocomplete="off";key.spellcheck=false;
      key.placeholder="Paste your personal key";
      const keyLabel=node("label","mt-field","OpenRouter API key");
      keyLabel.append(key);
      const getKey=node("a","","Get a free key");
      getKey.href="https://openrouter.ai/settings/keys";getKey.target="_blank";getKey.rel="noopener noreferrer";
      const hint=node("p","mt-hint");
      hint.append(getKey," · Free models only. Usage limits apply. The planner does not save your key.");
      const consent=node("input");consent.type="checkbox";
      const allow=node("label","mom-consent");
      allow.append(consent,node("span","","I have permission to share this transcript with OpenRouter and its selected AI provider. Their data policies apply."));
      cloud.append(keyLabel,hint,allow);
      panel.append(choice,pc,cloud);
      const upload=node("div","mom-upload");
      upload.append(pick,filename);
      const noteInfo=node("p","mt-hint","Already have structured notes? Use Review notes to import them without AI.");
      content.append(node("p","mt-intro","Paste a Taglish transcript or open a text file. Review the English minutes before saving."),notes,file,upload,panel,noteInfo);
      const controls=node("div","mom-buttons");
      const manual=button("Review notes",()=>{if(valid()) openReview(parseNotes(sourceText));});
      const generate=button("Generate minutes",run,"mt-main","notes");
      const status=node("div","mom-progress");
      status.setAttribute("role","status");
      const progress=node("strong");
      const stop=button("Cancel",()=>running?.abort());
      const waiting=node("div");
      waiting.append(progress,node("small","","Keep the planner open. This can take a few minutes."));
      status.append(waiting,stop);status.hidden=true;
      controls.append(manual,generate);footer.append(controls,status);
      function setMode(){
        cloud.hidden=provider.value!=="online";
        pc.hidden=!cloud.hidden;
        consent.checked=false;key.value="";
        message("");
      }
      provider.onchange=setMode;setMode();
      function busy(value){
        for(const el of [area,pick,provider,key,consent,manual,generate]) el.disabled=value;
        status.hidden=!value; controls.hidden=value;
      }
      async function run(){
        if(running || !valid()) return;
        if(!window.PlannerMinutes || !window.MinuteDocuments) return message("The minutes tools did not finish loading. Reconnect and reload the planner.");
        const online=provider.value==="online";
        if (online && !key.value.trim()) { key.focus();return message("Enter your free OpenRouter key."); }
        if (online && !consent.checked) { consent.focus();return message("Confirm permission to share the transcript first."); }
        if (!online && !local) return message("For private processing, use Start Planner.cmd on the PC with Ollama.");
        const controller=new AbortController();
        const token=++readToken;
        let expired=false;
        const limit=setTimeout(()=>{expired=true;controller.abort();},(online?3:20)*60000);
        running=controller;
        message("");busy(true);
        try {
          const result=await window.PlannerMinutes.generate(sourceText,{online,key:key.value,consent:consent.checked,signal:controller.signal,
            progress:text=>{progress.textContent=text;}});
          if(token===readToken && !controller.signal.aborted) openReview(result);
        }catch(e){
          if(token===readToken) message(expired?"Generation timed out. Your transcript is still here.":
            controller.signal.aborted?"Stopped. Your transcript is still here.":e.message);
        }finally{
          clearTimeout(limit);
          key.value="";consent.checked=false;
          if(running===controller) running=null;
          if(token===readToken) busy(false);
        }
      }
    }

    function isDone(a) {
      const tk=getTask(a);
      return tk && !a.follow ? tk.done : a.done;
    }
    function taskLink(tk, follow) {
      const b=button("",()=>{
        dialog.close();
        if (history.state?.meetings) history.replaceState({sheet:true},"");
        app.openTask(tk);
      },"mt-link","calendar");
      const info=node("span","mt-info");
      info.append(node("strong","",tk.text),node("small","",(follow?"My follow-up":"Linked task")+" · "+labelDate(tk.date)+(tk.done?" · Done":" · Open")));
      b.append(info,icon("arrow"));
      return b;
    }
    function saveRows(rows) {
      localStorage.setItem(KEY,JSON.stringify(rows));
      refreshCount();
    }
    function details(id) {
      let m;
      try {m=read().find(row=>row.id===id);} catch {}
      if (!m) return showList();
      selected=id; draft=null; dirty=false;
      page("details",m.minutes?"Minutes of the meeting":"Meeting details");
      content.append(node("p","mt-date",labelDate(m.date)),node("h3","mt-name",m.title));
      if(m.minutes){
        const info=m.minutes;
        const badge=node("span","mom-state",info.final?"Final minutes":"Draft minutes");
        const tools=node("div","mom-buttons");
        tools.append(button("Word (.docx)",()=>window.MinuteDocuments.download(m,isDone),"","file"),
          button("Print / PDF",()=>window.print()));
        content.append(badge,tools);
        for(const [label,text] of [["Time",info.time],["Venue",info.venue],["Attendees",info.attendees],["Agenda",info.agenda]]){
          if(text) content.append(node("h3","mt-heading",label),node("p","mt-prose",text));
        }
        content.append(window.MinuteDocuments.render(m,isDone));
      }
      for (const key of ["summary","decisions"]) {
        const title=key==="summary"?(m.minutes?"Discussion highlights":"Summary"):"Decisions and agreements";
        if (m[key]) content.append(node("h3","mt-heading",title),node("p","mt-prose",m[key]));
      }
      if (m.actions.length) content.append(node("h3","mt-heading","Action items"));
      m.actions.forEach(a=>{
        const card=node("section","mt-card");
        const tk=getTask(a);
        const done=isDone(a);
        const status=node("div","mt-status");
        status.append(node("strong","",a.owner||"Unassigned"),node("span",done?"mt-done":"",done?"Done":"Open"));
        card.append(status,node("p","mt-prose",a.text),node("small","","Due "+(a.due?labelDate(a.due):a.dateNote?a.dateNote+" · unconfirmed":"date not set")));
        if (!tk || a.follow) {
          card.append(button(done?"Reopen commitment":"Mark commitment done",()=>{
            try {
              const rows=read(), latest=rows.find(r=>r.id===id)?.actions.find(x=>x.id===a.id);
              if (latest && JSON.stringify(latest)===JSON.stringify(a)) {
                latest.done=!done;
                saveRows(rows);
              }
              details(id);
            } catch {message("Could not save this status. Check available browser storage.");}
          },"mt-plain",done?null:"check"));
        }
        if (tk) card.append(taskLink(tk,a.follow));
        else if (a.taskId) card.append(node("p","mt-hint","Linked task removed. Edit this meeting to add a new one."));
        content.append(card);
      });
      if(m.minutes){
        for(const [label,text] of [["Next meeting",m.minutes.nextMeeting],["Prepared by",m.minutes.preparedBy],["Reviewed and approved by",m.minutes.approvedBy]]){
          if(text) content.append(node("h3","mt-heading",label),node("p","mt-prose",text));
        }
      }
      const source=node("details","mt-guide");
      source.append(node("summary","",m.minutes?"Original transcript":"Original notes"),node("pre","",m.source));
      content.append(source,button("Delete meeting",()=>{
        if (!confirm("Delete this meeting and its notes? Calendar tasks, reminders and recordings will stay.")) return;
        try {saveRows(read().filter(r=>r.id!==id)); showList();}
        catch {message("Could not delete this meeting. Check browser storage.");}
      },"mt-plain mt-delete","bin"));
      footer.append(button("Edit & add to Work",()=>{
        original=JSON.stringify(m);
        draft=JSON.parse(original);
        dirty=false;
        review();
      },"mt-main","edit"));
    }

    function review() {
      const m=draft, info=m.minutes;
      page("review",info?"Review minutes":selected?"Edit meeting":"Review meeting");
      const top=node("div","mt-grid mt-top");
      top.append(input("Meeting title","text",m.title,v=>m.title=v,"Enter a title"),
        input("Meeting date","date",m.date,v=>m.date=v));
      if(info) content.append(node("p","mom-warning","Check the English draft against the original transcript, especially names, dates and assignments. Confirm the meeting date before saving."));
      content.append(top);
      if(info){
        const where=node("div","mt-grid");
        where.append(input("Time","text",info.time,v=>info.time=v),input("Venue","text",info.venue,v=>info.venue=v));
        content.append(where,input("Attendees","textarea",info.attendees,v=>info.attendees=v),
          input("Agenda","textarea",info.agenda,v=>info.agenda=v));
      }
      content.append(input(info?"Discussion highlights":"Summary","textarea",m.summary,v=>m.summary=v),
        input("Decisions","textarea",m.decisions,v=>m.decisions=v),
        node("h3","mt-heading","Action items"),
        node("p","mt-hint","Check names and confirm dates. Actions stay in Meetings unless you choose a Work task or a personal follow-up."));
      const actions=node("div","mt-actions");
      function draw() {
        actions.replaceChildren();
        m.actions.forEach((a,i)=>{
          const card=node("section","mt-card");
          const tk=getTask(a);
          const title=node("div","mt-status");
          title.append(node("strong","","Action "+(i+1)),button("Remove",()=>{
            if (tk && !confirm("Remove this action from the notes? The linked calendar task will stay.")) return;
            dirty=true;
            m.actions.splice(i,1);
            draw();
          },"mt-plain mt-delete"));
          const fields=node("div","mt-grid");
          let preview;
          function updatePreview() {
            if (preview && a.customTitle===undefined) preview.value=calendarText(a);
          }
          fields.append(input("Owner","text",a.owner,v=>{a.owner=v;updatePreview();},"Unassigned"),
            input("Due date","date",a.due,v=>a.due=v));
          card.append(title,input("Commitment","textarea",a.text,v=>{a.text=v;updatePreview();},"What was agreed?"),fields);
          if (a.dateNote) card.append(node("p","mt-hint","Original deadline “"+a.dateNote+"”. Confirm the date above if known."));
          if (tk) {
            card.append(node("p","mt-hint","Already linked to "+(a.follow?"a follow-up":"a task")+" on "+labelDate(tk.date)+". Edit it separately on the calendar."));
          } else if (a.done) {
            card.append(node("p","mt-hint","Reopen this commitment to add it to Work."));
          } else {
            const choice=node("label","mt-field","Work calendar");
            const select=node("select");
            select.append(new Option("Keep in Meetings only",""),new Option("Add my Work task","work"),new Option("Schedule my follow-up","follow"));
            select.value=a.mode||"";
            choice.append(select);
            const extra=node("div","mt-extra");
            const options=()=>{
              extra.replaceChildren();
              if (!a.mode) return;
              if (a.mode==="follow") {
                extra.append(input("My follow-up date","date",a.followDate||"",v=>a.followDate=v),
                  node("p","mt-hint","This date is separate from the owner’s deadline. Turn on Daily reminder in Alerts for notifications when due or overdue."));
              } else extra.append(node("p","mt-hint","Choose the due date above for your Work task."));
              const task=input("Calendar task","text",a.customTitle??calendarText(a),v=>a.customTitle=v);
              preview=task.querySelector("input");
              extra.append(task);
            };
            select.onchange=()=>{dirty=true; a.mode=select.value; delete a.customTitle; options();};
            options();
            card.append(choice,extra);
          }
          actions.append(card);
        });
      }
      draw();
      function addAction(text) {
        dirty=true;
        m.actions.push({id:app.uid(),text,owner:"",due:"",dateNote:"",done:false});
        draw();
        actions.lastChild.querySelector("textarea").focus();
      }
      const source=node("details","mt-guide");
      const raw=node("textarea");
      raw.value=m.source;
      raw.readOnly=true;
      raw.rows=6;
      raw.setAttribute("aria-label","Original notes");
      source.append(node("summary","",info?"Original transcript":"Original notes"),
        node("p","","Select text or tap a line to turn it into an action."),raw,
        button("Add from notes",()=>{
          const from=raw.selectionStart, to=raw.selectionEnd;
          const text=from!==to ? raw.value.slice(from,to) :
            raw.value.slice(raw.value.lastIndexOf("\n",from-1)+1).split("\n",1)[0];
          if (!text.trim()) return message("Select a line of text in the original notes.");
          message("");
          addAction(text.trim());
        },"","plus"));
      content.append(actions,button("Add action",()=>addAction(""),"mt-add","plus"));
      if(info){
        const final=node("input");final.type="checkbox";final.checked=info.final;
        final.onchange=()=>{dirty=true;info.final=final.checked;};
        const label=node("label","mom-consent");
        label.append(final,node("span","","I reviewed these minutes. Mark as final."));
        content.append(input("Next meeting","text",info.nextMeeting,v=>info.nextMeeting=v),
          input("Prepared by","text",info.preparedBy,v=>info.preparedBy=v),
          input("Reviewed and approved by","text",info.approvedBy,v=>info.approvedBy=v,"Only after approval"),
          label,node("p","mt-hint","Leave unchecked to save a draft. The original transcript is included in private backups and excluded from Word and print exports."));
      }
      content.append(source);
      footer.append(button(info?"Save minutes":"Save meeting",submit,"mt-main","check"));
    }
    function calendarText(a) {
      if (a.mode!=="follow") return a.text.trim();
      return "Follow up"+(a.owner.trim()?" with "+a.owner.trim():"")+" · "+a.text.trim();
    }
    function submit() {
      const m=JSON.parse(JSON.stringify(draft));
      m.title=m.title.trim();
      if (!m.title || !iso(m.date)) {
        content.querySelector(m.title?".mt-top input[type=date]":".mt-top input").focus();
        return message("Enter a title and a valid meeting date.");
      }
      const added=[];
      let saving="";
      for (const [i,a] of m.actions.entries()) {
        function invalid(s) {
          content.querySelector(".mt-actions").children[i].scrollIntoView({block:"center"});
          message("Action "+(i+1)+" · "+s);
        }
        a.text=a.text.trim(); a.owner=a.owner.trim();
        if (!a.text) return invalid("Enter a commitment or remove this action.");
        if (a.due && !iso(a.due)) return invalid("Check the due date.");
        if (!a.mode || getTask(a)) continue;
        const follow=a.mode==="follow";
        const date=follow?a.followDate:a.due;
        if (!iso(date)) return invalid(follow?"Choose your follow-up date.":"Choose a due date for Work.");
        const text=(a.customTitle??calendarText(a)).trim();
        if (!text || text.length>200) return invalid("Enter a calendar task of 1–200 characters. Keep the full commitment in Meetings.");
        let task=added.concat(app.tasks()).find(t=>t.cat==="work" && !t.done && t.date===date && t.text===text);
        if (task && !!task.meetingFollowUp!==follow) return invalid("A different type of task already has this title and date. Change the calendar task title.");
        if (!task) {
          task={id:app.uid(),text,date,prio:3,cat:"work",done:false,created:Date.now()};
          if (follow) task.meetingFollowUp=true;
          added.push(task);
          saving+=(saving?", ":"")+String(i+1);
        }
        a.taskId=task.id;
        a.follow=follow;
      }
      try {
        const rows=read();
        const index=rows.findIndex(r=>r.id===m.id);
        if (selected && JSON.stringify(rows[index])!==original) return message("This meeting changed in another tab. Copy your edits before reopening it.");
        const row=normalize(m);
        if (index===-1) rows.unshift(row);
        else rows[index]=row;
        // Never expose new tasks until both local storage writes succeed.
        const previous=localStorage.getItem(KEY);
        localStorage.setItem(KEY,JSON.stringify(rows));
        if (added.length) {
          try {app.addTasks(added);}
          catch (e) {
            if (previous===null) localStorage.removeItem(KEY);
            else localStorage.setItem(KEY,previous);
            throw e;
          }
        }
      } catch {
        return message((saving?"Could not save Work action(s) "+saving+". ":"Could not save meeting. ")+"Check browser storage and try again. Your draft is still here.");
      }
      refreshCount();
      details(m.id);
      if (added.length) app.refresh();
    }
    function push() {
      try {history.pushState({meetings:true},"");} catch {}
    }
    function leave(popped=false) {
      if (running) {
        running.abort();
        if (popped) push();
        return;
      }
      if (dirty && !confirm("Discard unsaved changes to these notes?")) {
        if (popped) push();
        return;
      }
      if (screen==="list") {
        dialog.close();
        if (!popped && history.state?.meetings) app.back();
        return;
      }
      if (popped) push();
      if (screen==="review" && selected) details(selected);
      else showList();
    }
    trigger.onclick=()=>{
      if (dialog.open) return;
      showList();
      dialog.showModal();
      push();
    };
    back.onclick=()=>leave();
    dialog.oncancel=e=>{e.preventDefault();leave();};
    window.addEventListener("storage",e=>{
      if (e.key===KEY || e.key===null || e.key===app.taskKey) {
        refreshCount();
        if (dialog.open && screen==="list") showList();
        else if (dialog.open && screen==="details") details(selected);
      }
    });
    refreshCount();
    return {
      back:()=>leave(true), backup:read,
      restore(rows) {
        if (rows===undefined) return "";
        try {
          const current=read(), combined=merge(current,rows);
          const count=combined.length-current.length;
          if (count) saveRows(combined);
          return count?count+" meeting"+(count===1?"":"s"):"";
        } catch {return null;}
      }
    };
  }
  if (typeof module!=="undefined" && module.exports) module.exports={parseNotes,normalize,merge};
  else window.PlannerMeetings={create};
})();
