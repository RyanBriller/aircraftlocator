'use strict';
// Official AWC cache: one shared fetch per five minutes, only when requested.
function parseReportCSV(text){
  const rows=[];let row=[],field='',quoted=false;
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(quoted){if(c==='"'){if(text[i+1]==='"'){field+='"';i++;}else quoted=false;}else field+=c;}
    else if(c==='"'&&!field){quoted=true;}
    else if(c===','){row.push(field);field='';}
    else if(c==='\n'){row.push(field.replace(/\r$/,''));rows.push(row);row=[];field='';}
    else field+=c;
  }
  if(field||row.length){row.push(field.replace(/\r$/,''));rows.push(row);}
  return rows;
}
function normalizePIReps(text,now=Date.now()){
  const rows=parseReportCSV(text),headers=rows.shift()||[];
  for(const name of ['report_type','observation_time','latitude','longitude','raw_text'])if(!headers.includes(name))throw Error('Unexpected report format');
  const index=name=>headers.indexOf(name), reports=[];
  for(const row of rows){
    const get=name=>row[index(name)]||'',all=name=>headers.flatMap((h,i)=>h===name&&row[i]?[row[i]]:[]).join(' / ');
    if(get('report_type')!=='PIREP'||/true|^1$/i.test(get('bad_location')))continue;
    const time=Date.parse(get('observation_time')),lat=Number(get('latitude')),lon=Number(get('longitude'));
    if(!Number.isFinite(time)||now-time>7200000||time-now>300000||!get('latitude')||!get('longitude')||!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)continue;
    const raw=get('raw_text').slice(0,2500),alt=get('altitude_ft_msl');
    reports.push({lat,lon,time,raw,urgent:/\bUUA\b/.test(raw),altitude:alt&&!/true|^1$/i.test(get('no_flt_lvl'))&&Number.isFinite(Number(alt))?Number(alt):null,turbulence:all('turbulence_intensity').slice(0,120),icing:all('icing_intensity').slice(0,120)});
  }
  return reports.sort((a,b)=>b.time-a.time);
}
if(typeof module==='object'&&module.exports)module.exports={parseReportCSV,normalizePIReps};
if(typeof chrome!=='undefined'){
  let cached=null,inflight=null,retryAfter=0;
  const restored=chrome.storage.session.get('pireps').then(data=>{if(data.pireps?.reports&&Number.isFinite(data.pireps.checkedAt))cached=data.pireps;}).catch(()=>{});
  async function fetchReports(){
    await restored;
    if(cached&&Date.now()-cached.checkedAt<300000)return cached;
    if(inflight)return inflight;
    if(Date.now()<retryAfter)throw Error('Pilot reports are temporarily unavailable. Try again in a minute.');
    inflight=(async()=>{
      try{
        const response=await fetch('https://aviationweather.gov/data/cache/aircraftreports.cache.csv.gz',{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)});
        if(!response.ok)throw Error('Reports unavailable');
        let bytes=new Uint8Array(await response.arrayBuffer());
        if(bytes.length>4000000)throw Error('Report feed too large');
        let text;
        if(bytes[0]===31&&bytes[1]===139)text=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
        else text=new TextDecoder().decode(bytes);
        if(text.length>10000000)throw Error('Report feed too large');
        const reports=normalizePIReps(text);cached={reports,checkedAt:Date.now()};
        await chrome.storage.session.set({pireps:cached}).catch(()=>{});return cached;
      }catch{retryAfter=Date.now()+60000;throw Error('Pilot reports are unavailable. Try again shortly.');}
      finally{inflight=null;}
    })();return inflight;
  }
  chrome.runtime.onMessage.addListener((message,sender,respond)=>{
    if(message?.type!=='rmfs-locate-pireps'||sender.id!==chrome.runtime.id||!sender.tab||sender.frameId===0)return false;
    try{if(new URL(sender.url).origin!=='https://globe.adsbexchange.com')return false;}catch{return false;}
    fetchReports().then(data=>respond({ok:true,...data}),error=>respond({ok:false,error:error.message}));return true;
  });
}
