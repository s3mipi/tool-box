"use strict";
/* ============ JWT Decoder tool ============ */
let decodedJwt=null;
function b64urlToBytes(seg){
  let s=String(seg).replace(/-/g,"+").replace(/_/g,"/");
  while(s.length%4)s+="=";
  const bin=atob(s);
  return Uint8Array.from(bin,c=>c.charCodeAt(0));
}
function b64urlDecode(seg){return new TextDecoder().decode(b64urlToBytes(seg));}
function jwtFmtTs(sec){
  const d=new Date(sec*1000);
  return isNaN(d)?String(sec):d.toLocaleString();
}
function jwtRelTime(sec){
  const diff=sec-Math.floor(Date.now()/1000);
  const a=Math.abs(diff);
  let unit,val;
  if(a>=31536000){unit="year(s)";val=Math.floor(a/31536000);}
  else if(a>=86400){unit="day(s)";val=Math.floor(a/86400);}
  else if(a>=3600){unit="hour(s)";val=Math.floor(a/3600);}
  else if(a>=60){unit="minute(s)";val=Math.floor(a/60);}
  else{unit="second(s)";val=a;}
  return diff>=0?"in "+val+" "+unit:val+" "+unit+" ago";
}
function flattenClaims(obj,prefix,out){
  out=out||[];
  if(obj&&typeof obj==="object"&&!Array.isArray(obj)){
    Object.keys(obj).forEach(k=>{
      const path=prefix?prefix+"."+k:k;
      const v=obj[k];
      if(v&&typeof v==="object"&&!Array.isArray(v))flattenClaims(v,path,out);
      else out.push([path,v]);
    });
  }else if(prefix){
    out.push([prefix,obj]);
  }
  return out;
}
function decodeJwt(){
  const warnings=[];
  let token=$("#jwtInput").value.trim().split(/\s+/)[0]||"";
  token=token.replace(/^Bearer\s+/i,"");
  decodedJwt=null;
  $("#jwtSigInfo").textContent="";
  if(!token){
    $("#jwtHeaderOut").textContent="// Paste a token first.";
    $("#jwtPayloadOut").textContent="// Paste a token first.";
    $("#jwtClaims").innerHTML='<p class="empty-note">No token pasted yet.</p>';
    $("#jwtWarnings").innerHTML="<p class='warn'>⚠ Paste a JWT (header.payload.signature) first.</p>";
    return;
  }
  const parts=token.split(".");
  let header=null,payload=null;
  try{header=JSON.parse(b64urlDecode(parts[0]||""));}catch(e){warnings.push("Header segment is not valid base64url JSON: "+e.message);}
  if(parts.length>1){
    try{payload=JSON.parse(b64urlDecode(parts[1]));}catch(e){warnings.push("Payload segment is not valid base64url JSON: "+e.message);}
  }
  if(parts.length!==3)warnings.push("Expected 3 segments (header.payload.signature), found "+parts.length+".");
  $("#jwtHeaderOut").textContent=header?JSON.stringify(header,null,2):"// Could not decode header:\n"+(parts[0]||"");
  let payloadText;
  if(payload!==null&&payload!==undefined)payloadText=JSON.stringify(payload,null,2);
  else{
    try{payloadText=b64urlDecode(parts[1]||"");}catch(e){payloadText="// Could not decode payload segment.";}
  }
  $("#jwtPayloadOut").textContent=payloadText;
  const sig=parts.length>2?parts[2]:"";
  let sigBytes=0;
  if(!sig){
    warnings.push("No signature present (empty third segment).");
  }else{
    try{sigBytes=b64urlToBytes(sig).length;}
    catch(e){warnings.push("Signature segment is not valid base64url: "+e.message);}
  }
  $("#jwtSigInfo").textContent="Signature: "+(sig?(sigBytes?sigBytes+" byte(s), "+sig.length+" base64url chars":"present but malformed"):"none");
  if(header&&typeof header==="object"){
    const alg=header.alg;
    if(!alg)warnings.push("Header has no alg.");
    else if(String(alg).toLowerCase()==="none")warnings.push("alg is \"none\" — token is unsigned and must not be trusted.");
    if(header.kid)warnings.push("Header kid: "+header.kid+" (check it cannot be manipulated, e.g. path traversal/SQLi).");
  }
  if(payload&&typeof payload==="object"&&!Array.isArray(payload)){
    const now=Math.floor(Date.now()/1000);
    if(typeof payload.exp==="number"){
      if(payload.exp<=now)warnings.push("Token EXPIRED at "+jwtFmtTs(payload.exp)+" ("+jwtRelTime(payload.exp)+").");
      else warnings.push("Token expires "+jwtFmtTs(payload.exp)+" ("+jwtRelTime(payload.exp)+").");
    }
    if(typeof payload.nbf==="number"&&payload.nbf>now)warnings.push("Token not yet valid (nbf "+jwtFmtTs(payload.nbf)+", "+jwtRelTime(payload.nbf)+").");
    if(typeof payload.iat==="number"&&payload.iat>now)warnings.push("Token issued in the future (iat "+jwtFmtTs(payload.iat)+").");
    const sensitive=flattenClaims(payload).map(r=>r[0]).filter(k=>/pass|secret|private|token|api[_-]?key/i.test(k));
    if(sensitive.length)warnings.push("Sensitive-looking claim(s) present: "+sensitive.join(", ")+".");
    const rows=flattenClaims(payload);
    $("#jwtClaims").innerHTML=rows.length
      ?"<table>"+rows.map(([k,v])=>{
          let disp=typeof v==="object"?JSON.stringify(v):String(v);
          if(["exp","nbf","iat"].includes(k)&&typeof v==="number")disp+="  ("+jwtFmtTs(v)+", "+jwtRelTime(v)+")";
          return "<tr><td style='width:34%'>"+esc(k)+"</td><td style='word-break:break-all'>"+esc(disp)+"</td></tr>";
        }).join("")+"</table>"
      :'<p class="empty-note">Payload has no claims.</p>';
  }else{
    $("#jwtClaims").innerHTML='<p class="empty-note">Payload is not a JSON object.</p>';
    if(payload!==null&&payload!==undefined)warnings.push("Payload decoded but is not a JSON object.");
  }
  decodedJwt={token,parts,header,payload};
  $("#jwtWarnings").innerHTML=warnings.length
    ?warnings.map(w=>"<p class='warn'>⚠ "+esc(w)+"</p>").join("")
    :"<p class='ok'>✓ No issues detected.</p>";
}
$("#jwtDecodeBtn").addEventListener("click",decodeJwt);
const JWT_SAMPLES={
  valid:"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c",
  expired:"eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiZXhwIjoxNTE2MjM5MDIyLCJpc3MiOiJ0ZXN0IiwiYWRtaW4iOnRydWV9."
};
document.querySelectorAll(".jwt-sample-btn").forEach(b=>b.addEventListener("click",()=>{
  $("#jwtInput").value=JWT_SAMPLES[b.dataset.jwtSample];
  decodeJwt();
}));
$("#jwtVerifyBtn").addEventListener("click",async()=>{
  const out=$("#jwtVerifyResult");
  const show=(cls,msg)=>{out.innerHTML="<p class='"+cls+"'>"+esc(msg)+"</p>";};
  if(!decodedJwt||!decodedJwt.header){show("warn","⚠ Decode a token first.");return;}
  if(!window.crypto||!crypto.subtle){show("warn","⚠ WebCrypto is unavailable in this context (use Edge/Chrome over file:// or localhost).");return;}
  const alg=String(decodedJwt.header.alg||"").toUpperCase();
  const data=new TextEncoder().encode(decodedJwt.parts[0]+"."+decodedJwt.parts[1]);
  let sig;
  try{sig=b64urlToBytes(decodedJwt.parts[2]||"");}catch(e){show("warn","⚠ Signature segment is malformed: "+e.message);return;}
  if(!sig.length){show("warn","⚠ Token has no signature to verify.");return;}
  try{
    let valid=false;
    if(["HS256","HS384","HS512"].includes(alg)){
      const secret=$("#jwtSecret").value;
      if(!secret){show("warn","⚠ Enter the HMAC secret for "+alg+" verification.");return;}
      const hash=alg==="HS256"?"SHA-256":alg==="HS384"?"SHA-384":"SHA-512";
      const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash},false,["verify"]);
      valid=await crypto.subtle.verify("HMAC",key,sig,data);
    }else if(alg==="RS256"){
      const jwkText=$("#jwtJwk").value.trim();
      if(!jwkText){show("warn","⚠ Paste the RSA public key as a JWK ({kty,n,e,...}) for RS256 verification.");return;}
      let jwk;
      try{jwk=JSON.parse(jwkText);}catch(e){show("warn","⚠ JWK is not valid JSON: "+e.message);return;}
      const key=await crypto.subtle.importKey("jwk",jwk,{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["verify"]);
      valid=await crypto.subtle.verify("RSASSA-PKCS1-v1_5",key,sig,data);
    }else{
      show("warn","⚠ Verification for alg \""+(alg||"?")+"\" is not supported here (supported: HS256/384/512 with a secret, RS256 with a JWK).");
      return;
    }
    show(valid?"ok":"warn",valid?"✓ Signature VALID for "+alg+".":"✗ Signature INVALID for "+alg+".");
  }catch(e){
    show("warn","⚠ Verification error: "+e.message);
  }
});
