"use strict";
/* Persists tool-* localStorage keys into IndexedDB so settings survive
   closing/reopening the file:// page (Edge does not persist file://
   localStorage across sessions, but IndexedDB does). On startup the
   mirrored values are loaded back into localStorage and a
   "toolbox-settings-loaded" event is fired for re-apply. */
(function(){
  if(window.__toolboxSettingsStoreWrapped)return;
  window.__toolboxSettingsStoreWrapped=true;
  const origSet=Storage.prototype.setItem;
  const origRemove=Storage.prototype.removeItem;
  let dbPromise=null;
  function openDb(){
    if(!window.indexedDB)return Promise.resolve(null);
    if(!dbPromise){
      dbPromise=new Promise((resolve,reject)=>{
        const req=indexedDB.open("toolbox-settings",1);
        req.onupgradeneeded=()=>req.result.createObjectStore("kv");
        req.onsuccess=()=>resolve(req.result);
        req.onerror=()=>reject(req.error);
      }).catch(()=>{dbPromise=null;return null;});
    }
    return dbPromise;
  }
  async function idbPut(key,value){
    const db=await openDb();
    if(!db)return;
    await new Promise((resolve,reject)=>{
      const tx=db.transaction("kv","readwrite");
      tx.objectStore("kv").put(value,key);
      tx.oncomplete=resolve;
      tx.onerror=()=>reject(tx.error);
    });
  }
  async function idbDelete(key){
    const db=await openDb();
    if(!db)return;
    await new Promise((resolve,reject)=>{
      const tx=db.transaction("kv","readwrite");
      tx.objectStore("kv").delete(key);
      tx.oncomplete=resolve;
      tx.onerror=()=>reject(tx.error);
    });
  }
  async function idbAll(){
    const db=await openDb();
    if(!db)return [];
    const keys=await new Promise((resolve,reject)=>{
      const req=db.transaction("kv","readonly").objectStore("kv").getAllKeys();
      req.onsuccess=()=>resolve(req.result||[]);
      req.onerror=()=>reject(req.error);
    });
    const entries=[];
    for(const k of keys){
      const v=await new Promise((resolve,reject)=>{
        const req=db.transaction("kv","readonly").objectStore("kv").get(k);
        req.onsuccess=()=>resolve(req.result);
        req.onerror=()=>reject(req.error);
      });
      entries.push([k,v]);
    }
    return entries;
  }
  window.__toolboxSettingsFlush=async function(){
    const db=await openDb();
    if(!db)throw new Error("IndexedDB unavailable");
    const entries=[];
    for(let i=0;i<localStorage.length;i++){
      const k=localStorage.key(i);
      if(k&&String(k).startsWith("tool-"))entries.push([String(k),String(localStorage.getItem(k))]);
    }
    await Promise.all(entries.map(([k,v])=>idbPut(k,v)));
    return entries.length;
  };
  /* Mirroring stays OFF until the restore below has finished: theme init
     writes defaults (e.g. mode=dark) into localStorage on load, and mirroring
     those would clobber the saved values in IndexedDB before they are read. */
  let restored=false;
  Storage.prototype.setItem=function(key,value){
    origSet.call(this,key,value);
    if(restored&&String(key).startsWith("tool-"))idbPut(String(key),String(value)).catch(()=>{});
  };
  Storage.prototype.removeItem=function(key){
    origRemove.call(this,key);
    if(restored&&String(key).startsWith("tool-"))idbDelete(String(key)).catch(()=>{});
  };
  (async()=>{
    try{
      const entries=await idbAll();
      for(const [k,v] of entries){
        try{origSet.call(localStorage,String(k),String(v));}catch(e){}
      }
    }catch(e){}
    restored=true;
    try{window.dispatchEvent(new CustomEvent("toolbox-settings-loaded"));}catch(e){}
  })();
})();
