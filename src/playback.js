// Wall-clock pacing only. A tick is always dt seconds in the equipment model.
// Opt in waits, so a new or unrecognised movement is never fast-forwarded.
const waitRates = Object.freeze({
  vac:8, ll:8, down:8, test:8, queue:8,
  vent:4, gas:4, bt:4, main:4, over:2, purge:2
});
function phaseRate(m){
  if(m.busy==='gauges' && m.elapsed>=2 && m.warm<900)return 8;
  return waitRates[m.busy] || 1;
}
function playbackRate(station,group,choice){
  if(choice!=='auto'){
    const fixed=parseInt(choice,10) || 1;
    return station.boot ? Math.min(2,fixed) : fixed;
  }
  if(!group)return phaseRate(station);
  // One shared clock. An idle/isolated chamber should not slow the others.
  let rate=Infinity;
  for(const m of group.mods){
    if(m.busy)rate=Math.min(rate,phaseRate(m));
  }
  return rate===Infinity ? 1 : rate;
}
function advancePlayback(seconds,carry,station,group,choice){
  // Spend real time one tick at a time. If a slow frame straddles the end
  // of pump-down, the remaining time belongs to the valve at 1x, not 8x.
  while(station.on){
    const rate=playbackRate(station,group,choice);
    const needed=(dt-carry)/rate;
    if(seconds+1e-12<needed)return carry+seconds*rate;
    seconds=Math.max(0,seconds-needed);
    carry=0;
    (group || station).tick();
  }
  return 0;
}
