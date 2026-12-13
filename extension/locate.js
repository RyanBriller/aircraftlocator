'use strict';
(() => {
  const badge = 'data-rmfs-locate';
  const selector = '[' + badge + ']';
  const cal = '[data-rmfs-calendar],.fc,.k-scheduler,.dx-scheduler,.e-schedule,.rbc-calendar,[data-testid*="calendar" i],[data-testid*="scheduler" i],[role="grid"][aria-label*="schedule" i],[aria-label="Schedule" i],[aria-label="Calendar" i]';
  const header = 'th,[role="rowheader"],[role="columnheader"],.fc-resource,.fc-datagrid-cell,.fc-resource-cell,.k-scheduler-groupcolumn,.k-scheduler-row-header,.dx-scheduler-group-header,.e-resource-cells,.rbc-label,[data-resource-id],[data-testid*="resource-label" i],[data-testid*="resource-header" i],[class*="resource-header" i],[class*="resource-label" i],[class*="aircraft-label" i],[class*="tail-number" i]';
  const excluded = 'nav,form,aside,input,textarea,select,[contenteditable="true"],script,style,[role="menu"],[role="dialog"],[hidden],[aria-hidden="true"],.fc-event,.k-event,.e-appointment,.dx-scheduler-appointment,.rbc-event,[data-testid*="reservation-card" i],'+selector;
  const interactive = 'a,button,[role="button"],[role="link"]';
  const tailOnly = /^N(?=[A-Z0-9]{1,5}$)[1-9][0-9]{0,4}[A-HJ-NP-Z]{0,2}$/;
  const overlays = new WeakMap();
  const spaceAttr = "data-rmfs-pin-space";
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
  function layerFor(doc){
    let state=overlays.get(doc);
    if(!state){
      const layer=doc.createElement('div');
      layer.setAttribute('data-rmfs-pin-layer','');
      state={layer,pins:new Map(),spaces:new Set()};
      overlays.set(doc,state);
    }
    if(!state.layer.isConnected)doc.body.append(state.layer);
    return state;
  }
  function clear(state){
    if(!state)return;
    for(const e of state.spaces)e.removeAttribute(spaceAttr);
    state.spaces.clear();
    state.pins.clear();
    state.layer.remove();
  }
  function placement(doc,n,hit,group){
    const p=n.parentElement, view=doc.defaultView;
    const range=doc.createRange();
    if(typeof range.setStart!=='function'||typeof range.getBoundingClientRect!=='function')return null;
    range.setStart(n,hit.start);range.setEnd(n,hit.end);
    const r=range.getBoundingClientRect();
    if(!r.width||!r.height)return null;
    let leftLimit=0,rightLimit=view.innerWidth,topLimit=0,bottomLimit=view.innerHeight;
    for(let e=p;e&&e!==doc.body;e=e.parentElement){
      const st=view.getComputedStyle(e);
      if(!/(auto|scroll|hidden|clip)/.test(st.overflowX+' '+st.overflowY))continue;
      const eb=e.getBoundingClientRect();
      if(/(auto|scroll|hidden|clip)/.test(st.overflowX)){leftLimit=Math.max(leftLimit,eb.left);rightLimit=Math.min(rightLimit,eb.right);}
      if(/(auto|scroll|hidden|clip)/.test(st.overflowY)){topLimit=Math.max(topLimit,eb.top);bottomLimit=Math.min(bottomLimit,eb.bottom);}
    }
    if(r.right<leftLimit||r.left>rightLimit||r.bottom<=topLimit||r.top>=bottomLimit)return null;
    const gap=4;
    const pinSize=16;
    // Use the text box, not the resource column or row width. A plain
    // call sign gets the slot right after it; if FSP put the qualifier
    // in the same text node, use the end of that short label.
    const suffix=n.nodeValue.slice(hit.end);
    let textRight=r.right;
    if(suffix.trim()){
      const endRange=doc.createRange();
      const end=n.nodeValue.trimEnd().length;
      endRange.setStart(n,end-1);endRange.setEnd(n,end);
      const endRect=endRange.getBoundingClientRect();
      if(endRect.width&&Math.abs(endRect.top-r.top)<r.height)textRight=endRect.right;
    }
    const x=Math.min(textRight+gap,rightLimit-pinSize);
    const y=(r.top+r.bottom-pinSize)/2;
    if(x<leftLimit||x+16>rightLimit||y<topLimit||y+16>bottomLimit)return null;
    return {x,y};
  }
  function add(doc,tail) {
    const link=doc.createElement('a');
    link.setAttribute(badge,tail);
    link.href=locateUrl(tail);
    link.target='_blank';
    link.rel='noopener noreferrer';
    link.referrerPolicy='no-referrer';
    link.title='Locate '+tail+' on ADS-B Exchange';
    link.setAttribute('aria-label',link.title+' (new tab)');
    const ns='http://www.w3.org/2000/svg',svg=doc.createElementNS(ns,'svg'),pin=doc.createElementNS(ns,'path'),dot=doc.createElementNS(ns,'circle');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
    pin.setAttribute('d','M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z');
    dot.setAttribute('cx','12');dot.setAttribute('cy','10');dot.setAttribute('r','2.5');
    svg.append(pin,dot);link.append(svg);
    for(const evt of ['click','auxclick','dblclick','pointerdown','mousedown','touchstart','keydown','keyup']) link.addEventListener(evt,e=>e.stopPropagation());
    return link;
  }
  function scan(doc,loc) {
    const previous=overlays.get(doc);
    if(doc.hidden||doc.visibilityState==='hidden')return previous?.pins.size??0;
    const route=routeTest(loc), heading=[...doc.querySelectorAll('h1,h2,[role="heading"]')].some(n=>/^(?:flight )?(schedule|calendar)$/i.test(clean(n.textContent)));
    if(!route&&!heading){clear(previous);return 0;}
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
    const state=layerFor(doc),spaces=new Set(),next=new Map();
    for(const claims of candidates.values()){
      for(const {n,hit} of claims.values()){
        const p=n.parentElement;
        if(p&&/^(SPAN|B|STRONG|SMALL|EM)$/.test(p.tagName)&&p.childNodes.length===1&&hit.start<=n.nodeValue.search(/\S/))spaces.add(p);
      }
    }
    for(const prior of state.spaces)if(!spaces.has(prior))prior.removeAttribute(spaceAttr);
    for(const e of spaces)if(!e.hasAttribute(spaceAttr))e.setAttribute(spaceAttr,'');
    state.spaces=spaces;
    for(const [group,claims] of candidates){
      for(const {n,hit} of claims.values()){
        if(!n.isConnected)continue;
        const xy=placement(doc,n,hit,group);
        if(!xy)continue;
        const old=state.pins.get(n);
        const pin=old?.getAttribute(badge)===hit.tail?old:add(doc,hit.tail);
        if(!pin.isConnected)state.layer.append(pin);
        pin.style.left=xy.x.toFixed(2)+'px';pin.style.top=xy.y.toFixed(2)+'px';
        next.set(n,pin);
      }
    }
    for(const [n,pin] of state.pins)if(next.get(n)!==pin)pin.remove();
    state.pins=next;
    return next.size;
  }
  if(typeof module==='object'&&module.exports)module.exports={scan,matchTail,locateUrl,routeTest};
  if(typeof document==='undefined'||!document.body)return;
  let frame=0,last=location.href;
  const queue=()=>{if(!frame&&!document.hidden)frame=requestAnimationFrame(()=>{frame=0;scan(document,location);});};
  const isOwn=n=>n.nodeType===1&&(n.matches?.('[data-rmfs-pin-layer],'+selector)||n.closest?.('[data-rmfs-pin-layer]'));
  const observer=new MutationObserver(records=>{
    if(records.some(r=>!isOwn(r.target)&&(r.type!=='childList'||[...r.addedNodes,...r.removedNodes].some(n=>!isOwn(n)))))queue();
  });
  observer.observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['hidden','aria-hidden','class','style']});
  addEventListener('hashchange',queue);addEventListener('popstate',queue);
  addEventListener('focus',queue);addEventListener('pageshow',queue);
  document.addEventListener('visibilitychange',queue);
  document.addEventListener('scroll',queue,{capture:true,passive:true});
  addEventListener('resize',queue,{passive:true});
  setInterval(()=>{if(location.href!==last){last=location.href;queue();}},1000);
  queue();
})();
