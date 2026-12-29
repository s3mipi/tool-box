"use strict";
/* ============ Resources tool ============ */
const RESOURCE_SEED=[
 {cat:"Web Security Learning",items:[
   {name:"PortSwigger Web Security Academy",url:"https://portswigger.net/web-security"},
   {name:"OWASP Web Security Testing Guide",url:"https://owasp.org/www-project-web-security-testing-guide/"},
   {name:"OWASP Cheat Sheet Series",url:"https://cheatsheetseries.owasp.org/"},
   {name:"HackTricks Book",url:"https://book.hacktricks.xyz/"}]},
 {cat:"Payload Collections",items:[
   {name:"PayloadsAllTheThings",url:"https://github.com/swisskyrepo/PayloadsAllTheThings"},
   {name:"SecLists (GitHub)",url:"https://github.com/danielmiessler/SecLists"},
   {name:"XSS Payload List — PayloadBox",url:"https://github.com/payloadbox/xss-payload-list"}]},
 {cat:"Tool Documentation",items:[
   {name:"Burp Suite Documentation",url:"https://portswigger.net/burp/documentation"},
   {name:"OWASP ZAP Documentation",url:"https://www.zaproxy.org/docs/"},
   {name:"CyberChef",url:"https://gchq.github.io/CyberChef/"}]},
 {cat:"Reference",items:[
   {name:"OWASP Top 10 (2021)",url:"https://owasp.org/Top10/2021/"},
   {name:"CWE Database (MITRE)",url:"https://cwe.mitre.org/"},
   {name:"CVSS Calculator (FIRST)",url:"https://www.first.org/cvss/calculator/3.1"}]}
];
function loadResources(){
  try{
    const saved=JSON.parse(localStorage.getItem("tool-resources-v1")||"null");
    if(Array.isArray(saved)&&saved.every(c=>c&&typeof c.cat==="string"&&Array.isArray(c.items)))return saved;
  }catch(e){}
  return JSON.parse(JSON.stringify(RESOURCE_SEED));
}
let RESOURCES=loadResources();
function saveResources(){localStorage.setItem("tool-resources-v1",JSON.stringify(RESOURCES));}
let favs=new Set(JSON.parse(localStorage.getItem("tool-favs-v1")||"[]"));
let expanded=new Set(RESOURCES.map(c=>c.cat));
const resKey=i=>i.url;

