"use strict";
/* ============ navigation ============ */
function activateTool(btn){
  document.querySelectorAll("#toolNav .nav-btn").forEach(b=>b.classList.remove("active"));
  btn.classList.add("active");
  if(btn.id!=="settingsBtn")$("#settingsBtn").classList.remove("active");
  document.querySelectorAll(".tool-page").forEach(p=>p.classList.remove("active"));
  const t=btn.dataset.tool;
  if(t==="soon"){
    $("#soonTitle").textContent=btn.dataset.title;
    $("#soonDesc").textContent=btn.dataset.desc;
    $("#tool-soon").classList.add("active");
  }else{
    $("#tool-"+t).classList.add("active");
  }
  try{
    localStorage.setItem("tool-current-page",JSON.stringify(
      t==="soon"?{id:"soon",title:btn.dataset.title}:{id:t}));
  }catch(e){}
  if(window.innerWidth<680)document.body.classList.add("collapsed");
}
document.querySelectorAll("#toolNav .nav-btn").forEach(btn=>{
  btn.addEventListener("click",()=>activateTool(btn));
});
$("#settingsBtn").addEventListener("click",()=>activateTool($("#settingsBtn")));
let collapseTouched=false;
function applyStoredCollapsed(){
  if(collapseTouched)return;
  try{
    if(window.innerWidth<680){document.body.classList.add("collapsed");document.documentElement.dataset.collapsed="1";}
    else if(localStorage.getItem("tool-collapsed")==="1"){document.body.classList.add("collapsed");document.documentElement.dataset.collapsed="1";}
    else if(localStorage.getItem("tool-collapsed")==="0"){document.body.classList.remove("collapsed");delete document.documentElement.dataset.collapsed;}
  }catch(e){}
}
$("#logoBtn").addEventListener("click",()=>{
  collapseTouched=true;
  document.body.classList.toggle("collapsed");
  if(document.body.classList.contains("collapsed"))document.documentElement.dataset.collapsed="1";
  else delete document.documentElement.dataset.collapsed;
  try{localStorage.setItem("tool-collapsed",document.body.classList.contains("collapsed")?"1":"0");}catch(e){}
});
applyStoredCollapsed();
window.addEventListener("toolbox-settings-loaded",applyStoredCollapsed);
/* Save settings: force every current setting into IndexedDB (survives close/reopen).
   Wired here (separate script) so a theme-init error can never kill the button,
   and each step is guarded so one failure still lets the rest save. */
$("#settingsSaveBtn").addEventListener("click",async()=>{
  const btn=$("#settingsSaveBtn");
  const old=btn.textContent;
  btn.textContent="Saving…";
  let err="";
  const step=fn=>{try{fn();}catch(e){err=err||e.message;}};
  step(()=>{
    const sel=document.querySelector(".mode-btn.sel");
    const mode=sel?sel.dataset.setMode:(localStorage.getItem("tool-mode")||"dark");
    if(typeof applyMode==="function")applyMode(mode);
  });
  step(()=>{if(typeof applyCustomAccent==="function")applyCustomAccent(Number($("#accentHue").value),Number($("#accentSat").value),Number($("#accentLight").value));});
  step(()=>{if(typeof applyFontFamily==="function")applyFontFamily($("#fontFamilySel").value);});
  step(()=>{if(typeof applyFontColor==="function")applyFontColor(Number($("#fontHue").value),Number($("#fontSat").value),Number($("#fontLight").value));});
  step(()=>{if(typeof applyGlassTint==="function")applyGlassTint(Number($("#wallGlass").value),Number($("#wallGlassLight").value));});
  step(()=>{if(typeof applyGlassAlpha==="function")applyGlassAlpha(Number($("#wallGlassAlpha").value));});
  step(()=>{
    localStorage.setItem("tool-wallpaper-blur",$("#wallBlur").value);
    localStorage.setItem("tool-wallpaper-grain",$("#wallGrain").value);
    localStorage.setItem("tool-current-page",JSON.stringify({id:"settings"}));
  });
  step(()=>{if(typeof applyWallpaperSliders==="function")applyWallpaperSliders();});
  let n=0;
  try{
    if(window.__toolboxSettingsFlush)n=await window.__toolboxSettingsFlush();
    else err=err||"save helper unavailable";
  }catch(e){err=err||e.message;}
  btn.textContent=err?("Save failed: "+err):("Saved ✓ ("+n+" settings)");
  setTimeout(()=>{btn.textContent=old;},4000);
});
/* Restore the tool you were on before refreshing */
function restoreCurrentPage(){
  try{
    const savedPage=JSON.parse(localStorage.getItem("tool-current-page")||"null");
    if(savedPage&&savedPage.id){
      let btn=null;
      if(savedPage.id==="soon"){
        btn=[...document.querySelectorAll("#toolNav .nav-btn")].find(b=>b.dataset.tool==="soon"&&b.dataset.title===savedPage.title);
      }else{
        btn=document.querySelector('#sidebar [data-tool="'+savedPage.id+'"]');
      }
      if(btn)activateTool(btn);
    }
  }catch(e){}
}
restoreCurrentPage();
window.addEventListener("toolbox-settings-loaded",restoreCurrentPage);
