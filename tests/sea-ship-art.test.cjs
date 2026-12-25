"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const html=fs.readFileSync("Hello World.html","utf8");
const start=html.indexOf("function seaShipSVG(");
const end=html.indexOf("function seaShipArt(",start);
assert.ok(start>=0&&end>start,"Sea Battle ship renderer must exist");
const source=html.slice(start,end);
const render=new Function("source","var _seaUid=0;"+source+";return seaShipSVG;")(source);
for(let size=1;size<=4;size++){
  for(const kind of ["own","wreck","ok","bad"]){
    const svg=render(size,kind,false);
    assert.match(svg,/<svg\b[^>]*viewBox="0 0 /,"horizontal ship has a valid viewBox");
    assert.match(svg,/class="ship-hull"/,"ship has a sculpted hull");
    assert.match(svg,/linearGradient/,"hull and deck use dimensional metal gradients");
    assert.match(svg,/class="ship-gun-barrel"/,"every ship has visible gun barrels");
    assert.match(svg,/class="ship-gun-tip"/,"every ship has pointed gun muzzles");
    assert.match(svg,/class="ship-porthole"/,"ship has portholes");
    assert.match(svg,/ship-deck-seam/,"deck plating has panel seams");
    assert.match(svg,/aria-label="Детализированный военный корабль"/,"ship has an accessible description");
    const turrets=(svg.match(/class="ship-turret"/g)||[]).length;
    assert.equal(turrets,size===1?1:size,"gun turret count follows ship size");
    assert.equal((svg.match(/<defs>/g)||[]).length,1,"SVG has one definitions block");
    const ids=[...svg.matchAll(/\bid="([^"]+)"/g)].map(x=>x[1]);
    assert.equal(new Set(ids).size,ids.length,"SVG definition IDs are unique");
    if(size>=2)assert.match(svg,/class="ship-superstructure"/,"larger ships have a bridge and command superstructure");
    const vertical=render(size,kind,true);
    assert.match(vertical,/viewBox="0 0 24 /,"vertical ship uses the rotated portrait viewBox");
    assert.match(vertical,/translate\(24,0\) rotate\(90\)/,"vertical ship rotates its complete detailed model");
    assert.match(vertical,/class="ship-gun-tip"/,"vertical ship keeps pointed gun muzzles");
  }
}
console.log("Sea Battle ship art: 16 horizontal and vertical variants verified; hull, deck plating, portholes, bridge, turrets and pointed guns present.");
