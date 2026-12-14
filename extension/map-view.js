(() => {
  'use strict';
  // Cosmetic changes only in RMFS Locate's embedded map, never standalone tabs.
  if (window.top === window ||
      new URLSearchParams(location.search).get('rmfsLocate') !== '1' ||
      location.ancestorOrigins?.[0] !== 'https://app.flightschedulepro.com') return;

  const style = document.createElement('style');
  style.dataset.rmfsLocateMap = '1';
  style.textContent = `
    #selected_infoblock, #highlighted_infoblock, #sidebar_container,
    #header_top, #header_side, #splitter, #tabs, #filterButton,
    #altitude_chart, #toggle_sidebar_control, #settings_infoblock,
    #tracking_leaderboard_container, #adsbexchange_medrec_atf,
    #adsbexchange_right_rail_1, #adsbexchange_right_rail_2,
    #adsbexchange_left_rail, #adsbexchange_full_details_leaderboard,
    #adsbexchange_full_details_footer, #FreeStarVideoAdContainer_Slider,
    #FreeStarVideoAdContainer_Slider_mw, #adsbexchange_1x1_bouncex,
    div._1mbd8ky {
      display: none !important;
    }
    .ol-scale-line { left: 8px !important; }
    #credits { left: 5px !important; bottom: 28px !important; }
  `;
  function install() {
    if (!document.documentElement) return false;
    document.documentElement.appendChild(style);
    return true;
  }
  if (!install()) {
    const observer = new MutationObserver(() => {
      if (install()) observer.disconnect();
    });
    observer.observe(document, {childList: true});
  }

  // Aircraft telemetry stays provider-owned; only coordinates go to the town lookup.
  const summary = document.createElement('div');
  summary.id = 'rmfs-locate-distance';
  summary.style.cssText = 'position:fixed;top:72px;left:14px;z-index:100000;background:linear-gradient(145deg,#fffffff2,#eef5f0e6);color:#203340;border:1px solid #fff;border-radius:16px;padding:12px 15px;max-width:calc(100vw - 60px);font:14px system-ui;box-shadow:0 8px 24px #18344b26,inset 0 1px 0 #fff;backdrop-filter:blur(18px) saturate(1.3);-webkit-backdrop-filter:blur(18px) saturate(1.3);pointer-events:none';
  const distance = document.createElement('strong');
  const town = document.createElement('div');
  town.style.cssText='margin-top:4px;font-size:13px';
  const note = document.createElement('div');
  note.style.cssText = 'margin-top:5px;font-size:11px;color:#526577;line-height:1.45;max-width:310px';
  const credit = document.createElement('div');
  credit.style.cssText='margin-top:5px;font-size:10px;pointer-events:auto';
  for(const [label,url] of [['Geoapify','https://www.geoapify.com/'],['© OpenStreetMap','https://www.openstreetmap.org/copyright']]){
    const link=document.createElement('a');link.textContent=label;link.href=url;link.target='_blank';link.rel='noopener';link.style.color='#526577';
    if(credit.childNodes.length)credit.append(' · ');credit.append(link);
  }
  credit.hidden=true;
  summary.append(distance, town, note, credit);
  let apiTown=null, pending=false, nextLookup=0;
  const cell=(lat,lon)=>`${Math.round(lat*50)},${Math.round(lon*50)}`;
  function lookup(result){
    if(!result.fresh || document.hidden || pending || Date.now()<nextLookup)return;
    const key=cell(result.lat,result.lon);
    if(apiTown?.key===key && Date.now()-apiTown.time<86400000)return;
    pending=true;nextLookup=Date.now()+30000;
    Promise.resolve().then(()=>chrome.runtime.sendMessage({type:'rmfs-locate-town',lat:result.lat,lon:result.lon})).then(response=>{
      if(response?.town)apiTown={key,text:response.town,time:Date.now()};
    }).catch(()=>{}).finally(()=>{pending=false;});
  }
  const weather=document.createElement('button');
  weather.type='button';weather.id='rmfs-locate-weather';
  weather.style.cssText='position:fixed;left:14px;bottom:65px;z-index:100000;padding:10px 14px;border:1px solid #fff;border-radius:13px;background:#fffffff2;color:#203340;font:14px system-ui;box-shadow:0 5px 14px #142e4320;cursor:pointer';
  function radarControl(){
    const label=[...document.querySelectorAll('.layer-switcher label')].find(el=>el.textContent.trim()==='NEXRAD');
    const input=label?.htmlFor?document.getElementById(label.htmlFor):null;
    return input?.type==='checkbox'?input:null;
  }
  function syncWeather(){
    const input=radarControl(),on=Boolean(input?.checked);
    weather.disabled=!input||input.disabled;
    weather.textContent=input?(on?'Weather: On':'Weather: Off'):'Weather unavailable';
    weather.setAttribute('aria-pressed',String(on));
    weather.title='Toggle NEXRAD precipitation radar';
    weather.style.background=on?'#01456a':'#fffffff2';weather.style.color=on?'#fff':'#203340';
  }
  weather.addEventListener('click',event=>{
    event.stopPropagation();const input=radarControl();
    if(input&&!input.disabled)input.click();
    syncWeather();
  });
  const read = id => document.getElementById(id)?.textContent?.trim() || '';
  function update() {
    if (!document.body) return;
    if (!summary.isConnected) document.body.append(summary);
    if (!weather.isConnected) document.body.append(weather);
    syncWeather();
    const result = globalThis.rmfsLocateDistance.display({
      position: read('selected_position'), seen: read('selected_seen_pos'),
      epoch: read('selected_pos_epoch')
    });
    distance.textContent = result.distance;
    const matched=Number.isFinite(result.lat)&&apiTown?.key===cell(result.lat,result.lon)&&Date.now()-apiTown.time<86400000;
    town.textContent=matched?apiTown.text:(result.town||'');town.hidden=!town.textContent;
    credit.hidden=!matched;
    lookup(result);
    note.textContent = result.note;
    note.hidden = !result.note;
  }
  update();
  setInterval(update, 1000);
})();
