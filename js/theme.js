"use strict";
/* ============ theme / settings ============ */
function hslToHex(h,s,l){
  s/=100;l/=100;
  h=((h%360)+360)%360/360;
  const f=t=>{const k=(t+h*12)%12;const a=s*Math.min(l,1-l);const c=l-a*Math.max(-1,Math.min(k-3,Math.min(9-k,1)));return Math.round(255*c).toString(16).padStart(2,"0");};
  return "#"+f(0)+f(8)+f(4);
}
function applyCustomAccent(hue,sat,light,save=true){
  const isLight=document.documentElement.dataset.mode==="light";
  const satEl=$("#accentSat"),lightEl=$("#accentLight"),hueEl=$("#accentHue");
  if(sat===undefined)sat=satEl?Number(satEl.value):(parseInt(localStorage.getItem("tool-accent-sat")||"NaN",10)||(isLight?72:90));
  if(light===undefined)light=lightEl?Number(lightEl.value):(parseInt(localStorage.getItem("tool-accent-light")||"NaN",10)||(isLight?42:62));
  if(hueEl)hueEl.value=hue;
  if(satEl){satEl.value=sat;satEl.style.background="linear-gradient(to right,hsl("+hue+",0%,"+light+"%),hsl("+hue+",100%,"+light+"%))";}
  if(lightEl){lightEl.value=light;lightEl.style.background="linear-gradient(to right,hsl("+hue+","+sat+"%,0%),hsl("+hue+","+sat+"%,50%),hsl("+hue+","+sat+"%,100%))";}
  const effLight=isLight?Math.min(light,45):light;
  const accent=hslToHex(hue,sat,effLight);
  const hover=hslToHex(hue,sat,Math.min(effLight+10,isLight?60:92));
  const st=document.documentElement.style;
  st.setProperty("--accent",accent);
  st.setProperty("--accent-hover",hover);
  if(isLight)st.removeProperty("--soft");
  else st.setProperty("--soft",hslToHex(hue,sat,82));
  /* Neutral surfaces follow the accent hue as tinted greys, so boxes/buttons
     re-tint with the accent instead of staying violet-grey. */
  const ns=isLight?Math.max(6,Math.min(22,sat*.18)):Math.max(6,Math.min(20,sat*.16));
  if(isLight){
    st.setProperty("--bg",hslToHex(hue,ns,96));
    st.setProperty("--panel",hslToHex(hue,ns*.5,98));
    st.setProperty("--panel2",hslToHex(hue,ns,93));
    st.setProperty("--input",hslToHex(hue,ns*.4,99));
    st.setProperty("--hover",hslToHex(hue,ns,94));
  }else{
    st.setProperty("--bg",hslToHex(hue,ns,5));
    st.setProperty("--input",hslToHex(hue,ns,4));
    st.setProperty("--panel",hslToHex(hue,ns,8));
    st.setProperty("--panel2",hslToHex(hue,ns,10.5));
    st.setProperty("--hover",hslToHex(hue,ns,13));
  }
  const hexEl=$("#accentHex");
  if(hexEl)hexEl.textContent=accent.toUpperCase();
  if(save){
    localStorage.setItem("tool-accent-hue",String(hue));
    localStorage.setItem("tool-accent-sat",String(sat));
    localStorage.setItem("tool-accent-light",String(light));
  }
}
function applyAccent(name){
  document.documentElement.dataset.accent=name;
  try{localStorage.setItem("tool-accent",name);}catch(e){}
  document.querySelectorAll(".swatch").forEach(b=>b.classList.toggle("sel",b.dataset.setAccent===name));
}
const savedAccentName=localStorage.getItem("tool-accent")||"purple";
applyAccent(savedAccentName==="matrix"?"purple":savedAccentName);
let desiredMode="dark";
function applyMode(mode){
  desiredMode=mode;
  const effective=mode==="system"?(window.matchMedia("(prefers-color-scheme: light)").matches?"light":"dark"):mode;
  document.documentElement.dataset.mode=effective;
  try{
    const savedHue=parseInt(localStorage.getItem("tool-accent-hue")||"NaN",10);
    if(!isNaN(savedHue))applyCustomAccent(savedHue,undefined,undefined,false);
    const fh=parseInt(localStorage.getItem("tool-font-hue")||"NaN",10);
    if(!isNaN(fh)){
      const fsx=parseInt(localStorage.getItem("tool-font-sat")||"NaN",10);
      const flx=parseInt(localStorage.getItem("tool-font-light")||"NaN",10);
      applyFontColor(fh,isNaN(fsx)?undefined:fsx,isNaN(flx)?undefined:flx,false,true);
    }
  }catch(e){}
  try{localStorage.setItem("tool-mode",mode);}catch(e){}
  document.querySelectorAll(".mode-btn").forEach(b=>b.classList.toggle("sel",b.dataset.setMode===mode));
}
const systemScheme=window.matchMedia("(prefers-color-scheme: light)");
if(systemScheme.addEventListener)systemScheme.addEventListener("change",()=>{if(desiredMode==="system")applyMode("system");});
applyMode(localStorage.getItem("tool-mode")==="matrix"?"system":(localStorage.getItem("tool-mode")||"dark"));
try{
  if(isNaN(parseInt(localStorage.getItem("tool-accent-hue")||"NaN",10))){
    const presetHues={purple:262,blue:217,emerald:160,rose:343,amber:38};
    const ph=presetHues[document.documentElement.dataset.accent]??262;
    const slider0=$("#accentHue");
    if(slider0)slider0.value=ph;
    applyCustomAccent(ph,undefined,undefined,false);
  }
}catch(e){}
document.querySelectorAll(".mode-btn").forEach(b=>b.addEventListener("click",()=>applyMode(b.dataset.setMode)));
$("#accentHue").addEventListener("input",e=>applyCustomAccent(Number(e.target.value)));
$("#accentSat").addEventListener("input",e=>applyCustomAccent(Number($("#accentHue").value),Number(e.target.value)));
$("#accentLight").addEventListener("input",e=>applyCustomAccent(Number($("#accentHue").value),undefined,Number(e.target.value)));

