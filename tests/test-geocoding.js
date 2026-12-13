const {readFileSync}=require('node:fs');
const vm=require('node:vm'),assert=require('node:assert/strict');
const code=readFileSync(__dirname+'/../extension/geocoding.js','utf8');
let clock=100000,calls=0,stored={},listener,fail=false;
const ctx=vm.createContext({URL,URLSearchParams,AbortSignal,Map,Date:{now:()=>clock},Number,Object,Error,
 chrome:{runtime:{id:'test',onMessage:{addListener:fn=>listener=fn}},storage:{session:{get:async()=>stored,set:async data=>{stored=data;}}}},
 fetch:async url=>{calls++;assert.equal(url.hostname,'api.geoapify.com');assert.equal(url.searchParams.get('type'),'city');return {ok:!fail,json:async()=>({results:[{city:'Golden',state_code:'CO'}]})};}});
vm.runInContext(code,ctx);
const sender={id:'test',tab:{id:1},url:'https://globe.adsbexchange.com/?rmfsLocate=1'};
const msg={type:'rmfs-locate-town',lat:39.7555,lon:-105.2211};
const send=(m=msg)=>new Promise(resolve=>assert.equal(listener(m,sender,resolve),true));
(async()=>{
 assert.equal(listener(msg,{...sender,url:'https://evil.example'},()=>{}),false);
 assert.equal(listener({...msg,lat:91},sender,()=>{}),false);
 assert.equal(listener({...msg,lat:'39'},sender,()=>{}),false);
 assert.equal((await send()).town,'Near Golden, CO');assert.equal(calls,1);
 assert.equal((await send()).town,'Near Golden, CO');assert.equal(calls,1);
 assert.equal((await send({...msg,lat:40})).town,'');assert.equal(calls,1);
 clock+=2000;fail=true;
 assert.equal((await send({...msg,lat:40})).town,'');assert.equal(calls,2);
 clock+=30000;await send({...msg,lat:40});assert.equal(calls,2);
 clock+=31000;fail=false;await send({...msg,lat:40});assert.equal(calls,3);
 assert.ok(Object.keys(stored.townCache).length===2);
 console.log('PASS: valid lookup, caching, sender and coordinate validation, throttling, outage fallback and recovery');
})().catch(e=>{console.error(e);process.exitCode=1;});
