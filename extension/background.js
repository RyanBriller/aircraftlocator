importScripts('geocoding.js', 'pireps.js');
'use strict';
const validTail=/^N(?=[A-Z0-9]{1,5}$)[1-9][0-9]{0,4}[A-HJ-NP-Z]{0,2}$/;
chrome.runtime.onMessage.addListener((message,sender,respond)=>{
  if(message?.type!=='rmfs-locate-open'||sender.id!==chrome.runtime.id||sender.frameId!==0||!sender.tab)return false;
  let origin;
  try{origin=new URL(sender.url).origin;} catch{return false;}
  if(origin!=='https://app.flightschedulepro.com'||typeof message.tail!=='string'||!validTail.test(message.tail))return false;
  const url='https://globe.adsbexchange.com/?reg='+encodeURIComponent(message.tail);
  chrome.tabs.create({url,active:message.background!==true,windowId:sender.tab.windowId})
    .then(()=>respond({ok:true}),()=>respond({ok:false}));
  return true;
});

// Only our top-level FSP content script can request a restart.
chrome.runtime.onMessage.addListener((message,sender,respond)=>{
  if(message?.type!=='rmfs-locate-restart'||sender.id!==chrome.runtime.id||sender.frameId!==0||!sender.tab)return false;
  let origin;try{origin=new URL(sender.url).origin;}catch{return false;}
  if(origin!=='https://app.flightschedulepro.com')return false;
  respond({ok:true});
  // Let the map show reconnection instructions before invalidating its context.
  setTimeout(()=>chrome.runtime.reload(),250);
  return false;
});
