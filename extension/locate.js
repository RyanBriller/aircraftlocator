'use strict';
(() => {
  const badge = 'data-rmfs-locate';
  const calSelector = '[data-rmfs-calendar], .fc, .k-scheduler, .dx-scheduler, .e-schedule, .rbc-calendar, [aria-label="Schedule" i], [aria-label="Calendar" i], [role="grid"][aria-label*="schedule" i]';
  const headerSelector = 'th,[role="rowheader"],[role="columnheader"],.fc-resource,.fc-datagrid-cell,.k-scheduler-groupcolumn,.k-scheduler-row-header,.dx-scheduler-group-header,.e-resource-cells,.rbc-label';
  const excluded = 'nav,form,input,textarea,select,[contenteditable="true"],script,style,[role="menu"],[role="dialog"],[hidden],[aria-hidden="true"]';
  const interactive = 'a,button,[role="button"],[role="link"]';
  const tailOnly = /^N(?=[A-Z0-9]{1,5}$)[1-9][0-9]{0,4}[A-HJ-NP-Z]{0,2}$/;
  const labelTail = /^N[1-9][0-9]{0,4}[A-HJ-NP-Z]{0,2}(?=$|[\s()·/–—-])/;
  const clean = value => String(value ?? '').replace(/\s+/g, ' ').trim();
  function readTail(value, exact = false) {
    const text = clean(value);
    if (exact && !tailOnly.test(text)) return null;
    const head = text.match(labelTail)?.[0];
    return head && tailOnly.test(head) ? head : null;
  }
  function locateUrl(tail) {
    if (!tailOnly.test(tail)) throw new TypeError('Invalid US aircraft registration');
    return 'https://globe.adsbexchange.com/?reg=' + encodeURIComponent(tail);
  }
  const scheduleRoute = loc => /(?:^|[\/#?=&])(?:schedule|calendar|scheduler)(?:$|[\/#?=&-])/i.test(loc.pathname + loc.search + loc.hash);
  function placement(el, header) {
    // Do not put an anchor inside the scheduler's own buttons or links.
    let target = el.closest(interactive) || el;
    while (target.parentElement?.closest(interactive)) target = target.parentElement.closest(interactive);
    return target === header || /^(TH|TD|TR|TABLE|TBODY|THEAD|TFOOT)$/.test(target.tagName)
      ? { target, inside: true } : { target, inside: false };
  }
  function onScreen(el) {
    return (!el.getClientRects || el.getClientRects().length > 0)
      && (!el.ownerDocument.defaultView?.getComputedStyle || el.ownerDocument.defaultView.getComputedStyle(el).visibility !== 'hidden');
  }
  function put(doc, current, tail) {
    const {target,inside} = current;
    const neighbor = inside ? target.lastElementChild : target.nextElementSibling;
    if (neighbor?.hasAttribute(badge)) {
      if (neighbor.getAttribute(badge) === tail) return neighbor;
      neighbor.remove();
    }
    const link = doc.createElement('a');
    link.setAttribute(badge,tail);
    link.href = locateUrl(tail);
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.referrerPolicy = 'no-referrer';
    link.textContent = 'Locate';
    link.title = 'Open ' + tail + ' on ADS-B Exchange in a new tab';
    link.setAttribute('aria-label', link.title);
    // Keep scheduler row activation and drag handlers from treating this as
    // a scheduling gesture. Preserve the browser's native link behavior.
    for (const evt of ['click','auxclick','dblclick','pointerdown','mousedown','touchstart','keydown','keyup']) {
      link.addEventListener(evt, e => e.stopPropagation());
    }
    if (inside) target.appendChild(link); else target.after(link);
    return link;
  }
  function scan(doc, loc) {
    const existing = doc.querySelectorAll('['+badge+']');
    // Explicitly gate off-calendar pages even if they happen to show tails.
    const route = scheduleRoute(loc);
    const scheduleHeading = [...doc.querySelectorAll('h1,h2,[role="heading"]')].some(n=>/^(?:flight )?(schedule|calendar)$/i.test(clean(n.textContent)));
    if (!route && !scheduleHeading) { existing.forEach(n=>n.remove()); return 0; }
    const calendars = [...doc.querySelectorAll(calSelector)].filter(el=>!el.closest('nav,form,[role="dialog"]'));
    const roots = calendars.length ? calendars : [...doc.querySelectorAll('main,[role="main"],#schedule,#calendar')];
    if (!roots.length && route && doc.body) roots.push(doc.body);
    const selected = new Map();
    for (const root of roots) {
      const headers = [...root.querySelectorAll(headerSelector)];
      for (const h of headers) {
        if (h.closest(excluded) || !onScreen(h)) continue;
        const leaves = [...h.querySelectorAll('a,button,span,strong,b,label,div')];
        const named = leaves.find(el=>!el.hasAttribute(badge)&&!el.closest(excluded)&&!el.firstElementChild&&readTail(el.textContent)&&onScreen(el));
        const direct = [...h.childNodes].filter(n=>n.nodeType===3).map(n=>n.nodeValue).join(' ');
        const tail = readTail(named?.textContent) || readTail(direct) || readTail(h.textContent,true);
        if (!tail) continue;
        const pos = placement(named || h,h);
        selected.set(pos.target,{pos,tail});
      }
      // FSP's layout can change between calendar views. Fall back only to
      // short visible labels in a calendar area, never free-form event text.
      for (const el of root.querySelectorAll('a,button,span,strong,b,label,div')) {
        if (el.hasAttribute(badge) || el.closest(headerSelector+','+excluded) || el.children.length) continue;
        const tail = readTail(el.textContent,true);
        if (!tail || !onScreen(el)) continue;
        const pos = placement(el,null);
        if (!selected.has(pos.target)) selected.set(pos.target,{pos,tail});
      }
    }
    const keep = new Set();
    for (const {pos,tail} of selected.values()) keep.add(put(doc,pos,tail));
    for (const link of existing) if (!keep.has(link)) link.remove();
    return keep.size;
  }
  // A test-only export for the local synthetic-calendar suite.
  if (typeof module === 'object' && module.exports) module.exports={readTail,locateUrl,scheduleRoute,scan};
  if (typeof document === 'undefined' || !document.body) return;
  let timer=0,lastUrl=location.href;
  const queue=()=>{if(!timer) timer=setTimeout(()=>{timer=0;scan(document,location);},110);};
  const isOwnNode=n=>n.nodeType===1&&n.hasAttribute(badge);
  const observe = new MutationObserver(records=>{
    if(records.some(r=>r.type==='characterData'||r.type==='attributes'||[...r.addedNodes,...r.removedNodes].some(n=>!isOwnNode(n))))queue();
  });
  observe.observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['hidden','aria-hidden']});
  addEventListener('hashchange',queue);
  addEventListener('popstate',queue);
  setInterval(()=>{if(location.href!==lastUrl){lastUrl=location.href;queue();}},1000);
  queue();
})();
