const assert = require('node:assert/strict');
require('../extension/distance.js');
const {display,direction,distanceNm}=globalThis.rmfsLocateDistance;
const lat=39.90880556,lon=-105.11719444,now=1800000000000;
// Construct points exactly 24 NM away at each of the eight compass bearings.
for(const [i,label] of ['N','NE','E','SE','S','SW','W','NW'].entries()){
 const d=24/3440.065,b=i*Math.PI/4,p=lat*Math.PI/180,l=lon*Math.PI/180;
 const p2=Math.asin(Math.sin(p)*Math.cos(d)+Math.cos(p)*Math.sin(d)*Math.cos(b));
 const l2=l+Math.atan2(Math.sin(b)*Math.sin(d)*Math.cos(p),Math.cos(d)-Math.sin(p)*Math.sin(p2));
 const a=p2*180/Math.PI,o=l2*180/Math.PI;
 assert.equal(direction(a,o),label);assert(Math.abs(distanceNm(a,o)-24)<1e-8);
 assert.equal(display({position:`${a}°, ${o}°`,seen:'5 s',epoch:now/1000},now).distance,`24 NM ${label} of KBJC`);
}
assert.equal(display({position:`${lat}°, ${lon}°`,seen:'0 s',epoch:now/1000},now).distance,'Within 1 NM of KBJC');
assert.match(display({position:'40°, -105°',seen:'2 min',epoch:now/1000},now).distance,/^Last position:/);
assert.equal(display().distance,'Position unavailable');
assert.equal(display({position:'91°, 0°'}).distance,'Position unavailable');
assert.equal('eta' in display({position:'40°, -105°'}),false);
console.log('PASS: all eight bearings, 24 NM labels, near-airport, stale and invalid positions, no ETA.');
