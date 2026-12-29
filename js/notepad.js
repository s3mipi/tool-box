"use strict";
/* ============ Notepad (multi-tab scratchpad) ============ */
let npTabs=[],npActiveId=null,npTouched=false,npSaveTimer=null;
function npUid(){return "np"+Date.now().toString(36)+Math.random().toString(36).slice(2,7);}
function npLoadRaw(){
  try{
    const saved=JSON.parse(localStorage.getItem("tool-notepad-v1")||"null");
    if(saved&&Array.isArray(saved.tabs)&&saved.tabs.length){
      const tabs=saved.tabs.filter(t=>t&&typeof t.text==="string").map(t=>({
        id:String(t.id||npUid()),
        title:String(t.title||""),
        text:t.text
      }));
      if(tabs.length)return{tabs,activeId:tabs.some(t=>t.id===saved.activeId)?saved.activeId:tabs[0].id};
    }
  }catch(e){}
  return null;
}
function npSave(){
  try{localStorage.setItem("tool-notepad-v1",JSON.stringify({tabs:npTabs,activeId:npActiveId}));}catch(e){}
}
function npSaveSoon(){
  clearTimeout(npSaveTimer);
  npSaveTimer=setTimeout(npSave,400);
}
function npActive(){return npTabs.find(t=>t.id===npActiveId)||npTabs[0]||null;}
function npSyncFromEditor(){
  const t=npActive();
  if(t)t.text=$("#npEditor").value;
}
function npUpdateStats(){
  const v=$("#npEditor").value;
  $("#npStats").textContent=v.length+" chars · "+(v===""?0:v.split("\n").length)+" lines";
}
function npShowEditor(){
  const t=npActive();
  $("#npEditor").value=t?t.text:"";
  $("#npTitle").value=t?t.title:"";
  npUpdateStats();
}
function npRenderTabs(){
  $("#npTabs").innerHTML=npTabs.map(t=>
    "<button type='button' class='np-tab"+(t.id===npActiveId?" active":"")+"' data-np-tab='"+escAttr(t.id)+"'>"+
    "<span class='np-label'>"+esc(t.title||"Untitled")+"</span>"+
    "<span class='np-close' data-np-close='"+escAttr(t.id)+"' title='Close tab'>×</span></button>"
  ).join("");
  document.querySelectorAll("[data-np-tab]").forEach(b=>b.addEventListener("click",()=>{
    npSyncFromEditor();
    npActiveId=b.dataset.npTab;
    npSaveSoon();
    npShowEditor();
    npRenderTabs();
  }));
  document.querySelectorAll("[data-np-close]").forEach(b=>b.addEventListener("click",e=>{
    e.stopPropagation();
    npCloseTab(b.dataset.npClose);
  }));
}
function npNewTab(){
  npSyncFromEditor();
  let n=1;
  while(npTabs.some(t=>t.title==="Untitled "+n))n++;
  const tab={id:npUid(),title:"Untitled "+n,text:""};
  npTabs.push(tab);
  npActiveId=tab.id;
  npTouched=true;
  npSave();
  npShowEditor();
  npRenderTabs();
  $("#npEditor").focus();
}
function npCloseTab(id){
  const idx=npTabs.findIndex(t=>t.id===id);
  if(idx<0)return;
  const t=npTabs[idx];
  if(t.text&&!confirm('Close tab "'+(t.title||"Untitled")+'"? Its text will be lost.'))return;
  const wasActive=npActiveId===id;
  npTabs.splice(idx,1);
  npTouched=true;
  if(wasActive){
    if(npTabs.length)npActiveId=npTabs[Math.min(idx,npTabs.length-1)].id;
    else{
      const fresh={id:npUid(),title:"Untitled 1",text:""};
      npTabs.push(fresh);
      npActiveId=fresh.id;
    }
  }
  npSave();
  npShowEditor();
  npRenderTabs();
}
{
  const loaded=npLoadRaw();
  if(loaded){npTabs=loaded.tabs;npActiveId=loaded.activeId;}
  else{
    const tab={id:npUid(),title:"Untitled 1",text:""};
    npTabs=[tab];npActiveId=tab.id;
  }
}
npRenderTabs();
npShowEditor();
$("#npEditor").addEventListener("input",()=>{
  npTouched=true;
  npSyncFromEditor();
  npSaveSoon();
  npUpdateStats();
});
$("#npTitle").addEventListener("input",e=>{
  npTouched=true;
  const t=npActive();
  if(t){
    t.title=e.target.value;
    const label=document.querySelector("[data-np-tab='"+CSS.escape(t.id)+"'] .np-label");
    if(label)label.textContent=t.title||"Untitled";
  }
  npSaveSoon();
});
$("#npNewBtn").addEventListener("click",npNewTab);
$("#npDeleteBtn").addEventListener("click",()=>{if(npActiveId)npCloseTab(npActiveId);});
$("#npCopyBtn").addEventListener("click",async()=>{
  const btn=$("#npCopyBtn"),orig=btn.textContent;
  if(await copyText($("#npEditor").value)){btn.textContent="Copied ✓";setTimeout(()=>{btn.textContent=orig;},1500);}
});
$("#npDownloadBtn").addEventListener("click",()=>{
  const t=npActive();
  const name=((t&&t.title.trim())||"untitled").replace(/[\\/:*?"<>|]/g,"_")+".txt";
  const blob=new Blob([$("#npEditor").value],{type:"text/plain"});
  const a=document.createElement("a");
  a.href=URL.createObjectURL(blob);
  a.download=name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
});
window.addEventListener("beforeunload",()=>{npSyncFromEditor();npSave();});
/* localStorage may have been empty at parse time (file:// restart) and only
   filled by the IndexedDB restore — reload tabs once it lands, unless the
   user already started typing in this load. */
window.addEventListener("toolbox-settings-loaded",()=>{
  if(npTouched)return;
  const loaded=npLoadRaw();
  if(loaded){npTabs=loaded.tabs;npActiveId=loaded.activeId;}
  npShowEditor();
  npRenderTabs();
});
