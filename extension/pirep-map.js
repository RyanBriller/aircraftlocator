(() => {
  'use strict';
  if(window.top===window||new URLSearchParams(location.search).get('rmfsLocate')!=='1'||location.ancestorOrigins?.[0]!=='https://app.flightschedulepro.com')return;
  const origin=location.origin;
  let map=null,enabled=false,reports=[],markers=[],popup=null,selected=null;
  const send=data=>window.postMessage({type:'rmfs-pirep-map-state',...data},origin);
  function clearMarkers(){for(const overlay of markers)map.removeOverlay(overlay);markers=[];}
  function closePopup(){if(popup)map.removeOverlay(popup);popup=null;selected=null;}
  function details(report,position){
    closePopup();selected=report;
    const box=document.createElement('section');box.setAttribute('aria-label','Pilot report');
    box.style.cssText='width:280px;max-width:70vw;max-height:220px;overflow:auto;background:#fff;color:#203340;padding:12px;border:1px solid #bdd1df;border-radius:12px;box-shadow:0 5px 20px #0004;font:12px system-ui;';
    const close=document.createElement('button');close.textContent='Close';close.style.cssText='float:right;cursor:pointer';close.onclick=closePopup;
    const title=document.createElement('strong');title.textContent=report.urgent?'Urgent PIREP':'PIREP';
    const when=document.createElement('p');when.textContent=`${new Date(report.time).toISOString().slice(11,16)} UTC · ${Math.max(0,Math.round((Date.now()-report.time)/60000))} min ago`;
    const altitude=document.createElement('p');
    altitude.textContent=/\/FLDURD\b/.test(report.raw)?'During descent':/\/FLDURC\b/.test(report.raw)?'During climb':report.altitude===null?'Altitude not reported':`${Number(report.altitude).toLocaleString()} ft MSL`;
    const conditions=document.createElement('p');conditions.textContent=[report.turbulence&&`Turbulence: ${report.turbulence}`,report.icing&&`Icing: ${report.icing}`].filter(Boolean).join(' · ');
    const raw=document.createElement('p');raw.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;margin-bottom:0';raw.textContent=report.raw;
    box.append(close,title,when,altitude,conditions,raw);
    popup=new ol.Overlay({element:box,position,positioning:'bottom-center',offset:[0,-15],stopEvent:true,autoPan:{animation:{duration:150}}});map.addOverlay(popup);box.parentElement.style.zIndex='10';
  }
  function redraw(){
    if(!map)return;clearMarkers();
    if(!enabled){closePopup();send({enabled:false,count:0});return;}
    const extent=map.getView().calculateExtent(map.getSize()),now=Date.now();let count=0;
    if(selected&&now-selected.time>7200000)closePopup();
    for(const report of reports){
      if(now-report.time>7200000)continue;
      const point=ol.proj.fromLonLat([report.lon,report.lat],map.getView().getProjection());
      if(point[0]<extent[0]||point[0]>extent[2]||point[1]<extent[1]||point[1]>extent[3])continue;
      const marker=document.createElement('button');marker.type='button';marker.append(globalThis.rmfsPirepSymbols.make(report));
      marker.title=`${report.urgent?'Urgent ':''}PIREP${report.turbulence?' · Turbulence '+report.turbulence:''}${report.icing?' · Icing '+report.icing:''} · ${Math.max(0,Math.round((now-report.time)/60000))} min ago`;
      marker.setAttribute('aria-label',marker.title);
      marker.style.cssText=`min-width:30px;height:32px;padding:1px 3px;border:2px solid ${report.urgent?'#ad2929':'white'};border-radius:8px;color:#203340;background:#fffffff2;font:bold 12px system-ui;box-shadow:0 2px 5px #0006;cursor:pointer`;
      marker.onclick=event=>{event.stopPropagation();details(report,point);};
      const overlay=new ol.Overlay({element:marker,position:point,positioning:'center-center',stopEvent:true});map.addOverlay(overlay);markers.push(overlay);count++;
    }
    send({enabled:true,count});
  }
  function ready(){
    if(map)return true;
    if(typeof OLMap==='undefined'||!OLMap||typeof ol==='undefined'||!ol.Overlay)return false;
    map=OLMap;map.on('moveend',redraw);return true;
  }
  window.addEventListener('message',event=>{
    if(event.source!==window||event.origin!==origin||event.data?.type!=='rmfs-pirep-map-command')return;
    const data=event.data;
    if(!ready()){send({error:'Map is still loading. Try PIREPs again shortly.'});return;}
    enabled=data.enabled===true;
    if(Array.isArray(data.reports))reports=data.reports.slice(0,3000).filter(r=>r&&Number.isFinite(r.lat)&&Number.isFinite(r.lon)&&Math.abs(r.lat)<=90&&Math.abs(r.lon)<=180&&Number.isFinite(r.time)&&typeof r.raw==='string'&&r.raw.length<=2500);
    redraw();
  });
  setInterval(()=>{if(enabled)redraw();},60000);
})();
