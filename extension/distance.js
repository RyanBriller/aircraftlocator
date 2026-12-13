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
  function display({position, speed, altitude, seen, epoch}, now = Date.now()) {
    const coords = position.match(/^\s*(-?\d+(?:\.\d+)?)°\s*,\s*(-?\d+(?:\.\d+)?)°\s*$/);
    if (!coords || Math.abs(+coords[1]) > 90 || Math.abs(+coords[2]) > 180)
      return {distance: 'Distance unavailable', eta: 'ETA unavailable', note: 'Waiting for an aircraft position.'};
    const nm = distanceNm(+coords[1], +coords[2]);
    const age = seen.match(/^\s*(\d+(?:\.\d+)?)\s*(s|min|h)\s*$/);
    const seconds = age ? +age[1] * ({s: 1, min: 60, h: 3600}[age[2]]) : Infinity;
    const timestamp = Number(epoch);
    const fresh = seconds <= 60 && timestamp > 0 && Math.abs(now / 1000 - timestamp) <= 60;
    const distance = `${fresh ? '' : 'Last position: '}${nm.toFixed(1)} NM to KBJC`;
    if (!fresh) return {distance, eta: 'ETA unavailable', note: 'Position is stale or its age is unknown.'};
    if (/ground/i.test(altitude)) return {distance, eta: 'On ground', note: 'ETA available when airborne with a current speed.'};
    const velocity = speed.match(/^\s*(\d+(?:\.\d+)?)\s*(kt|kts|kn|km\/h|mph)\s*$/i);
    const knots = velocity ? +velocity[1] / ({'km/h': 1.852, mph: 1.151}[velocity[2].toLowerCase()] || 1) : 0;
    if (knots < 20 || !altitude || /n\/a|unknown/i.test(altitude))
      return {distance, eta: 'ETA unavailable', note: 'Waiting for a usable airborne speed and altitude.'};
    const minutes = nm / knots * 60;
    const duration = minutes < 1 ? '<1 min' : `~${Math.round(minutes)} min`;
    return {distance, eta: `Est. direct time: ${duration}`, note: 'At current groundspeed, if flying directly to KBJC; excludes landing.'};
  }
  globalThis.rmfsLocateDistance = {distanceNm, display};
})();
