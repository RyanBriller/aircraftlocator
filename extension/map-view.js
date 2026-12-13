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

  // Read only the provider's existing selected-aircraft display; no extra requests.
  const summary = document.createElement('div');
  summary.id = 'rmfs-locate-distance';
  summary.style.cssText = 'position:fixed;top:72px;left:14px;z-index:100000;background:linear-gradient(145deg,#fffffff2,#eef5f0e6);color:#203340;border:1px solid #fff;border-radius:16px;padding:12px 15px;max-width:calc(100vw - 60px);font:14px system-ui;box-shadow:0 8px 24px #18344b26,inset 0 1px 0 #fff;backdrop-filter:blur(18px) saturate(1.3);-webkit-backdrop-filter:blur(18px) saturate(1.3);pointer-events:none';
  const distance = document.createElement('strong');
  const town = document.createElement('div');
  town.style.cssText='margin-top:4px;font-size:13px';
  const attribution = document.createElement('div');
  attribution.textContent='Town data: GeoNames';
  attribution.style.cssText='margin-top:4px;font-size:9px;color:#647587';
  const note = document.createElement('div');
  note.style.cssText = 'margin-top:5px;font-size:11px;color:#526577;line-height:1.45;max-width:310px';
  summary.append(distance, town, note, attribution);
  const read = id => document.getElementById(id)?.textContent?.trim() || '';
  function update() {
    if (!document.body) return;
    if (!summary.isConnected) document.body.append(summary);
    const result = globalThis.rmfsLocateDistance.display({
      position: read('selected_position'), seen: read('selected_seen_pos'),
      epoch: read('selected_pos_epoch')
    });
    distance.textContent = result.distance;
    town.textContent=result.town||'';town.hidden=!result.town;attribution.hidden=!result.town;
    note.textContent = result.note;
    note.hidden = !result.note;
  }
  update();
  setInterval(update, 1000);
})();
