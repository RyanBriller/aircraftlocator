'use strict';
// Public client key, intentionally distributed with RMFS Locate.
const GEOAPIFY_KEY = '3169fa407d6d4a8fb56999a9baee0ce7';
const townCache = new Map();
let geocodeBusy = false, geocodeNext = 0;
const cacheReady = chrome.storage.session.get('townCache').then(data=>{
  for(const [key,value] of Object.entries(data.townCache||{}))
    if(value && typeof value.town==='string' && Date.now()-value.time<86400000)townCache.set(key,value);
}).catch(()=>{});
async function lookupTown(lat,lon){
  await cacheReady;
  const key=`${Math.round(lat*50)},${Math.round(lon*50)}`;
  const cached=townCache.get(key);
  if(cached && Date.now()-cached.time<86400000)return {town:cached.town};
  if(geocodeBusy || Date.now()<geocodeNext)return {town:''};
  geocodeBusy=true;geocodeNext=Date.now()+1000;
  try{
    const url=new URL('https://api.geoapify.com/v1/geocode/reverse');
    url.search=new URLSearchParams({lat:String(lat),lon:String(lon),type:'city',format:'json',limit:'1',apiKey:GEOAPIFY_KEY}).toString();
    const response=await fetch(url,{signal:AbortSignal.timeout(8000),credentials:'omit',referrerPolicy:'no-referrer'});
    if(!response.ok)throw new Error('Lookup unavailable');
    const data=await response.json(), place=data.results?.[0];
    const city=place?.city||place?.town||place?.village;
    const region=place?.state_code||place?.state||place?.country;
    const clean=value=>typeof value==='string'?value.trim().slice(0,100):'';
    const name=clean(city),state=clean(region);
    const town=name?`Near ${name}${state?', '+state:''}`:'';
    townCache.set(key,{town,time:Date.now()});
    while(townCache.size>500)townCache.delete(townCache.keys().next().value);
    await chrome.storage.session.set({townCache:Object.fromEntries(townCache)}).catch(()=>{});
    return {town};
  }catch{
    geocodeNext=Date.now()+60000;
    return {town:''};
  }finally{geocodeBusy=false;}
}
chrome.runtime.onMessage.addListener((message,sender,respond)=>{
  if(message?.type!=='rmfs-locate-town'||sender.id!==chrome.runtime.id||!sender.tab)return false;
  let url;try{url=new URL(sender.url);}catch{return false;}
  if(url.origin!=='https://globe.adsbexchange.com'||url.searchParams.get('rmfsLocate')!=='1')return false;
  const {lat,lon}=message;
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)return false;
  lookupTown(lat,lon).then(respond,()=>respond({town:''}));
  return true;
});