function saveFavs(){localStorage.setItem("tool-favs-v1",JSON.stringify([...favs]));}
function resHref(u){
  if(/^[a-zA-Z]:[\\/]/.test(u))return "file:///"+u.replace(/\\/g,"/");
  if(u.startsWith("\\\\"))return "file://"+u.replace(/\\/g,"/");
  if(u.startsWith("/"))return "file://"+u;
  return u;
}
function isLocalResPath(u){
  return /^[a-zA-Z]:[\\/]/.test(u)||u.startsWith("\\\\")||u.startsWith("/")||u.startsWith("./")||u.startsWith("../")||u.startsWith("~/")||u.includes("\\");
}
let resToastTimer=null;
function showResToast(msg){
  let t=$("#resToast");
  if(!t){t=document.createElement("div");t.id="resToast";document.body.appendChild(t);}
  t.textContent=msg;t.style.display="block";
  clearTimeout(resToastTimer);
  resToastTimer=setTimeout(()=>{t.style.display="none";},8000);
}
function resRow(item){
  const on=favs.has(resKey(item)),local=isLocalResPath(item.url);
  return "<tr><td><button class='fav-btn"+(on?" on":"")+"' data-fav='"+escAttr(item.url)+"' title='"+(on?"Remove from favorites":"Mark as favorite")+"'>"+(on?"★":"☆")+"</button><span class='field-name'>"+esc(item.name)+"</span></td>"+
    "<td class='res-link'><a href='"+escAttr(resHref(item.url))+"' target='_blank' rel='noopener'"+(local?" data-localpath='"+escAttr(item.url)+"' title='Copy path — paste in File Explorer'":"")+">"+esc(item.url)+"</a><span class='res-actions'><button class='copy-btn' data-copy='"+escAttr(item.url)+"'>Copy</button><button class='copy-btn' data-edit='"+escAttr(item.url)+"'>Edit</button><button class='copy-btn' data-del='"+escAttr(item.url)+"'>Delete</button></span></td></tr>";
}
function renderResources(){
  const catFilter=$("#resSearch").value;
  const q=$("#resFilter").value.trim().toLowerCase();
  let html="",any=false;
  const match=i=>!q||i.name.toLowerCase().includes(q)||i.url.toLowerCase().includes(q);
  const allItems=RESOURCES.flatMap(c=>c.items);
  const favItems=allItems.filter(i=>favs.has(resKey(i))&&match(i)&&(!catFilter||RESOURCES.some(c=>c.cat===catFilter&&c.items.includes(i))));
  const block=(title,items,forceOpen)=>{
    if(!items.length)return;
    any=true;
    const open=forceOpen||expanded.has(title)||!!q;
    html+="<tr class='cat-row"+(open?"":" closed")+"' data-cat='"+escAttr(title)+"'><td colspan='2'><span class='chev'>▾</span>"+esc(title)+"<span class='count'>"+items.length+"</span></td></tr>";
    if(open)items.forEach(i=>{html+=resRow(i);});
  };
  if(favItems.length)block("★ Favorites",favItems,true);
  RESOURCES.forEach(c=>{
    if(catFilter&&c.cat!==catFilter)return;
    block(c.cat,c.items.filter(match),false);
  });
  $("#resBody").innerHTML=html;
  $("#resEmpty").style.display=any?"none":"block";
  document.querySelectorAll("[data-fav]").forEach(b=>b.addEventListener("click",()=>{
    const u=b.dataset.fav;
    favs.has(u)?favs.delete(u):favs.add(u);
    saveFavs();renderResources();
  }));
  document.querySelectorAll("[data-copy]").forEach(b=>b.addEventListener("click",async()=>{
    try{await navigator.clipboard.writeText(b.dataset.copy);b.textContent="Copied ✓";setTimeout(()=>b.textContent="Copy",1200);}catch(e){}
  }));
  document.querySelectorAll("[data-edit]").forEach(b=>b.addEventListener("click",()=>{
    const found=findResource(b.dataset.edit);
    if(found)openResForm(found.cat,found.item);
  }));
  document.querySelectorAll("[data-del]").forEach(b=>b.addEventListener("click",()=>{
    const found=findResource(b.dataset.del);
    if(!found)return;
    if(!confirm('Delete "'+found.item.name+'"?\n'+found.item.url))return;
    removeResource(found);
    renderResources();
  }));
  document.querySelectorAll("[data-localpath]").forEach(a=>a.addEventListener("click",async e=>{
    e.preventDefault();
    const p=a.dataset.localpath;
    if(await copyText(p))showResToast("Path copied.\nSwitch to File Explorer → press Ctrl+L there → paste → Enter:\n"+p);
    else showResToast("Copy failed.\nSwitch to File Explorer → press Ctrl+L there → paste this path:\n"+p);
  }));
  document.querySelectorAll(".cat-row").forEach(r=>r.addEventListener("click",()=>{
    const c=r.dataset.cat;
    if(c==="★ Favorites")return;
    expanded.has(c)?expanded.delete(c):expanded.add(c);
    renderResources();
  }));
}
function populateCatFilter(){
  const sel=$("#resSearch"),cur=sel.value;
  sel.length=1;
  RESOURCES.forEach(c=>{const o=document.createElement("option");o.value=c.cat;o.textContent=c.cat;sel.appendChild(o);});
  sel.value=RESOURCES.some(c=>c.cat===cur)?cur:"";
}
function findResource(url){
  for(const c of RESOURCES){const item=c.items.find(i=>i.url===url);if(item)return{cat:c.cat,item};}
  return null;
}
function removeResource(found){
  const catObj=RESOURCES.find(c=>c.cat===found.cat);
  if(catObj){
    const idx=catObj.items.indexOf(found.item);
    if(idx>=0)catObj.items.splice(idx,1);
    if(!catObj.items.length){RESOURCES=RESOURCES.filter(c=>c!==catObj);expanded.delete(found.cat);}
  }
  favs.delete(found.item.url);saveFavs();saveResources();
}
let editingUrl=null;
function fillCatFormOptions(selected){
  const sel=$("#resCatSel");
  sel.innerHTML=RESOURCES.map(c=>'<option value="'+escAttr(c.cat)+'">'+esc(c.cat)+"</option>").join("")+'<option value="__new">+ New category…</option>';
  sel.value=selected&&RESOURCES.some(c=>c.cat===selected)?selected:(RESOURCES.length?RESOURCES[0].cat:"__new");
  $("#resCatNew").style.display=sel.value==="__new"?"block":"none";
}
function openResForm(cat,item){
  editingUrl=item?item.url:null;
  fillCatFormOptions(item?cat:null);
  $("#resCatNew").value="";
  $("#resName").value=item?item.name:"";
  $("#resUrl").value=item?item.url:"";
  $("#resSaveBtn").textContent=item?"Save Changes":"Add Resource";
  $("#resFormMsg").style.display="none";
  $("#resForm").style.display="block";
  $("#resName").focus();
}
function resFormError(msg){const m=$("#resFormMsg");m.textContent="⚠ "+msg;m.style.display="block";}
$("#resAddBtn").addEventListener("click",()=>openResForm(null,null));
$("#resCancelBtn").addEventListener("click",()=>{$("#resForm").style.display="none";editingUrl=null;});
$("#resCatSel").addEventListener("change",e=>{$("#resCatNew").style.display=e.target.value==="__new"?"block":"none";});
$("#resSaveBtn").addEventListener("click",()=>{
  const name=$("#resName").value.trim();
  let url=$("#resUrl").value.trim();
  if(!name)return resFormError("Resource name is required.");
  if(!url)return resFormError("Path is required.");
  const isLocalPath=/^[a-zA-Z]:[\\/]/.test(url)||url.startsWith("\\\\")||url.startsWith("/")||url.startsWith("./")||url.startsWith("../")||url.startsWith("~/")||url.includes("\\");
  if(!isLocalPath){
    if(!/^https?:\/\//i.test(url))url="https://"+url;
    try{new URL(url);}catch(e){return resFormError("That doesn't look like a valid URL or local path.");}
  }
  const catSel=$("#resCatSel").value;
  const catName=catSel==="__new"?$("#resCatNew").value.trim():catSel;
  if(!catName)return resFormError("Pick a category or type a new category name.");
  const dup=findResource(url);
  if(dup&&dup.item.url!==editingUrl)return resFormError('This path already exists as "'+dup.item.name+'" in '+dup.cat+".");
  if(editingUrl){
    const wasFav=favs.has(editingUrl);
    const old=findResource(editingUrl);
    if(old&&old.cat===catName){
      old.item.name=name;old.item.url=url;
      if(wasFav){favs.delete(editingUrl);favs.add(url);saveFavs();}
    }else{
      if(old)removeResource(old);
      let target=RESOURCES.find(c=>c.cat===catName);
      if(!target){target={cat:catName,items:[]};RESOURCES.push(target);}
      target.items.push({name,url});
      if(wasFav){favs.add(url);saveFavs();}
    }
  }else{
    let target=RESOURCES.find(c=>c.cat===catName);
    if(!target){target={cat:catName,items:[]};RESOURCES.push(target);}
    target.items.push({name,url});
  }
  saveResources();
  editingUrl=null;
  $("#resForm").style.display="none";
  expanded.add(catName);
  populateCatFilter();
  renderResources();
});
populateCatFilter();
$("#resSearch").addEventListener("change",renderResources);
$("#resFilter").addEventListener("input",renderResources);
$("#resExpandAll").addEventListener("click",()=>{RESOURCES.forEach(c=>expanded.add(c.cat));renderResources();});
$("#resCollapseAll").addEventListener("click",()=>{expanded.clear();renderResources();});
renderResources();
/* localStorage may have been empty at parse time (file:// restart) and only
   filled by the IndexedDB restore — reload once it lands so deletions and
   edits saved there are what you see, not the seed. */
window.addEventListener("toolbox-settings-loaded",()=>{
  RESOURCES=loadResources();
  try{favs=new Set(JSON.parse(localStorage.getItem("tool-favs-v1")||"[]"));}catch(e){favs=new Set();}
  expanded=new Set(RESOURCES.map(c=>c.cat));
  populateCatFilter();
  renderResources();
});
