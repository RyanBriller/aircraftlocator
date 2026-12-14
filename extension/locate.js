'use strict';
(() => {
  const badge = 'data-rmfs-locate';
  const selector = '[' + badge + ']';
  // FSP uses Bryntum; its scheduler can be outside an empty legacy main.
  const cal = '.b-scheduler,[data-rmfs-calendar],.fc,.k-scheduler,.dx-scheduler,.e-schedule,.rbc-calendar,[data-testid*="calendar" i],[data-testid*="scheduler" i],[role="grid"][aria-label*="schedule" i],[aria-label="Schedule" i],[aria-label="Calendar" i]';
  const header = 'th,[role="rowheader"],[role="columnheader"],.fc-resource,.fc-datagrid-cell,.fc-resource-cell,.k-scheduler-groupcolumn,.k-scheduler-row-header,.dx-scheduler-group-header,.e-resource-cells,.rbc-label,[data-resource-id],[data-testid*="resource-label" i],[data-testid*="resource-header" i],[class*="resource-header" i],[class*="resource-label" i],[class*="aircraft-label" i],[class*="tail-number" i]';
  const excluded = '.modal-content[ng-controller="ReservationModal.ShellCtrl"],nav,form,aside,input,textarea,select,[contenteditable="true"],script,style,[role="menu"],[role="dialog"],[hidden],[aria-hidden="true"],.fc-event,.k-event,.e-appointment,.dx-scheduler-appointment,.rbc-event,[data-testid*="reservation-card" i],'+selector;
  const interactive = 'a,button,[role="button"],[role="link"]';
  const tailOnly = /^N(?=[A-Z0-9]{1,5}$)[1-9][0-9]{0,4}[A-HJ-NP-Z]{0,2}$/;
  const records = new WeakMap();
  const pins = new WeakSet();
  const clean = value => String(value ?? '').replace(/\s+/g, ' ').trim();
  const routeTest = loc => /(?:^|[\/#?=&])(?:schedule|calendar|scheduler)(?:$|[\/#?=&-])/i.test(loc.pathname + loc.search + loc.hash);
  function matchTail(raw, inHeader) {
    const pattern = /(^|[^A-Za-z0-9])(N[1-9][0-9]{0,4}[A-HJ-NP-Z]{0,2})(?![A-Za-z0-9])/ig;
    for(const m of raw.matchAll(pattern)) {
      const tail = m[2].toUpperCase(), start=m.index+m[1].length, end=start+tail.length;
      if (!tailOnly.test(tail)) continue;
      // A generic calendar node must look like a short aircraft label,
      // not notes or names that happen to contain a registration.
      const before=raw.slice(0,start),after=raw.slice(end);
      if(!inHeader && (raw.length>110 || !/^\s*(?:(?:aircraft|tail(?: number)?)\s*[:#-]?\s*)?\(?\s*$/i.test(before) ||
        !/^\s*(?:$|[·|:/()–—-]|(?:Cessna|Piper|Diamond|Cirrus|Mooney|Beechcraft|Tecnam)\b)/i.test(after))) continue;
      if(!inHeader && /^\s*[/-]\s*[0-9]/.test(after)) continue;
      return {tail,start,end};
    }
    return null;
  }
  function locateUrl(tail) {
    if (!tailOnly.test(tail)) throw new TypeError('Invalid US aircraft registration');
    return 'https://globe.adsbexchange.com/?reg=' + encodeURIComponent(tail);
  }
  function visible(doc,node) {
    const parent=node.parentElement, view=doc.defaultView;
    if(!parent||parent.closest(excluded))return false;
    if(!view?.getComputedStyle)return true;
    const style=view.getComputedStyle(parent);
    // Scroll panes virtualize and clip labels. A connected label need not
    // have a rendered rectangle at the instant it is discovered.
    return style.visibility!=='hidden'&&style.display!=='none';
  }
  function anchorFor(doc,node){
    const p=node.parentElement;
    if(!p)return null;
    let button=p.closest(interactive);
    if(button){
      while(button.parentElement?.closest(interactive))button=button.parentElement.closest(interactive);
      return button;
    }
    const oneText=p.childNodes.length===1;
    const inline=/^(B|STRONG|SPAN|EM|SMALL)$/.test(p.tagName)
      && !/^(block|flex|grid|table)$/.test(doc.defaultView?.getComputedStyle?.(p)?.display??'');
    return oneText&&inline?p:node;
  }
  function add(doc,tail) {
    const link=doc.createElement('a');
    link.setAttribute(badge,tail);
    pins.add(link);
    link.href=locateUrl(tail);
    link.target='_blank';
    link.rel='noopener noreferrer';
    link.referrerPolicy='no-referrer';
    link.title='Locate '+tail+' on ADS-B Exchange';
    link.setAttribute('aria-label',link.title+' (popup map)');
    const ns='http://www.w3.org/2000/svg',svg=doc.createElementNS(ns,'svg'),pin=doc.createElementNS(ns,'path'),dot=doc.createElementNS(ns,'circle');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
    pin.setAttribute('d','M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z');
    dot.setAttribute('cx','12');dot.setAttribute('cy','10');dot.setAttribute('r','2.5');
    svg.append(pin,dot);link.append(svg);
    for(const evt of ['click','auxclick','dblclick','pointerdown','mousedown','touchstart','keydown','keyup']) link.addEventListener(evt,e=>e.stopPropagation());
    return link;
  }
  const reservationRecords = new WeakMap();
  function scanReservation(doc) {
    const previous=reservationRecords.get(doc)||new Map(), next=new Map();
    const scopes=doc.querySelectorAll('.modal-content[ng-controller="ReservationModal.ShellCtrl"] .item.aircraft [aircraft-summary]');
    for(const scope of scopes){
      const walker=doc.createTreeWalker(scope,4);
      for(let node=walker.nextNode();node;node=walker.nextNode()){
        const parent=node.parentElement;
        if(!parent||parent.closest('[hidden],[aria-hidden="true"],.ng-hide,input,textarea,select,script,style,'+selector))continue;
        const style=doc.defaultView?.getComputedStyle?.(parent);
        if(style?.display==='none'||style?.visibility==='hidden')continue;
        const hit=matchTail(clean(node.nodeValue),true);
        if(!hit)continue;
        const anchor=anchorFor(doc,node);
        if(!anchor?.parentNode)continue;
        const old=previous.get(anchor), pin=old?.tail===hit.tail?old.pin:add(doc,hit.tail);
        if(anchor.nextSibling!==pin)anchor.parentNode.insertBefore(pin,anchor.nextSibling);
        next.set(anchor,{pin,tail:hit.tail});
        break;
      }
    }
    for(const [anchor,{pin}] of previous)if(next.get(anchor)?.pin!==pin)pin.remove();
    reservationRecords.set(doc,next);
    return next.size;
  }
  function scan(doc,loc) {
    scanReservation(doc);
    const prior=records.get(doc)??new Map();
    if(doc.hidden||doc.visibilityState==='hidden')return prior.size;
    const route=routeTest(loc), heading=[...doc.querySelectorAll('h1,h2,[role="heading"]')].some(n=>/^(?:flight )?(schedule|calendar)$/i.test(clean(n.textContent)));
    if(!route&&!heading){
      for(const {pin} of prior.values())pin.remove();
      records.delete(doc);
      return 0;
    }
    const calendars=[...doc.querySelectorAll(cal)].filter(el=>!el.closest(excluded));
    // The time grid and sticky aircraft list can be siblings. Finding a
    // scheduler grid is not proof that it contains every resource label.
    const main=[...doc.querySelectorAll('main,[role="main"],#schedule,#calendar')];
    const scopes=[...new Set([...main,...calendars])];
    const roots=scopes.filter(el=>!scopes.some(other=>other!==el&&other.contains(el)));
    if((route||heading)&&doc.body&&!roots.includes(doc.body)){
      const gridsOutsideMain=calendars.some(grid=>!main.some(area=>area.contains(grid)));
      if(!main.length||gridsOutsideMain) roots.splice(0,roots.length,doc.body);
    }
    const candidates=new Map();
    for(const root of roots) {
      if(!root.isConnected)continue;
      const walker=doc.createTreeWalker(root,4);
      for(let n=walker.nextNode();n;n=walker.nextNode()){
        if(!n.nodeValue||n.nodeValue.length>200||!/[nN][1-9]/.test(n.nodeValue)||!visible(doc,n))continue;
        const p=n.parentElement,h=p.closest(header);
        const hit=matchTail(n.nodeValue,Boolean(h));
        if(!hit)continue;
        const k=p.closest(interactive)||h||p;
        let claims=candidates.get(k);
        if(!claims)candidates.set(k,claims=new Map());
        const score=(clean(n.nodeValue).toUpperCase()===hit.tail?3:0)+(hit.start===0?1:0);
        if(!claims.has(hit.tail)||claims.get(hit.tail).score<score)claims.set(hit.tail,{n,hit,score});
      }
    }
    const next=new Map();
    for(const claims of candidates.values()){
      for(const {n,hit} of claims.values()){
        if(!n.isConnected)continue;
        const anchor=anchorFor(doc,n);
        if(!anchor?.parentNode||next.has(anchor))continue;
        const previous=prior.get(anchor);
        const pin=previous?.tail===hit.tail?previous.pin:add(doc,hit.tail);
        if(anchor.nextSibling!==pin)anchor.parentNode.insertBefore(pin,anchor.nextSibling);
        next.set(anchor,{pin,tail:hit.tail});
      }
    }
    for(const [anchor,{pin}] of prior)if(next.get(anchor)?.pin!==pin)pin.remove();
    records.set(doc,next);
    return next.size;
  }
  let overlay=null;
  function openOverlay(tail,trigger) {
    if(!tailOnly.test(tail))return;
    if(!overlay?.host.isConnected){
      const host=document.createElement('div');
      host.setAttribute('data-rmfs-locate-panel','');
      host.style.cssText='all:initial!important;position:fixed!important;inset:16px 16px auto auto!important;width:min(760px,calc(100vw - 32px))!important;height:min(640px,calc(100vh - 32px))!important;z-index:2147483647!important;display:block!important;';
      const shadow=host.attachShadow({mode:'closed'});
      const style=document.createElement('style');
      style.textContent=`
        :host{color-scheme:light}
        .panel{position:relative;height:100%;background:#eef2f5;border:1px solid #fff9;border-radius:22px;overflow:hidden;box-shadow:0 28px 65px -16px #17283e66,0 8px 22px -10px #17283e55,0 0 0 1px #23374c12;font:14px system-ui}
        header{position:absolute;inset:14px 14px auto;z-index:2;display:flex;align-items:center;gap:8px;pointer-events:none}
        strong,button,a{box-sizing:border-box;background:linear-gradient(145deg,#fffffff5,#eff5f0e8);color:#203340;border:1px solid #fff;border-radius:13px;box-shadow:0 5px 14px #142e4320,inset 0 1px 0 #fff;backdrop-filter:blur(18px) saturate(1.3);-webkit-backdrop-filter:blur(18px) saturate(1.3)}
        strong{margin-right:auto;padding:10px 14px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;letter-spacing:.02em}
        button,a{font:inherit;cursor:pointer;padding:9px 12px;text-decoration:none;pointer-events:auto;white-space:nowrap;transition:transform .15s,box-shadow .15s}
        button:hover,a:hover{transform:translateY(-1px);box-shadow:0 8px 18px #142e4330,inset 0 1px 0 #fff}
        button:active,a:active{transform:translateY(1px)}
        button:focus-visible,a:focus-visible{outline:3px solid #3185bd;outline-offset:2px}
        iframe{display:block;width:100%;height:100%;border:0;background:#eef1ed}
        .restart{position:absolute;bottom:14px;right:14px;z-index:2;font-size:12px}
        footer{position:absolute;bottom:65px;left:14px;right:14px;padding:10px 14px;border-radius:12px;background:#fffffff2;color:#33495c;font-size:12px;box-shadow:0 4px 16px #0002}
        @media(prefers-reduced-motion:reduce){button,a{transition:none}}
      `;
      const panel=document.createElement('section');panel.className='panel';panel.setAttribute('role','dialog');panel.setAttribute('aria-label','RMFS Locate aircraft map');
      const header=document.createElement('header');
      const title=document.createElement('strong');
      const external=document.createElement('a');external.textContent='Open tab';external.target='_blank';external.rel='noopener noreferrer';external.referrerPolicy='no-referrer';
      const refresh=document.createElement('button');refresh.type='button';refresh.textContent='Refresh';refresh.title='Reload just this map';
      const pireps=document.createElement('a');pireps.textContent='PIREPs';pireps.href='https://aviationweather.gov/data/pirep/';pireps.target='_blank';pireps.rel='noopener noreferrer';pireps.title='Open Aviation Weather Center pilot reports in a new tab';
      const close=document.createElement('button');close.type='button';close.textContent='Close';
      const frame=document.createElement('iframe');frame.referrerPolicy='no-referrer';frame.setAttribute('allow','geolocation \'none\'; camera \'none\'; microphone \'none\'');
      const footer=document.createElement('footer');footer.hidden=true;
      const restart=document.createElement('button');restart.type='button';restart.className='restart';restart.textContent='Restart extension';
      restart.title='Reload installed extension files, then refresh FSP to reconnect';
      restart.addEventListener('click',async event=>{
        if(!event.isTrusted||restart.disabled)return;
        restart.disabled=true;footer.hidden=false;
        footer.textContent='Restarting extension…';
        try{
          const result=await chrome.runtime.sendMessage({type:'rmfs-locate-restart'});
          if(!result?.ok)throw new Error('Restart unavailable');
          footer.textContent='Restart requested. Refresh FSP when you are ready to reconnect the pins.';
          restart.textContent='Refresh FSP to reconnect';
        }catch{
          footer.textContent='Could not restart. Refresh FSP to reconnect, then try again. If needed, reload RMFS Locate from Chrome Extensions.';
          restart.disabled=false;
        }
      });
      header.append(title,refresh,pireps,external,close);panel.append(header,frame,footer,restart);shadow.append(style,panel);
      for(const type of ['pointerdown','pointerup','mousedown','mouseup','click','auxclick','dblclick','keydown','keyup'])host.addEventListener(type,e=>e.stopPropagation());
      const state={host,frame,title,external,close,trigger,tail:null};
      const dismiss=()=>{host.remove();if(state.trigger?.isConnected)state.trigger.focus();overlay=null;};
      close.addEventListener('click',dismiss);
      refresh.addEventListener('click',()=>{
        // Recreate the cross-origin frame, even if its renderer has stalled.
        // This works without the extension service worker or touching FSP.
        const replacement=state.frame.cloneNode(false);
        state.frame.replaceWith(replacement);
        state.frame=replacement;
        footer.hidden=true;
      });
      shadow.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();dismiss();}});
      document.documentElement.append(host);overlay=state;
    }
    overlay.trigger=trigger;overlay.title.textContent=tail;overlay.external.href=locateUrl(tail);overlay.frame.title='ADS-B Exchange map for '+tail;
    if(overlay.tail!==tail){overlay.frame.src=locateUrl(tail)+'&hideSidebar&hideButtons&altitudeChart=0&zoom=11&enableLabels&extendedLabels=1&monochromeMarkers=1879C9&outlineColor=FFFFFF&outlineWidth=1&iconScale=1.2&rmfsLocate=1';overlay.tail=tail;}
    overlay.close.focus({preventScroll:true});
  }

  function pinEvent(e,runtime){
    // Stop FSP's calendar handlers before the event reaches its document.
    // Only an actual pointer or keyboard action on an extension-created pin
    // can request a tab; the page cannot supply its own URL.
    if(e.isTrusted!==true)return;
    const pin=e.target?.closest?.(selector);
    if(!pin||!pins.has(pin)||!pin.isConnected)return;
    if(e.type==='click'&&e.button!==0)return;
    if(e.type==='auxclick'&&e.button!==1)return;
    if(e.type==='click'||e.type==='auxclick'){
      if(e.type==='click'&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){
        e.preventDefault();e.stopImmediatePropagation();openOverlay(pin.getAttribute(badge),pin);return;
      }
      if(!runtime?.sendMessage)return;
      const tail=pin.getAttribute(badge);
      if(!tailOnly.test(tail??''))return;
      e.preventDefault();e.stopImmediatePropagation();
      try{
        runtime.sendMessage({type:'rmfs-locate-open',tail,background:e.type==='auxclick'||e.ctrlKey||e.metaKey}).then(result=>{
          if(!result?.ok)pin.title='Could not open ADS-B Exchange. Right-click to open the link, or reload the extension and refresh FSP.';
        }).catch(()=>{pin.title='Reload the extension and refresh FSP to open ADS-B Exchange.';});
      }catch{pin.title='Reload the extension and refresh FSP to open ADS-B Exchange.';}
    }else if(e.type==='dblclick'||e.button===0||e.button===1){
      e.stopImmediatePropagation();
    }
  }
  if(typeof module==='object'&&module.exports)module.exports={scan,scanReservation,matchTail,locateUrl,routeTest,pinEvent};
  if(typeof document==='undefined')return;
  for(const type of ['pointerdown','pointerup','mousedown','mouseup','click','auxclick','dblclick']){
    addEventListener(type,e=>pinEvent(e,globalThis.chrome?.runtime),{capture:true});
  }
  function start(){
    if(!document.body)return;
  let frame=0,last=location.href;
  const queue=()=>{if(!frame&&!document.hidden)frame=requestAnimationFrame(()=>{frame=0;scan(document,location);});};
  const isPin=n=>n.nodeType===1&&n.hasAttribute(badge);
  const observer=new MutationObserver(changes=>{
    if(changes.some(r=>{
      if(r.target.closest?.(selector))return false;
      if(r.type!=='childList')return true;
      // Own insertions do not trigger another pass. Removals and recycled
      // labels do, so a recreated calendar row gets its pin back.
      return r.removedNodes.length>0||[...r.addedNodes].some(n=>!isPin(n));
    }))queue();
  });
  observer.observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['hidden','aria-hidden','class','style']});
  addEventListener('hashchange',queue);addEventListener('popstate',queue);
  addEventListener('focus',queue);addEventListener('pageshow',queue);
  document.addEventListener('visibilitychange',queue);
  setInterval(()=>{if(location.href!==last){last=location.href;queue();}},1000);
    queue();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});
  else start();
})();
