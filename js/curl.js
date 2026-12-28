"use strict";
/* ============ Request <-> cURL converter ============ */
let curlMode="toCurl";
function setCurlMode(mode){
  curlMode=mode;
  $("#curlModeToCurl").classList.toggle("sel",mode==="toCurl");
  $("#curlModeToReq").classList.toggle("sel",mode==="toReq");
  $("#curlInputTitle").textContent=mode==="toCurl"?"1 · Paste Burp Request":"1 · Paste cURL Command";
  $("#curlOutputTitle").textContent=mode==="toCurl"?"3 · Generated cURL Command":"3 · Generated HTTP Request";
  $("#curlShellWrap").style.display=mode==="toCurl"?"block":"none";
  $("#curlMultilineWrap").style.display=mode==="toCurl"?"flex":"none";
  $("#curlSendCsrfBtn").style.display=mode==="toReq"?"inline-flex":"none";
}
$("#curlModeToCurl").addEventListener("click",()=>setCurlMode("toCurl"));
$("#curlModeToReq").addEventListener("click",()=>setCurlMode("toReq"));
function shellQuoteFor(s,shell){
  s=String(s);
  return shell==="powershell"?"'"+s.replace(/'/g,"''")+"'":"'"+s.replace(/'/g,"'\\''")+"'";
}
function isUnnecessaryHeader(name){
  const n=name.toLowerCase();
  if(n.startsWith("sec-"))return true;
  return ["user-agent","accept","accept-language","origin","referer","cache-control","pragma","priority","te","upgrade-insecure-requests","dnt","if-match","if-none-match","if-modified-since","if-unmodified-since","if-range"].includes(n);
}
function requestToCurl(){
  const shell=$("#curlShellSel").value;
  const includeCookies=$("#curlIncludeCookies").checked;
  const p=parseRequest($("#curlInput").value);
  const warnings=[...p.warnings];
  const q=s=>shellQuoteFor(s,shell);
  const scheme=$("#schemeSel").value||"https";
  const url=scheme+"://"+p.host+p.path+(p.queryFields.length?"?"+qs(p.queryFields):"");
  const tokens=[shell==="powershell"?"curl.exe":"curl"];
  if(p.method!=="GET")tokens.push("--request",q(p.method));
  tokens.push("--url",q(url));
  let ctHeader=null,strippedHeaders=0;
  const essentialOnly=$("#curlEssentialOnly").checked;
  p.headers.forEach(h=>{
    const ln=h.name.toLowerCase();
    if(ln.startsWith(":")||ln==="host"||ln==="content-length"||ln==="connection"||ln==="accept-encoding")return;
    if(ln==="content-type"){ctHeader=h.value;return;}
    if(ln==="cookie"&&!includeCookies){warnings.push("Cookie header omitted (Include cookies is off).");return;}
    if(essentialOnly&&isUnnecessaryHeader(h.name)){strippedHeaders++;return;}
    tokens.push("--header",q(h.name+": "+h.value));
  });
  if(strippedHeaders)warnings.push("Stripped "+strippedHeaders+" unnecessary browser header(s) (Essential headers only).");
  if(p.bodyType==="urlencoded"){
    tokens.push("--data-raw",q(p.body));
    if(ctHeader&&ctHeader!=="application/x-www-form-urlencoded")tokens.push("--header",q("Content-Type: "+ctHeader));
  }else if(p.bodyType==="multipart"){
    p.fields.forEach(f=>{
      const v=f.file?"@"+(f.filename||"file")+(f.contentType?";type="+f.contentType:""):f.value;
      tokens.push("--form",q(f.name+"="+v));
    });
    if(p.fields.some(f=>f.file))warnings.push("File field(s) use @path placeholders — point them at the real files before running.");
  }else if(p.bodyType==="json"||p.bodyType==="xml"||p.bodyType==="raw"){
    const body=p.bodyType==="json"?p.jsonText:p.rawBody;
    const cth=ctHeader||(p.bodyType==="json"?"application/json":null);
    if(cth)tokens.push("--header",q("Content-Type: "+cth));
    tokens.push("--data-raw",q(body));
  }
  const cont=shell==="powershell"?"`":"\\";
  const output=$("#curlMultiline").checked?tokens.join(" "+cont+"\n  "):tokens.join(" ");
  return{output,warnings};
}
function tokenizeCurlCommand(text){
  const tokens=[];let cur="",has=false,inS=false,inD=false;
  const push=()=>{if(has){tokens.push(cur);cur="";has=false;}};
  for(let i=0;i<text.length;i++){
    const ch=text[i],nx=i+1<text.length?text[i+1]:"";
    if(inS){
      if(ch==="'")inS=false;
      else{cur+=ch;has=true;}
      continue;
    }
    if(inD){
      if(ch==='"'){inD=false;continue;}
      if(ch==="`"&&nx){i++;cur+=nx;has=true;continue;}
      if(ch==="\\"&&nx&&nx!=="\n"){i++;cur+=nx;has=true;continue;}
      if(ch==="\n")continue;
      cur+=ch;has=true;continue;
    }
    if(ch==="`"&&nx==="\n"){i++;continue;}
    if(ch==="\\"&&nx==="\n"){i++;continue;}
    if(ch==="'"){inS=true;has=true;continue;}
    if(ch==='"'){inD=true;has=true;continue;}
    if(ch==="\\"){
      if(nx){i++;cur+=nx;has=true;}
      continue;
    }
    if(/\s/.test(ch)){push();continue;}
    cur+=ch;has=true;
  }
  push();
  return tokens;
}
function curlToRequest(){
  const includeCookies=$("#curlIncludeCookies").checked;
  const tokens=tokenizeCurlCommand($("#curlInput").value);
  if(!tokens.length)throw new Error("Paste a curl command first.");
  const first=tokens[0].split(/[\\/]/).pop().toLowerCase();
  if(first!=="curl"&&first!=="curl.exe")throw new Error("Command must start with curl / curl.exe (PowerShell's Invoke-WebRequest alias is not supported).");
  tokens.shift();
  const warnings=[];
  let method=null,urlStr="",getOpt=false,jsonOpt=false,headOpt=false;
  const headers=[],dataParts=[],formParts=[];
  const pushHeader=raw=>{
    const idx=raw.indexOf(":");
    if(idx<0){warnings.push("Ignoring malformed header: "+raw);return;}
    headers.push({name:raw.slice(0,idx).trim(),value:raw.slice(idx+1).trim()});
  };
  const addData=(v,rawFlag)=>{
    if(v.startsWith("@")&&!rawFlag)warnings.push("Data from file "+v+" cannot be read here — its text is kept as a placeholder.");
    dataParts.push(v);
  };
  const addCookie=(v,fromFlag)=>{
    if(v.includes("="))headers.push({name:"Cookie",value:v});
    else warnings.push("Cookie file "+v+" cannot be read here — cookie header omitted.");
  };
  const addUser=(v)=>{
    const ci=v.indexOf(":");
    if(ci<0)warnings.push("Basic auth user without password: "+v+" (no Authorization header added).");
    else headers.push({name:"Authorization",value:"Basic "+btoa(unescape(encodeURIComponent(v)))});
  };
  const valueLong=["--output","--cookie-jar","--dump-header","--max-time","--connect-timeout","--retry","--proxy","--cacert","--cert","--resolve","--write-out","--interface","--limit-rate"];
  const boolShort="sSkLgivf012GI";
  const valueShort={X:1,H:1,d:1,F:1,b:1,u:1,e:1,A:1,o:1,c:1,D:1,E:1,m:1,x:1,w:1};
  for(let i=0;i<tokens.length;i++){
    const tok=tokens[i];
    const next=()=>{if(i+1>=tokens.length)throw new Error("Missing value for "+tok);return tokens[++i];};
    if(tok==="--"){
      while(++i<tokens.length){
        if(!urlStr)urlStr=tokens[i];
        else warnings.push("Extra URL ignored: "+tokens[i]);
      }
      break;
    }else if(tok==="-X"||tok==="--request"){method=next().toUpperCase();}
    else if(tok==="-H"||tok==="--header"){pushHeader(next());}
    else if(tok==="-d"||tok==="--data"||tok==="--data-ascii"){addData(next());}
    else if(tok==="--data-raw"||tok==="--data-urlencode"){addData(next(),true);}
    else if(tok==="--data-binary"){addData(next());}
    else if(tok==="-F"||tok==="--form"){formParts.push({raw:false,value:next()});}
    else if(tok==="--form-string"){formParts.push({raw:true,value:next()});}
    else if(tok==="--url"){urlStr=next();}
    else if(tok==="-b"||tok==="--cookie"){addCookie(next(),true);}
    else if(tok==="-u"||tok==="--user"){addUser(next());}
    else if(tok==="-e"||tok==="--referer"){headers.push({name:"Referer",value:next()});}
    else if(tok==="-A"||tok==="--user-agent"){headers.push({name:"User-Agent",value:next()});}
    else if(tok==="--json"){jsonOpt=true;}
    else if(tok==="-G"||tok==="--get"){getOpt=true;}
    else if(tok==="-I"||tok==="--head"){headOpt=true;}
    else if(valueLong.includes(tok)){warnings.push("Flag "+tok+" is not carried into a raw request (value ignored).");next();}
    else if(tok.startsWith("--")){warnings.push("Unknown flag ignored: "+tok+" (if it takes a value, the output may be incomplete).");}
    else if(tok.startsWith("-")&&tok.length>1){
      for(let j=1;j<tok.length;j++){
        const ch=tok[j];
        if(valueShort[ch]){
          const v=j<tok.length-1?tok.slice(j+1):next();
          if(ch==="X")method=v.toUpperCase();
          else if(ch==="H")pushHeader(v);
          else if(ch==="d")addData(v);
          else if(ch==="F")formParts.push({raw:false,value:v});
          else if(ch==="b")addCookie(v,true);
          else if(ch==="u")addUser(v);
          else if(ch==="e")headers.push({name:"Referer",value:v});
          else if(ch==="A")headers.push({name:"User-Agent",value:v});
          else warnings.push("Flag -"+ch+" is not carried into a raw request (value ignored).");
          break;
        }else if(boolShort.includes(ch)){
          if(ch==="I")headOpt=true;
          if(ch==="G")getOpt=true;
        }else{
          warnings.push("Unknown short flag ignored: -"+ch);
        }
      }
    }
    else if(!urlStr){urlStr=tok;}
    else{warnings.push("Extra URL ignored: "+tok);}
  }
  if(!urlStr)throw new Error("No URL found in the curl command.");
  if(!/^https?:\/\//i.test(urlStr)){warnings.push("URL had no scheme — assumed https://");urlStr="https://"+urlStr;}
  let u;
  try{u=new URL(urlStr);}catch(e){throw new Error("Could not parse URL: "+urlStr);}
  let body="",contentType=null;
  if(formParts.length){
    const boundary="----ToolBoxBoundary"+Math.random().toString(16).slice(2);
    contentType="multipart/form-data; boundary="+boundary;
    formParts.forEach(fp=>{
      const eq=fp.value.indexOf("=");
      const name=eq>=0?fp.value.slice(0,eq):fp.value;
      let val=eq>=0?fp.value.slice(eq+1):"",filename="",ctype="";
      if(!fp.raw&&val.startsWith("@")){
        const semi=val.slice(1).split(";");
        const path=semi[0];
        filename=path.split(/[\\/]/).pop();
        semi.slice(1).forEach(seg=>{
          const t=seg.trim();
          if(t.startsWith("type="))ctype=t.slice(5);
          if(t.startsWith("filename="))filename=t.slice(9);
        });
        if(!ctype){
          const ext=(filename.split(".").pop()||"").toLowerCase();
          ctype={png:"image/png",jpg:"image/jpeg",jpeg:"image/jpeg",gif:"image/gif",pdf:"application/pdf",txt:"text/plain",json:"application/json"}[ext]||"application/octet-stream";
        }
        warnings.push("File part "+name+" uses placeholder content for "+path+" — replace it with the real file bytes.");
        val="<file content: "+path+">";
      }
      body+="--"+boundary+"\r\nContent-Disposition: form-data; name=\""+name.replace(/"/g,"")+"\""+(filename?"; filename=\""+filename.replace(/"/g,"")+"\"":"")+"\r\n"+(filename?"Content-Type: "+ctype+"\r\n":"")+"\r\n"+val+"\r\n";
    });
    body+="--"+boundary+"--\r\n";
  }else if(dataParts.length){
    if(getOpt){
      dataParts.forEach(d=>{try{new URLSearchParams(d).forEach((v,k)=>u.searchParams.append(k,v));}catch(e){}});
    }else{
      body=dataParts.join("&");
      contentType=jsonOpt?"application/json":"application/x-www-form-urlencoded";
    }
  }
  if(jsonOpt&&!formParts.length)contentType="application/json";
  if(!method)method=headOpt?"HEAD":(getOpt?"GET":((dataParts.length||formParts.length)?"POST":"GET"));
  const essentialOnly=$("#curlEssentialOnly").checked;
  const strippedCount=essentialOnly?headers.filter(h=>isUnnecessaryHeader(h.name)).length:0;
  let outHeaders=headers.filter(h=>{
    const ln=h.name.toLowerCase();
    if(ln==="host"||ln==="content-length")return false;
    if(ln==="cookie"&&!includeCookies){warnings.push("Cookie header omitted (Include cookies is off).");return false;}
    if(essentialOnly&&isUnnecessaryHeader(h.name))return false;
    if(formParts.length&&ln==="content-type")return false;
    return true;
  });
  if(strippedCount)warnings.push("Stripped "+strippedCount+" unnecessary browser header(s) (Essential headers only).");
  const hasCT=outHeaders.some(h=>h.name.toLowerCase()==="content-type");
  const lines=[method+" "+(u.pathname||"/")+(u.search||"")+" HTTP/1.1","Host: "+u.host];
  outHeaders.forEach(h=>lines.push(h.name+": "+h.value));
  if(contentType&&!hasCT)lines.push("Content-Type: "+contentType);
  if(body||["POST","PUT","PATCH"].includes(method))lines.push("Content-Length: "+new TextEncoder().encode(body).length);
  return{output:lines.join("\r\n")+"\r\n\r\n"+body,warnings};
}
function convertCurl(){
  try{
    const r=curlMode==="toCurl"?requestToCurl():curlToRequest();
    $("#curlOutput").value=r.output;
    $("#curlWarnings").innerHTML=(r.warnings||[]).map(w=>"<p class='warn'>⚠ "+esc(w)+"</p>").join("");
  }catch(e){
    $("#curlOutput").value="";
    $("#curlWarnings").innerHTML="<p class='warn'>⚠ "+esc(e.message)+"</p>";
  }
}
$("#curlConvertBtn").addEventListener("click",convertCurl);
const CURL_SAMPLES={
  burp:SAMPLES.json,
  bash:"curl --request POST \\\n  --url 'https://example.com/api/v1/profile' \\\n  --header 'Content-Type: application/json' \\\n  --data-raw '{\"name\":\"csrf-test\",\"admin\":false}'",
  powershell:"curl.exe --request POST `\n  --url 'https://example.com/api/v1/profile' `\n  --header 'Content-Type: application/json' `\n  --data-raw '{\"name\":\"csrf-test\",\"admin\":false}'",
  multipart:"curl -X POST https://example.com/api/avatar -F \"display_name=csrf-test\" -F \"avatar=@avatar.png;type=image/png\" -b \"session=abc123\""
};
document.querySelectorAll(".curl-sample-btn").forEach(b=>b.addEventListener("click",()=>{
  const key=b.dataset.curlSample;
  setCurlMode(key==="burp"?"toCurl":"toReq");
  $("#curlInput").value=CURL_SAMPLES[key];
  convertCurl();
}));
$("#curlCopyBtn").addEventListener("click",async()=>{
  const btn=$("#curlCopyBtn");
  if(await copyText($("#curlOutput").value)){btn.textContent="Copied ✓";setTimeout(()=>btn.textContent="Copy",1500);}
});
$("#curlDownloadBtn").addEventListener("click",()=>{
  const name=curlMode==="toCurl"?($("#curlShellSel").value==="powershell"?"request.ps1":"request.sh"):"request.txt";
  const blob=new Blob([$("#curlOutput").value],{type:"text/plain"});
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;a.click();URL.revokeObjectURL(a.href);
});
$("#curlSendCsrfBtn").addEventListener("click",()=>{
  const raw=$("#curlOutput").value;
  if(!raw)return;
  $("#rawInput").value=raw;
  const btn=document.querySelector('#toolNav .nav-btn[data-tool="csrf"]');
  if(btn)activateTool(btn);
  doParse();
});
setCurlMode("toCurl");
