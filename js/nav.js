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
$("#collapseBtn").addEventListener("click",()=>{
  document.body.classList.toggle("collapsed");
  $("#collapseBtn").firstChild.textContent=document.body.classList.contains("collapsed")?"⇥ ":"⇤ ";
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
