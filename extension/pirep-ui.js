(() => {
  'use strict';
  if(window.top===window||new URLSearchParams(location.search).get('rmfsLocate')!=='1'||location.ancestorOrigins?.[0]!=='https://app.flightschedulepro.com')return;
  let enabled=false,busy=false,generation=0,loadedAt=0,ackTimer=null;
  const button=document.createElement('button');button.type='button';button.textContent='PIREPs';button.setAttribute('aria-pressed','false');
  button.style.cssText='position:fixed;left:185px;bottom:65px;z-index:100000;padding:10px 14px;border:1px solid white;border-radius:13px;background:#fffffff2;color:#203340;font:14px system-ui;box-shadow:0 5px 14px #142e4320;cursor:pointer';
  const status=document.createElement('div');status.hidden=true;status.style.cssText='position:fixed;left:14px;bottom:112px;z-index:100000;max-width:330px;background:#fffffff2;color:#203340;border-radius:9px;padding:8px 10px;font:11px system-ui;box-shadow:0 3px 12px #0002';status.setAttribute('role','status');
  const command=data=>window.postMessage({type:'rmfs-pirep-map-command',...data},location.origin);
  function paint(){button.textContent=busy?'Loading PIREPs…':enabled?'PIREPs: On':'PIREPs';button.setAttribute('aria-pressed',String(enabled));button.style.background=enabled?'#01456a':'#fffffff2';button.style.color=enabled?'white':'#203340';}
  async function load(){
    const turn=++generation;busy=true;paint();status.hidden=false;status.textContent='Loading recent pilot reports…';
    try{
      const result=await chrome.runtime.sendMessage({type:'rmfs-locate-pireps'});
      if(turn!==generation)return;
      if(!result?.ok)throw Error(result?.error||'Reports unavailable.');
      loadedAt=result.checkedAt;clearTimeout(ackTimer);ackTimer=setTimeout(()=>{if(turn===generation&&enabled){enabled=false;command({enabled:false});status.textContent='Map layer unavailable. Refresh the map and try again.';paint();}},8000);command({enabled:true,reports:result.reports});
    }catch(error){if(turn===generation){enabled=false;command({enabled:false});status.textContent=error.message||'Reports unavailable. Try again shortly.';}}
    finally{if(turn===generation){busy=false;paint();}}
  }
  button.addEventListener('click',()=>{
    enabled=!enabled;
    if(enabled)load();else{generation++;clearTimeout(ackTimer);busy=false;command({enabled:false});status.hidden=true;paint();}
  });
  window.addEventListener('message',event=>{
    if(event.source!==window||event.origin!==location.origin||event.data?.type!=='rmfs-pirep-map-state'||!enabled)return;
    clearTimeout(ackTimer);
    if(event.data.error){enabled=false;status.textContent=String(event.data.error);paint();return;}
    status.textContent=`${Number(event.data.count)||0} reports in view · Last 2 hours · All altitudes · AWC`;
    status.title=`Feed checked ${new Date(loadedAt).toLocaleTimeString()}. Reports describe conditions at their reported time.`;
  });
  function install(){if(document.body){document.body.append(button,status);return true;}return false;}
  if(!install()){const observer=new MutationObserver(()=>{if(install())observer.disconnect();});observer.observe(document,{childList:true,subtree:true});}
  setInterval(()=>{if(enabled&&!busy&&!document.hidden)load();},300000);
})();
