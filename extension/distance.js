(() => {
  'use strict';
  // KBJC airport reference point, FAA airport record.
  const airport = [39.90880556, -105.11719444];
  const radians = degrees => degrees * Math.PI / 180;
  function distanceNm(lat, lon) {
    const a = Math.sin(radians(lat - airport[0]) / 2) ** 2 +
      Math.cos(radians(lat)) * Math.cos(radians(airport[0])) *
      Math.sin(radians(lon - airport[1]) / 2) ** 2;
    return 3440.065 * 2 * Math.asin(Math.sqrt(Math.min(1, a)));
  }
  // Bearing FROM the airport TO the aircraft, not aircraft heading or return course.
  function direction(lat, lon) {
    const delta = radians(lon - airport[1]);
    const y = Math.sin(delta) * Math.cos(radians(lat));
    const x = Math.cos(radians(airport[0])) * Math.sin(radians(lat)) -
      Math.sin(radians(airport[0])) * Math.cos(radians(lat)) * Math.cos(delta);
    const bearing = (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
    return ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(bearing / 45) % 8];
  }
  function nearbyTown(lat,lon) {
    if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)return '';
    let best=null,closest=25;
    for(const town of globalThis.rmfsLocateTowns||[]){
      if(Math.abs(town[2]-lat)>0.5)continue;
      const a=Math.sin(radians(town[2]-lat)/2)**2+Math.cos(radians(lat))*Math.cos(radians(town[2]))*Math.sin(radians(town[3]-lon)/2)**2;
      const nm=3440.065*2*Math.asin(Math.sqrt(Math.min(1,a)));
      if(nm<closest){closest=nm;best=town;}
    }
    return best?`Near ${best[0]}, ${best[1]}`:'';
  }
  function display({position = '', seen = '', epoch} = {}, now = Date.now()) {
    const coords = String(position).match(/^\s*(-?\d+(?:\.\d+)?)°\s*,\s*(-?\d+(?:\.\d+)?)°\s*$/);
    if (!coords || Math.abs(+coords[1]) > 90 || Math.abs(+coords[2]) > 180)
      return {distance: 'Position unavailable', town: '', note: 'Waiting for an aircraft position.'};
    const lat = +coords[1], lon = +coords[2], nm = distanceNm(lat, lon);
    const age = String(seen).match(/^\s*(\d+(?:\.\d+)?)\s*(s|min|h)\s*$/);
    const seconds = age ? +age[1] * ({s: 1, min: 60, h: 3600}[age[2]]) : Infinity;
    const timestamp = Number(epoch);
    const fresh = seconds <= 60 && timestamp > 0 && Math.abs(now / 1000 - timestamp) <= 60;
    const location = nm < 0.5 ? 'Within 1 NM of KBJC' : `${Math.round(nm)} NM ${direction(lat, lon)} of KBJC`;
    return {lat, lon, fresh, distance: `${fresh ? '' : 'Last position: '}${location}`, town: nearbyTown(lat,lon),
      note: fresh ? '' : 'Position is stale or its age is unknown.'};
  }
  globalThis.rmfsLocateDistance = {distanceNm, direction, nearbyTown, display};
})();
