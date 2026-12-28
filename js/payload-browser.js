"use strict";
/* ============ Payload Browser tool ============ */
function normalizePayloadCollections(raw){
  if(!Array.isArray(raw))return[];
  return raw.map(c=>{
    const sections=Array.isArray(c.sections)
      ?c.sections.map(s=>({title:s.title||null,payloads:[...(s.payloads||[])]}))
      :[{title:null,payloads:[...(c.payloads||[])]}];
    return{name:c.name||"",category:c.category||"Imported",sections:sections.length?sections:[{title:null,payloads:[]}]};
  });
}
function loadPayloadCollections(){
  const seed=normalizePayloadCollections(window.PAYLOAD_SEED||[]);
  const seedVer=window.PAYLOAD_SEED_VERSION||1;
  let saved=null;
  try{saved=JSON.parse(localStorage.getItem("tool-payloads-v2")||"null");}catch(e){}
  if(!Array.isArray(saved)||!saved.length){
    try{localStorage.setItem("tool-payloads-seedver",String(seedVer));}catch(e){}
    return seed;
  }
  const cols=normalizePayloadCollections(saved);
  let savedVer=1;
  try{savedVer=parseInt(localStorage.getItem("tool-payloads-seedver")||"1",10)||1;}catch(e){}
  if(seedVer>savedVer){
    /* New seed snapshot: refresh seed sections (source .txt files win),
       keep custom sections/collections and imports untouched. */
    seed.forEach(sc=>{
      const target=cols.find(c=>c.name===sc.name);
      if(!target){cols.push(sc);return;}
      sc.sections.forEach(ss=>{
        const existing=target.sections.find(s=>(s.title||null)===(ss.title||null));
        if(existing)existing.payloads=[...ss.payloads];
        else target.sections.push({title:ss.title,payloads:[...ss.payloads]});
      });
    });
    try{
      localStorage.setItem("tool-payloads-v2",JSON.stringify(cols));
      localStorage.setItem("tool-payloads-seedver",String(seedVer));
    }catch(e){}
  }
  return cols;
}
const PAYLOAD_COLLECTIONS=loadPayloadCollections();
let payChecked=new Set(PAYLOAD_COLLECTIONS.map((_,i)=>i));
try{
  const savedChecked=JSON.parse(localStorage.getItem("tool-payloads-checked")||"null");
  if(Array.isArray(savedChecked)){
    payChecked=new Set(PAYLOAD_COLLECTIONS.map((c,i)=>c.category+"|"+c.name).map((k,i)=>savedChecked.includes(k)?i:-1).filter(i=>i>=0));
  }
}catch(e){}
function savePayChecked(){
  try{localStorage.setItem("tool-payloads-checked",JSON.stringify([...payChecked].map(i=>PAYLOAD_COLLECTIONS[i]).filter(Boolean).map(c=>c.category+"|"+c.name)));}catch(e){}
}
function savePayloadCollections(){try{localStorage.setItem("tool-payloads-v2",JSON.stringify(PAYLOAD_COLLECTIONS));}catch(e){}}
let paySelected="__all",payFiltered=[],payCollapsed=new Set(),payCheckedItems=new Set();
function payItemKey(ci,si,text){return JSON.stringify([ci,si,text]);}
const PAY_RENDER_CAP=800;
async function copyText(txt){
  try{await navigator.clipboard.writeText(txt);return true;}
  catch(e){
    const ta=document.createElement("textarea");ta.value=txt;ta.style.position="fixed";ta.style.opacity="0";
    document.body.appendChild(ta);ta.select();
    let ok=false;try{ok=document.execCommand("copy");}catch(_){}
    ta.remove();return ok;
  }
}
function payCollCount(c){return c.sections.reduce((n,s)=>n+s.payloads.length,0);}
function payCollLabel(c){return c.category&&c.category!=="Imported"?c.category:String(c.name||"").replace(/\.[^.]+$/,"");}
function secKey(ci,si){return ci+":"+si;}
function parseSecKey(key){const p=String(key).split(":");return{ci:Number(p[0]),si:Number(p[1])};}
function getSection(ci,si){const c=PAYLOAD_COLLECTIONS[ci];return c?c.sections[si]||null:null;}
function deletePayCollection(ci){
  const c=PAYLOAD_COLLECTIONS[ci];
  if(!c)return;
  if(!confirm('Remove collection "'+payCollLabel(c)+'" and its '+payCollCount(c)+" payload(s)?"))return;
  PAYLOAD_COLLECTIONS.splice(ci,1);
  payChecked=new Set([...payChecked].filter(i=>i!==ci).map(i=>i>ci?i-1:i));
  if(paySelected===String(ci))paySelected="__all";
  else if(paySelected!=="__all"&&Number(paySelected)>ci)paySelected=String(Number(paySelected)-1);
  savePayloadCollections();savePayChecked();renderPayloads();
}
function deletePaySection(ci,si){
  const c=PAYLOAD_COLLECTIONS[ci],s=getSection(ci,si);
  if(!c||!s)return;
  const title=s.title||c.category;
  const checkedTexts=s.payloads.filter(t=>payCheckedItems.has(payItemKey(ci,si,t)));
  if(checkedTexts.length){
    if(!confirm('Delete '+checkedTexts.length+' checked item(s) from "'+title+'"?'))return;
    s.payloads=s.payloads.filter(t=>!payCheckedItems.has(payItemKey(ci,si,t)));
    checkedTexts.forEach(t=>payCheckedItems.delete(payItemKey(ci,si,t)));
    savePayloadCollections();renderPayloads();
    return;
  }
  if(!confirm('Delete section "'+title+'" and its '+s.payloads.length+" payload(s)?"))return;
  c.sections.splice(si,1);
  if(!c.sections.length)c.sections.push({title:null,payloads:[]});
  payCollapsed.delete(secKey(ci,si));
  savePayloadCollections();renderPayloads();
}
let payFormMode=null,payTarget=null,payFormFileLines=[],payFormCollIndex=null;
function payFormError(msg){const m=$("#payFormMsg");m.textContent="⚠ "+msg;m.style.display="block";}
function payRenderCollSuggestions(){
  const q=$("#payFormCollSearch").value.trim().toLowerCase();
  const matches=PAYLOAD_COLLECTIONS.map((c,i)=>({c,i})).filter(({c})=>!q||c.category.toLowerCase().includes(q)||c.name.toLowerCase().includes(q));
  $("#payFormCollList").innerHTML=matches.length
    ?matches.map(({c,i})=>'<button type="button" class="coll-sug'+(payFormCollIndex===i?" sel":"")+'" data-collpick="'+i+'"><span>'+esc(payCollLabel(c))+'</span><span class="count">'+payCollCount(c)+"</span></button>").join("")
    :'<div class="mini" style="padding:9px 11px">No match — Save will create “'+esc(q)+'” as a new collection.</div>';
  document.querySelectorAll("[data-collpick]").forEach(b=>b.addEventListener("click",()=>{
    payFormCollIndex=Number(b.dataset.collpick);
    const c=PAYLOAD_COLLECTIONS[payFormCollIndex];
    $("#payFormCollSearch").value=payCollLabel(c);
    payRenderCollSuggestions();
  }));
}
function openPayCollectionForm(ci){
  const c=PAYLOAD_COLLECTIONS[ci];
  if(!c)return;
  openPayForm("collection-edit",{ci});
  $("#payFormSecLabel").textContent="Collection name";
  $("#payFormSection").value=payCollLabel(c);
  $("#payFormSection").focus();
  $("#payFormSection").select();
}
function openPayForm(mode,target){
  payFormMode=mode;payTarget=target||{};
  const titles={"section-add":"New section","section-edit":"Edit section name","payload-add":"Add payload","collection-edit":"Edit collection"};
  $("#payFormTitle").textContent=titles[mode]||"";
  $("#payFormCollWrap").style.display=mode==="section-add"?"block":"none";
  $("#payFormFileWrap").style.display=mode==="section-add"?"block":"none";
  if(mode!=="section-add")$("#payFormSecLabel").textContent="Section name";
  $("#payFormSecWrap").style.display=mode==="payload-add"?"none":"block";
  $("#payFormPayloadWrap").style.display=mode==="payload-add"?"block":"none";
  if(mode==="section-add"){
    payFormFileLines=[];
    $("#payFormFile").value="";
    $("#payFormFileName").textContent="No file — empty section";
    $("#payFormSecLabel").textContent="Name (optional)";
    payFormCollIndex=paySelected==="__all"?null:Number(paySelected);
    $("#payFormCollSearch").value=payFormCollIndex!==null&&PAYLOAD_COLLECTIONS[payFormCollIndex]
      ?payCollLabel(PAYLOAD_COLLECTIONS[payFormCollIndex]):"";
    payRenderCollSuggestions();
  }
  if(mode==="section-edit"){
    const s=getSection(target.ci,target.si);
    $("#payFormSection").value=s&&s.title?s.title:"";
  }else if(mode==="section-add"){
    $("#payFormSection").value="";
  }
  $("#payFormPayload").value="";
  $("#payFormMsg").style.display="none";
  $("#payForm").style.display="block";
  (mode==="payload-add"?$("#payFormPayload"):$("#payFormSection")).focus();
}
$("#payAddSecBtn").addEventListener("click",()=>openPayForm("section-add",{}));
$("#payFormCancel").addEventListener("click",()=>{$("#payForm").style.display="none";payFormMode=null;payTarget=null;});
$("#payFormCollSearch").addEventListener("input",()=>{payFormCollIndex=null;payRenderCollSuggestions();});
$("#payFormCollSearch").addEventListener("focus",payRenderCollSuggestions);
$("#payFormFile").addEventListener("change",async e=>{
  const file=e.target.files[0];
  if(!file)return;
  payFormFileLines=[...new Set((await file.text()).replace(/\r\n/g,"\n").split("\n").filter(l=>l.trim()!==""))];
  $("#payFormFileName").textContent=file.name+" — "+payFormFileLines.length+" payload(s)";
});
$("#payFormSave").addEventListener("click",()=>{
  if(payFormMode==="section-add"){
    const name=$("#payFormSection").value.trim(); /* optional — unnamed sections are allowed */
    let ci=payFormCollIndex,created=false;
    if(ci===null||!PAYLOAD_COLLECTIONS[ci]){
      const typed=$("#payFormCollSearch").value.trim();
      if(!typed)return payFormError("Type a collection name, or pick one from the list.");
      const exactIdx=PAYLOAD_COLLECTIONS.findIndex(c=>c.category.toLowerCase()===typed.toLowerCase()||c.name.toLowerCase()===typed.toLowerCase()||(payCollLabel(c)).toLowerCase()===typed.toLowerCase());
      if(exactIdx>=0){
        ci=exactIdx;
      }else{
        PAYLOAD_COLLECTIONS.push({name:typed,category:typed,sections:[{title:name||typed,payloads:[...payFormFileLines]}]});
        ci=PAYLOAD_COLLECTIONS.length-1;
        created=true;
      }
    }
    if(!created)PAYLOAD_COLLECTIONS[ci].sections.push({title:name||null,payloads:[...payFormFileLines]});
    payCollapsed.delete(secKey(ci,PAYLOAD_COLLECTIONS[ci].sections.length-1));
    paySelected=String(ci);
    payChecked.add(ci);
  }else if(payFormMode==="collection-edit"){
    const c=PAYLOAD_COLLECTIONS[payTarget.ci];
    if(!c)return payFormError("Collection no longer exists.");
    const name=$("#payFormSection").value.trim();
    if(!name)return payFormError("Collection name is required.");
    if(PAYLOAD_COLLECTIONS.some((o,i)=>i!==payTarget.ci&&payCollLabel(o).toLowerCase()===name.toLowerCase()))return payFormError('A collection named "'+name+'" already exists.');
    c.category=name;
  }else if(payFormMode==="section-edit"){
    const s=getSection(payTarget.ci,payTarget.si);
    if(!s)return payFormError("Section no longer exists.");
    s.title=$("#payFormSection").value.trim()||null;
  }else if(payFormMode==="payload-add"){
    const s=getSection(payTarget.ci,payTarget.si);
    if(!s)return payFormError("Section no longer exists.");
    const text=$("#payFormPayload").value.replace(/\n+$/,"");
    if(!text.trim())return payFormError("Payload text is required.");
    if(s.payloads.includes(text))return payFormError("That payload already exists in this section.");
    s.payloads.push(text);
    payCollapsed.delete(secKey(payTarget.ci,payTarget.si));
  }else{return;}
  savePayloadCollections();savePayChecked();
  $("#payForm").style.display="none";payFormMode=null;payTarget=null;
  renderPayloads();
});
function renderPayloads(){
  const q=$("#paySearch").value.trim().toLowerCase();
  payFiltered=[];
  let html="",rendered=0;
  const total=PAYLOAD_COLLECTIONS.reduce((n,c)=>n+payCollCount(c),0);
  $("#payCats").innerHTML=
    '<div class="pay-cat-row"><button class="pay-cat'+(paySelected==="__all"?" active":"")+'" data-paycat="__all"><span>All Payloads</span><span class="count">'+total+"</span></button></div>"+
    PAYLOAD_COLLECTIONS.map((c,i)=>'<div class="pay-cat-row" draggable="true" data-paydrag="'+i+'"><span class="drag-handle" title="Drag to reorder">⠿</span><button class="pay-cat'+(paySelected===String(i)?" active":"")+'" data-paycat="'+i+'"><span>'+esc(payCollLabel(c))+'</span><span class="count">'+payCollCount(c)+'</span></button><button type="button" class="icon-btn" data-payedit="'+i+'" title="Edit collection name"><svg class="ico-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg></button><button type="button" class="icon-btn" data-paydel="'+i+'" title="Remove collection"><svg class="ico-svg" viewBox="0 0 24 24" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg></button></div>').join("");
  document.querySelectorAll("[data-paycat]").forEach(b=>b.addEventListener("click",()=>{
    paySelected=b.dataset.paycat;renderPayloads();
  }));
  document.querySelectorAll("[data-paydel]").forEach(b=>b.addEventListener("click",e=>{
    e.stopPropagation();
    deletePayCollection(Number(b.dataset.paydel));
  }));
  document.querySelectorAll("[data-payedit]").forEach(b=>b.addEventListener("click",e=>{
    e.stopPropagation();
    openPayCollectionForm(Number(b.dataset.payedit));
  }));
  let payDragIdx=null;
  const clearDropMarks=()=>document.querySelectorAll(".pay-cat-row").forEach(r=>r.classList.remove("dragging","drop-before","drop-after"));
  document.querySelectorAll("[data-paydrag]").forEach(row=>{
    row.addEventListener("dragstart",e=>{
      payDragIdx=Number(row.dataset.paydrag);
      row.classList.add("dragging");
      e.dataTransfer.effectAllowed="move";
      try{e.dataTransfer.setData("text/plain",String(payDragIdx));}catch(err){}
    });
    row.addEventListener("dragend",()=>{payDragIdx=null;clearDropMarks();});
    row.addEventListener("dragover",e=>{
      if(payDragIdx===null)return;
      e.preventDefault();
      e.dataTransfer.dropEffect="move";
      const rect=row.getBoundingClientRect();
      const after=(e.clientY-rect.top)>rect.height/2;
      clearDropMarks();
      if(Number(row.dataset.paydrag)!==payDragIdx)row.classList.add(after?"drop-after":"drop-before");
    });
    row.addEventListener("dragleave",()=>row.classList.remove("drop-before","drop-after"));
    row.addEventListener("drop",e=>{
      e.preventDefault();
      const from=payDragIdx;
      if(from===null)return;
      let to=Number(row.dataset.paydrag);
      const rect=row.getBoundingClientRect();
      if((e.clientY-rect.top)>rect.height/2)to++;
      if(from===to||from===to-1){payDragIdx=null;clearDropMarks();return;}
      const selObj=paySelected!=="__all"?PAYLOAD_COLLECTIONS[Number(paySelected)]:null;
      const checkedObjs=new Set([...payChecked].map(i=>PAYLOAD_COLLECTIONS[i]));
      const moved=PAYLOAD_COLLECTIONS.splice(from,1)[0];
      PAYLOAD_COLLECTIONS.splice(to>from?to-1:to,0,moved);
      payChecked=new Set(PAYLOAD_COLLECTIONS.map((c,i)=>checkedObjs.has(c)?i:-1).filter(i=>i>=0));
      if(selObj)paySelected=String(PAYLOAD_COLLECTIONS.indexOf(selObj));
      payDragIdx=null;
      savePayloadCollections();savePayChecked();renderPayloads();
    });
  });
  const collIndexes=paySelected==="__all"?PAYLOAD_COLLECTIONS.map((_,i)=>i):[Number(paySelected)];
  collIndexes.forEach(ci=>{
    const c=PAYLOAD_COLLECTIONS[ci];
    if(!c)return;
    c.sections.forEach((s,si)=>{
      const entries=s.payloads.map((text,pi)=>({text,ci,si,pi})).filter(e=>!q||e.text.toLowerCase().includes(q));
      if(q&&!entries.length)return;
      payFiltered.push(...entries);
      const key=secKey(ci,si);
      const open=!payCollapsed.has(key)||!!q;
      const secCheckedCount=s.payloads.filter(t=>payCheckedItems.has(payItemKey(ci,si,t))).length;
      html+="<tr class='cat-row pay-sec-row"+(open?"":" closed")+"' data-sec-toggle='"+key+"'><td colspan='3'><input type='checkbox' class='pay-sec-check' data-seccheck='"+key+"' title='Select all items in this section'"+(secCheckedCount>0&&secCheckedCount===s.payloads.length?" checked":"")+"> <span class='chev'>▾</span>"+esc(s.title||c.category)+"<span class='count'>"+s.payloads.length+"</span>"+
        "<span class='sec-actions'>"+
        "<button class='icon-btn' data-sec-copy='"+key+"' title='Copy all payloads in this section'><svg class='ico-svg' viewBox='0 0 24 24' aria-hidden='true'><rect x='9' y='9' width='12' height='12' rx='2'/><path d='M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1'/></svg></button>"+
        "<button class='icon-btn' data-sec-add='"+key+"' title='Add payload to this section'><svg class='ico-svg' viewBox='0 0 24 24' aria-hidden='true'><line x1='12' y1='5' x2='12' y2='19'/><line x1='5' y1='12' x2='19' y2='12'/></svg></button>"+
        "<button class='icon-btn' data-sec-edit='"+key+"' title='Edit section name'><svg class='ico-svg' viewBox='0 0 24 24' aria-hidden='true'><path d='M12 20h9'/><path d='M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z'/></svg></button>"+
        "<button class='icon-btn' data-sec-del='"+key+"' title='Delete section'><svg class='ico-svg' viewBox='0 0 24 24' aria-hidden='true'><polyline points='3 6 5 6 21 6'/><path d='M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2'/></svg></button>"+
        "</span></td></tr>";
      if(open){
        entries.forEach(e=>{
          if(rendered>=PAY_RENDER_CAP)return;
          html+="<tr class='pay-row'><td style='width:34px'><input type='checkbox' class='pay-item-check' data-payitemidx='"+payFiltered.indexOf(e)+"'"+(payCheckedItems.has(payItemKey(e.ci,e.si,e.text))?" checked":"")+"></td><td>"+esc(e.text)+"</td><td style='width:52px;text-align:right'><button class='icon-btn' data-paycopy='"+payFiltered.indexOf(e)+"' title='Copy payload'><svg class='ico-svg' viewBox='0 0 24 24' aria-hidden='true'><rect x='9' y='9' width='12' height='12' rx='2'/><path d='M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1'/></svg></button></td></tr>";
          rendered++;
        });
      }
    });
  });
  $("#payStats").textContent="Showing "+rendered+" of "+payFiltered.length+" payloads"+(payFiltered.length>PAY_RENDER_CAP?" (render capped — copy-all/download still includes every match)":"");
  $("#payBody").innerHTML=html;
  $("#payEmpty").style.display=payFiltered.length?"none":"block";
  document.querySelectorAll("[data-paycopy]").forEach(b=>b.addEventListener("click",async()=>{
    const orig=b.innerHTML;
    if(await copyText(payFiltered[Number(b.dataset.paycopy)].text)){b.innerHTML="✓";setTimeout(()=>b.innerHTML=orig,1200);}
  }));
  document.querySelectorAll("[data-payitemidx]").forEach(cb=>cb.addEventListener("change",()=>{
    const e=payFiltered[Number(cb.dataset.payitemidx)];
    if(!e)return;
    const k=payItemKey(e.ci,e.si,e.text);
    cb.checked?payCheckedItems.add(k):payCheckedItems.delete(k);
  }));
  document.querySelectorAll("[data-seccheck]").forEach(cb=>{
    const t=parseSecKey(cb.dataset.seccheck),s=getSection(t.ci,t.si);
    if(s){
      const cnt=s.payloads.filter(x=>payCheckedItems.has(payItemKey(t.ci,t.si,x))).length;
      cb.checked=cnt>0&&cnt===s.payloads.length;
      cb.indeterminate=cnt>0&&cnt<s.payloads.length;
    }
    cb.addEventListener("change",()=>{
      const s2=getSection(t.ci,t.si);
      if(!s2)return;
      s2.payloads.forEach(x=>{
        const k=payItemKey(t.ci,t.si,x);
        cb.checked?payCheckedItems.add(k):payCheckedItems.delete(k);
      });
      renderPayloads();
    });
  });
  document.querySelectorAll("[data-sec-copy]").forEach(b=>b.addEventListener("click",async()=>{
    const t=parseSecKey(b.dataset.secCopy),s=getSection(t.ci,t.si);
    if(!s||!s.payloads.length)return;
    const orig=b.innerHTML;
    if(await copyText(s.payloads.join("\n"))){b.innerHTML="✓";setTimeout(()=>b.innerHTML=orig,1200);}
  }));
  document.querySelectorAll("[data-sec-add]").forEach(b=>b.addEventListener("click",()=>openPayForm("payload-add",parseSecKey(b.dataset.secAdd))));
  document.querySelectorAll("[data-sec-edit]").forEach(b=>b.addEventListener("click",()=>openPayForm("section-edit",parseSecKey(b.dataset.secEdit))));
  document.querySelectorAll("[data-sec-del]").forEach(b=>b.addEventListener("click",()=>{const t=parseSecKey(b.dataset.secDel);deletePaySection(t.ci,t.si);}));
  document.querySelectorAll("[data-sec-toggle]").forEach(r=>r.addEventListener("click",e=>{
    if(e.target.closest("[data-sec-copy],[data-sec-add],[data-sec-edit],[data-sec-del],[data-seccheck]"))return;
    const k=r.dataset.secToggle;
    payCollapsed.has(k)?payCollapsed.delete(k):payCollapsed.add(k);
    renderPayloads();
  }));
}
$("#paySearch").addEventListener("input",renderPayloads);
$("#payCopyAll").addEventListener("click",async()=>{
  const btn=$("#payCopyAll");
  if(await copyText(payFiltered.map(e=>e.text).join("\n"))){btn.textContent="Copied ✓";setTimeout(()=>btn.textContent="Copy all visible",1500);}
});
async function importPayloadFiles(fileList){
  for(const file of fileList){
    if(!/\.txt$/i.test(file.name))continue;
    const lines=[...new Set((await file.text()).replace(/\r\n/g,"\n").split("\n").filter(l=>l.trim()!==""))];
    if(lines.length){PAYLOAD_COLLECTIONS.push({name:file.webkitRelativePath||file.name,category:"Imported",sections:[{title:null,payloads:lines}]});payChecked.add(PAYLOAD_COLLECTIONS.length-1);}
  }
  savePayloadCollections();
  paySelected="__all";renderPayloads();
}
$("#payImportFiles").addEventListener("change",async e=>{await importPayloadFiles(e.target.files);e.target.value="";});
$("#payImportDir").addEventListener("change",async e=>{await importPayloadFiles(e.target.files);e.target.value="";});
/* Auto-sync: poll the source .txt files (requires serving over http:// — browsers block file:// reads) */
const PAYLOAD_SOURCE_FILES=[
  {file:"XSS payloads.txt",cat:"XSS"},
  {file:"SSTI payloads.txt",cat:"SSTI"},
  {file:"LDAP payloads.txt",cat:"LDAP"},
  {file:"Format string injection.txt",cat:"Format String"},
  {file:"command injection.txt",cat:"Command Injection"},
  {file:"SQLI_payloads_merged.txt",cat:"SQLi"}
];
let paySyncInFlight=false,payDirHandle=null;
function setPaySyncStatus(msg){const el=$("#paySyncStatus");if(el)el.textContent="Auto-sync: "+msg;}
function parsePayloadText(text,filename){
  const sections=[{title:null,payloads:[]}],seen=new Set();
  let cur=sections[0],stopped=false;
  text.replace(/\r\n/g,"\n").replace(/\r/g,"\n").split("\n").forEach(line=>{
    if(stopped)return;
    if(filename==="SQLI_payloads_merged.txt"){
      if(line.startsWith("# ===== Raw request")){stopped=true;return;}
      if(line.startsWith("#"))return;
    }
    if(line.trim()==="")return;
    const hm=line.match(/^([A-Za-z][A-Za-z ]*)-\s*$/);
    if(hm){cur={title:hm[1].trim(),payloads:[]};sections.push(cur);return;}
    if(!seen.has(line)){seen.add(line);cur.payloads.push(line);}
  });
  const kept=sections.filter(s=>s.payloads.length||s.title!==null);
  return kept.length?kept:[{title:null,payloads:[]}];
}
function mergePaySourceSections(def,sections){
  let changed=false;
  let target=PAYLOAD_COLLECTIONS.find(c=>c.name===def.file);
  if(!target){
    PAYLOAD_COLLECTIONS.push({name:def.file,category:def.cat,sections});
    payChecked.add(PAYLOAD_COLLECTIONS.length-1);savePayChecked();
    return true;
  }
  sections.forEach(ss=>{
    const existing=target.sections.find(s=>(s.title||null)===(ss.title||null));
    if(existing){
      if(JSON.stringify(existing.payloads)!==JSON.stringify(ss.payloads)){existing.payloads=[...ss.payloads];changed=true;}
    }else{
      target.sections.push({title:ss.title,payloads:[...ss.payloads]});
      changed=true;
    }
  });
  return changed;
}
function idbOpenHandles(){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open("toolbox-fs",1);
    req.onupgradeneeded=()=>req.result.createObjectStore("handles");
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
  });
}
async function idbSetHandle(handle){
  const db=await idbOpenHandles();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction("handles","readwrite");
    tx.objectStore("handles").put(handle,"payloadsDir");
    tx.oncomplete=()=>resolve();
    tx.onerror=()=>reject(tx.error);
  });
}
async function idbGetHandle(){
  const db=await idbOpenHandles();
  return new Promise((resolve,reject)=>{
    const req=db.transaction("handles","readonly").objectStore("handles").get("payloadsDir");
    req.onsuccess=()=>resolve(req.result||null);
    req.onerror=()=>reject(req.error);
  });
}
async function ensureDirPermission(dir,request){
  try{
    if(await dir.queryPermission({mode:"read"})==="granted")return true;
    if(request&&await dir.requestPermission({mode:"read"})==="granted")return true;
  }catch(e){}
  return false;
}
async function linkPayloadFolder(){
  if(!window.showDirectoryPicker){setPaySyncStatus("folder linking is not supported in this browser");return;}
  try{
    if(payDirHandle&&await ensureDirPermission(payDirHandle,true)){syncPayloadFilesFromDisk(true);return;}
    const dir=await window.showDirectoryPicker({id:"toolbox-payloads",mode:"read"});
    payDirHandle=dir;
    try{await idbSetHandle(dir);}catch(e){}
    syncPayloadFilesFromDisk(true);
  }catch(e){
    if(e.name!=="AbortError")setPaySyncStatus("link failed — "+(e.message||e));
  }
}
$("#payLinkFolderBtn").addEventListener("click",linkPayloadFolder);
async function initLinkedPayloadFolder(){
  if(!window.showDirectoryPicker){
    const btn=$("#payLinkFolderBtn");
    if(btn)btn.style.display="none";
    return;
  }
  try{
    const h=await idbGetHandle();
    if(!h)return;
    payDirHandle=h;
    if(await ensureDirPermission(h,false))syncPayloadFilesFromDisk();
    else setPaySyncStatus("folder linked — click Link Payloads folder to reconnect");
  }catch(e){}
}
async function syncPayloadFilesFromDisk(requestPermission=false){
  if(paySyncInFlight)return;
  paySyncInFlight=true;
  try{
    let ok=0,changed=false;
    if(payDirHandle){
      const granted=await ensureDirPermission(payDirHandle,requestPermission);
      if(granted){
        for(const def of PAYLOAD_SOURCE_FILES){
          try{
            const fh=await payDirHandle.getFileHandle(def.file);
            const text=await (await fh.getFile()).text();
            ok++;
            if(mergePaySourceSections(def,parsePayloadText(text,def.file)))changed=true;
          }catch(e){}
        }
        if(ok){
          if(changed){savePayloadCollections();renderPayloads();}
          setPaySyncStatus("on (linked folder) — last checked "+new Date().toLocaleTimeString()+(changed?" (updated)":""));
          return;
        }
      }else if(location.protocol==="file:"){
        setPaySyncStatus("folder linked — click Link Payloads folder to reconnect");
        return;
      }
    }
    if(location.protocol==="file:"){
      setPaySyncStatus("unavailable on file:// — link the Payloads folder or serve via http://localhost:8000/Tool%20Box/");
      return;
    }
    for(const def of PAYLOAD_SOURCE_FILES){
      let res;
      try{res=await fetch("../Payloads/"+encodeURIComponent(def.file)+"?t="+Date.now(),{cache:"no-store"});}catch(e){continue;}
      if(!res.ok)continue;
      ok++;
      if(mergePaySourceSections(def,parsePayloadText(await res.text(),def.file)))changed=true;
    }
    if(ok){
      if(changed){savePayloadCollections();renderPayloads();}
      setPaySyncStatus("on — last checked "+new Date().toLocaleTimeString()+(changed?" (updated)":""));
    }else{
      setPaySyncStatus("unavailable — source files not reachable (serve the Test folder over http://)");
    }
  }finally{
    paySyncInFlight=false;
  }
}
renderPayloads();
syncPayloadFilesFromDisk();
initLinkedPayloadFolder();
setInterval(()=>{if(!document.hidden)syncPayloadFilesFromDisk();},5000);