/* ============ wallpaper ============ */
let wallpaperUrl=null;
function applyGlassTint(hue,light,save=true){
  const el=$("#wallGlass"),lightEl=$("#wallGlassLight");
  if(light===undefined){
    const stored=parseInt(localStorage.getItem("tool-glass-light")||"NaN",10);
    light=!isNaN(stored)?stored:(lightEl?Number(lightEl.value):55);
  }
  if(el)el.value=hue;
  if(lightEl){lightEl.value=light;lightEl.style.background="linear-gradient(to right,hsl("+hue+",75%,0%),hsl("+hue+",75%,50%),hsl("+hue+",75%,100%))";}
  const tint=hslToHex(hue,75,light);
  document.documentElement.style.setProperty("--glass-tint",tint);
  const prev=$("#wallGlassPreview");
  if(prev)prev.style.background=tint;
  const hexEl=$("#wallGlassHex");
  if(hexEl)hexEl.textContent=tint.toUpperCase();
  if(save){
    localStorage.setItem("tool-glass-hue",String(hue));
    localStorage.setItem("tool-glass-light",String(light));
  }
}
function applyGlassAlpha(transparency,save=true){
  const el=$("#wallGlassAlpha");
  if(el)el.value=transparency;
  document.documentElement.style.setProperty("--glass-alpha",(100-transparency)+"%");
  if(save)localStorage.setItem("tool-glass-transparency",String(transparency));
}
function applyWallpaperSliders(){
  const blur=Number(localStorage.getItem("tool-wallpaper-blur")??12);
  const grain=Number(localStorage.getItem("tool-wallpaper-grain")??15);
  const bEl=$("#wallBlur"),gEl=$("#wallGrain");
  if(bEl)bEl.value=blur;
  if(gEl)gEl.value=grain;
  document.documentElement.style.setProperty("--box-blur",blur+"px");
  document.documentElement.style.setProperty("--grain-opacity",String((grain/100)*.35));
}
function setWallpaper(url,label){
  const layer=$("#wallpaperLayer");
  if(wallpaperUrl&&wallpaperUrl.startsWith("blob:"))URL.revokeObjectURL(wallpaperUrl);
  wallpaperUrl=url;
  if(layer)layer.style.backgroundImage=url?'url("'+url+'")':"none";
  document.documentElement.classList.toggle("has-wallpaper",!!url);
  const st=$("#wallStatus");
  if(st)st.textContent=url?"Wallpaper: "+(label||"custom image"):"No wallpaper selected.";
  const rm=$("#wallRemoveBtn");
  if(rm)rm.disabled=!url;
}
function wallIdbOpen(){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open("toolbox-wallpaper",1);
    req.onupgradeneeded=()=>req.result.createObjectStore("files");
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
  });
}
async function wallIdbPut(value){
  const db=await wallIdbOpen();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction("files","readwrite");
    tx.objectStore("files").put(value,"wallpaper");
    tx.oncomplete=()=>resolve();
    tx.onerror=()=>reject(tx.error);
  });
}
async function wallIdbGet(){
  const db=await wallIdbOpen();
  return new Promise((resolve,reject)=>{
    const req=db.transaction("files","readonly").objectStore("files").get("wallpaper");
    req.onsuccess=()=>resolve(req.result||null);
    req.onerror=()=>reject(req.error);
  });
}
async function wallIdbDelete(){
  const db=await wallIdbOpen();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction("files","readwrite");
    tx.objectStore("files").delete("wallpaper");
    tx.oncomplete=()=>resolve();
    tx.onerror=()=>reject(tx.error);
  });
}
$("#wallFile").addEventListener("change",async e=>{
  const file=e.target.files[0];
  e.target.value="";
  if(!file)return;
  if(!file.type.startsWith("image/")){$("#wallStatus").textContent="That file is not an image.";return;}
  try{await wallIdbPut({blob:file,name:file.name});}catch(err){}
  setWallpaper(URL.createObjectURL(file),file.name);
});
$("#wallRemoveBtn").addEventListener("click",async()=>{
  try{await wallIdbDelete();}catch(e){}
  setWallpaper(null);
});
$("#wallBlur").addEventListener("input",e=>{
  localStorage.setItem("tool-wallpaper-blur",e.target.value);
  applyWallpaperSliders();
});
$("#wallGrain").addEventListener("input",e=>{
  localStorage.setItem("tool-wallpaper-grain",e.target.value);
  applyWallpaperSliders();
});
$("#wallGlass").addEventListener("input",e=>applyGlassTint(Number(e.target.value)));
$("#wallGlassAlpha").addEventListener("input",e=>applyGlassAlpha(Number(e.target.value)));
$("#wallGlassLight").addEventListener("input",e=>applyGlassTint(Number($("#wallGlass").value),Number(e.target.value)));
$("#wallGlassCustomBtn").addEventListener("click",()=>{$("#glassPopup").classList.add("open");});
$("#wallGlassDone").addEventListener("click",()=>{$("#glassPopup").classList.remove("open");});
$("#glassPopup").addEventListener("click",e=>{if(e.target.id==="glassPopup")e.currentTarget.classList.remove("open");});
document.addEventListener("keydown",e=>{if(e.key==="Escape")$("#glassPopup").classList.remove("open");});
applyWallpaperSliders();
applyGlassTint(parseInt(localStorage.getItem("tool-glass-hue")||"NaN",10)||Number($("#accentHue")?$("#accentHue").value:262),undefined,undefined,false);
const savedGlassTransparency=parseInt(localStorage.getItem("tool-glass-transparency")||"NaN",10);
applyGlassAlpha(isNaN(savedGlassTransparency)?32:savedGlassTransparency,false);
/* ============ font settings ============ */
function applyFontFamily(value){
  const st=document.documentElement.style;
  if(value){st.setProperty("--font-family",value);localStorage.setItem("tool-font-family",value);}
  else{st.removeProperty("--font-family");localStorage.removeItem("tool-font-family");}
  const sel=$("#fontFamilySel");
  if(sel){
    const prevCustom=sel.querySelector('option[data-custom="1"]');
    if(prevCustom&&prevCustom.value!==value)prevCustom.remove();
    if(value&&![...sel.options].some(o=>o.value===value)){
      const opt=document.createElement("option");
      opt.value=value;opt.dataset.custom="1";opt.textContent=value+" (custom)";
      const customOpt=sel.querySelector('option[value="__custom"]');
      if(customOpt)sel.insertBefore(opt,customOpt);else sel.appendChild(opt);
    }
    sel.value=value||"";
  }
}
function applyFontColor(hue,sat,light,save=true,apply=true){
  const isLight=document.documentElement.dataset.mode==="light";
  const hueEl=$("#fontHue"),satEl=$("#fontSat"),lightEl=$("#fontLight");
  if(sat===undefined)sat=satEl?Number(satEl.value):85;
  if(light===undefined)light=lightEl?Number(lightEl.value):62;
  if(hueEl)hueEl.value=hue;
  if(satEl){satEl.value=sat;satEl.style.background="linear-gradient(to right,hsl("+hue+",0%,"+light+"%),hsl("+hue+",100%,"+light+"%))";}
  if(lightEl){lightEl.value=light;lightEl.style.background="linear-gradient(to right,hsl("+hue+","+sat+"%,0%),hsl("+hue+","+sat+"%,50%),hsl("+hue+","+sat+"%,100%))";}
  const effLight=isLight?Math.min(100-light,45):Math.max(light,55);
  const color=hslToHex(hue,sat,effLight);
  const dot=$("#fontPreviewDot");
  if(dot)dot.style.background=color;
  const hexEl=$("#fontHex");
  if(hexEl)hexEl.textContent=color.toUpperCase();
  if(!apply)return;
  const st=document.documentElement.style;
  st.setProperty("--text",color);
  st.setProperty("--muted",hslToHex(hue,sat,Math.min(effLight+18,isLight?58:92)));
  st.setProperty("--navtext",hslToHex(hue,sat,Math.min(effLight+10,isLight?55:90)));
  if(save){
    localStorage.setItem("tool-font-hue",String(hue));
    localStorage.setItem("tool-font-sat",String(sat));
    localStorage.setItem("tool-font-light",String(light));
  }
}
$("#fontFamilySel").addEventListener("change",e=>{
  if(e.target.value==="__custom"){
    const name=prompt("Font family name installed on your system (e.g. Comic Sans MS):","");
    if(name&&name.trim())applyFontFamily(name.trim());
    else e.target.value=localStorage.getItem("tool-font-family")||"";
    return;
  }
  applyFontFamily(e.target.value);
});
$("#fontHue").addEventListener("input",e=>applyFontColor(Number(e.target.value)));
$("#fontSat").addEventListener("input",e=>applyFontColor(Number($("#fontHue").value),Number(e.target.value)));
$("#fontLight").addEventListener("input",e=>applyFontColor(Number($("#fontHue").value),undefined,Number(e.target.value)));
$("#fontCustomBtn").addEventListener("click",()=>{$("#fontPopup").classList.add("open");});
$("#fontDone").addEventListener("click",()=>{$("#fontPopup").classList.remove("open");});
$("#fontPopup").addEventListener("click",e=>{if(e.target.id==="fontPopup")e.currentTarget.classList.remove("open");});
document.addEventListener("keydown",e=>{if(e.key==="Escape")$("#fontPopup").classList.remove("open");});
const savedFontFamily=localStorage.getItem("tool-font-family");
if(savedFontFamily)applyFontFamily(savedFontFamily);
try{
  const fh=parseInt(localStorage.getItem("tool-font-hue")||"NaN",10);
  const fs=parseInt(localStorage.getItem("tool-font-sat")||"NaN",10);
  const fl=parseInt(localStorage.getItem("tool-font-light")||"NaN",10);
  if(!isNaN(fh))applyFontColor(fh,isNaN(fs)?85:fs,isNaN(fl)?62:fl,false,true);
  else applyFontColor(Number($("#accentHue")?$("#accentHue").value:262),85,62,false,false);
}catch(e){}
(async()=>{
  try{
    const saved=await wallIdbGet();
    if(saved&&saved.blob)setWallpaper(URL.createObjectURL(saved.blob),saved.name);
  }catch(e){}
})();
/* Re-apply everything once IndexedDB-backed settings have been restored
   into localStorage (file:// localStorage does not survive browser close). */
window.addEventListener("toolbox-settings-loaded",()=>{
  try{
    const rm=localStorage.getItem("tool-mode");
    applyMode(rm==="matrix"?"system":(rm||desiredMode));
  }catch(e){}
  try{
    const ff=localStorage.getItem("tool-font-family");
    if(ff)applyFontFamily(ff);
    const fh2=parseInt(localStorage.getItem("tool-font-hue")||"NaN",10);
    if(!isNaN(fh2)){
      const fs2=parseInt(localStorage.getItem("tool-font-sat")||"NaN",10);
      const fl2=parseInt(localStorage.getItem("tool-font-light")||"NaN",10);
      applyFontColor(fh2,isNaN(fs2)?undefined:fs2,isNaN(fl2)?undefined:fl2,false,true);
    }
  }catch(e){}
  try{applyGlassTint(parseInt(localStorage.getItem("tool-glass-hue")||"NaN",10)||Number($("#accentHue")?$("#accentHue").value:262),undefined,undefined,false);}catch(e){}
  try{
    const gt=parseInt(localStorage.getItem("tool-glass-transparency")||"NaN",10);
    applyGlassAlpha(isNaN(gt)?32:gt,false);
  }catch(e){}
  try{applyWallpaperSliders();}catch(e){}
});
