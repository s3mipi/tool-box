"use strict";
/* ============ helpers ============ */
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const jsStr=s=>JSON.stringify(String(s));
const qs=fields=>new URLSearchParams(fields.map(f=>[f.name,f.value])).toString();
let rainAnim=null,rainStarted=false,rainCtx=null,rainCols=[];
